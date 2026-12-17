// ===== CRM Alejo (la Cúpula) → Google Sheets =====
// Cómo instalarlo (una sola vez por cada versión nueva de este archivo):
//   1. En la hoja "Copia de trafico daria CRM ALEJO": Extensiones → Apps Script.
//   2. Borrar todo lo que hay en Código.gs y pegar TODO este archivo. Guardar (ícono del disquete).
//   3. Implementar → Gestionar implementaciones → lápiz → Versión: "Nueva versión" → Implementar.
//      El enlace /exec NO cambia: en la Cúpula no hay que tocar nada.
//
// Qué hace:
// 1) AGREGAR: la Cúpula manda los contactos de cada importación. Cada uno se agrega UNA vez al final de
//    "Alejandro" y UNA vez al final de la pestaña de su agente, en el orden en que llegan (la rueda), con
//    el "n" que sigue: el último n de Alejandro + 1, sin saltos. Todo entra: un contacto repetido (mismo
//    teléfono, mismo nombre, el mismo 1000 veces) se agrega cada vez. Aquí nunca se compara con lo que ya
//    está en la hoja, salvo una cosa: el id interno de la Cúpula. Si la red reintenta el MISMO envío
//    (mismo id), esa fila no se escribe dos veces.
// 2) TODO O NADA: si algo falla a mitad de un envío, se borra lo que alcanzó a escribir ese envío y la
//    Cúpula recibe un error. Así nunca quedan copias a medias que luego se dupliquen al reintentar.
// 3) ID OCULTO: cada fila guarda el id de la Cúpula en la columna Z (oculta). Así "Deshacer importación"
//    encuentra y borra exactamente esas filas, en Alejandro y en cada pestaña de agente.
// 4) BORRAR ("Deshacer importación"): borra las filas de esos ids en todas las pestañas. Las filas viejas
//    (de antes de esta versión, sin id) se buscan por su "n" y su teléfono. Si una fila ya no está, no es
//    error. Un id borrado no se vuelve a escribir aunque llegue tarde un reintento.
// 5) REINICIAR EL DÍA: cuenta o borra todas las filas con la fecha de hoy en todas las pestañas.
//
// Columnas (iguales en todas las pestañas): A Fecha de leads · B n · C Reclutador · D Nombre · E Edad ·
// F Idioma · G Cuidad · H Numero telefono · I Informacion. De la J a la Y (Seguimiento, Próximo paso,
// notas...) este script nunca escribe. Z = id de la Cúpula (oculta).

const HOJA = "Alejandro";
// Nombres exactos del desplegable "Reclutador", en el orden del reparto. Cada uno tiene su pestaña.
const RECLUTADORES = ["Vinicius", "Emiliana", "Dickson", "Lucas", "Gregorio", "Manuela"];
const COLUMNAS = 9; // A..I
const COL_N = 2; // B
const COL_TEL = 8; // H
const COL_ID = 26; // Z (oculta)
const ZONA_HORARIA = "America/Bogota";
const FORMATO_FECHA = "yyyy-mm-dd";
const VERSION = 3;
// Ids que "Deshacer" ya borró: no se vuelven a escribir si llega tarde un reintento (6 horas, lo máximo).
const SEGUNDOS_RECUERDA = 21600;
const PREFIJO_BORRADO = "crm_borrado_";

function digitos_(t) {
  return String(t == null ? "" : t).replace(/\D/g, "");
}

// Mismo teléfono si los últimos 10 dígitos coinciden (con o sin +57, espacios, etc.).
function mismoTelefono_(a, b) {
  const x = digitos_(a), y = digitos_(b);
  if (!x || !y) return true; // sin teléfono en alguno de los dos: decide solo el "n"
  return x.slice(-10) === y.slice(-10);
}

function normalizar_(texto) {
  return String(texto == null ? "" : texto).normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
}

function reclutadorExacto_(nombre) {
  const n = normalizar_(nombre).split(/\s+/)[0];
  if (!n) return "";
  for (const r of RECLUTADORES) {
    const rn = normalizar_(r);
    if (rn === n || rn.indexOf(n) === 0 || n.indexOf(rn) === 0) return r;
  }
  return "";
}

function respuesta_(datos) {
  return ContentService.createTextOutput(JSON.stringify(datos)).setMimeType(ContentService.MimeType.JSON);
}

// El "n" de una fila como número. Si la columna tiene formato de fecha, Sheets lo entrega como fecha
// (156 → 4 de junio de 1900); aquí se vuelve a convertir en 156.
function numeroN_(valor) {
  if (valor instanceof Date) return Math.round((valor.getTime() - new Date(1899, 11, 30).getTime()) / 86400000);
  return Number(valor) || 0;
}

