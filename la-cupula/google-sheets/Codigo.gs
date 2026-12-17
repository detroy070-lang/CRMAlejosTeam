// ===== CRM Alejo (la Cúpula) → Google Sheets =====
// Pegar TODO este archivo en Extensiones → Apps Script de la hoja "Copia de trafico daria CRM ALEJO",
// reemplazando el código anterior, y publicar con Implementar → Gestionar implementaciones →
// (lápiz) → Versión: Nueva versión → Implementar. El enlace /exec no cambia.
//
// Qué hace:
// 1) AGREGAR: cada vez que el líder importa contactos en la Cúpula, la Cúpula manda las filas aquí y
//    este script las agrega al final de la pestaña "Alejandro" Y al final de la pestaña del agente
//    (Vinicius, Emiliana, Dickson, Lucas, Gregorio, Manuela), en el orden en que llegan (la rueda),
//    con el número "n" que sigue contando. TODO entra: un contacto repetido (mismo teléfono, mismo
//    nombre, el mismo 1000 veces) se agrega igual, nunca se salta ni se esconde.
//    Lo único que no se escribe dos veces es el MISMO envío: si la Cúpula reintenta un contacto que
//    ya mandó (mismo id interno de la Cúpula, por ejemplo porque se cortó internet), no se duplica.
//    Un contacto que llega otra vez a la Cúpula trae un id nuevo, así que sí se agrega otra vez.
// 2) BORRAR ("Deshacer importación" en la Cúpula): borra las filas de esa importación, por su "n",
//    en "Alejandro" y en todas las pestañas de agente. Solo borra la fila si el "n" coincide y,
//    cuando hay teléfono, también el teléfono. No toca ninguna otra fila.
//
// Columnas (iguales en todas las pestañas): A Fecha de leads · B n · C Reclutador · D Nombre · E Edad ·
// F Idioma · G Cuidad · H Numero telefono · I Informacion. De la J en adelante (Seguimiento, Próximo
// paso, notas...) este script nunca escribe.

const HOJA = "Alejandro";
// Nombres exactos del desplegable "Reclutador", en el orden del reparto. Cada uno tiene su pestaña.
const RECLUTADORES = ["Vinicius", "Emiliana", "Dickson", "Lucas", "Gregorio", "Manuela"];
const COLUMNAS = 9; // A..I
const COL_N = 2; // B
const COL_TEL = 8; // H
const ZONA_HORARIA = "America/Bogota";
const FORMATO_FECHA = "yyyy-mm-dd";
// Ids de envíos ya escritos (para que un reintento no duplique): se recuerdan 6 horas, lo máximo.
const SEGUNDOS_RECUERDA_ID = 21600;
const PREFIJO_ID = "crm_id_";

function normalizar_(texto) {
  return String(texto == null ? "" : texto).normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
}

function digitos_(t) {
  return String(t == null ? "" : t).replace(/\D/g, "");
}

