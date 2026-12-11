// ===== CRM Alejo → Google Sheets (pegar en Extensiones → Apps Script de la hoja) =====
// Cada vez que el líder importa contactos en el CRM, el CRM manda las filas aquí y este script
// las agrega al final de la pestaña HOJA, en el orden que llegan (bloques Vinicius → Emiliana →
// Dickson → Lucas → Gregorio → Manuela), con el número "n" que sigue contando y el Reclutador escrito EXACTO como en
// el desplegable. Nunca repite un teléfono con el mismo agente, así que reenviar es seguro; si el
// mismo teléfono llega para otro agente, sí se agrega (cada agente ve los suyos).
// Cada fila nueva lleva también la "Fecha de leads" (día en Colombia en que llegó a la hoja, ej. 12/11/2026).
// Además, cada contacto se copia a la pestaña de SU agente (una pestaña por agente: "Vinicius",
// "Emiliana", ...), con su propio "n" que empieza en 1. Si la pestaña no existe, se crea sola.
// La pestaña HOJA ("Alejandro") queda como registro general con todos los contactos.

const HOJA = "Alejandro"; // registro general (todos los agentes)
const TITULOS = ["Fecha de leads", "n", "Reclutador", "Nombre", "Edad", "Idioma", "Cuidad", "Numero telefono", "Informacion", "Seguimiento", "Próximo paso", "Última actualización"];
// Nombres del desplegable "Reclutador", en el orden del reparto. El CRM manda el nombre del agente
// ("Vini", "Emiliana"...) y aquí se convierte al nombre exacto de esta lista.
const RECLUTADORES = ["Vinicius", "Emiliana", "Dickson", "Lucas", "Gregorio", "Manuela"];
// Columnas de la pestaña (en este orden, desde la columna de "n"): n · Reclutador · Nombre · Edad · Idioma ·
// Cuidad · Numero telefono · Informacion. Hoy la hoja tiene "Fecha de leads" en A, así que "n" está en B.
// El script ubica el bloque buscando el título "Nombre" en la fila 1 (n y Reclutador son las 2 columnas antes).
const COLUMNAS = 8;
// Columna de la fecha: se busca por su título en la fila 1 (también vale "Fecha de envío"). Si no
// existe, se crea en la primera columna libre a la derecha (no toca Seguimiento, Próximo paso...).
const TITULO_FECHA = "Fecha de leads";
const OTROS_TITULOS_FECHA = ["Fecha de envío"];
const ZONA_HORARIA = "America/Bogota";
const FORMATO_FECHA = "MM/dd/yyyy";

