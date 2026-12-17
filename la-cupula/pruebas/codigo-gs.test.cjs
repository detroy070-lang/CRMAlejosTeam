// Prueba del script de Google Sheets (google-sheets/Codigo.gs) con un libro de mentira:
// pestaña Alejandro + una pestaña por agente, columnas A Fecha · B n · C Reclutador · ... · I Informacion ·
// J+ notas · Z id oculto de la Cúpula.
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const fuente = fs.readFileSync(path.join(__dirname, '..', 'google-sheets', 'Codigo.gs'), 'utf8')

const TITULOS = ['Fecha de leads', 'n', 'Reclutador', 'Nombre', 'Edad', 'Idioma', 'Cuidad', 'Numero telefono', 'Informacion', 'Seguimiento', 'Próximo paso', 'Última actualización']
const fallas = {} // nombre de pestaña → cuántas escrituras más fallan
function crearHoja(nombre) {
  const celdas = [TITULOS.slice()]
  const hoja = {
    celdas, filasMax: 4, oculta: {},
    getName: () => nombre,
    getMaxRows: () => hoja.filasMax,
    insertRowsAfter: (_, n) => { hoja.filasMax += n },
    getLastRow: () => celdas.length,
    deleteRow: (fila) => { celdas.splice(fila - 1, 1) },
    hideColumns: (c) => { hoja.oculta[c] = true },
    isColumnHiddenByUser: (c) => !!hoja.oculta[c],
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
const PESTANAS = ['Alejandro', 'Vinicius', 'Emiliana', 'Dickson', 'Lucas', 'Gregorio', 'Manuela']
const libro = {}
PESTANAS.forEach((n) => { libro[n] = crearHoja(n) })
const A = libro.Alejandro
let bloqueado = 0
const LockService = { getScriptLock: () => ({ waitLock: () => { bloqueado++ }, releaseLock: () => { bloqueado-- } }) }
const ContentService = { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ t, setMimeType() { return JSON.parse(t) } }) }
const cache = {}
const CacheService = { getScriptCache: () => ({
  getAll: (claves) => { const r = {}; claves.forEach((c) => { if (c in cache) r[c] = cache[c] }); return r },
  putAll: (valores, seg) => { assert.ok(seg > 0 && seg <= 21600); Object.assign(cache, valores) },
}) }
let HOY = '2026-12-17'
const Utilities = { formatDate: () => HOY }
const SpreadsheetApp = { getActiveSpreadsheet: () => ({ getSheetByName: (n) => libro[n] || null }), flush: () => {} }
const G = new Function('SpreadsheetApp', 'LockService', 'ContentService', 'CacheService', 'Utilities', fuente + '\nreturn { doPost, doGet };')(SpreadsheetApp, LockService, ContentService, CacheService, Utilities)
const post = (cuerpo) => G.doPost({ postData: { contents: JSON.stringify(cuerpo) } })
const resumen = (h) => h.celdas.slice(1).map((f) => [f[1], f[2], f[3]])
const ns = (h) => h.celdas.slice(1).map((f) => f[1])
const filasTotales = () => PESTANAS.reduce((s, p) => s + libro[p].celdas.length - 1, 0)
const AGENTES = ['Vini', 'Emiliana', 'Dickson', 'Lucas', 'Gregorio', 'Manuela']
let sec = 0
const tanda = (cant, prefijo) => Array.from({ length: cant }, (_, i) => ({ id: `${prefijo}_${i}`, reclutador: AGENTES[i % 6], nombre: `Persona ${i % 7}`, telefono: `+57300000${String(i % 7).padStart(4, '0')}` }))

