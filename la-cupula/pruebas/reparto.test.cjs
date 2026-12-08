// Prueba del reparto de contactos (Importar): turnos entre los agentes presentes hoy.
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8')
const desde = app.indexOf('function ordenAsignacion(')
const hasta = app.indexOf('const IDIOMAS_CONOCIDOS')
const { ordenAsignacion, calcularSiguientesAsignaciones, punteroParaEmpezarCon } = new Function(app.slice(desde, hasta) + '\nreturn { ordenAsignacion, calcularSiguientesAsignaciones, punteroParaEmpezarCon };')()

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

// 5) El líder elige a mano quién recibe primero; después sigue el orden normal.
let p = punteroParaEmpezarCon('vini', orden)
r = calcularSiguientesAsignaciones(5, p, todos, orden)
assert.deepStrictEqual(r.asignaciones, ['vini', 'lucas', 'emiliana', 'dickson', 'vini'])
console.log('OK 5: empezar con Vini →', r.asignaciones.join(', '))

// 6) Elegido a mano + alguien ausente: el ausente se sigue saltando.
p = punteroParaEmpezarCon('lucas', orden)
r = calcularSiguientesAsignaciones(4, p, { ...todos, emiliana: false }, orden)
assert.deepStrictEqual(r.asignaciones, ['lucas', 'dickson', 'vini', 'lucas'])
console.log('OK 6: empezar con Lucas sin Emiliana →', r.asignaciones.join(', '))

// 7) Un id que no está en el orden (p. ej. el líder) no cambia nada.
assert.strictEqual(punteroParaEmpezarCon('alejo', orden), null)
console.log('OK 7: el líder no se puede elegir')
console.log('TODO OK')
