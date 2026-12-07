const fs = require('fs')
// Toma del App.jsx solo la capa de guardado por registro y la prueba con una base de datos falsa.
const path = require('path')
const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8')
const capa = app.slice(app.indexOf('// ── Guardado por registro'), app.indexOf('function GlobalStyle'))
// Base de datos falsa compartida (como Firebase): árbol + oyentes.
const db = {}
const oyentes = []
const getPath = (p) => p.split('/').reduce((o, k) => (o ? o[k] : undefined), db)
function notificar() { for (const o of oyentes) o.cb(JSON.parse(JSON.stringify(getPath(o.p) ?? null))) }
function cliente() {
  const env = {
    rtdb: {}, k: (n) => `${n}_t2`,
    rtdbRef: (_db, p) => p,
    rtdbGet: async (p) => { const v = getPath(p); return { exists: () => v != null && Object.keys(v).length > 0, val: () => JSON.parse(JSON.stringify(v)) } },
    rtdbUpdate: async (p, cambios) => {
      await new Promise((r) => setTimeout(r, 5))
      let nodo = db; for (const k of p.split('/')) nodo = nodo[k] = nodo[k] || {}
      for (const [k, v] of Object.entries(cambios)) { if (v === null) delete nodo[k]; else nodo[k] = v }
      notificar()
    },
    rtdbEscuchar: (p, cb) => { const o = { p, cb }; oyentes.push(o); cb(JSON.parse(JSON.stringify(getPath(p) ?? null))); return () => {} },
    loadOrSeed: async (_k, seed) => seed(),
  }
  const fn = new Function(...Object.keys(env), capa + '\nreturn { escribirLista, escribirObjeto, cargarLista, cargarObjeto, escucharLista, escucharObjeto };')
  return fn(...Object.values(env))
}
const assert = require('assert')
;(async () => {
  const A = cliente(), B = cliente()
  const semilla = () => [{ id: 'c2', nombre: 'Ana', estado: 'nuevo', extra: null, lista: [] }, { id: 'c1', nombre: 'Beto', estado: 'nuevo' }]
  let a = await A.cargarLista('candidatos', semilla)
  let b = await B.cargarLista('candidatos', semilla)
  A.escucharLista('candidatos', (l) => (a = l)); B.escucharLista('candidatos', (l) => (b = l))
  assert.deepStrictEqual(a, semilla(), 'nulls y listas vacías se conservan')

  // 1) Dos personas editan registros distintos al mismo tiempo (ambas con la misma lista de base).
  const baseA = a, baseB = b
  const pA = A.escribirLista('candidatos', baseA, baseA.map((c) => (c.id === 'c1' ? { ...c, estado: 'contesta' } : c)))
  const pB = B.escribirLista('candidatos', baseB, baseB.map((c) => (c.id === 'c2' ? { ...c, estado: 'interesado' } : c)))
  await Promise.all([pA, pB])
  assert.strictEqual(a.find((c) => c.id === 'c1').estado, 'contesta'); assert.strictEqual(a.find((c) => c.id === 'c2').estado, 'interesado')
  console.log('OK 1: dos ediciones simultáneas se conservan')

  // 2) Agregar al principio mantiene el orden (más nuevo primero).
  await A.escribirLista('candidatos', a, [{ id: 'c3', nombre: 'Caro', estado: 'nuevo' }, ...a])
  assert.deepStrictEqual(b.map((c) => c.id), ['c3', 'c2', 'c1'])
  console.log('OK 2: orden', b.map((c) => c.id).join(','))

  // 3) B tiene la lista vieja (no vio a c4 de A) y guarda: no debe borrar c4 ni revertir c1.
  const viejaB = b
  await A.escribirLista('candidatos', a, [{ id: 'c4', nombre: 'Dani', estado: 'nuevo' }, ...a.map((c) => (c.id === 'c1' ? { ...c, estado: 'cita' } : c))])
  await B.escribirLista('candidatos', b, viejaB.map((c) => (c.id === 'c3' ? { ...c, estado: 'contesta' } : c)))
  assert.ok(a.some((c) => c.id === 'c4'), 'c4 sigue'); assert.strictEqual(a.find((c) => c.id === 'c1').estado, 'cita'); assert.strictEqual(a.find((c) => c.id === 'c3').estado, 'contesta')
  console.log('OK 3: una lista vieja no borra ni revierte cambios ajenos recientes')

  // 4) Editar dos veces seguidas lo propio funciona; borrar funciona.
  await A.escribirLista('candidatos', a, a.map((c) => (c.id === 'c3' ? { ...c, nota: 'x' } : c)))
  await A.escribirLista('candidatos', a, a.map((c) => (c.id === 'c3' ? { ...c, nota: 'y' } : c)))
  assert.strictEqual(b.find((c) => c.id === 'c3').nota, 'y')
  await B.escribirLista('candidatos', b, b.filter((c) => c.id !== 'c2'))
  assert.ok(!a.some((c) => c.id === 'c2'))
  console.log('OK 4: ediciones seguidas y borrado')

  // 5) Asistencia por día.
  let asA = await A.cargarObjeto('asistencia', () => ({ '2026-12-06': { paris2: true } })); let asB = asA
  A.escucharObjeto('asistencia', (o) => (asA = o)); B.escucharObjeto('asistencia', (o) => (asB = o))
  await Promise.all([A.escribirObjeto('asistencia', asA, { ...asA, '2026-12-07': { paris2: true } }), B.escribirObjeto('asistencia', asB, { ...asB, '2026-12-08': { marcus3: true } })])
  assert.deepStrictEqual(Object.keys(asA).sort(), ['2026-12-06', '2026-12-07', '2026-12-08'])
  console.log('OK 5: asistencia por día')
  console.log('TODO OK')
})().catch((e) => { console.error('FALLO', e.message); process.exit(1) })
