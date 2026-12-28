// Prueba las reglas y la capa de guardado contra el emulador de Firebase, con datos inventados.
// Aparte de "npm test": necesita `firebase emulators:start --only auth,database --project demo-cupula`
// con estas reglas. Nunca toca la base real.
import fs from 'node:fs'
import assert from 'node:assert'
import { armarAccesos, uidPara, cambiosDeAcceso, credencialesDe } from '../src/acceso.js'
const DB = 'http://127.0.0.1:9000', NS = 'ns=demo-cupula-default-rtdb'
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts'
const reglas = fs.readFileSync(new URL('../firebase.rules.json', import.meta.url), 'utf8')
const pedir = async (metodo, ruta, { token, admin, cuerpo } = {}) => {
  const r = await fetch(`${DB}/${ruta}.json?${NS}${token ? `&auth=${token}` : ''}`, { method: metodo, headers: admin ? { Authorization: 'Bearer owner' } : {}, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) })
  return { ok: r.status === 200, estado: r.status, datos: await r.json().catch(() => null) }
}
const ponerReglas = async (texto) => { const r = await fetch(`${DB}/.settings/rules.json?${NS}`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: texto }); assert.strictEqual(r.status, 200, await r.text()) }
const tokenDe = async (usuario, clave) => {
  const c = await credencialesDe(usuario, clave)
  const r = await fetch(`${AUTH}:signInWithPassword?key=falsa`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: c.correo, password: c.clave, returnSecureToken: true }) })
  return (await r.json()).idToken || null
}

// La capa de guardado real de App.jsx, hablando con el emulador con la cuenta dada.
const app = fs.readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
const capa = app.slice(app.indexOf('// ── Guardado por registro'), app.indexOf('function GlobalStyle'))
const lector = app.slice(app.indexOf('async function leerDato'), app.indexOf('// ── Guardado por registro'))
const almacen = app.slice(app.indexOf('  window.storage = {'), app.indexOf('const FONT_IMPORT')).replace(/\}\s*$/, '')
function cliente(token) {
  const rechazos = []
  const exigir = (r) => { if (!r.ok) throw new Error((r.datos && r.datos.error) || r.estado); return r }
  const env = {
    rtdb: {}, k: (n) => `${n}_t2`, rtdbRef: (_d, p) => p, avisarFallo: (e) => rechazos.push(String(e.message || e)),
    rtdbGet: async (p) => { const v = exigir(await pedir('GET', p, { token })).datos; return { exists: () => v !== null, val: () => v } },
    rtdbUpdate: async (p, c) => { exigir(await pedir('PATCH', p, { token, cuerpo: c })) },
    rtdbEscuchar: () => () => {}, window: {}, FIREBASE_DB_URL: DB,
    parametroDeCuenta: async () => `?${NS}${token ? `&auth=${token}` : ''}`,
  }
  const f = new Function(...Object.keys(env), `${almacen}\n${lector}\n${capa}\nreturn { escribirLista, cargarLista, borrarDeVerdad, cargarLapidas, loadOrSeed, saveData, fetchData }`)
  return { ...f(...Object.values(env)), rechazos }
}

const usuarios = [
  { id: 'jefa', usuario: 'Jefa', password: 'uno', rol: 'lider', nombre: 'Jefa' },
  { id: 'ana', usuario: 'Ana', password: 'dos', rol: 'agente', nombre: 'Ana' },
  { id: 'beto', usuario: 'Beto', password: 'tres', rol: 'agente', nombre: 'Beto', desactivado: true },
  { id: 'sin', usuario: 'Sin', password: null, rol: 'agente', nombre: 'Sin' },
]
const RUTAS = ['users_t2_reg', 'users_t2', 'candidatos_t2_reg', 'candidatos_t2_borrados', 'candidatos_t2', 'tareas_t2_reg', 'chat_mensajes_t2_reg', 'chat_archivo_t2_reg', 'asistencia_t2_reg', 'bonos_t2_reg', 'puntero_t2', 'sheets_config_t2', 'chat_config_t2', 'importaciones_hist_t2', 'cabezones_rt/presencia/ana', 'accesos']

// Base abierta (como hoy): la líder crea los accesos.
await ponerReglas('{"rules":{".read":true,".write":true}}')
await pedir('PUT', '', { admin: true, cuerpo: null })
for (const r of RUTAS) await pedir('PUT', r, { admin: true, cuerpo: 'dato inventado' })
for (const r of ['candidatos_t2_reg', 'candidatos_t2_borrados', 'candidatos_t2']) await pedir('PUT', r, { admin: true, cuerpo: null })
const { accesos, sinClave } = await armarAccesos('falsa', usuarios, AUTH)
assert.strictEqual(Object.keys(accesos).length, 3); assert.deepStrictEqual(sinClave, ['Sin'])
assert.deepStrictEqual((await armarAccesos('falsa', usuarios, AUTH)).accesos, accesos, 'repetir da las mismas cuentas')
assert.ok((await pedir('PUT', 'accesos', { cuerpo: accesos })).ok)
assert.ok((await pedir('PUT', 'acceso_publico', { cuerpo: { apiKey: 'falsa' } })).ok)
assert.ok((await pedir('GET', 'chat_mensajes_t2_reg')).ok, 'antes de cerrar está abierta')
console.log('OK 1: accesos creados con la base abierta (repetir no duplica)')