// 1) Agrega en el orden en que llega (la rueda), n desde 1, en Alejandro y en la pestaña de cada agente,
//    con el id de la Cúpula en la columna Z (oculta).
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
assert.deepStrictEqual(A.celdas.slice(1).map((f) => f[25]), ['a', 'b', 'c'])
assert.deepStrictEqual(libro.Vinicius.celdas.slice(1).map((f) => f[25]), ['a', 'c'])
assert.ok(A.oculta[26] && libro.Vinicius.oculta[26], 'la columna Z queda oculta')
assert.strictEqual(bloqueado, 0)
console.log('OK 1: en orden de llegada, en Alejandro y en cada agente, con id oculto')

// 2) Repetidos de verdad (mismo teléfono y nombre, id nuevo) SIEMPRE entran.
r = post({ filas: [
  { id: 'a2', reclutador: 'Lucas', nombre: 'Ana', telefono: '+573001112233' },
  { id: 'a3', reclutador: 'Lucas', nombre: 'Ana', telefono: '+573001112233' },
] })
assert.strictEqual(r.agregados, 2)
assert.deepStrictEqual(r.repetidos, [])
assert.strictEqual(A.celdas.filter((f) => String(f[7]).endsWith('3001112233')).length, 3)
console.log('OK 2: un contacto repetido entra cada vez que llega')

// 3) Un reintento del MISMO envío (mismos ids) no duplica, y devuelve su n. Funciona aunque la
//    memoria del script se haya borrado, porque mira el id escrito en la hoja.
for (const c of Object.keys(cache)) delete cache[c]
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

// 5) Deshacer por id: borra esas filas en Alejandro Y en las pestañas de agente; lo demás queda igual.
//    Un id que ya no está (alguien borró la fila a mano) no es error.
r = post({ accion: 'borrar', filas: [{ id: 'c' }, { id: 'a3' }, { id: 'x' }, { id: 'no-existe' }] })
assert.strictEqual(r.ok, true)
assert.strictEqual(r.filas, 5) // c: Alejandro+Vinicius · a3: Alejandro+Lucas · x: Alejandro
assert.deepStrictEqual(r.porPestana.Alejandro, 3)
assert.deepStrictEqual(resumen(A), [[1, 'Vinicius', 'Ana'], [2, 'Emiliana', 'Beto'], [4, 'Lucas', 'Ana']])
assert.deepStrictEqual(resumen(libro.Vinicius), [[1, 'Vinicius', 'Ana']])
assert.deepStrictEqual(resumen(libro.Lucas), [[4, 'Lucas', 'Ana']])
assert.strictEqual(libro.Vinicius.celdas[1][9], 'nota de Ana en Vini')
console.log('OK 5: deshacer borra por id oculto en todas las pestañas, también en Alejandro')

// 6) Un reintento que llega tarde con un id ya deshecho no vuelve a escribir la fila.
r = post({ filas: [{ id: 'c', reclutador: 'Vini', nombre: 'Caro', telefono: '+573003334455' }] })
assert.strictEqual(r.ok, true)
assert.strictEqual(r.agregados, 0)
assert.deepStrictEqual(r.descartados, ['c'])
assert.strictEqual(A.celdas.length, 4)
console.log('OK 6: lo deshecho no vuelve por un reintento tardío')

// 7) Filas viejas (sin id, de antes de esta versión): se borran por n + teléfono; si el teléfono no
//    coincide, no se tocan.
A.celdas.push(['2026-12-16', 50, 'Gregorio', 'Lisandro', '', '', '', '+573009998877', ''])
libro.Gregorio.celdas.push(['2026-12-16', 50, 'Gregorio', 'Lisandro', '', '', '', '+573009998877', ''])
r = post({ accion: 'borrar', filas: [{ n: 50, telefono: '+573001111111' }] })
assert.strictEqual(r.filas, 0)
r = post({ accion: 'borrar', filas: [{ id: 'viejo1', n: 50, telefono: '3009998877' }] })
assert.strictEqual(r.filas, 2)
assert.deepStrictEqual(ns(A), [1, 2, 4])
console.log('OK 7: filas viejas sin id se borran por n y teléfono')

