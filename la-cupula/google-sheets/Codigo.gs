// ===== CRM Alejo → Google Sheets (pegar en Extensiones → Apps Script de la hoja) =====
// Cada vez que el líder importa contactos en el CRM, el CRM manda las filas aquí y este script
// las agrega al final de la pestaña HOJA, en el orden que llegan (bloques Vinicius → Emiliana →
// Dickson → Lucas → Gregorio → Manuela), con el número "n" que sigue contando y el Reclutador escrito EXACTO como en
// el desplegable. Nunca repite un teléfono que ya está en la pestaña, así que reenviar es seguro.

const HOJA = "Alejandro";
// Nombres del desplegable "Reclutador", en el orden del reparto. El CRM manda el nombre del agente
// ("Vini", "Emiliana"...) y aquí se convierte al nombre exacto de esta lista.
const RECLUTADORES = ["Vinicius", "Emiliana", "Dickson", "Lucas", "Gregorio", "Manuela"];
// Columnas de la pestaña: A n · B Reclutador · C Nombre · D Edad · E Idioma · F Cuidad · G Numero telefono · H Informacion
const COLUMNAS = 8;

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
function asegurarDesplegable_(hoja) {
  const filas = Math.max(hoja.getMaxRows() - 1, 1);
  const regla = SpreadsheetApp.newDataValidation().requireValueInList(RECLUTADORES, true).setAllowInvalid(false).build();
  hoja.getRange(2, 2, filas, 1).setDataValidation(regla);
}

// Abrir el enlace en el navegador sirve para probar que el script está bien publicado.
function doGet() {
  const hoja = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(HOJA);
  return respuesta_({ ok: !!hoja, hoja: HOJA, reclutadores: RECLUTADORES, error: hoja ? undefined : "No existe la pestaña " + HOJA });
}

function doPost(e) {
  const candado = LockService.getScriptLock();
  candado.waitLock(30000); // si llegan dos envíos a la vez, uno espera al otro (nunca se pisan)
  try {
    const datos = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const hoja = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(HOJA);
    if (!hoja) return respuesta_({ ok: false, error: "No existe la pestaña " + HOJA });
    asegurarDesplegable_(hoja);

    // Último "n" y teléfonos que ya están en la pestaña.
    const ultimaFila = hoja.getLastRow();
    let n = 0;
    const telefonos = {};
    if (ultimaFila >= 2) {
      hoja.getRange(2, 1, ultimaFila - 1, COLUMNAS).getValues().forEach(function (fila) {
        const numero = Number(fila[0]);
        if (numero > n) n = numero;
        const tel = soloDigitos_(fila[6]);
        if (tel) telefonos[tel] = true;
      });
    }

    const nuevas = [];
    const recibidos = [];
    const repetidos = [];
    (datos.filas || []).forEach(function (f) {
      recibidos.push(f.id);
      const tel = soloDigitos_(f.telefono);
      if (tel && telefonos[tel]) { repetidos.push(f.id); return; }
      if (tel) telefonos[tel] = true;
      const reclutador = reclutadorExacto_(f.reclutador);
      let info = f.informacion || "";
      if (!reclutador) info = [info, "Reclutador por revisar: " + (f.reclutador || "sin agente")].filter(Boolean).join(" · ");
      n += 1;
      nuevas.push([n, reclutador, f.nombre || "", f.edad || "", f.idioma || "", f.ciudad || "", f.telefono || "", info]);
    });

    const desde = Math.max(ultimaFila, 1) + 1;
    const faltan = desde + nuevas.length - 1 - hoja.getMaxRows();
    if (faltan > 0) hoja.insertRowsAfter(hoja.getMaxRows(), faltan); // la pestaña crece sola
    if (nuevas.length) hoja.getRange(desde, 1, nuevas.length, COLUMNAS).setValues(nuevas);
    return respuesta_({ ok: true, agregados: nuevas.length, recibidos: recibidos, repetidos: repetidos, ultimoN: n });
  } catch (err) {
    return respuesta_({ ok: false, error: String(err && err.message || err) });
  } finally {
    candado.releaseLock();
  }
}
