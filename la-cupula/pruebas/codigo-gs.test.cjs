// Prueba del script de Google Sheets (google-sheets/Codigo.gs) con una hoja de mentira.
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const fuente = fs.readFileSync(path.join(__dirname, '..', 'google-sheets', 'Codigo.gs'), 'utf8')

function crearHoja() {
  const celdas = [[' n     ', 'Reclutador', 'Nombre', 'Edad', 'Idioma', 'Cuidad', 'Numero telefono', 'Informacion']]
  const hoja = {
    celdas, validacion: null,
    filasMax: 4,
    getMaxRows: () => hoja.filasMax,
    insertRowsAfter: (_, n) => { hoja.filasMax += n },
    getLastRow: () => celdas.length,
    getRange: (fila, col, nf, nc) => ({
      getValues: () => celdas.slice(fila - 1, fila - 1 + nf).map((r) => r.slice(col - 1, col - 1 + nc)),
      setValues: (vals) => { vals.forEach((v, i) => { celdas[fila - 1 + i] = v.slice() }) },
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
const G = new Function('SpreadsheetApp', 'LockService', 'ContentService', fuente + '\nreturn { doPost, doGet };')(SpreadsheetApp, LockService, ContentService)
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

// 2) Siguiente envío sigue en 5; un teléfono repetido no se agrega; agente desconocido queda por revisar.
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
console.log('OK 2: sigue contando, no repite teléfonos y marca lo dudoso')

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

assert.strictEqual(G.doGet().ok, true)
console.log('TODO OK')