// Mismo teléfono si los últimos 10 dígitos coinciden (con o sin +57, espacios, etc.).
function mismoTelefono_(a, b) {
  const x = digitos_(a), y = digitos_(b);
  if (!x || !y) return true; // sin teléfono en alguno de los dos: decide solo el "n"
  return x.slice(-10) === y.slice(-10);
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

// Última fila que tiene algo en las columnas A..I (las notas de J en adelante no cuentan).
function ultimaFilaConDatos_(hoja) {
  const ultima = hoja.getLastRow();
  if (ultima < 2) return 1;
  const valores = hoja.getRange(2, 1, ultima - 1, COLUMNAS).getValues();
  for (let i = valores.length - 1; i >= 0; i--) {
    if (valores[i].some(function (v) { return String(v).trim() !== ""; })) return i + 2;
  }
  return 1;
}

function agregarAlFinal_(hoja, filas) {
  if (!filas.length) return;
  const desde = ultimaFilaConDatos_(hoja) + 1;
  const faltan = desde + filas.length - 1 - hoja.getMaxRows();
  if (faltan > 0) hoja.insertRowsAfter(hoja.getMaxRows(), faltan); // la pestaña crece sola
  hoja.getRange(desde, 1, filas.length, COLUMNAS).setValues(filas);
  hoja.getRange(desde, 1, filas.length, 1).setNumberFormat(FORMATO_FECHA);
  hoja.getRange(desde, COL_N, filas.length, 1).setNumberFormat("0"); // el "n" siempre como número
}

function pestanas_(libro) {
  const lista = [];
  const principal = libro.getSheetByName(HOJA);
  if (principal) lista.push(principal);
  RECLUTADORES.forEach(function (r) { const h = libro.getSheetByName(r); if (h) lista.push(h); });
  return lista;
}

// Abrir el enlace en el navegador sirve para probar que el script está bien publicado.
function doGet() {
  const hoja = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(HOJA);
  return respuesta_({ ok: !!hoja, hoja: HOJA, reclutadores: RECLUTADORES, sabeBorrar: true, error: hoja ? undefined : "No existe la pestaña " + HOJA });
}

function doPost(e) {
  const candado = LockService.getScriptLock();
  candado.waitLock(30000); // si llegan dos envíos a la vez, uno espera al otro (nunca se pisan)
  try {
    const datos = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const libro = SpreadsheetApp.getActiveSpreadsheet();
    const hoja = libro.getSheetByName(HOJA);
    if (!hoja) return respuesta_({ ok: false, error: "No existe la pestaña " + HOJA });
    if (datos.accion === "borrar") return respuesta_(borrar_(libro, datos.filas || []));
    return respuesta_(agregar_(libro, hoja, datos.filas || []));
  } catch (err) {
    return respuesta_({ ok: false, error: String(err && err.message || err) });
  } finally {
    candado.releaseLock();
  }
}

function agregar_(libro, hoja, filasLlegadas) {
  // Último "n" de la pestaña Alejandro.
  const ultimaFila = hoja.getLastRow();
  let n = 0;
  if (ultimaFila >= 2) {
    hoja.getRange(2, COL_N, ultimaFila - 1, 1).getValues().forEach(function (fila) {
      const numero = numeroN_(fila[0]);
      if (numero > n) n = numero;
    });
  }
  // Envíos ya escritos (mismo id de la Cúpula): un reintento no duplica filas. Aquí NO se compara
  // el teléfono ni el nombre: los repetidos de verdad siempre entran.
  const memoria = CacheService.getScriptCache();
  const claves = filasLlegadas.map(function (f) { return PREFIJO_ID + String(f.id || ""); }).filter(function (c) { return c !== PREFIJO_ID; });
  const yaEscritos = claves.length ? (memoria.getAll(claves) || {}) : {};
  const escritosAhora = {};
  const hoy = Utilities.formatDate(new Date(), ZONA_HORARIA, "yyyy-MM-dd");

  const nuevas = [];
  const porAgente = {};
  const recibidos = [];
  const repetidos = [];
  const numeros = {};
  filasLlegadas.forEach(function (f) {
    recibidos.push(f.id);
    const clave = f.id ? PREFIJO_ID + String(f.id) : "";
    const previo = clave && (escritosAhora[clave] || yaEscritos[clave]);
    if (previo) { repetidos.push(f.id); if (Number(previo) > 0) numeros[f.id] = Number(previo); return; }
    const reclutador = reclutadorExacto_(f.reclutador);
    let info = f.informacion || "";
    if (!reclutador) info = [info, "Reclutador por revisar: " + (f.reclutador || "sin agente")].filter(Boolean).join(" · ");
    n += 1;
    if (clave) escritosAhora[clave] = String(n);
    if (f.id) numeros[f.id] = n;
    const fila = [hoy, n, reclutador, f.nombre || "", f.edad || "", f.idioma || "", f.ciudad || "", f.telefono || "", info];
    nuevas.push(fila);
    if (reclutador) (porAgente[reclutador] = porAgente[reclutador] || []).push(fila);
  });

  agregarAlFinal_(hoja, nuevas);
  Object.keys(porAgente).forEach(function (r) {
    const pestana = libro.getSheetByName(r);
    if (pestana) agregarAlFinal_(pestana, porAgente[r]);
  });
  if (Object.keys(escritosAhora).length) memoria.putAll(escritosAhora, SEGUNDOS_RECUERDA_ID);
  return { ok: true, agregados: nuevas.length, recibidos: recibidos, repetidos: repetidos, numeros: numeros, ultimoN: n };
}

function borrar_(libro, filas) {
  const pedidos = filas.filter(function (f) { return Number(f.n) > 0; });
  const borrados = [];
  const porPestana = {};
  pestanas_(libro).forEach(function (pestana) {
    const ultima = pestana.getLastRow();
    if (ultima < 2) return;
    const valores = pestana.getRange(2, 1, ultima - 1, COLUMNAS).getValues();
    const aBorrar = [];
    valores.forEach(function (v, i) {
      const nFila = numeroN_(v[COL_N - 1]);
      if (!nFila) return;
      const p = pedidos.find(function (f) { return Number(f.n) === nFila && mismoTelefono_(f.telefono, v[COL_TEL - 1]); });
      if (p) aBorrar.push({ fila: i + 2, n: nFila });
    });
    // De abajo hacia arriba, para que las filas de arriba no se muevan mientras se borra.
    aBorrar.sort(function (a, b) { return b.fila - a.fila; }).forEach(function (x) {
      pestana.deleteRow(x.fila);
      if (borrados.indexOf(x.n) < 0) borrados.push(x.n);
    });
    porPestana[pestana.getName()] = aBorrar.length;
  });
  return { ok: true, borrados: borrados, porPestana: porPestana };
}
