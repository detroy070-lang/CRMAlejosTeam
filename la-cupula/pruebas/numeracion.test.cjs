// Prueba del "libro" de Tráfico: cada día empieza en #1 para todo el equipo, cada importación es
// una tanda (página) y la siguiente importación sigue donde quedó la anterior.
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8')
const tramo = (a, b) => app.slice(app.indexOf(a), app.indexOf(b))
const codigo = tramo('// ===== Orden del reparto =====', '// ===== Fin orden del reparto =====') + tramo('// ===== Día de un contacto =====', '// ===== Fin numeración del día =====') +
  tramo('// Orden al copiar: primero la tanda', 'function textoParaSheets')
const N = new Function(codigo + '\nreturn { numeracionDelDia, numerosParaImportacion, fechaLocal };')()
const nombres = { a: 'Vini', b: 'Emiliana', c: 'Dickson' }
const nombreDe = (id) => nombres[id] || ''

// Hora local fija de un día cualquiera (mañana y tarde del mismo día).
const lote1 = new Date(2026, 11, 10, 9, 14).getTime()
const lote2 = new Date(2026, 11, 10, 11, 30).getTime()
const lote3 = new Date(2026, 11, 11, 8, 0).getTime()
const dia = N.fechaLocal(lote1)

// 1) Primera importación del día: 5 contactos → #1 a #5, en el mismo orden que Sheets
// (bloques Vini → Emiliana → Dickson → Lucas).
let candidatos = []
const borr1 = ['a', 'b', 'c', 'a', 'b'].map((agenteId) => ({ agenteId }))
const n1 = N.numerosParaImportacion(candidatos, borr1, lote1, nombreDe)
assert.deepStrictEqual(n1.map((x) => x.tandaDia), [1, 1, 1, 1, 1])
// Vini (a) → #1, #2, Emiliana (b) → #3, #4, Dickson (c) → #5
assert.deepStrictEqual(n1.map((x) => x.numeroDia), [1, 3, 5, 2, 4])
candidatos = borr1.map((b, i) => ({ id: 'x' + i, agenteId: b.agenteId, loteId: lote1, ...n1[i] }))
console.log('OK 1: primera tanda numerada #1–#5')

// 2) Segunda importación del mismo día sigue en #6 y es la tanda 2.
const borr2 = [{ agenteId: 'a' }, { agenteId: 'a' }, { agenteId: 'c' }]
const n2 = N.numerosParaImportacion(candidatos, borr2, lote2, nombreDe)
assert.deepStrictEqual(n2.map((x) => x.tandaDia), [2, 2, 2])
assert.deepStrictEqual(n2.map((x) => x.numeroDia), [6, 7, 8])
candidatos = [...borr2.map((b, i) => ({ id: 'y' + i, agenteId: b.agenteId, loteId: lote2, ...n2[i] })), ...candidatos]
const vista = N.numeracionDelDia(candidatos, dia, nombreDe)
assert.strictEqual(vista.ultimoNumero, 8)
assert.strictEqual(vista.porId.y2.numero, 8)
assert.strictEqual(vista.tandaDeLote[String(lote2)], 2)
console.log('OK 2: la siguiente importación empieza en #6 (tanda 2)')

// 3) Borrar (papelera) no mueve los números; el día siguiente empieza otra vez en #1.
candidatos = candidatos.map((c) => (c.id === 'x2' ? { ...c, eliminado: true } : c))
assert.strictEqual(N.numeracionDelDia(candidatos, dia, nombreDe).porId.y2.numero, 8)
const n3 = N.numerosParaImportacion(candidatos, [{ agenteId: 'b' }], lote3, nombreDe)
assert.deepStrictEqual(n3, [{ numeroDia: 1, tandaDia: 1 }])
console.log('OK 3: los números no se mueven y cada día empieza en #1')

// 4) Contactos viejos sin número guardado se numeran en orden de llegada; agregados a mano no cuentan.
const viejos = [
  { id: 'v1', agenteId: 'a', loteId: lote2 },
  { id: 'v2', agenteId: 'a', loteId: lote1 },
  { id: 'v3', agenteId: 'b', loteId: lote1 },
  { id: 'm1', agenteId: 'a', loteId: lote1, agregadoManual: true },
]
const nv = N.numeracionDelDia(viejos, dia, nombreDe)
assert.strictEqual(nv.porId.v2.numero, 1)
assert.strictEqual(nv.porId.v3.numero, 2)
assert.strictEqual(nv.porId.v1.numero, 3)
assert.strictEqual(nv.porId.v1.tanda, 2)
assert.strictEqual(nv.porId.m1, undefined)
console.log('OK 4: contactos viejos numerados y agregados a mano fuera del libro')
