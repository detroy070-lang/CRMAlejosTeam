// Prueba del script de Google Sheets (google-sheets/Codigo.gs) con un libro de mentira:
// pestaña Alejandro + una pestaña por agente, columnas A Fecha · B n · C Reclutador · ... · I Informacion · J+ notas.
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const fuente = fs.readFileSync(path.join(__dirname, '..', 'google-sheets', 'Codigo.gs'), 'utf8')

const TITULOS = ['Fecha de leads', 'n', 'Reclutador', 'Nombre', 'Edad', 'Idioma', 'Cuidad', 'Numero telefono', 'Informacion', 'Seguimiento', 'Próximo paso', 'Última actualización']
function crearHoja(nombre) {
  const celdas = [TITULOS.slice()]
  const hoja = {
    celdas, filasMax: 4,
    getName: () => nombre,
    getMaxRows: () => hoja.filasMax,
    insertRowsAfter: (_, n) => { hoja.filasMax += n },
    getLastRow: () => celdas.length,
    deleteRow: (fila) => { celdas.splice(fila - 1, 1) },
    getRange: (fila, col, nf, nc) => ({
      getValues: () => celdas.slice(fila - 1, fila - 1 + (nf || 1)).map((r) => { const x = r.slice(col - 1, col - 1 + (nc || 1)); while (x.length < (nc || 1)) x.push(''); return x }),
      setValues: (vals) => { vals.forEach((v, i) => { const r = celdas[fila - 1 + i] || (celdas[fila - 1 + i] = []); while (r.length < col - 1) r.push(''); v.forEach((x, j) => { r[col - 1 + j] = x }) }) },
      setNumberFormat: () => {},
    }),
  }
  return hoja
}
const libro = {}
;['Alejandro', 'Vinicius', 'Emiliana', 'Dickson', 'Lucas', 'Gregorio', 'Manuela'].forEach((n) => { libro[n] = crearHoja(n) })
const A = libro.Alejandro
const SpreadsheetApp = { getActiveSpreadsheet: () => ({ getSheetByName: (n) => libro[n] || null }) }
let bloqueado = 0
const LockService = { getScriptLock: () => ({ waitLock: () => { bloqueado++ }, releaseLock: () => { bloqueado-- } }) }
const ContentService = { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ t, setMimeType() { return JSON.parse(t) } }) }
const cache = {}
const CacheService = { getScriptCache: () => ({
  getAll: (claves) => { const r = {}; claves.forEach((c) => { if (c in cache) r[c] = cache[c] }); return r },
  putAll: (valores, seg) => { assert.ok(seg > 0 && seg <= 21600); Object.assign(cache, valores) },
}) }
const Utilities = { formatDate: () => '2026-12-17' }
const G = new Function('SpreadsheetApp', 'LockService', 'ContentService', 'CacheService', 'Utilities', fuente + '\nreturn { doPost, doGet };')(SpreadsheetApp, LockService, ContentService, CacheService, Utilities)
const post = (cuerpo) => G.doPost({ postData: { contents: JSON.stringify(cuerpo) } })
const resumen = (h) => h.celdas.slice(1).map((f) => [f[1], f[2], f[3]])

// 1) Agrega en el orden en que llega (la rueda), n desde 1, en Alejandro y en la pestaña de cada agente.
let r = post({ filas: [
  { id: 'a', reclutador: 'Vini', nombre: 'Ana', telefono: '+573001112233' },
  { id: 'b', reclutador: 'Emiliana', nombre: 'Beto', telefono: '+573002223344' },
  { id: 'c', reclutador: 'Vini', nombre: 'Caro', telefono: '+573003334455' },
] })
assert.strictEqual(r.ok, true)
assert.deepStrictEqual(resumen(A), [[1, 'Vinicius', 'Ana'], [2, 'Emiliana', 'Beto'], [3, 'Vinicius', 'Caro']])
assert.deepStrictEqual(resumen(libro.Vinicius), [[1, 'Vinicius', 'Ana'], [3, 'Vinicius', 'Caro']])
assert.deepStrictEqual(resumen(libro.Emiliana), [[2, 'Emiliana', 'Beto']])
assert.deepStrictEqual(r.numeros, { a: 1, b: 2, c: 3 })
assert.strictEqual(A.celdas[1][0], '2026-12-17')
assert.strictEqual(bloqueado, 0)
console.log('OK 1: en orden de llegada, en Alejandro y en la pestaña de cada agente')

