// Baja de un agente (28 dic: Emiliana): sale del equipo y del reparto, y sus contactos de ese día se
// reparten entre los demás como una tanda nueva. Los de días anteriores no se tocan.
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8')
const tramo = (a, b) => { assert.ok(app.includes(a) && app.includes(b), a); return app.slice(app.indexOf(a), app.indexOf(b)) }
const { bajaDeAgente, ordenAsignacion, calcularSiguientesAsignaciones } = new Function(
  'todayStr',
  tramo('const ORDEN_REPARTO_PREFERIDO', 'const IDIOMAS_CONOCIDOS') +
  tramo('// ===== Día de un contacto =====', '// ===== Fin numeración del día =====') +
  tramo('// Orden al copiar y al mandar a la hoja', 'function textoParaSheets') +
  tramo('// ===== Baja de un agente =====', '// ===== Fin baja de un agente =====') +
  '\nreturn { bajaDeAgente, ordenAsignacion, calcularSiguientesAsignaciones };')(() => '2026-12-28')

const usuarios = [{ id: 'jefe', nombre: 'Alejo', rol: 'lider' }, ...['Vini', 'Emiliana', 'Dickson', 'Lucas', 'Gregorio', 'Manuela'].map((n) => ({ id: n.toLowerCase() + '_x1', nombre: n, rol: 'agente' }))]
const orden = ordenAsignacion(usuarios)
const dia = '2026-12-28'
const todos = Object.fromEntries(orden.map((id) => [id, true]))
const lote = new Date(2026, 11, 28, 8, 5).getTime()
const ayer = new Date(2026, 11, 24, 8, 5).getTime()
// Como el 28 de diciembre: 314 contactos, el primero para Emiliana y el último para Dickson.
const deHoy = Array.from({ length: 314 }, (_, i) => ({ id: `c${lote}_${i}`, nombre: 'P' + i, telefono: '+57' + (3000000000 + i), loteId: lote, numeroDia: i + 1, tandaDia: 1, fecha: dia, agenteId: orden[(1 + i) % 6], comentarios: [], llamado: false }))
const viejos = Array.from({ length: 12 }, (_, i) => ({ id: `c${ayer}_${i}`, nombre: 'V' + i, loteId: ayer, numeroDia: i + 1, fecha: '2026-12-24', agenteId: orden[i % 6], comentarios: [], llamado: true }))
const lista = [...deHoy].reverse().concat(viejos)
const base = { usuarios, candidatos: lista, tareas: [], puntero: 3, asistencia: { [dia]: todos }, historial: [{ ids: ['a'], punteroAntes: 1, ts: 1 }, { ids: ['b'], punteroAntes: 5, ts: 2 }], nombre: 'Emiliana', dia, ahora: 1 }
const copia = JSON.stringify(base)

const r = bajaDeAgente(base)
assert.ok(r.ok, r.error)
assert.strictEqual(JSON.stringify(base), copia, 'no cambia lo que recibe')
assert.strictEqual(r.contactos.length, 53)
assert.deepStrictEqual(r.resumen.porAgente, { Lucas: 11, Gregorio: 11, Manuela: 11, Vini: 10, Dickson: 10 })
assert.deepStrictEqual(r.contactos.slice(0, 6).map((c) => c.agenteId), ['lucas_x1', 'gregorio_x1', 'manuela_x1', 'vini_x1', 'dickson_x1', 'lucas_x1'])
assert.deepStrictEqual(r.contactos.map((c) => c.numeroDia), r.contactos.map((_, i) => 1 + i * 6), 'en el orden en que llegaron')
assert.strictEqual(r.resumen.sigue, 'Vini')
assert.strictEqual(r.resumen.anteriores, 2)
// Nadie se pierde ni se repite, y nada de otro agente ni de otro día cambia.
const m = new Map(r.contactos.map((c) => [c.id, c]))
const despues = lista.map((c) => m.get(c.id) || c)
assert.strictEqual(new Set(despues.map((c) => c.id)).size, lista.length)
assert.strictEqual(despues.filter((c) => c.agenteId === 'emiliana_x1').length, 2)
assert.ok(r.contactos.every((c) => lista.find((x) => x.id === c.id).agenteId === 'emiliana_x1'))
assert.ok(r.contactos.every((c) => c.telefono === lista.find((x) => x.id === c.id).telefono && c.loteId === lote))
console.log('OK 1: 53 contactos → Lucas 11, Gregorio 11, Manuela 11, Vini 10, Dickson 10; sigue Vini')

// Lo que se importe después ya no le llega.
const despuesUsuarios = usuarios.map((u) => (u.id === r.usuario.id ? r.usuario : u))
const orden2 = ordenAsignacion(despuesUsuarios)
assert.deepStrictEqual(orden2, ['vini_x1', 'dickson_x1', 'lucas_x1', 'gregorio_x1', 'manuela_x1'])
const sig = calcularSiguientesAsignaciones(12, r.puntero, todos, orden2)
assert.ok(!sig.asignaciones.includes('emiliana_x1'))
assert.deepStrictEqual(sig.asignaciones.slice(0, 6), ['vini_x1', 'dickson_x1', 'lucas_x1', 'gregorio_x1', 'manuela_x1', 'vini_x1'])
console.log('OK 2: un envío nuevo reparte entre los otros cinco')

// Los punteros guardados para "Deshacer" siguen señalando a la misma persona (o a la siguiente).
assert.deepStrictEqual(r.historial.map((h) => orden2[h.punteroAntes]), ['dickson_x1', 'manuela_x1'])

// Marcas: los trabajados quedan como nuevos; quien dijo que no conserva todo. Ausentes no reciben.
const e = deHoy.filter((c) => c.agenteId === 'emiliana_x1')
const conMarcas = lista.map((c) => (c.id === e[0].id ? { ...c, llamado: true, intento1: true } : c.id === e[1].id ? { ...c, llamado: true, noInteresado: true } : c))
const r2 = bajaDeAgente({ ...base, candidatos: conMarcas, asistencia: { [dia]: { ...todos, gregorio_x1: false } } })
assert.strictEqual(r2.resumen.trabajados, 2)
assert.strictEqual(r2.contactos[0].llamado, false)
assert.ok(r2.contactos[1].llamado && r2.contactos[1].noInteresado)
assert.ok(r2.antes[0].llamado, 'la copia guarda cómo estaba')
assert.ok(!r2.resumen.porAgente.Gregorio)
assert.strictEqual(r2.contactos.length, 53)
// Si le tocaba a ella el siguiente, le toca a Dickson. Si no está, no se hace nada.
assert.strictEqual(bajaDeAgente({ ...base, puntero: 1 }).contactos[0].agenteId, 'dickson_x1')
assert.strictEqual(bajaDeAgente({ ...base, nombre: 'Nadie' }).ok, false)
console.log('OK 3: marcas, copia, ausentes, puntero y Deshacer')
