// Sección 7 de la especificación (cupula/especificacion-importar-deshacer.md), de punta a punta:
// texto de Telegram → lectura de la app → reparto en rueda → filas para la hoja → script real de la hoja.
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const crearLibro = require('./libro-falso.cjs')
const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8')
const sec = (a, b) => app.slice(app.indexOf(a), app.indexOf(b))
const X = new Function(
  sec('// ===== Orden del reparto =====', '// ===== Fin orden del reparto =====') +
  sec('// Orden de asignación: así se reparten', 'const IDIOMAS_CONOCIDOS') +
  sec('// ===== Edad y país (lectura de datos) =====', '// ===== Fin edad y país =====') +
  sec('// ===== Nombres (lectura de datos) =====', '// ===== Fin nombres =====') +
  sec('const IDIOMAS_CONOCIDOS', '// ===== Edad y país (lectura de datos) =====') +
  sec('// Extrae nombre, teléfono', 'function todayStr') +
  sec('// ===== Copiar para Google Sheets =====', '// ===== Fin copiar para Google Sheets =====') +
  '\nreturn { analizarMensajesTelegram, filasParaSheetsAuto, calcularSiguientesAsignaciones, ordenAsignacion, primeroDeLaRueda, punteroParaEmpezarCon };')()

const USUARIOS = ['Vini', 'Emiliana', 'Dickson', 'Lucas', 'Gregorio', 'Manuela'].map((n) => ({ id: n.toLowerCase(), nombre: n, rol: 'agente' }))
const ORDEN = X.ordenAsignacion(USUARIOS)
const PRESENTES = Object.fromEntries(ORDEN.map((id) => [id, true]))
const nombreDe = (id) => (USUARIOS.find((u) => u.id === id) || {}).nombre || ''

// El texto de hoy: un encabezado de Telegram y 64 mensajes (con un repetido y uno sin nombre).
const msg = (i) => [`🇨🇴Medellín Ісп БО🇪🇸`, ...(i === 20 ? [] : [`Ім’я : Persona ${i % 50}`]), 'Вік : 1999-01-20', 'Якими мовами володіє : Español', 'Чи був досвід в Колл Центрі: No', `Мобільний : +5730000${String(i % 50).padStart(5, '0')}`].join('\n')
const TEXTO = ['[12/17/2026 5:32 AM] Alejandro Lopez:', ...Array.from({ length: 64 }, (_, i) => msg(i))].join('\n\n')

// Igual que confirmarImportacion en la app: ids nuevos por importación, reparto en rueda.
let puntero = 0, reloj = 1000
const app_ = [] // contactos en la app
function importar(texto) {
  const { contactos } = X.analizarMensajesTelegram(texto)
  const loteId = ++reloj
  const { asignaciones, nuevoPuntero } = X.calcularSiguientesAsignaciones(contactos.length, puntero, PRESENTES, ORDEN)
  const nuevos = contactos.map((c, i) => ({ ...c, id: `c${loteId}_${i}`, loteId, numeroDia: i + 1, agenteId: asignaciones[i] }))
  const punteroAntes = puntero
  puntero = nuevoPuntero
  app_.unshift(...nuevos)
  return { ids: nuevos.map((c) => c.id), punteroAntes, nuevos }
}
const enviar = (S, nuevos) => S.post({ filas: X.filasParaSheetsAuto(nuevos, nombreDe) })
function deshacer(S, imp) {
  const ids = new Set(imp.ids)
  for (let i = app_.length - 1; i >= 0; i--) if (ids.has(app_[i].id)) app_.splice(i, 1)
  puntero = imp.punteroAntes
  return S.post({ accion: 'borrar', filas: imp.ids.map((id) => ({ id })) })
}
const nsAlejandro = (S) => S.filas('Alejandro').map((f) => f[1])
const continuo = (ns) => ns.every((n, i) => n === i + 1)

// 1) Pegar el texto real de hoy: cuenta 64.
{
  const r = X.analizarMensajesTelegram(TEXTO)
  assert.strictEqual(r.contactos.length, 64)
  assert.deepStrictEqual(r.omitidos, [])
  console.log('OK 1: el texto de hoy cuenta 64 (el encabezado de Telegram no cuenta)')
}

