// Prueba de importar filas copiadas de las hojas "Tráfico Empresa" / "Tráfico Propio".
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8')
const desde = app.indexOf('function normalizarTexto')
const hasta = app.indexOf('// ===== Fin importar tabla (lógica) =====')
const seccion = (a, b) => app.slice(app.indexOf(a), app.indexOf(b))
const T = new Function(
  seccion('// ===== Edad y país (lectura de datos) =====', '// ===== Fin edad y país =====') +
  seccion('// ===== Nombres (lectura de datos) =====', '// ===== Fin nombres =====') +
  app.slice(desde, hasta) + '\nreturn { parseTablaTrafico, separarRepetidos, claveTelefono };')()

// 1) Tráfico Empresa (tabulaciones, con títulos).
let r = T.parseTablaTrafico('Nombre\tEdad\tIdioma\tCiudad\tNumero telefono\tInformacion\nAna Prueba\t25\tEspañol\tMedellín\t+57 300 000 0001\tTiene experiencia\n\t\t\t\t\t\nSin Tel\t30\t\t\t\t')
assert.strictEqual(r.error, null)
assert.deepStrictEqual(r.filas[0], { nombre: 'Ana Prueba', telefono: '+57 300 000 0001', idiomas: 'Español', pais: 'Medellín', notas: 'Edad: 25 · Ciudad: Medellín · Tiene experiencia' })
// La fila "Sin Tel" entra igual (se importan todos), marcada para escribir el número a mano.
assert.strictEqual(r.filas.length, 2)
assert.deepStrictEqual([r.filas[1].nombre, r.filas[1].telefono], ['Sin Tel', ''])
assert.ok(/no tiene número/.test(r.filas[1].revisar))
assert.deepStrictEqual(r.omitidas, [])
console.log('OK 1: Tráfico Empresa')

// 2) Tráfico Propio (otro orden de columnas, usuario de Telegram).
r = T.parseTablaTrafico('Numero o Telegram\tNombre\tNotas\n@usuario_prueba\tLuis Prueba\tLlamar en la tarde')
assert.deepStrictEqual(r.filas, [{ nombre: 'Luis Prueba', telefono: '@usuario_prueba', idiomas: '', pais: '', notas: 'Llamar en la tarde' }])
console.log('OK 2: Tráfico Propio')

// 3) Sin fila de títulos: error claro, no inventa columnas.
r = T.parseTablaTrafico('Ana\t+57 300 000 0001')
assert.ok(r.error && r.filas.length === 0)
assert.deepStrictEqual(T.parseTablaTrafico(''), { filas: [], omitidas: [], error: null })
console.log('OK 3: pide la fila de títulos')

// 4) Repetidos: mismo número (con otro formato) o mismo Telegram, en la app o dentro de lo pegado.
const existentes = [{ telefono: '573000000001' }, { telefono: '@Usuario_Prueba' }]
const filas = [
  { nombre: 'A', telefono: '+57 300 000 0001' },
  { nombre: 'B', telefono: '@usuario_prueba' },
  { nombre: 'C', telefono: '+57 300 000 0002' },
  { nombre: 'D', telefono: '(57) 300-000-0002' },
]
const s = T.separarRepetidos(filas, existentes)
assert.deepStrictEqual(s.nuevas.map((f) => f.nombre), ['C'])
assert.deepStrictEqual(s.repetidas.map((f) => f.nombre), ['A', 'B', 'D'])
console.log('OK 4: repetidos')

// 5) Nombres que no son nombres ("B1", números, celdas) no se usan: la fila se agrega para revisar,
//    y ninguna fila se pierde ni cambia de orden.
r = T.parseTablaTrafico([
  'Nombre\tIdioma\tNumero telefono',
  'B1\tInglés B1\t+57 300 000 0010',
  'Carla Prueba\tEspañol\t+57 300 000 0011',
  '12345\t\t+57 300 000 0012',
  'Pedro Prueba\t\t12.03.1995',
  '\t\t',
  'Marta Prueba\t\t+57 300 000 0013',
].join('\n'))
assert.deepStrictEqual(r.filas.map((f) => [f.nombre, f.telefono]), [
  ['', '+57 300 000 0010'], ['Carla Prueba', '+57 300 000 0011'], ['', '+57 300 000 0012'], ['Pedro Prueba', '12.03.1995'], ['Marta Prueba', '+57 300 000 0013'],
])
assert.ok(/B1/.test(r.filas[0].revisar))
assert.ok(!r.filas[1].revisar)
assert.ok(/no es claro/.test(r.filas[3].revisar))
assert.deepStrictEqual(r.omitidas, [])
console.log('OK 5: nombres raros y filas omitidas con motivo')
console.log('TODO OK')
