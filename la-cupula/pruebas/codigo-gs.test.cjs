// Prueba del script de Google Sheets (google-sheets/Codigo.gs) con una hoja de mentira.
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const fuente = fs.readFileSync(path.join(__dirname, '..', 'google-sheets', 'Codigo.gs'), 'utf8')

function crearHoja() {
  const celdas = [[' n     ', 'Reclutador', 'Nombre', 'Edad', 'Idioma', 'Cuidad', 'Numero telefono', 'Informacion']]
  const hoja = {
    celdas, validacion: null,
    filasMax: 4, colsMax: 8,
    getMaxRows: () => hoja.filasMax,
    getMaxColumns: () => hoja.colsMax,
    insertRowsAfter: (_, n) => { hoja.filasMax += n },
    insertColumnsAfter: (_, n) => { hoja.colsMax += n },
    getLastRow: () => celdas.length,
    getLastColumn: () => Math.max(...celdas.map((r) => r.length)),
    getRange: (fila, col, nf, nc) => ({
      getValues: () => celdas.slice(fila - 1, fila - 1 + (nf || 1)).map((r) => { const x = r.slice(col - 1, col - 1 + (nc || 1)); while (x.length < (nc || 1)) x.push(''); return x }),
      // Escribe solo las columnas pedidas (no borra las demás de la fila).
      setValues: (vals) => { vals.forEach((v, i) => { const r = celdas[fila - 1 + i] || (celdas[fila - 1 + i] = []); while (r.length < col - 1) r.push(''); v.forEach((x, j) => { r[col - 1 + j] = x }) }) },
      setValue: (v) => { const r = celdas[fila - 1]; while (r.length < col - 1) r.push(''); r[col - 1] = v },
      setNumberFormat: () => {},
      setDataValidation: (regla) => { hoja.validacion = { fila, col, nf, nc, regla } },
    }),
  }
  return hoja
}
const hoja = crearHoja()
const SpreadsheetApp = {
  getActiveSpreadsheet: () => ({ getSheetByName: (n) => (n === 'Alejandro' ? hoja : null) }),
  newDataValidation: () => { const r = {}; const b = { requireValueInList: (l, d) => { r.lista = l; return b }, setAllowInvalid: (a) => { r.permitir = a; return b }, build: () => r }; return b },
}
let bloqueado = 0
const LockService = { getScriptLock: () => ({ waitLock: () => { bloqueado++ }, releaseLock: () => { bloqueado-- } }) }
const ContentService = { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ t, setMimeType() { return JSON.parse(t) } }) }
const cache = {}
const CacheService = { getScriptCache: () => ({
  getAll: (claves) => { const r = {}; claves.forEach((c) => { if (c in cache) r[c] = cache[c] }); return r },
  putAll: (valores, seg) => { assert.ok(seg > 0 && seg <= 21600); Object.assign(cache, valores) },
}) }
const Utilities = { formatDate: () => '2026-12-15' }
const G = new Function('SpreadsheetApp', 'LockService', 'ContentService', 'CacheService', 'Utilities', fuente + '\nreturn { doPost, doGet };')(SpreadsheetApp, LockService, ContentService, CacheService, Utilities)
const post = (filas) => G.doPost({ postData: { contents: JSON.stringify({ filas }) } })

// 1) Agrega en orden, n desde 1, Reclutador exacto del desplegable.
let r = post([
  { id: 'a', reclutador: 'Vini', nombre: 'Ana', edad: '25', idioma: 'Español', ciudad: 'Cali', telefono: '+57 300 111 2233', informacion: '' },
  { id: 'b', reclutador: 'Emiliana', nombre: 'Beto', telefono: '+573002223344' },
  { id: 'c', reclutador: 'dickson', nombre: 'Caro', telefono: '+573003334455' },
  { id: 'd', reclutador: 'Lucas', nombre: 'Dani', telefono: '+573004445566' },
])
assert.strictEqual(r.ok, true)
assert.strictEqual(r.agregados, 4)
assert.deepStrictEqual(hoja.celdas.slice(1).map((f) => [f[0], f[1], f[2]]), [[1, 'Vinicius', 'Ana'], [2, 'Emiliana', 'Beto'], [3, 'Dickson', 'Caro'], [4, 'Lucas', 'Dani']])
assert.deepStrictEqual(hoja.validacion.regla.lista, ['Vinicius', 'Emiliana', 'Dickson', 'Lucas', 'Gregorio', 'Manuela'])
assert.strictEqual(hoja.validacion.regla.permitir, false)
assert.strictEqual(hoja.validacion.col, 2)
assert.strictEqual(bloqueado, 0)
console.log('OK 1: filas en orden, n desde 1 y nombres exactos del desplegable')

