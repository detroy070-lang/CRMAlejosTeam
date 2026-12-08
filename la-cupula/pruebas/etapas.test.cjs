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

// 5) Meta mensual: embudo por agente y avance contra 5 efectivas; mes por fecha de envío.
const M = new Function(app.slice(desde, hasta) + '\nreturn { metricasAgenteMes, mesDe, moverMes, nombreMes };')()
const dic = (d) => new Date(2026, 11, d, 12).getTime()
const lista = [
  { agenteId: 'lucas', fechaEnvioEntrevista: dic(1), enviadoEntrevista: true, entrevistaAprobada: true, documentosAprobados: true, poligrafoAprobado: true, fechaInicio: '2026-12-03T09:00' },
  { agenteId: 'lucas', fechaEnvioEntrevista: dic(2), enviadoEntrevista: true, entrevistaAprobada: true, documentosAprobados: true, poligrafoAprobado: true, fechaInicio: '2026-12-04T09:00', sePresento: false },
  { agenteId: 'lucas', fechaEnvioEntrevista: dic(2), enviadoEntrevista: true, entrevistaAprobada: false },
  { agenteId: 'lucas', fechaEnvioEntrevista: new Date(2026, 10, 20).getTime(), enviadoEntrevista: true, entrevistaAprobada: true },
  { agenteId: 'vini', fechaEnvioEntrevista: dic(1), enviadoEntrevista: true },
  { agenteId: 'lucas', fechaEnvioEntrevista: dic(1), eliminado: true },
]
const m = M.metricasAgenteMes(lista, 'lucas', '2026-12', () => 5, ahora)
assert.deepStrictEqual([m.enviados, m.entrevista, m.documentos, m.poligrafo, m.inicio, m.efectivas, m.faltan, m.pctMeta], [3, 2, 2, 2, 1, 1, 4, 20])
assert.strictEqual(m.alertas, 1, 'el enviado el 2/12 sin entrevista aprobada lleva 6 días')
assert.strictEqual(M.metricasAgenteMes(lista, 'lucas', '2026-11', () => 5, ahora).enviados, 1)
assert.strictEqual(M.metricasAgenteMes([], 'x', '2026-12', () => 0, ahora).pctEfectividad, 0)
assert.strictEqual(M.moverMes('2026-12', 1), '2027-01')
assert.strictEqual(M.moverMes('2026-01', -1), '2025-12')
assert.strictEqual(M.nombreMes('2026-12'), 'Diciembre 2026')
console.log('OK 5: meta mensual y embudo')
console.log('TODO OK')
