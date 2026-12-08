// Prueba de la pantalla "Hoy": próximo contacto, por llamar hoy y alertas de exclusividad.
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8')
const tramo = (a, b) => app.slice(app.indexOf(a), app.indexOf(b))
const codigo = tramo('const ORDEN_REPARTO_PREFERIDO', 'const IDIOMAS_CONOCIDOS') +
  tramo('const DIA_MS', '// ===== Fin seguimiento del proceso (lógica) =====') +
  tramo('// ===== Hoy (lógica) =====', '// ===== Fin Hoy (lógica) =====')
const H = new Function(codigo + '\nreturn { resumenHoy, DIA_MS };')()

const usuarios = [
  { id: 'alejo', nombre: 'Alejo', rol: 'lider' },
  { id: 'emiliana', nombre: 'Emiliana', rol: 'agente' },
  { id: 'dickson', nombre: 'Dickson', rol: 'agente' },
  { id: 'vini', nombre: 'Vini', rol: 'agente' },
  { id: 'lucas', nombre: 'Lucas', rol: 'agente' },
]
const lider = usuarios[0], vini = usuarios[3]
const ahora = Date.UTC(2026, 11, 8, 15, 0)
const hace = (d) => ahora - d * H.DIA_MS - 1000
const hoy = '2026-12-08'
const todos = { emiliana: true, dickson: true, vini: true, lucas: true }
const base = { usuarios, hoy, ahora, candidatos: [] }

// 1) Próximo contacto: mismo orden del reparto (Vini, Emiliana, Dickson, Lucas), saltando ausentes.
assert.strictEqual(H.resumenHoy({ ...base, user: lider, puntero: 0, asistenciaHoy: todos }).proximo, 'vini')
assert.strictEqual(H.resumenHoy({ ...base, user: lider, puntero: 0, asistenciaHoy: { ...todos, vini: false } }).proximo, 'emiliana')
assert.strictEqual(H.resumenHoy({ ...base, user: lider, puntero: 3, asistenciaHoy: todos }).proximo, 'lucas')
const sinAsistencia = H.resumenHoy({ ...base, user: lider, puntero: 0, asistenciaHoy: null })
assert.strictEqual(sinAsistencia.proximo, null)
assert.strictEqual(sinAsistencia.hayAsistencia, false)
console.log('OK 1: próximo contacto')

// 2) Por llamar hoy: solo de hoy, sin intentos, no desechados ni enviados; el agente ve solo los suyos.
const candidatos = [
  { id: 'a', agenteId: 'vini', fecha: hoy },
  { id: 'b', agenteId: 'vini', fecha: hoy, llamado: true },
  { id: 'c', agenteId: 'vini', fecha: '2026-12-07' },
  { id: 'd', agenteId: 'vini', fecha: hoy, desechado: true },
  { id: 'e', agenteId: 'vini', fecha: hoy, eliminado: true },
  { id: 'f', agenteId: 'lucas', fecha: hoy },
  { id: 'g', agenteId: 'vini', fecha: hoy, enviadoEntrevista: true, fechaEnvioEntrevista: hace(1) },
]
const ids = (l) => l.map((x) => (x.c || x).id).sort().join(',')
assert.strictEqual(ids(H.resumenHoy({ ...base, candidatos, user: vini, puntero: 0, asistenciaHoy: todos }).porLlamar), 'a')
assert.strictEqual(ids(H.resumenHoy({ ...base, candidatos, user: lider, puntero: 0, asistenciaHoy: todos }).porLlamar), 'a,f')
console.log('OK 2: por llamar hoy')

// 3) Exclusividad: solo atención (día 5-6) y vencida (7+), vencidas primero.
const env = (id, agenteId, d) => ({ id, agenteId, enviadoEntrevista: true, fechaEnvioEntrevista: hace(d) })
const conAlertas = [env('x1', 'vini', 2), env('x2', 'vini', 5), env('x3', 'lucas', 9), env('x4', 'vini', 6), { ...env('x5', 'vini', 9), entrevistaAprobada: true }]
const rl = H.resumenHoy({ ...base, candidatos: conAlertas, user: lider, puntero: 0, asistenciaHoy: todos })
assert.deepStrictEqual(rl.alertas.map((a) => a.c.id), ['x3', 'x4', 'x2'])
assert.strictEqual(rl.alertas[0].alerta.nivel, 'vencido')
const rv = H.resumenHoy({ ...base, candidatos: conAlertas, user: vini, puntero: 0, asistenciaHoy: todos })
assert.deepStrictEqual(rv.alertas.map((a) => a.c.id), ['x4', 'x2'])
console.log('OK 3: alertas de exclusividad')

// 4) Solo lee: no cambia los candidatos.
const copia = JSON.stringify(conAlertas)
H.resumenHoy({ ...base, candidatos: conAlertas, user: lider, puntero: 0, asistenciaHoy: todos })
assert.strictEqual(JSON.stringify(conAlertas), copia)
console.log('OK 4: no modifica datos')
console.log('TODO OK')