// La fecha de la columna A como "yyyy-MM-dd" (venga como fecha o como texto).
function textoFecha_(valor) {
  if (valor instanceof Date) return Utilities.formatDate(valor, ZONA_HORARIA, "yyyy-MM-dd");
  return String(valor == null ? "" : valor).trim().slice(0, 10);
}

function pestanas_(libro) {
  const lista = [];
  const principal = libro.getSheetByName(HOJA);
  if (principal) lista.push(principal);
  RECLUTADORES.forEach(function (r) { const h = libro.getSheetByName(r); if (h) lista.push(h); });
  return lista;
}

// Todas las filas de una pestaña (desde la 2): columnas A..I y el id de la Z.
function leerFilas_(hoja) {
  const ultima = hoja.getLastRow();
  if (ultima < 2) return [];
  const datos = hoja.getRange(2, 1, ultima - 1, COLUMNAS).getValues();
  const ids = hoja.getRange(2, COL_ID, ultima - 1, 1).getValues();
  return datos.map(function (v, i) { return { fila: i + 2, v: v, id: String(ids[i][0] || "") }; });
}

// Última fila que tiene algo en las columnas A..I (las notas de J en adelante no cuentan).
function ultimaFilaConDatos_(hoja) {
  const filas = leerFilas_(hoja);
  for (let i = filas.length - 1; i >= 0; i--) {
    if (filas[i].v.some(function (x) { return String(x).trim() !== ""; })) return filas[i].fila;
  }
  return 1;
}

function agregarAlFinal_(hoja, filas) {
  if (!filas.length) return;
  const desde = ultimaFilaConDatos_(hoja) + 1;
  const faltan = desde + filas.length - 1 - hoja.getMaxRows();
  if (faltan > 0) hoja.insertRowsAfter(hoja.getMaxRows(), faltan); // la pestaña crece sola
  hoja.getRange(desde, 1, filas.length, COLUMNAS).setValues(filas.map(function (f) { return f.celdas; }));
  hoja.getRange(desde, COL_ID, filas.length, 1).setValues(filas.map(function (f) { return [f.id]; }));
  hoja.getRange(desde, 1, filas.length, 1).setNumberFormat(FORMATO_FECHA);
  hoja.getRange(desde, COL_N, filas.length, 1).setNumberFormat("0"); // el "n" siempre como número
  try { if (!hoja.isColumnHiddenByUser(COL_ID)) hoja.hideColumns(COL_ID); } catch (e) {}
}

// Borra en todas las pestañas las filas que cumplan "debeBorrar(fila)". De abajo hacia arriba, para que
// las filas de arriba no se muevan mientras se borra. Devuelve cuántas borró en cada pestaña.
function borrarDonde_(libro, debeBorrar) {
  const porPestana = {};
  let total = 0;
  pestanas_(libro).forEach(function (pestana) {
    const aBorrar = leerFilas_(pestana).filter(debeBorrar).map(function (f) { return f.fila; });
    aBorrar.sort(function (a, b) { return b - a; }).forEach(function (fila) { pestana.deleteRow(fila); });
    porPestana[pestana.getName()] = aBorrar.length;
    total += aBorrar.length;
  });
  return { filas: total, porPestana: porPestana };
}

// Abrir el enlace en el navegador sirve para probar que el script está bien publicado.
function doGet() {
  const hoja = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(HOJA);
  return respuesta_({ ok: !!hoja, version: VERSION, hoja: HOJA, reclutadores: RECLUTADORES, sabeBorrar: true, idOculto: true, error: hoja ? undefined : "No existe la pestaña " + HOJA });
}

function doPost(e) {
  const candado = LockService.getScriptLock();
  try {
    candado.waitLock(30000); // si llegan dos envíos a la vez, uno espera al otro (nunca se pisan)
  } catch (err) {
    return respuesta_({ ok: false, error: "La hoja está ocupada con otro envío. Se vuelve a intentar solo." });
  }
  try {
    const datos = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const libro = SpreadsheetApp.getActiveSpreadsheet();
    const hoja = libro.getSheetByName(HOJA);
    if (!hoja) return respuesta_({ ok: false, error: "No existe la pestaña " + HOJA });
    if (datos.accion === "borrar") return respuesta_(borrar_(libro, datos.filas || []));
    if (datos.accion === "contarDia") return respuesta_(dia_(libro, datos.fecha, false));
    if (datos.accion === "borrarDia") return respuesta_(dia_(libro, datos.fecha, true));
    return respuesta_(agregar_(libro, hoja, datos.filas || []));
  } catch (err) {
    return respuesta_({ ok: false, error: String((err && err.message) || err) });
  } finally {
    candado.releaseLock();
  }
}

