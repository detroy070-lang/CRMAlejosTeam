// "Corregir el reparto del día": un mensaje que no entró al importar (JK, número de 16 dígitos, 21 dic)
// corrió la rueda un puesto. La corrección lo mete en su lugar y vuelve a repartir a los que siguen.
// También: un número raro (16 dígitos) ya no deja el mensaje afuera al importar.
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8')
const tramo = (a, b) => app.slice(app.indexOf(a), app.indexOf(b))
const N = new Function(
  'todayStr',
  tramo('// ===== Día de un contacto =====', '// ===== Fin numeración del día =====') +
  tramo('// Orden al copiar y al mandar a la hoja', 'function textoParaSheets') +
  tramo('// Un contacto nuevo de Importar', 'function ImportarContactosView') +
  '\nreturn { corregirRepartoDelDia, nuevoContactoImportado, numeracionDelDia, fechaLocal };')(() => '2026-12-21')
const T = new Function(
  tramo('// ===== Edad y país (lectura de datos) =====', '// ===== Fin edad y país =====') +
  tramo('// ===== Nombres (lectura de datos) =====', '// ===== Fin nombres =====') +
  tramo('const IDIOMAS_CONOCIDOS', '// ===== Edad y país (lectura de datos) =====') +
  tramo('// Extrae nombre, teléfono', 'function todayStr') +
  '\nreturn { analizarMensajesTelegram };')()

// 1) El mensaje real de JK (Мобільний con 16 dígitos) entra, con el número tal cual y marcado.
const msg = (nombre, tel, cab, ap = '`') => ['[12/21/2026 8:04 AM] Lucas Torres:', 'Forwarded from ApiX-Drive |Notifications|', cab, `Ім${ap}я : ${nombre}`, '', `Мобільний : ${tel}`].join('\n')
const texto = [
  msg('Samanta', '+37376083799', '🇺🇦Україна Sale/Ret🇪🇸', "'"),
  msg('JK', '+5521994378519333', '🇧🇷Бразилія Sale/Ret🇧🇷'),
  msg('El Kay', '+905488599158', '🇨🇾Кіпр Retention🇪🇸', "'"),
  msg('Cida', '+5521987947706', '🇧🇷Бразилія Sale/Ret🇧🇷'),
].join('\n')
const r = T.analizarMensajesTelegram(texto)
assert.deepStrictEqual(r.contactos.map((c) => c.nombre), ['Samanta', 'JK', 'El Kay', 'Cida'])
assert.deepStrictEqual(r.omitidos, [])
const jk = r.contactos[1]
assert.strictEqual(jk.telefono, '+5521994378519333')
assert.ok(/16 dígitos/.test(jk.revisar))
assert.ok(!r.contactos[0].revisar && !r.contactos[3].revisar)
console.log('OK 1: el número de 16 dígitos entra marcado para revisar')

