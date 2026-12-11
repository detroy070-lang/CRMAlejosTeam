// ===== CRM Alejo → Google Sheets (pegar en Extensiones → Apps Script de la hoja) =====
// Cada vez que el líder importa contactos en el CRM, el CRM manda las filas aquí y este script
// las agrega al final de la pestaña HOJA, en el orden que llegan (bloques Vinicius → Emiliana →
// Dickson → Lucas → Gregorio → Manuela), con el número "n" que sigue contando y el Reclutador escrito EXACTO como en
// el desplegable. Nunca repite un teléfono con el mismo agente, así que reenviar es seguro; si el
// mismo teléfono llega para otro agente, sí se agrega (cada agente ve los suyos).
// Cada fila nueva lleva también la "Fecha de leads" (día en Colombia en que llegó a la hoja, ej. 12/11/2026).

const HOJA = "Alejandro";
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
  const hoja = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(HOJA);
  return respuesta_({ ok: !!hoja, hoja: HOJA, reclutadores: RECLUTADORES, fechaDeEnvio: TITULO_FECHA, error: hoja ? undefined : "No existe la pestaña " + HOJA });
}

function doPost(e) {
  const candado = LockService.getScriptLock();
  candado.waitLock(30000); // si llegan dos envíos a la vez, uno espera al otro (nunca se pisan)
  try {
    const datos = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const hoja = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(HOJA);
    if (!hoja) return respuesta_({ ok: false, error: "No existe la pestaña " + HOJA });
    const inicio = columnaInicio_(hoja);
    asegurarDesplegable_(hoja, inicio);
    const colFecha = columnaFecha_(hoja, inicio);

    // Último "n" y teléfonos que ya están en la pestaña.
    const ultimaFila = hoja.getLastRow();
    let n = 0;
    const telefonos = {};
    if (ultimaFila >= 2) {
      hoja.getRange(2, inicio, ultimaFila - 1, COLUMNAS).getValues().forEach(function (fila) {
        const numero = numeroN_(fila[0]);
        if (numero > n) n = numero;
        const tel = soloDigitos_(fila[6]);
        if (tel) telefonos[tel + "|" + normalizar_(fila[1])] = true;
      });
    }

    const nuevas = [];
    const recibidos = [];
    const repetidos = [];
    (datos.filas || []).forEach(function (f) {
      recibidos.push(f.id);
      // Solo se salta si ese mismo teléfono ya está con ESE MISMO agente (reenvío). Si el CRM se lo
      // asignó a otro agente, se agrega igual en el bloque del agente que le toca (regla de Daniel).
      const reclutador = reclutadorExacto_(f.reclutador);
      const tel = soloDigitos_(f.telefono);
      const clave = tel + "|" + normalizar_(reclutador);
      if (tel && telefonos[clave]) { repetidos.push(f.id); return; }
      if (tel) telefonos[clave] = true;
      let info = f.informacion || "";
      if (!reclutador) info = [info, "Reclutador por revisar: " + (f.reclutador || "sin agente")].filter(Boolean).join(" · ");
      n += 1;
      nuevas.push([n, reclutador, f.nombre || "", f.edad || "", f.idioma || "", f.ciudad || "", f.telefono || "", info]);
    });

    const desde = Math.max(ultimaFila, 1) + 1;
    const faltan = desde + nuevas.length - 1 - hoja.getMaxRows();
    if (faltan > 0) hoja.insertRowsAfter(hoja.getMaxRows(), faltan); // la pestaña crece sola
    if (nuevas.length) {
      hoja.getRange(desde, inicio, nuevas.length, COLUMNAS).setValues(nuevas);
      hoja.getRange(desde, inicio, nuevas.length, 1).setNumberFormat("0"); // el "n" siempre como número
      // Día de hoy en Colombia, escrito como fecha real (aaaa-mm-dd se lee igual en cualquier idioma
      // de la hoja) y mostrado como mes/día/año: 12/11/2026.
      const hoy = Utilities.formatDate(new Date(), ZONA_HORARIA, "yyyy-MM-dd");
      const rangoFecha = hoja.getRange(desde, colFecha, nuevas.length, 1);
      rangoFecha.setValues(nuevas.map(function () { return [hoy]; }));
      rangoFecha.setNumberFormat(FORMATO_FECHA);
    }
    return respuesta_({ ok: true, agregados: nuevas.length, recibidos: recibidos, repetidos: repetidos, ultimoN: n });
  } catch (err) {
    return respuesta_({ ok: false, error: String(err && err.message || err) });
  } finally {
    candado.releaseLock();
  }
}