function agregar_(libro, hoja, filasLlegadas) {
  // Lo que ya está en Alejandro: el último n y los ids ya escritos (con su n).
  let n = 0;
  const yaEstan = {};
  leerFilas_(hoja).forEach(function (f) {
    const numero = numeroN_(f.v[COL_N - 1]);
    if (numero > n) n = numero;
    if (f.id) yaEstan[f.id] = numero;
  });
  const memoria = CacheService.getScriptCache();
  const ids = filasLlegadas.map(function (f) { return String(f.id || ""); }).filter(Boolean);
  const borradosAntes = ids.length ? (memoria.getAll(ids.map(function (id) { return PREFIJO_BORRADO + id; })) || {}) : {};
  const hoy = Utilities.formatDate(new Date(), ZONA_HORARIA, "yyyy-MM-dd");

  const nuevas = [];
  const porAgente = {};
  const recibidos = [];
  const repetidos = [];
  const descartados = [];
  const numeros = {};
  const enEsteEnvio = {};
  filasLlegadas.forEach(function (f) {
    const id = String(f.id || "");
    recibidos.push(f.id);
    if (id && borradosAntes[PREFIJO_BORRADO + id]) { descartados.push(f.id); return; } // ya se deshizo
    if (id && (yaEstan[id] || enEsteEnvio[id])) { repetidos.push(f.id); numeros[f.id] = yaEstan[id] || enEsteEnvio[id]; return; }
    const reclutador = reclutadorExacto_(f.reclutador);
    let info = f.informacion || "";
    if (!reclutador) info = [info, "Reclutador por revisar: " + (f.reclutador || "sin agente")].filter(Boolean).join(" · ");
    n += 1;
    if (id) { numeros[f.id] = n; enEsteEnvio[id] = n; }
    const fila = { id: id, celdas: [hoy, n, reclutador, f.nombre || "", f.edad || "", f.idioma || "", f.ciudad || "", f.telefono || "", info] };
    nuevas.push(fila);
    if (reclutador) (porAgente[reclutador] = porAgente[reclutador] || []).push(fila);
  });

  try {
    agregarAlFinal_(hoja, nuevas);
    Object.keys(porAgente).forEach(function (r) {
      const pestana = libro.getSheetByName(r);
      if (pestana) agregarAlFinal_(pestana, porAgente[r]);
    });
    SpreadsheetApp.flush();
  } catch (err) {
    // Todo o nada: se quita lo que este envío alcanzó a escribir y la Cúpula vuelve a intentar.
    const deEsteEnvio = {};
    nuevas.forEach(function (f) { if (f.id) deEsteEnvio[f.id] = true; });
    try { borrarDonde_(libro, function (fila) { return fila.id && deEsteEnvio[fila.id]; }); } catch (e2) {}
    throw new Error("No se pudo escribir en la hoja (" + String((err && err.message) || err) + "). No quedó nada a medias.");
  }
  return { ok: true, version: VERSION, agregados: nuevas.length, recibidos: recibidos, repetidos: repetidos, descartados: descartados, numeros: numeros, ultimoN: n };
}

// filas: [{ id, n, telefono }]. Por id (columna Z); las filas viejas sin id, por n + teléfono.
function borrar_(libro, filas) {
  const porId = {};
  const viejas = [];
  filas.forEach(function (f) {
    if (f.id) porId[String(f.id)] = true;
    if (Number(f.n) > 0) viejas.push(f);
  });
  const r = borrarDonde_(libro, function (fila) {
    if (fila.id) return !!porId[fila.id];
    const nFila = numeroN_(fila.v[COL_N - 1]);
    return nFila > 0 && viejas.some(function (f) { return Number(f.n) === nFila && mismoTelefono_(f.telefono, fila.v[COL_TEL - 1]); });
  });
  const ids = Object.keys(porId);
  if (ids.length) {
    const marcas = {};
    ids.forEach(function (id) { marcas[PREFIJO_BORRADO + id] = "1"; });
    CacheService.getScriptCache().putAll(marcas, SEGUNDOS_RECUERDA);
  }
  return { ok: true, version: VERSION, borrados: ids, filas: r.filas, porPestana: r.porPestana };
}

// Reiniciar el día: cuenta (borrar = false) o borra (borrar = true) las filas con esa fecha en la columna A.
function dia_(libro, fecha, borrar) {
  const dia = String(fecha || Utilities.formatDate(new Date(), ZONA_HORARIA, "yyyy-MM-dd")).slice(0, 10);
  const esDelDia = function (fila) { return textoFecha_(fila.v[0]) === dia; };
  if (borrar) {
    const r = borrarDonde_(libro, esDelDia);
    return { ok: true, version: VERSION, fecha: dia, filas: r.filas, porPestana: r.porPestana };
  }
  const porPestana = {};
  let total = 0;
  pestanas_(libro).forEach(function (pestana) {
    const c = leerFilas_(pestana).filter(esDelDia).length;
    porPestana[pestana.getName()] = c;
    total += c;
  });
  return { ok: true, version: VERSION, fecha: dia, filas: total, porPestana: porPestana };
}