function normalizar_(texto) {
  return String(texto == null ? "" : texto).normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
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

function soloDigitos_(texto) {
  return String(texto == null ? "" : texto).replace(/\D/g, "");
}

function respuesta_(datos) {
  return ContentService.createTextOutput(JSON.stringify(datos)).setMimeType(ContentService.MimeType.JSON);
}

// Deja el desplegable de "Reclutador" (columna B, desde la fila 2) solo con los nombres de RECLUTADORES.
function asegurarDesplegable_(hoja, inicio) {
  const filas = Math.max(hoja.getMaxRows() - 1, 1);
  const regla = SpreadsheetApp.newDataValidation().requireValueInList(RECLUTADORES, true).setAllowInvalid(false).build();
  hoja.getRange(2, inicio + 1, filas, 1).setDataValidation(regla);
  hoja.getRange(2, inicio, filas, 1).clearDataValidations(); // la columna "n" no lleva desplegable
}

// Número de la columna "Fecha de envío" (la crea con su título si todavía no está).
function titulos_(hoja, desdeCol) {
  const ultimaCol = Math.max(hoja.getLastColumn(), desdeCol + COLUMNAS - 1);
  return hoja.getRange(1, 1, 1, ultimaCol).getValues()[0];
}

// Columna donde está "n" (1 = A). Se busca el título "Nombre"; si no está, se usa A como antes.
function columnaInicio_(hoja) {
  const titulos = titulos_(hoja, 1);
  for (let i = 2; i < titulos.length; i++) {
    if (normalizar_(titulos[i]) === "nombre") return i - 1;
  }
  return 1;
}

function columnaFecha_(hoja, inicio) {
  const titulos = titulos_(hoja, inicio);
  const buscados = [TITULO_FECHA].concat(OTROS_TITULOS_FECHA).map(normalizar_);
  for (let i = 0; i < titulos.length; i++) {
    if (buscados.indexOf(normalizar_(titulos[i])) >= 0) return i + 1;
  }
  const finBloque = inicio + COLUMNAS - 1;
  let col = finBloque + 1;
  for (let i = titulos.length - 1; i >= finBloque; i--) {
    if (String(titulos[i]).trim()) { col = i + 2; break; }
  }
  if (col > hoja.getMaxColumns()) hoja.insertColumnsAfter(hoja.getMaxColumns(), col - hoja.getMaxColumns());
  hoja.getRange(1, col).setValue(TITULO_FECHA);
  return col;
}

// El "n" de una fila como número. Si alguien le puso formato de fecha a la columna A, Sheets lo
// entrega como fecha (156 → 4 de junio de 1900); aquí se vuelve a convertir en 156.
function numeroN_(valor) {
  if (valor instanceof Date) return Math.round((valor.getTime() - new Date(1899, 11, 30).getTime()) / 86400000);
  return Number(valor) || 0;
}

// Abrir el enlace en el navegador sirve para probar que el script está bien publicado.
function doGet() {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  const hoja = libro.getSheetByName(HOJA);
  const pestanas = RECLUTADORES.filter(function (r) { return !!libro.getSheetByName(r); });
  return respuesta_({ ok: !!hoja, hoja: HOJA, reclutadores: RECLUTADORES, pestanasPorAgente: pestanas, fechaDeEnvio: TITULO_FECHA, error: hoja ? undefined : "No existe la pestaña " + HOJA });
}

// Lo que identifica un contacto dentro de una pestaña: teléfono (o nombre si no hay teléfono) + agente.
function claveFila_(telefono, nombre, agente) {
  const tel = soloDigitos_(telefono);
  const base = tel || (normalizar_(nombre) ? "nombre:" + normalizar_(nombre) : "");
  return base ? base + "|" + normalizar_(agente) : "";
}

// Copia a la pestaña de cada agente TODO lo que esté en el registro general y todavía no esté en
// su pestaña, en el mismo orden y con la misma fecha. Así nunca falta ninguno, aunque un envío
// anterior se haya cortado a la mitad.
function sincronizarPestanas_(libro, general, hoy) {
  const inicio = columnaInicio_(general);
  const colFecha = columnaFecha_(general, inicio);
  const ultimaFila = general.getLastRow();
  const resultado = {};
  if (ultimaFila < 2) return resultado;
  const bloque = general.getRange(2, inicio, ultimaFila - 1, COLUMNAS).getValues();
  const fechas = general.getRange(2, colFecha, ultimaFila - 1, 1).getValues();
  const porAgente = {};
  bloque.forEach(function (fila, i) {
    const agente = reclutadorExacto_(fila[1]);
    if (!agente || (!fila[2] && !fila[6])) return;
    (porAgente[agente] = porAgente[agente] || []).push({
      id: "", reclutador: agente, reclutadorExacto: agente, nombre: fila[2], edad: fila[3], idioma: fila[4],
      ciudad: fila[5], telefono: fila[6], informacion: fila[7], fecha: fechas[i][0] || hoy,
    });
  });
  RECLUTADORES.forEach(function (nombre) {
    if (!porAgente[nombre]) return;
    resultado[nombre] = agregarFilas_(hojaDeAgente_(libro, nombre), porAgente[nombre], hoy).agregados;
  });
  return resultado;
}

// Pestaña de un agente; si no existe, se crea con los mismos títulos que el registro general.
function hojaDeAgente_(libro, nombre) {
  let hoja = libro.getSheetByName(nombre);
  if (hoja) return hoja;
  hoja = libro.insertSheet(nombre);
  hoja.getRange(1, 1, 1, TITULOS.length).setValues([TITULOS]).setFontWeight("bold");
  hoja.setFrozenRows(1);
  return hoja;
}

// Agrega al final de "hoja" las filas que todavía no estén (mismo teléfono con el mismo agente =
// ya está, se salta). Devuelve los ids saltados y el último n de esa pestaña.
function agregarFilas_(hoja, filas, hoy) {
  const inicio = columnaInicio_(hoja);
  asegurarDesplegable_(hoja, inicio);
  const colFecha = columnaFecha_(hoja, inicio);

  const ultimaFila = hoja.getLastRow();
  let n = 0;
  const telefonos = {};
  if (ultimaFila >= 2) {
    hoja.getRange(2, inicio, ultimaFila - 1, COLUMNAS).getValues().forEach(function (fila) {
      const numero = numeroN_(fila[0]);
      if (numero > n) n = numero;
      const clave = claveFila_(fila[6], fila[2], fila[1]);
      if (clave) telefonos[clave] = true;
    });
  }

  const nuevas = [];
  const fechas = [];
  const repetidos = [];
  filas.forEach(function (f) {
    // Solo se salta si ese mismo teléfono ya está con ESE MISMO agente (reenvío). Si el CRM se lo
    // asignó a otro agente, se agrega igual (regla de Daniel: cada agente recibe lo que le toca).
    const clave = claveFila_(f.telefono, f.nombre, f.reclutadorExacto);
    if (clave && telefonos[clave]) { repetidos.push(f.id); return; }
    if (clave) telefonos[clave] = true;
    let info = f.informacion || "";
    if (!f.reclutadorExacto) info = [info, "Reclutador por revisar: " + (f.reclutador || "sin agente")].filter(Boolean).join(" · ");
    n += 1;
    fechas.push([f.fecha || hoy]);
    nuevas.push([n, f.reclutadorExacto, f.nombre || "", f.edad || "", f.idioma || "", f.ciudad || "", f.telefono || "", info]);
  });

  const desde = Math.max(ultimaFila, 1) + 1;
  const faltan = desde + nuevas.length - 1 - hoja.getMaxRows();
  if (faltan > 0) hoja.insertRowsAfter(hoja.getMaxRows(), faltan); // la pestaña crece sola
  if (nuevas.length) {
    hoja.getRange(desde, inicio, nuevas.length, COLUMNAS).setValues(nuevas);
    hoja.getRange(desde, inicio, nuevas.length, 1).setNumberFormat("0"); // el "n" siempre como número
    // Día de hoy en Colombia como fecha real (aaaa-mm-dd se lee igual en cualquier idioma de la
    // hoja), mostrado como mes/día/año: 12/11/2026.
    const rangoFecha = hoja.getRange(desde, colFecha, nuevas.length, 1);
    rangoFecha.setValues(fechas);
    rangoFecha.setNumberFormat(FORMATO_FECHA);
  }
  return { agregados: nuevas.length, repetidos: repetidos, ultimoN: n };
}

function doPost(e) {
  const candado = LockService.getScriptLock();
  candado.waitLock(30000); // si llegan dos envíos a la vez, uno espera al otro (nunca se pisan)
  try {
    const datos = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const libro = SpreadsheetApp.getActiveSpreadsheet();
    const general = libro.getSheetByName(HOJA);
    if (!general) return respuesta_({ ok: false, error: "No existe la pestaña " + HOJA });
    const hoy = Utilities.formatDate(new Date(), ZONA_HORARIA, "yyyy-MM-dd");
    const filas = (datos.filas || []).map(function (f) {
      return Object.assign({}, f, { reclutadorExacto: reclutadorExacto_(f.reclutador) });
    });

    // 1) Registro general, en el orden en que llegan (bloques del reparto).
    const r = agregarFilas_(general, filas, hoy);

    // 2) Pestaña de cada agente: se copia lo que falte del registro general, en el mismo orden.
    //    Si algo falla aquí, el envío entero falla y el CRM lo reintenta; como nada se repite,
    //    ningún contacto se pierde ni se duplica.
    const agentes = sincronizarPestanas_(libro, general, hoy);

    return respuesta_({ ok: true, agregados: r.agregados, recibidos: filas.map(function (f) { return f.id; }), repetidos: r.repetidos, ultimoN: r.ultimoN, porAgente: agentes });
  } catch (err) {
    return respuesta_({ ok: false, error: String(err && err.message || err) });
  } finally {
    candado.releaseLock();
  }
}