// 8) Después de deshacer, la numeración sigue desde el último n que quedó, sin huecos.
r = post({ filas: [{ id: 'm', reclutador: 'Manuela', nombre: 'Mari', telefono: '+573007778899' }] })
assert.deepStrictEqual(resumen(A).slice(-1), [[5, 'Manuela', 'Mari']])
assert.deepStrictEqual(resumen(libro.Manuela), [[5, 'Manuela', 'Mari']])
console.log('OK 8: después de deshacer sigue contando desde lo que quedó')

// 9) Todo o nada: la pestaña de un agente falla a mitad del envío. No queda NADA de ese envío (ni en
//    Alejandro ni en otras pestañas), la Cúpula recibe un error y, al reintentar, entra una sola vez.
const antes = filasTotales()
fallas.Lucas = 1
r = post({ filas: tanda(12, 'falla') })
assert.strictEqual(r.ok, false)
assert.ok(/No quedó nada a medias/.test(r.error))
assert.strictEqual(filasTotales(), antes, 'no quedaron filas a medias')
r = post({ filas: tanda(12, 'falla') })
assert.strictEqual(r.ok, true)
assert.strictEqual(r.agregados, 12)
r = post({ filas: tanda(12, 'falla') }) // la red repite el envío que sí funcionó
assert.strictEqual(r.agregados, 0)
assert.strictEqual(A.celdas.filter((f) => String(f[25]).startsWith('falla_')).length, 12)
assert.strictEqual(filasTotales(), antes + 24)
assert.deepStrictEqual(ns(A), [1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17])
assert.strictEqual(bloqueado, 0)
console.log('OK 9: si la hoja falla a mitad, no quedan copias; el reintento entra una sola vez')

// 10) Importar, deshacer y volver a importar: n continuo, sin huecos ni copias.
const nAntes = Math.max(...ns(A))
r = post({ filas: tanda(64, 'imp1') })
assert.strictEqual(r.ultimoN, nAntes + 64)
r = post({ accion: 'borrar', filas: tanda(64, 'imp1').map((f) => ({ id: f.id })) })
assert.strictEqual(r.filas, 128) // 64 en Alejandro + 64 en las pestañas de agente
assert.strictEqual(Math.max(...ns(A)), nAntes)
r = post({ filas: tanda(64, 'imp2') })
const nsA = ns(A)
assert.deepStrictEqual(nsA.slice(-64), Array.from({ length: 64 }, (_, i) => nAntes + 1 + i))
assert.strictEqual(new Set(nsA).size, nsA.length, 'ningún n repetido')
assert.strictEqual(A.celdas.filter((f) => String(f[25]).startsWith('imp1_')).length, 0)
console.log('OK 10: importar, deshacer y reimportar deja el n continuo, sin copias')

// 11) Reiniciar el día: cuenta y luego borra solo las filas de hoy, en todas las pestañas.
HOY = '2026-12-18'
post({ filas: tanda(6, 'manana') })
HOY = '2026-12-17'
r = post({ accion: 'contarDia', fecha: '2026-12-17' })
const deHoy = A.celdas.slice(1).filter((f) => f[0] === '2026-12-17').length
assert.strictEqual(r.porPestana.Alejandro, deHoy)
assert.strictEqual(r.filas, PESTANAS.reduce((s, p) => s + libro[p].celdas.slice(1).filter((f) => f[0] === '2026-12-17').length, 0))
assert.ok(r.filas > deHoy)
r = post({ accion: 'borrarDia', fecha: '2026-12-17' })
assert.strictEqual(r.ok, true)
assert.ok(PESTANAS.every((p) => libro[p].celdas.slice(1).every((f) => f[0] !== '2026-12-17')))
assert.strictEqual(A.celdas.length - 1, 6, 'lo del otro día queda')
console.log('OK 11: reiniciar el día borra solo lo de ese día')

const g = G.doGet()
assert.strictEqual(g.sabeBorrar, true)
assert.strictEqual(g.version, 3)
assert.strictEqual(bloqueado, 0)
console.log('TODO OK')
