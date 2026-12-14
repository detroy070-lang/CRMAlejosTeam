// Prueba del reparto de contactos (Importar): turnos entre los agentes presentes hoy.
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8')
const desde = app.indexOf('const ORDEN_REPARTO_PREFERIDO')
const hasta = app.indexOf('const IDIOMAS_CONOCIDOS')
const { ordenAsignacion, calcularSiguientesAsignaciones, punteroParaEmpezarCon, asistenciaParaReparto, activarRepartoNuevos } = new Function(app.slice(desde, hasta) + '\nreturn { ordenAsignacion, calcularSiguientesAsignaciones, punteroParaEmpezarCon, asistenciaParaReparto, activarRepartoNuevos };')()

const usuarios = [
  { id: 'alejo', nombre: 'Alejo', rol: 'lider' },
  { id: 'emiliana', nombre: 'Emiliana', rol: 'agente' },
  { id: 'dickson', nombre: 'Dickson', rol: 'agente' },
  { id: 'vini', nombre: 'Vini', rol: 'agente' },
  { id: 'lucas', nombre: 'Lucas', rol: 'agente' },
]
const orden = ordenAsignacion(usuarios)
assert.deepStrictEqual(orden, ['vini', 'emiliana', 'dickson', 'lucas'], 'orden real: Vini, Emiliana, Dickson, Lucas; el líder no recibe contactos')

// 0) Un agente nuevo va al final; los nombres se comparan sin tildes ni mayúsculas.
assert.deepStrictEqual(
  ordenAsignacion([{ id: 'nuevo', nombre: 'Pedro', rol: 'agente' }, { id: 'l', nombre: 'LUCAS', rol: 'agente' }, { id: 'e', nombre: 'Emíliana Ruiz', rol: 'agente' }]),
  ['e', 'l', 'nuevo'])
console.log('OK 0: orden real →', orden.join(', '))

// 1) Todos presentes: 8 contactos, 2 para cada uno, en turno.
const todos = { alejo: true, emiliana: true, dickson: true, vini: true, lucas: true }
let r = calcularSiguientesAsignaciones(8, 0, todos, orden)
assert.deepStrictEqual(r.asignaciones, ['vini', 'emiliana', 'dickson', 'lucas', 'vini', 'emiliana', 'dickson', 'lucas'])
console.log('OK 1: 8 contactos con 4 presentes →', r.asignaciones.join(', '))

// 2) El turno sigue donde quedó en el siguiente lote.
let a = calcularSiguientesAsignaciones(3, 0, todos, orden)
let b = calcularSiguientesAsignaciones(3, a.nuevoPuntero, todos, orden)
assert.deepStrictEqual([...a.asignaciones, ...b.asignaciones], ['vini', 'emiliana', 'dickson', 'lucas', 'vini', 'emiliana'])
console.log('OK 2: el siguiente lote sigue el turno →', b.asignaciones.join(', '))

// 3) Si alguien falta, se salta sin perder su lugar.
const sinVini = { ...todos, vini: false }
r = calcularSiguientesAsignaciones(6, 0, sinVini, orden)
assert.deepStrictEqual(r.asignaciones, ['emiliana', 'dickson', 'lucas', 'emiliana', 'dickson', 'lucas'])
console.log('OK 3: sin Vini →', r.asignaciones.join(', '))

// 4) Nadie presente o sin agentes: no reparte a nadie (no se cuelga).
assert.deepStrictEqual(calcularSiguientesAsignaciones(5, 0, {}, orden).asignaciones, [])
assert.deepStrictEqual(calcularSiguientesAsignaciones(5, 0, todos, []).asignaciones, [])
console.log('OK 4: sin presentes no asigna a nadie')

// 5) El líder elige a mano quién recibe primero; después sigue el orden normal.
let p = punteroParaEmpezarCon('dickson', orden)
r = calcularSiguientesAsignaciones(5, p, todos, orden)
assert.deepStrictEqual(r.asignaciones, ['dickson', 'lucas', 'vini', 'emiliana', 'dickson'])
console.log('OK 5: empezar con Dickson →', r.asignaciones.join(', '))

// 6) Elegido a mano + alguien ausente: el ausente se sigue saltando.
p = punteroParaEmpezarCon('lucas', orden)
r = calcularSiguientesAsignaciones(4, p, { ...todos, emiliana: false }, orden)
assert.deepStrictEqual(r.asignaciones, ['lucas', 'vini', 'dickson', 'lucas'])
console.log('OK 6: empezar con Lucas sin Emiliana →', r.asignaciones.join(', '))

// 7) Un id que no está en el orden (p. ej. el líder) no cambia nada.
assert.strictEqual(punteroParaEmpezarCon('alejo', orden), null)
console.log('OK 7: el líder no se puede elegir')

// 8) Gregorio (nuevo, 2026-12-11) va después de Lucas, aunque se haya creado antes que otros.
{
  const conGregorio = [{ id: 'gregorio', nombre: 'Gregorio', rol: 'agente' }, ...usuarios, { id: 'pedro', nombre: 'Pedro', rol: 'agente' }]
  const o = ordenAsignacion(conGregorio)
  assert.deepStrictEqual(o, ['vini', 'emiliana', 'dickson', 'lucas', 'gregorio', 'pedro'])
  const presentes = { ...todos, gregorio: true }
  // Un puntero guardado con 4 agentes (p. ej. 3 = Lucas) sigue apuntando a la misma persona.
  const g = calcularSiguientesAsignaciones(7, 3, presentes, o.slice(0, 5))
  assert.deepStrictEqual(g.asignaciones, ['lucas', 'gregorio', 'vini', 'emiliana', 'dickson', 'lucas', 'gregorio'])
  console.log('OK 8: Gregorio entra al reparto después de Lucas →', g.asignaciones.join(', '))
}

