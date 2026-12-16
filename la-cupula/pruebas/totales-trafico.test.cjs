// Prueba de los totales de Tráfico que ve el líder: total de personas y, por agente, cuántas por día.
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8')
const tramo = (a, b) => app.slice(app.indexOf(a), app.indexOf(b))
const codigo = tramo('// ===== Totales de Tráfico (lógica) =====', '// ===== Fin Totales de Tráfico (lógica) =====')
const dia = tramo('// ===== Día de un contacto =====', '// ===== Fin día de un contacto =====')
const T = new Function(dia + codigo + '\nreturn { totalesTrafico, totalesPorAgente, diaDeContacto, fechaLocal, resumenDelDia };')()

const candidatos = [
  { id: '1', agenteId: 'vini', fecha: '2026-12-08' },
  { id: '2', agenteId: 'vini', fecha: '2026-12-08', desechado: true },
  { id: '3', agenteId: 'vini', fecha: '2026-12-09' },
  { id: '4', agenteId: 'vini', fecha: '2026-12-07', eliminado: true },
  { id: '5', agenteId: 'emiliana', fecha: '2026-12-09' },
  { id: '6', agenteId: 'dickson', fecha: '2026-12-05' },
  { id: '7', agenteId: 'vini' },
]
const copia = JSON.stringify(candidatos)

// 1) Total: todos los que están en Tráfico, sin los de la papelera (los desechados sí cuentan).
const todo = T.totalesTrafico(candidatos, null)
assert.strictEqual(todo.total, 6)
assert.strictEqual(todo.desechados, 1)
console.log('OK 1: total de personas en Tráfico')

// 2) Por agente y por día: más reciente primero, sin mezclar agentes.
const vini = T.totalesTrafico(candidatos, 'vini')
assert.strictEqual(vini.total, 4)
assert.deepStrictEqual(vini.porDia, [
  { fecha: '2026-12-09', cantidad: 1 },
  { fecha: '2026-12-08', cantidad: 2 },
  { fecha: 'sin fecha', cantidad: 1 },
])
assert.deepStrictEqual(T.totalesTrafico(candidatos, 'emiliana').porDia, [{ fecha: '2026-12-09', cantidad: 1 }])
assert.strictEqual(T.totalesTrafico(candidatos, 'lucas').total, 0)
assert.deepStrictEqual(T.totalesTrafico(candidatos, 'lucas').porDia, [])
console.log('OK 2: por agente, por día')

// 3) Resumen por agente para la vista "Todos los agentes".
const agentes = [{ id: 'vini', nombre: 'Vini' }, { id: 'emiliana', nombre: 'Emiliana' }, { id: 'lucas', nombre: 'Lucas' }]
assert.deepStrictEqual(T.totalesPorAgente(candidatos, agentes).map((a) => a.total), [4, 1, 0])
assert.strictEqual(T.totalesTrafico(null, null).total, 0)
console.log('OK 3: totales por agente')

// 4) Solo lee: no cambia la lista.
assert.strictEqual(JSON.stringify(candidatos), copia)

// 5) Solo el líder ve el bloque de totales.
assert.ok(/\{esLider && \(\(\) => \{\s*\/\/ Solo el líder ve estos totales/.test(app))
console.log('TODO OK')

// Día real de la tanda: lo enviado de noche (hora local) cuenta en ese día, no en el siguiente,
// aunque la fecha guardada (día de Londres) diga otra cosa.
{
  const nocheDel9 = new Date(2026, 11, 9, 21, 30).getTime()
  assert.strictEqual(T.diaDeContacto({ fecha: '2026-12-10', loteId: nocheDel9 }), '2026-12-09')
  assert.strictEqual(T.diaDeContacto({ fecha: '2026-12-08' }), '2026-12-08')
  assert.strictEqual(T.fechaLocal(new Date(2026, 0, 5, 23, 59)), '2026-01-05')
  console.log('OK: día real de la tanda')
}

{
  const r = T.resumenDelDia(candidatos, '2026-12-08', null)
  assert.deepStrictEqual(r, { llegaron: 2, enPapelera: 0, desechados: 1, visibles: 1 })
  assert.strictEqual(T.totalesTrafico(candidatos, 'vini').enPapelera, 1)
  assert.deepStrictEqual(T.resumenDelDia(candidatos, '2026-12-07', 'vini'), { llegaron: 1, enPapelera: 1, desechados: 0, visibles: 0 })
  console.log('OK: resumen del día con desechados y papelera')
}