// Se cierran las reglas.
await ponerReglas(reglas)
for (const r of ['', ...RUTAS]) {
  assert.strictEqual((await pedir('GET', r)).estado, 401, `lectura sin entrar: ${r}`)
  assert.strictEqual((await pedir('PUT', r || 'x', { cuerpo: 1 })).estado, 401, `escritura sin entrar: ${r}`)
}
assert.ok((await pedir('GET', 'acceso_publico')).ok)
assert.strictEqual((await pedir('PUT', 'acceso_publico', { cuerpo: { apiKey: 'otra' } })).estado, 401)
console.log(`OK 2: sin entrar, ${RUTAS.length + 1} rutas cerradas para leer y escribir`)

const uidX = await uidPara('falsa', 'extrano', 'cualquiera', AUTH), tX = await tokenDe('extrano', 'cualquiera')
for (const r of RUTAS) assert.strictEqual((await pedir('GET', r, { token: tX })).estado, 401, r)
assert.strictEqual((await pedir('PUT', `accesos/${uidX}`, { token: tX, cuerpo: { id: 'jefa', rol: 'lider', activo: true } })).estado, 401)
console.log('OK 3: alguien que se crea su propia cuenta no ve nada ni se puede dar acceso')

const tJ = await tokenDe('jefa', 'uno'), tA = await tokenDe('ana', 'dos'), tB = await tokenDe('beto', 'tres')
assert.strictEqual(await tokenDe('ana', 'mala'), null)
for (const t of [tJ, tA]) for (const r of RUTAS) assert.ok((await pedir('GET', r, { token: t })).ok, r)
assert.strictEqual((await pedir('GET', 'candidatos_t2_reg', { token: tB })).estado, 401, 'desactivado')
const uidA = Object.keys(accesos).find((u) => accesos[u].id === 'ana')
assert.strictEqual((await pedir('PATCH', `accesos/${uidA}`, { token: tA, cuerpo: { rol: 'lider' } })).estado, 401)
console.log('OK 4: líder y agente entran con lo de siempre; desactivado no; un agente no se puede volver líder')

// Importar (con repetidos), que la agente lo vea y edite, turno del reparto, enlace de la hoja y deshacer.
const J = cliente(tJ), A = cliente(tA), nadie = cliente(null)
const tanda = Array.from({ length: 65 }, (_, i) => ({ id: `c${i}`, nombre: 'Inventado', telefono: i % 5 ? `000${i}` : '0000', agenteId: i % 2 ? 'ana' : 'jefa', sheetsPendiente: true }))
await J.escribirLista('candidatos', [], tanda)
let vistos = await A.cargarLista('candidatos', () => [])
assert.deepStrictEqual(vistos, tanda); assert.strictEqual(vistos.filter((c) => c.telefono === '0000').length, 13)
await A.escribirLista('candidatos', vistos, vistos.map((c) => (c.id === 'c1' ? { ...c, nota: 'hola' } : c)))
assert.strictEqual((await J.cargarLista('candidatos', () => [])).find((c) => c.id === 'c1').nota, 'hola')
await J.saveData('puntero_t2', 3); assert.strictEqual(await A.loadOrSeed('puntero_t2', () => 0), 3)
await J.saveData('sheets_config_t2', { url: 'inventada' }); assert.deepStrictEqual(await J.fetchData('sheets_config_t2'), { url: 'inventada' })
await J.borrarDeVerdad('candidatos', ['c0'], 'pendiente'); await A.cargarLapidas('candidatos')
assert.strictEqual((await A.cargarLista('candidatos', () => [])).length, 64)
assert.deepStrictEqual([J.rechazos, A.rechazos], [[], []])
console.log('OK 5: 65 importados con repetidos, llegan los 65 y en orden; edición, turno, enlace de la hoja y deshacer funcionan')

await assert.rejects(nadie.cargarLista('candidatos', () => []), /ermission/)
await assert.rejects(nadie.loadOrSeed('puntero_t2', () => 0), /ermission/)
await nadie.escribirLista('candidatos', [], [{ id: 'zz' }])
assert.strictEqual(nadie.rechazos.length, 2, 'lo rechazado se avisa'); assert.strictEqual(await J.fetchData('puntero_t2'), 3)
console.log('OK 6: sin acceso no se escriben datos de arranque encima, y el rechazo se avisa')

const uidN = await uidPara('falsa', 'ana', 'nueva', AUTH)
assert.ok((await pedir('PATCH', 'accesos', { token: tJ, cuerpo: cambiosDeAcceso(accesos, usuarios[1], uidN) })).ok)
assert.strictEqual((await pedir('GET', 'candidatos_t2_reg', { token: tA })).estado, 401)
assert.ok((await pedir('GET', 'candidatos_t2_reg', { token: await tokenDe('ana', 'nueva') })).ok)
console.log('OK 7: al cambiar la contraseña, la anterior deja de servir de inmediato')

await ponerReglas('{"rules":{".read":true,".write":true}}')
assert.strictEqual((await nadie.cargarLista('candidatos', () => [])).length, 64)
console.log('OK 8: volver a las reglas abiertas devuelve todo como estaba')
