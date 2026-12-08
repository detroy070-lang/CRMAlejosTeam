// Prueba del seguimiento del proceso: alerta de exclusividad (día 5-7) y contratación efectiva (+2 días).
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8')
const desde = app.indexOf('const DIA_MS')
const hasta = app.indexOf('// ===== Fin seguimiento del proceso (lógica) =====')
const E = new Function(app.slice(desde, hasta) + '\nreturn { alertaExclusividad, inicioYaLlego, contratacionEfectiva, proximaFechaCandidato, DIA_MS };')()
const ahora = Date.UTC(2026, 11, 8, 15, 0)
const hace = (d) => ahora - d * E.DIA_MS - 1000

// 1) Exclusividad por días desde el envío a entrevista.
const env = (d) => ({ enviadoEntrevista: true, entrevistaAprobada: false, fechaEnvioEntrevista: hace(d) })
assert.strictEqual(E.alertaExclusividad(env(2), ahora).nivel, 'ok')
assert.strictEqual(E.alertaExclusividad(env(2), ahora).texto, 'En tiempo: día 2 de 7')
assert.strictEqual(E.alertaExclusividad(env(5), ahora).nivel, 'atencion')
assert.strictEqual(E.alertaExclusividad(env(6), ahora).nivel, 'urgente')
assert.strictEqual(E.alertaExclusividad(env(7), ahora).nivel, 'vencido')
assert.strictEqual(E.alertaExclusividad(env(12), ahora).nivel, 'vencido')
console.log('OK 1: día 5 atención, día 6 re-postular, día 7+ vencido')

// 2) No aplica si la entrevista ya se aprobó, si no se envió o si no hay fecha (candidatos viejos).
assert.strictEqual(E.alertaExclusividad({ ...env(9), entrevistaAprobada: true }, ahora), null)
assert.strictEqual(E.alertaExclusividad({ enviadoEntrevista: false }, ahora), null)
assert.strictEqual(E.alertaExclusividad({ enviadoEntrevista: true }, ahora), null)
assert.strictEqual(E.alertaExclusividad(null, ahora), null)
console.log('OK 2: sin alerta cuando no aplica')

// 3) Fecha de inicio (texto de datetime-local o número).
assert.strictEqual(E.inicioYaLlego({ fechaInicio: '2026-12-01T09:00' }, ahora), true)
assert.strictEqual(E.inicioYaLlego({ fechaInicio: '2027-01-01T09:00' }, ahora), false)
assert.strictEqual(E.inicioYaLlego({ fechaInicio: null }, ahora), false)
console.log('OK 3: fecha de inicio')

// 4) Contratación efectiva: 2 días o más y no marcado "no fue"; sin marcar cuenta como antes.
assert.strictEqual(E.contratacionEfectiva({ fechaInicio: 'x' }, 2), true)
assert.strictEqual(E.contratacionEfectiva({ fechaInicio: 'x', sePresento: true }, 1), false)
assert.strictEqual(E.contratacionEfectiva({ fechaInicio: 'x', sePresento: false }, 30), false)
assert.strictEqual(E.contratacionEfectiva({ fechaInicio: null }, 30), false)
console.log('OK 4: contratación efectiva')
// 5) Próxima fecha (vista corta de Candidatos).
assert.strictEqual(E.proximaFechaCandidato({}, ahora), null)
assert.strictEqual(E.proximaFechaCandidato({ enviadoEntrevista: true, fechaEnvioEntrevista: ahora - E.DIA_MS }, ahora).fecha, ahora + 6 * E.DIA_MS)
assert.strictEqual(E.proximaFechaCandidato({ enviadoEntrevista: true, entrevistaAprobada: true, documentosAprobados: true, fechaPoligrafo: '2026-12-10T09:00' }, ahora).texto, 'Cita de polígrafo')
assert.strictEqual(E.proximaFechaCandidato({ poligrafoAprobado: true, documentosAprobados: true, fechaPoligrafo: '2026-12-01T09:00', fechaInicio: '2026-12-15T09:00' }, ahora).texto, 'Empieza a trabajar')
assert.strictEqual(E.proximaFechaCandidato({ entrevistaAprobada: true, fechaInicio: '2026-12-01T09:00' }, ahora), null)
console.log('OK 5: próxima fecha')
console.log('TODO OK')