// 2) El día del 21 dic: 183 contactos en una tanda, rueda desde Gregorio con los 6 presentes.
const orden = ['vini', 'emiliana', 'dickson', 'lucas', 'gregorio', 'manuela']
const asistencia = { vini: true, emiliana: true, dickson: true, lucas: true, gregorio: true, manuela: true }
const lote = new Date(2026, 11, 21, 8, 10).getTime()
const dia = N.fechaLocal(lote)
const hoy = Array.from({ length: 183 }, (_, i) => ({
  id: 'c' + lote + '_' + i, nombre: 'P' + (i + 1), telefono: '+5730000' + i, loteId: lote, tandaDia: 1, numeroDia: i + 1,
  fecha: dia, agenteId: orden[(4 + i) % 6], llamado: i === 40, comentarios: [],
}))
hoy[39].nombre = 'Cida'
hoy[36].nombre = 'Samanta'
const otroDia = { id: 'viejo', nombre: 'Ayer', loteId: lote - 86400000 * 3, numeroDia: 1, agenteId: 'vini', fecha: N.fechaLocal(lote - 86400000 * 3) }
const antes = [...hoy].reverse().concat([otroDia])
const copia = JSON.parse(JSON.stringify(antes))
const res = N.corregirRepartoDelDia(antes, dia, hoy[36].id, [{ nombre: 'JK', telefono: '+5521994378519333', pais: 'Brasil' }], orden, asistencia, N.nuevoContactoImportado)
assert.ok(res.ok, res.error)
assert.deepStrictEqual(antes, copia) // no toca la lista original
const porId = Object.fromEntries(res.lista.map((c) => [c.id, c]))
const nuevo = porId[res.nuevosIds[0]]
assert.strictEqual(nuevo.nombre, 'JK')
assert.strictEqual(nuevo.agenteId, 'manuela') // el turno que le tocaba entre Samanta y El Kay
assert.strictEqual(nuevo.numeroDia, 38)
assert.strictEqual(nuevo.loteId, lote)
assert.strictEqual(nuevo.sheetsPendiente, true) // la hoja lo recibe como cualquier contacto nuevo
assert.strictEqual(porId[hoy[39].id].agenteId, 'dickson') // Cida pasa a Dickson
assert.strictEqual(porId[hoy[39].id].numeroDia, 41)
assert.strictEqual(porId[hoy[4].id].agenteId, 'dickson') // los de antes de JK no cambian
assert.strictEqual(porId[hoy[36].id].agenteId, 'gregorio')
assert.strictEqual(res.cambios.length, 146) // de El Kay (#39) hasta el final
assert.ok(res.cambios.every((c) => orden[(orden.indexOf(c.de) + 1) % 6] === c.a)) // cada uno pasa al siguiente
assert.strictEqual(res.cambios.filter((c) => c.trabajado).length, 1)
assert.strictEqual(res.nuevoPuntero, orden.indexOf('dickson')) // el próximo contacto es para Dickson
assert.strictEqual(porId.viejo.agenteId, 'vini') // otros días no se tocan
assert.strictEqual(res.lista.length, antes.length + 1)
const nums = N.numeracionDelDia(res.lista, dia)
assert.deepStrictEqual(res.lista.filter((c) => c.loteId === lote).map((c) => nums.porId[c.id].numero).sort((a, b) => a - b), Array.from({ length: 184 }, (_, i) => i + 1))
console.log('OK 2: JK entra a Manuela en el #38, Cida queda #41 de Dickson, 146 cambian, sigue Dickson')

// 3) Con un ausente, la corrección también lo salta.
const sinLucas = { ...asistencia, lucas: false }
const pocos = [
  { id: 'a1', nombre: 'A', loteId: lote, numeroDia: 1, fecha: dia, agenteId: 'vini' },
  { id: 'a2', nombre: 'B', loteId: lote, numeroDia: 2, fecha: dia, agenteId: 'emiliana' },
  { id: 'a3', nombre: 'C', loteId: lote, numeroDia: 3, fecha: dia, agenteId: 'dickson' },
]
const r3 = N.corregirRepartoDelDia(pocos, dia, 'a1', [{ nombre: 'X', telefono: '1234567' }], orden, sinLucas, N.nuevoContactoImportado)
const p3 = Object.fromEntries(r3.lista.map((c) => [c.id, c.agenteId]))
assert.strictEqual(p3[r3.nuevosIds[0]], 'emiliana')
assert.strictEqual(p3.a2, 'dickson')
assert.strictEqual(p3.a3, 'gregorio') // Lucas ausente: se salta
assert.strictEqual(r3.nuevoPuntero, orden.indexOf('manuela'))
console.log('OK 3: los ausentes se saltan igual que al importar')

// 4) Sin contacto de referencia o sin nuevos: no hace nada.
assert.strictEqual(N.corregirRepartoDelDia(pocos, dia, 'nada', [{ nombre: 'X' }], orden, asistencia, N.nuevoContactoImportado).ok, false)
assert.strictEqual(N.corregirRepartoDelDia(pocos, dia, 'a1', [], orden, asistencia, N.nuevoContactoImportado).ok, false)
console.log('OK 4: sin datos no cambia nada')
