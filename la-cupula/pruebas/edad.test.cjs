// Prueba de la edad (desde fecha de nacimiento) y del país por indicativo telefónico.
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8')
const desde = app.indexOf('// ===== Edad y país (lectura de datos) =====')
const hasta = app.indexOf('// ===== Fin edad y país =====')
const E = new Function(app.slice(desde, hasta) + '\nreturn { esTelefonoCreible, buscarTelefono, tieneFormaDeFecha, edadDesdeFecha, edadDesdeTexto, leerFechaNacimiento, detectarPaisPorTelefono, separarLugar, paisEnEspanol };')()
const HOY = new Date(2026, 11, 9) // 9 de diciembre de 2026

// 1) Formatos de fecha comunes.
const casos = [
  ['10.12.1995', '30'], // cumple mañana → todavía 30
  ['09.12.1995', '31'], // cumple hoy
  ['08.12.1995', '31'],
  ['12/03/1995', '31'],
  ['12-03-95', '31'],
  ['1995-03-12', '31'],
  ['03/25/2000', '26'], // mes/día cuando el segundo número no puede ser mes
  ['12 березня 1995', '31'],
  ['12 березня 1995 р.', '31'],
  ['1 грудня 2001', '25'],
  ['31 грудня 2001', '24'],
  ['12 de marzo de 1995', '31'],
  ['March 12, 1995', '31'],
  ['15 марта 1990', '36'],
  ['дата: 05.06.2003 року', '23'],
]
for (const [txt, edad] of casos) assert.strictEqual(E.edadDesdeFecha(txt, HOY), edad, txt)
console.log('OK 1: formatos de fecha')

// 2) Lo que no se entiende queda vacío.
for (const txt of ['', 'pronto', '31.02.1995', '13.13.1995', '2025', '01.01.2020', null]) assert.strictEqual(E.edadDesdeFecha(txt, HOY), '', String(txt))
console.log('OK 2: fechas inválidas')

// 3) El dato puede ser una edad directa.
assert.strictEqual(E.edadDesdeTexto('25', HOY), '25')
assert.strictEqual(E.edadDesdeTexto('25 років', HOY), '25')
assert.strictEqual(E.edadDesdeTexto('25 años', HOY), '25')
assert.strictEqual(E.edadDesdeTexto('12.03.1995', HOY), '31')
assert.strictEqual(E.edadDesdeTexto('5', HOY), '')
console.log('OK 3: edad directa')

// 4) País por indicativo.
const tels = [
  ['+57 300 123 4567', 'Colombia'], ['+380 50 123 4567', 'Ucrania'], ['+1 809 555 2211', 'Rep. Dominicana'],
  ['+1 305 555 2211', 'EE.UU./Canadá'], ['+52 55 1234 5678', 'México'], ['+593 99 123 4567', 'Ecuador'],
  ['+58 412 123 4567', 'Venezuela'], ['+51 987 654 321', 'Perú'], ['+34 600 000 000', 'España'],
  ['+48 600 000 000', 'Polonia'], ['+373 600 00000', 'Moldavia'], ['573001234567', 'Colombia'],
  ['00380501234567', 'Ucrania'], ['300 123 4567', ''], ['@usuario', ''], ['', ''],
]
for (const [t, p] of tels) assert.strictEqual(E.detectarPaisPorTelefono(t), p, t)
console.log('OK 4: indicativos')

// 5) Nombres de país y lugares.
assert.strictEqual(E.paisEnEspanol('Колумбія'), 'Colombia')
assert.strictEqual(E.paisEnEspanol('Україна'), 'Ucrania')
assert.strictEqual(E.paisEnEspanol('Kyiv'), '')
assert.deepStrictEqual(E.separarLugar('Медельїн, Колумбія'), { ciudad: 'Медельїн', pais: 'Colombia' })
assert.deepStrictEqual(E.separarLugar('Bogotá'), { ciudad: 'Bogotá', pais: '' })
assert.deepStrictEqual(E.separarLugar('+57'), { ciudad: '', pais: 'Colombia' })
assert.deepStrictEqual(E.separarLugar('Colombia'), { ciudad: '', pais: 'Colombia' })
console.log('OK 5: lugares')

// 6) Mensaje de Telegram en ucraniano: guarda fecha de nacimiento y ciudad para el comentario de importación.
const pDesde = app.indexOf('const IDIOMAS_CONOCIDOS')
const pHasta = app.indexOf('function todayStr')
const P = new Function(app.slice(pDesde, pHasta) + '\nreturn { parseMensajesTelegram };')()
const msgs = P.parseMensajesTelegram([
  "🇺🇦",
  "Ім'я: Олена Тестова",
  "Дата народження: 12.03.1995",
  "Місто: Київ",
  "Мобільний: +380 50 000 0001",
  "Мови: українська, англійська",
  "Досвід: так",
  "",
  "Ім'я: Juan Prueba",
  "Дата народження: 01.02.2000",
  "Телеграм: 300 000 0002",
].join("\n"))
assert.strictEqual(msgs.length, 2)
assert.strictEqual(msgs[0].nombre, 'Олена Тестова')
assert.strictEqual(msgs[0].telefono, '+380 50 000 0001')
assert.strictEqual(msgs[0].pais, 'Ucrania')
assert.strictEqual(msgs[0].notas, 'Fecha de nacimiento: 12.03.1995 · Ciudad: Київ')
assert.strictEqual(msgs[1].telefono, '300 000 0002') // la fecha no se confunde con el teléfono
assert.strictEqual(msgs[1].notas, 'Fecha de nacimiento: 01.02.2000')
console.log('OK 6: mensaje en ucraniano')

// 7) Teléfono creíble: nunca una fecha.
for (const t of ['+57 300 123 4567', '+380 (50) 123-45-67', '300 000 0002', '0501234567', '@usuario_prueba', '+1-809-555-2211'])
  assert.strictEqual(E.esTelefonoCreible(t), true, t)
for (const t of ['12.03.1995', '12/03/95', '1995-03-12', '12-03-1995', '123456', '1234567890123456', '25 años', '', null, '+57 300+1'])
  assert.strictEqual(E.esTelefonoCreible(t), false, String(t))
assert.strictEqual(E.buscarTelefono('Дата: 12.03.1995, тел. +380 50 123 4567'), '+380 50 123 4567')
assert.strictEqual(E.buscarTelefono('12.03.1995'), '')
console.log('OK 7: teléfono creíble')

// 8) Mensajes con la fecha cerca del teléfono: cada dato va a su lugar.
const casos8 = P.parseMensajesTelegram([
  "Ім'я: Fecha Primero",
  "12.03.1995",
  "Вік: 31",
  "Мобільний: 12.03.1995",
  "Вотсап: +57 300 000 0007",
  "",
  "Ім'я: Solo Fecha",
  "Дата народження: 01.02.2000",
].join("\n"))
assert.strictEqual(casos8.length, 1) // "Solo Fecha" no tiene teléfono: no se inventa uno con la fecha
assert.strictEqual(casos8[0].telefono, '+57 300 000 0007')
assert.strictEqual(casos8[0].notas, 'Fecha de nacimiento: 12.03.1995')
console.log('OK 8: fecha y teléfono separados al importar')
console.log('TODO OK')
