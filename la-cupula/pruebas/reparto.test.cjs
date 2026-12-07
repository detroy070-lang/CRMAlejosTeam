// Prueba del reparto de contactos (Importar): turnos entre los agentes presentes hoy.
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8')
const desde = app.indexOf('function ordenAsignacion(')
const hasta = app.indexOf('const IDIOMAS_CONOCIDOS')
const { ordenAsignacion, calcularSiguientesAsignaciones } = new Function(app.slice(desde, hasta) + '\nreturn { ordenAsignacion, calcularSiguientesAsignaciones };')()

const usuarios = [
  { id: 'alejo', nombre: 'Alejo', rol: 'lider' },
  { id: 'emiliana', nombre: 'Emiliana', rol: 'agente' },
  { id: 'dickson', nombre: 'Dickson', rol: 'agente' },
  { id: 'vini', nombre: 'Vini', rol: 'agente' },
  { id: 'lucas', nombre: 'Lucas', rol: 'agente' },
]
const orden = ordenAsignacion(usuarios)
assert.deepStrictEqual(orden, ['emiliana', 'dickson', 'vini', 'lucas'], 'el líder no recibe contactos')

// 1) Todos presentes: 8 contactos, 2 para cada uno, en turno.
const todos = { alejo: true, emiliana: true, dickson: true, vini: true, lucas: true }
let r = calcularSiguientesAsignaciones(8, 0, todos, orden)
assert.deepStrictEqual(r.asignaciones, ['emiliana', 'dickson', 'vini', 'lucas', 'emiliana', 'dickson', 'vini', 'lucas'])
console.log('OK 1: 8 contactos con 4 presentes →', r.asignaciones.join(', '))

// 2) El turno sigue donde quedó en el siguiente lote.
let a = calcularSiguientesAsignaciones(3, 0, todos, orden)
let b = calcularSiguientesAsignaciones(3, a.nuevoPuntero, todos, orden)
assert.deepStrictEqual([...a.asignaciones, ...b.asignaciones], ['emiliana', 'dickson', 'vini', 'lucas', 'emiliana', 'dickson'])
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
console.log('TODO OK')