// 2) Siguiente envío sigue en 5; un reintento del MISMO envío (id 'a') no se repite; agente desconocido queda por revisar.
r = post([
  { id: 'a', reclutador: 'Vini', nombre: 'Ana', telefono: '573001112233' },
  { id: 'e', reclutador: 'Alejo', nombre: 'Eva', telefono: '+573005556677' },
])
assert.deepStrictEqual(r.repetidos, ['a'])
assert.deepStrictEqual(r.recibidos, ['a', 'e'])
assert.strictEqual(r.ultimoN, 5)
const eva = hoja.celdas[5]
assert.strictEqual(eva[0], 5)
assert.strictEqual(eva[1], '')
assert.ok(/Reclutador por revisar: Alejo/.test(eva[7]))
assert.ok(hoja.filasMax >= hoja.celdas.length)
console.log('OK 2: sigue contando, no repite un reintento y marca lo dudoso')

// 3) Gregorio (nuevo, 2026-12-11) entra con su nombre exacto y sigue la numeración.
r = post([{ id: 'g', reclutador: 'gregorio', nombre: 'Gabo', telefono: '+573006667788' }])
assert.strictEqual(r.agregados, 1)
assert.deepStrictEqual([hoja.celdas[6][0], hoja.celdas[6][1], hoja.celdas[6][2]], [6, 'Gregorio', 'Gabo'])
console.log('OK 3: Gregorio queda en el desplegable y con su nombre exacto')

// 4) Manuela (nueva, 2026-12-11) entra con su nombre exacto, después de Gregorio.
r = post([{ id: 'm', reclutador: 'manuela', nombre: 'Mari', telefono: '+573007778899' }])
assert.strictEqual(r.agregados, 1)
assert.deepStrictEqual([hoja.celdas[7][0], hoja.celdas[7][1], hoja.celdas[7][2]], [7, 'Manuela', 'Mari'])
console.log('OK 4: Manuela queda en el desplegable y con su nombre exacto')

// 5) Daniel, 2026-12-15 (caso Karely): el mismo contacto que llega otra vez al CRM (id nuevo, mismo
// teléfono, mismo agente) SÍ se agrega otra vez. 2 o 3 llegadas = 2 o 3 filas.
r = post([{ id: 'b2', reclutador: 'Emiliana', nombre: 'Beto', telefono: '+573002223344' }])
assert.strictEqual(r.agregados, 1)
assert.deepStrictEqual(r.repetidos, [])
r = post([
  { id: 'b3', reclutador: 'Emiliana', nombre: 'Beto', telefono: '+57 300 222 3344' },
  { id: 'a2', reclutador: 'Lucas', nombre: 'Ana', telefono: '+573001112233' },
])
assert.strictEqual(r.agregados, 2)
const betos = hoja.celdas.filter((f) => String(f[6]).replace(/\D/g, '').endsWith('3002223344'))
assert.strictEqual(betos.length, 3)
assert.deepStrictEqual(hoja.celdas.slice(-3).map((f) => [f[0], f[1], f[2]]), [[8, 'Emiliana', 'Beto'], [9, 'Emiliana', 'Beto'], [10, 'Lucas', 'Ana']])
console.log('OK 5: un contacto que llega 2 o 3 veces queda 2 o 3 veces en la hoja')

// 6) Pero si el CRM reintenta esos mismos envíos (mismos ids), no se duplican.
r = post([{ id: 'b2', reclutador: 'Emiliana', nombre: 'Beto', telefono: '+573002223344' }, { id: 'b3', reclutador: 'Emiliana', nombre: 'Beto', telefono: '+573002223344' }])
assert.strictEqual(r.agregados, 0)
assert.deepStrictEqual(r.repetidos, ['b2', 'b3'])
assert.deepStrictEqual(r.recibidos, ['b2', 'b3'])
// Y el mismo id dos veces dentro de un mismo envío entra una sola vez.
r = post([{ id: 'z', reclutador: 'Dickson', nombre: 'Zoe', telefono: '+573009990000' }, { id: 'z', reclutador: 'Dickson', nombre: 'Zoe', telefono: '+573009990000' }])
assert.strictEqual(r.agregados, 1)
assert.deepStrictEqual(r.repetidos, ['z'])
console.log('OK 6: reintentar el mismo envío sigue siendo seguro')

// 7) La columna "Fecha de envío" se crea una vez y cada fila nueva lleva la fecha.
const titulos = hoja.celdas[0]
const colFecha = titulos.indexOf('Fecha de envío')
assert.ok(colFecha >= 8)
assert.strictEqual(titulos.filter((t) => t === 'Fecha de envío').length, 1)
assert.ok(hoja.celdas.slice(1).every((f) => f[colFecha] === '2026-12-15'))
console.log('OK 7: fecha de envío en cada fila')

assert.strictEqual(G.doGet().ok, true)
console.log('TODO OK')