// 2) Importar dos veces lo mismo: entran 128, en la app y en la hoja (Alejandro + cada agente).
const S = crearLibro()
const imp1 = importar(TEXTO)
assert.strictEqual(enviar(S, imp1.nuevos).agregados, 64)
const imp2 = importar(TEXTO)
assert.strictEqual(enviar(S, imp2.nuevos).agregados, 64)
assert.strictEqual(app_.length, 128)
assert.strictEqual(S.filas('Alejandro').length, 128)
assert.strictEqual(S.total(), 256)
assert.ok(continuo(nsAlejandro(S)))
// En la hoja van en el orden de la rueda: Vinicius, Emiliana, Dickson, Lucas, Gregorio, Manuela, Vinicius...
assert.deepStrictEqual(S.filas('Alejandro').slice(0, 7).map((f) => f[2]), ['Vinicius', 'Emiliana', 'Dickson', 'Lucas', 'Gregorio', 'Manuela', 'Vinicius'])
console.log('OK 2: importar dos veces lo mismo deja 128, en orden de rueda')

// 3) Importar, deshacer y volver a importar: n continuo, sin huecos ni copias; el turno vuelve.
{
  const punteroAntes = puntero
  const imp3 = importar(TEXTO)
  enviar(S, imp3.nuevos)
  const r = deshacer(S, imp3)
  assert.strictEqual(r.filas, 128) // 64 en Alejandro + 64 en las pestañas de agente
  assert.strictEqual(puntero, punteroAntes)
  assert.strictEqual(S.filas('Alejandro').length, 128)
  const imp4 = importar(TEXTO)
  assert.strictEqual(imp4.nuevos[0].agenteId, imp3.nuevos[0].agenteId, 'el primero de la reimportación es el mismo agente')
  enviar(S, imp4.nuevos)
  const ns = nsAlejandro(S)
  assert.strictEqual(ns.length, 192)
  assert.ok(continuo(ns), 'n continuo 1..192')
  assert.strictEqual(S.filas('Alejandro').filter((f) => String(f[25]).startsWith(`c${imp3.nuevos[0].loteId}_`)).length, 0, 'nada de la importación deshecha')
  console.log('OK 3: importar, deshacer y reimportar: n continuo 1..192, sin copias')
}

// 4) La hoja falla a mitad: no quedan duplicados (la app reintenta hasta que entra una sola vez).
{
  const S2 = crearLibro()
  puntero = 0
  const imp = importar(TEXTO)
  S2.fallas.Gregorio = 1
  const r1 = enviar(S2, imp.nuevos)
  assert.strictEqual(r1.ok, false)
  assert.strictEqual(S2.total(), 0, 'nada a medias')
  const r2 = enviar(S2, imp.nuevos) // la app reintenta sola
  assert.strictEqual(r2.ok, true)
  enviar(S2, imp.nuevos) // y la red repite el envío bueno
  assert.strictEqual(S2.filas('Alejandro').length, 64)
  assert.strictEqual(S2.total(), 128)
  assert.ok(continuo(nsAlejandro(S2)))
  console.log('OK 4: si la hoja falla a mitad, no quedan duplicados')
}

// 5) Reiniciar el día: se va todo lo de hoy, y el turno queda en quien recibió el primer contacto de hoy.
{
  const S3 = crearLibro()
  puntero = 3 // hoy empezó en Lucas
  const a = importar(TEXTO); enviar(S3, a.nuevos)
  const b = importar(TEXTO); enviar(S3, b.nuevos)
  const deHoy = [...a.nuevos, ...b.nuevos]
  const primero = X.primeroDeLaRueda(deHoy)
  assert.strictEqual(primero.agenteId, 'lucas')
  assert.strictEqual(X.punteroParaEmpezarCon(primero.agenteId, ORDEN), 3)
  assert.strictEqual(S3.post({ accion: 'contarDia', fecha: '2026-12-17' }).filas, 256)
  assert.strictEqual(S3.post({ accion: 'borrarDia', fecha: '2026-12-17' }).filas, 256)
  assert.strictEqual(S3.total(), 0)
  console.log('OK 5: reiniciar el día deja todo como quedó ayer')
}
console.log('TODO OK')