// 9) Manuela (nueva, 2026-12-11) va después de Gregorio, aunque se haya creado antes que otros.
{
  const conManuela = [{ id: 'manuela', nombre: 'Manuela', rol: 'agente' }, { id: 'gregorio', nombre: 'Gregorio', rol: 'agente' }, ...usuarios, { id: 'pedro', nombre: 'Pedro', rol: 'agente' }]
  const o = ordenAsignacion(conManuela)
  assert.deepStrictEqual(o, ['vini', 'emiliana', 'dickson', 'lucas', 'gregorio', 'manuela', 'pedro'])
  const presentes = { ...todos, gregorio: true, manuela: true }
  // Un puntero guardado con 5 agentes (p. ej. 4 = Gregorio) sigue apuntando a la misma persona.
  const m = calcularSiguientesAsignaciones(8, 4, presentes, o.slice(0, 6))
  assert.deepStrictEqual(m.asignaciones, ['gregorio', 'manuela', 'vini', 'emiliana', 'dickson', 'lucas', 'gregorio', 'manuela'])
  // Si Manuela no vino hoy (asistencia), se la salta y no recibe contactos.
  const sinManuela = calcularSiguientesAsignaciones(6, 4, { ...todos, gregorio: true, manuela: false }, o.slice(0, 6))
  assert.ok(!sinManuela.asignaciones.includes('manuela'))
  console.log('OK 9: Manuela entra al reparto después de Gregorio →', m.asignaciones.join(', '))
}
// 10) Reparto pausado (sinReparto): Gregorio y Manuela ven el CRM pero no reciben contactos,
//     aunque marquen asistencia, hasta que el líder lo active en Usuarios. Los demás no pierden su turno.
{
  const o = ['vini', 'emiliana', 'dickson', 'lucas', 'gregorio', 'manuela']
  const users = [...usuarios, { id: 'gregorio', nombre: 'Gregorio', rol: 'agente', sinReparto: true }, { id: 'manuela', nombre: 'Manuela', rol: 'agente', sinReparto: true }]
  const marcada = { ...todos, gregorio: true, manuela: true }
  const pausado = calcularSiguientesAsignaciones(6, 3, asistenciaParaReparto(marcada, users), o)
  assert.deepStrictEqual(pausado.asignaciones, ['lucas', 'vini', 'emiliana', 'dickson', 'lucas', 'vini'])
  assert.strictEqual(calcularSiguientesAsignaciones(1, 4, asistenciaParaReparto(marcada, users), o).asignaciones[0], 'vini')
  assert.strictEqual(marcada.gregorio, true, 'no toca la asistencia guardada')
  const activados = users.map((u) => ({ ...u, sinReparto: false }))
  const activo = calcularSiguientesAsignaciones(3, 3, asistenciaParaReparto(marcada, activados), o)
  assert.deepStrictEqual(activo.asignaciones, ['lucas', 'gregorio', 'manuela'])
  assert.strictEqual(asistenciaParaReparto(null, users), null)
  console.log('OK 10: con reparto pausado se salta a Gregorio y Manuela →', pausado.asignaciones.join(', '), '| activados →', activo.asignaciones.join(', '))
}
// 11) 2026-12-14: activación de Gregorio y Manuela. Se les quita la pausa y entran al reparto
//     completo después de Lucas; a nadie más se le toca la pausa, y los objetos sin cambio son los mismos.
{
  const o = ['vini', 'emiliana', 'dickson', 'lucas', 'gregorio', 'manuela']
  const users = [...usuarios, { id: 'gregorio', nombre: 'Gregorio', rol: 'agente', sinReparto: true }, { id: 'manuela', nombre: 'Manuela', rol: 'agente', sinReparto: true }, { id: 'pedro', nombre: 'Pedro', rol: 'agente', sinReparto: true }]
  const act = activarRepartoNuevos(users)
  assert.strictEqual(act.find((u) => u.id === 'gregorio').sinReparto, false)
  assert.strictEqual(act.find((u) => u.id === 'manuela').sinReparto, false)
  assert.strictEqual(act.find((u) => u.id === 'pedro').sinReparto, true, 'a otros pausados no se les toca')
  assert.strictEqual(act[0], users[0], 'sin cambios = mismo objeto (no se reescribe)')
  const marcada = { ...todos, gregorio: true, manuela: true }
  const r6 = calcularSiguientesAsignaciones(6, 0, asistenciaParaReparto(marcada, act), o)
  assert.deepStrictEqual(r6.asignaciones, ['vini', 'emiliana', 'dickson', 'lucas', 'gregorio', 'manuela'])
  assert.deepStrictEqual(activarRepartoNuevos(act).map((u) => u.sinReparto), act.map((u) => u.sinReparto))
  console.log('OK 11: Gregorio y Manuela activados →', r6.asignaciones.join(', '))
}
console.log('TODO OK')
