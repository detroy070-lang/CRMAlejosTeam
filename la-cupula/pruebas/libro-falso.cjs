// Libro de Google Sheets de mentira + el script real (google-sheets/Codigo.gs), para las pruebas.
const fs = require('fs')
const path = require('path')
const fuente = fs.readFileSync(path.join(__dirname, '..', 'google-sheets', 'Codigo.gs'), 'utf8')
const TITULOS = ['Fecha de leads', 'n', 'Reclutador', 'Nombre', 'Edad', 'Idioma', 'Cuidad', 'Numero telefono', 'Informacion', 'Seguimiento', 'Próximo paso', 'Última actualización']
const PESTANAS = ['Alejandro', 'Vinicius', 'Emiliana', 'Dickson', 'Lucas', 'Gregorio', 'Manuela']
module.exports = function crearLibro(hoy = '2026-12-17') {
  const fallas = {}
  const crearHoja = (nombre) => {
    const celdas = [TITULOS.slice()]
    const hoja = {
      celdas, filasMax: 4, oculta: {},
      getName: () => nombre, getMaxRows: () => hoja.filasMax, insertRowsAfter: (_, n) => { hoja.filasMax += n },
      getLastRow: () => celdas.length, deleteRow: (fila) => { celdas.splice(fila - 1, 1) },
      hideColumns: (c) => { hoja.oculta[c] = true }, isColumnHiddenByUser: (c) => !!hoja.oculta[c],
      getRange: (fila, col, nf, nc) => ({
        getValues: () => celdas.slice(fila - 1, fila - 1 + (nf || 1)).map((r) => { const x = r.slice(col - 1, col - 1 + (nc || 1)); while (x.length < (nc || 1)) x.push(''); return x.map((v) => (v === undefined ? '' : v)) }),
        setValues: (vals) => {
          if (fallas[nombre] > 0) { fallas[nombre]--; throw new Error('Servicio de Sheets no disponible') }
          vals.forEach((v, i) => { const r = celdas[fila - 1 + i] || (celdas[fila - 1 + i] = []); while (r.length < col - 1) r.push(''); v.forEach((x, j) => { r[col - 1 + j] = x }) })
        },
        setNumberFormat: () => {},
      }),
    }
    return hoja
  }
  const libro = {}
  PESTANAS.forEach((n) => { libro[n] = crearHoja(n) })
  const cache = {}
  const G = new Function('SpreadsheetApp', 'LockService', 'ContentService', 'CacheService', 'Utilities', fuente + '\nreturn { doPost, doGet };')(
    { getActiveSpreadsheet: () => ({ getSheetByName: (n) => libro[n] || null }), flush: () => {} },
    { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ setMimeType() { return JSON.parse(t) } }) },
    { getScriptCache: () => ({ getAll: (c) => { const r = {}; c.forEach((k) => { if (k in cache) r[k] = cache[k] }); return r }, putAll: (v) => Object.assign(cache, v) }) },
    { formatDate: () => hoy },
  )
  const post = (cuerpo) => G.doPost({ postData: { contents: JSON.stringify(cuerpo) } })
  const filas = (p) => libro[p].celdas.slice(1)
  const total = () => PESTANAS.reduce((s, p) => s + filas(p).length, 0)
  return { libro, post, filas, total, fallas, PESTANAS }
}