// 2) Repetidos de verdad (mismo teléfono y nombre, id nuevo) SIEMPRE entran.
r = post({ filas: [
  { id: 'a2', reclutador: 'Lucas', nombre: 'Ana', telefono: '+573001112233' },
  { id: 'a3', reclutador: 'Lucas', nombre: 'Ana', telefono: '573001112233' },
] })
assert.strictEqual(r.agregados, 2)
assert.deepStrictEqual(r.repetidos, [])
assert.strictEqual(A.celdas.filter((f) => String(f[7]).replace(/\D/g, '').endsWith('3001112233')).length, 3)
assert.strictEqual(libro.Lucas.celdas.length - 1, 2)
console.log('OK 2: un contacto repetido entra cada vez que llega')

// 3) Un reintento del MISMO envío (mismos ids) no duplica, y devuelve su n.
r = post({ filas: [{ id: 'a2', reclutador: 'Lucas', nombre: 'Ana', telefono: '+573001112233' }] })
assert.strictEqual(r.agregados, 0)
assert.deepStrictEqual(r.repetidos, ['a2'])
assert.deepStrictEqual(r.numeros, { a2: 4 })
console.log('OK 3: reintentar el mismo envío es seguro')

// 4) Las notas (J en adelante) de otras filas no se tocan; agente desconocido queda por revisar.
A.celdas[1][9] = 'nota de Ana'
libro.Vinicius.celdas[1][9] = 'nota de Ana en Vini'
r = post({ filas: [{ id: 'x', reclutador: 'Alejo', nombre: 'Eva', telefono: '+573005556677' }] })
assert.ok(/Reclutador por revisar: Alejo/.test(A.celdas[6][8]))
assert.strictEqual(A.celdas[1][9], 'nota de Ana')
console.log('OK 4: no toca notas y marca lo dudoso')

// 5) Deshacer: borra por n (y teléfono) en Alejandro y en las pestañas de agente; lo demás queda igual.
r = post({ accion: 'borrar', filas: [{ n: 3, telefono: '+573003334455' }, { n: 5, telefono: '+573001112233' }, { n: 6, telefono: '' }] })
assert.strictEqual(r.ok, true)
assert.deepStrictEqual(r.borrados.sort(), [3, 5, 6])
assert.deepStrictEqual(resumen(A), [[1, 'Vinicius', 'Ana'], [2, 'Emiliana', 'Beto'], [4, 'Lucas', 'Ana']])
assert.deepStrictEqual(resumen(libro.Vinicius), [[1, 'Vinicius', 'Ana']])
assert.deepStrictEqual(resumen(libro.Lucas), [[4, 'Lucas', 'Ana']])
assert.strictEqual(libro.Vinicius.celdas[1][9], 'nota de Ana en Vini')
console.log('OK 5: deshacer borra solo esas filas en todas las pestañas')

// 6) Si el teléfono no coincide con el de esa fila, no se borra.
r = post({ accion: 'borrar', filas: [{ n: 1, telefono: '+573009999999' }] })
assert.deepStrictEqual(r.borrados, [])
assert.strictEqual(A.celdas.length, 4)
console.log('OK 6: no borra si el teléfono no coincide')

// 7) Después de deshacer, la numeración sigue desde el último n que quedó (como antes de importar).
r = post({ filas: [{ id: 'm', reclutador: 'Manuela', nombre: 'Mari', telefono: '+573007778899' }] })
assert.deepStrictEqual(resumen(A).slice(-1), [[5, 'Manuela', 'Mari']])
assert.deepStrictEqual(resumen(libro.Manuela), [[5, 'Manuela', 'Mari']])
console.log('OK 7: después de deshacer sigue contando desde lo que quedó')

assert.strictEqual(G.doGet().sabeBorrar, true)
assert.strictEqual(bloqueado, 0)
console.log('TODO OK')
