// Prueba de "Copiar para Google Sheets": mismo orden que la tabla original de Tráfico.
// Nombre | Edad | Idioma | Ciudad | Número de teléfono | Información
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8')
const desde = app.indexOf('// ===== Copiar para Google Sheets =====')
const hasta = app.indexOf('// ===== Fin copiar para Google Sheets =====')
const edadDesde = app.indexOf('// ===== Edad y país (lectura de datos) =====')
const edadHasta = app.indexOf('// ===== Fin edad y país =====')
const nomDesde = app.indexOf('// ===== Nombres (lectura de datos) =====')
const nomHasta = app.indexOf('// ===== Fin nombres =====')
const ordenDesde = app.indexOf('// ===== Orden del reparto =====')
const ordenHasta = app.indexOf('// ===== Fin orden del reparto =====')
const S = new Function(app.slice(ordenDesde, ordenHasta) + app.slice(edadDesde, edadHasta) + app.slice(nomDesde, nomHasta) + app.slice(desde, hasta) + '\nreturn { filaParaSheets, textoParaSheets, ordenarParaSheets, filasParaSheetsAuto };')()

// 1) Importado de la hoja: edad, ciudad e información salen del comentario de importación.
const importado = {
  nombre: 'Ana Prueba', telefono: '+57 300 000 0001', idiomas: 'Español', pais: 'Medellín', experiencia: '',
  contestado: true, llamado: true,
  comentarios: [{ autorId: 'importacion', texto: 'Edad: 25 · Ciudad: Medellín · Tiene experiencia' }],
}
assert.deepStrictEqual(S.filaParaSheets(importado).split('\t'), ['Ana Prueba', '25', 'Español', 'Medellín', '+57 300 000 0001', 'Tiene experiencia · Contestó'])
console.log('OK 1: orden de columnas')

// 2) Contacto de Telegram sin edad ni ciudad: celdas vacías, siempre 6 columnas.
const telegram = { nombre: 'Luis Prueba', telefono: '@usuario_prueba', idiomas: 'Español, Inglés', pais: 'Colombia', experiencia: 'Sí, 2 años' }
assert.deepStrictEqual(S.filaParaSheets(telegram).split('\t'), ['Luis Prueba', '', 'Español, Inglés', 'Colombia', '@usuario_prueba', 'Sí, 2 años'])
const vacio = S.filaParaSheets({ telefono: '+1 809 555 0000' }).split('\t')
assert.strictEqual(vacio.length, 6)
assert.strictEqual(vacio[4], '+1 809 555 0000')
console.log('OK 2: datos que faltan quedan vacíos')

// 3) Tabulaciones o saltos de línea dentro de un dato no corren las columnas.
const raro = { nombre: 'Ana\tRara', telefono: '3000000001', comentarios: [{ autorId: 'importacion', texto: 'Línea 1\nLínea 2' }] }
assert.deepStrictEqual(S.filaParaSheets(raro).split('\t'), ['Ana Rara', '', '', '', '3000000001', 'Línea 1 Línea 2'])
assert.strictEqual(S.textoParaSheets([importado, telegram]).split('\n').length, 2)
console.log('OK 3: celdas limpias')

// 4) Edad calculada desde la fecha de nacimiento del mensaje en ucraniano.
const HOY = new Date(2026, 11, 9) // 9 de diciembre de 2026
const ucraniano = {
  nombre: 'Olena Prueba', telefono: '+380 50 000 0001', pais: 'Ucrania', idiomas: 'Ucraniano',
  comentarios: [{ autorId: 'importacion', texto: 'Fecha de nacimiento: 10.12.1995 · Ciudad: Київ' }],
}
assert.deepStrictEqual(S.filaParaSheets(ucraniano, HOY).split('\t').slice(0, 4), ['Olena Prueba', '30', 'Ucraniano', 'Київ'])
// Fecha mal escrita → Edad vacía (no inventa).
const malaFecha = { telefono: '+57 300 000 0002', comentarios: [{ autorId: 'importacion', texto: 'Fecha de nacimiento: pronto' }] }
assert.strictEqual(S.filaParaSheets(malaFecha, HOY).split('\t')[1], '')
console.log('OK 4: edad desde fecha de nacimiento')

// 5) Ciudad nunca queda como indicativo; si no hay ciudad, se usa el país del teléfono.
const soloIndicativo = { telefono: '+57 300 000 0003', comentarios: [{ autorId: 'importacion', texto: 'Ciudad: +57' }] }
assert.strictEqual(S.filaParaSheets(soloIndicativo, HOY).split('\t')[3], 'Colombia')
const sinNada = { telefono: '+1 809 555 0000' }
assert.strictEqual(S.filaParaSheets(sinNada, HOY).split('\t')[3], 'Rep. Dominicana')
const ciudadYPais = { telefono: '+57 300 000 0004', pais: 'Colombia', comentarios: [{ autorId: 'importacion', texto: 'Ciudad: Медельїн, Колумбія' }] }
assert.strictEqual(S.filaParaSheets(ciudadYPais, HOY).split('\t')[3], 'Медельїн')
const paisUcraniano = { telefono: '@usuario', comentarios: [{ autorId: 'importacion', texto: 'Ciudad: Колумбія' }] }
assert.strictEqual(S.filaParaSheets(paisUcraniano, HOY).split('\t')[3], 'Colombia')
console.log('OK 5: ciudad / país')

// 6) Fecha guardada por error como teléfono: no sale en la columna de teléfono, ni como edad,
//    ni como país. Queda en Información para revisarla a mano.
const fechaComoTel = { nombre: 'Error Prueba', telefono: '12.03.1995' }
assert.deepStrictEqual(S.filaParaSheets(fechaComoTel, HOY).split('\t'), ['Error Prueba', '', '', '', '', 'Teléfono por revisar: 12.03.1995'])
// Teléfono en el campo de fecha de nacimiento: la edad queda vacía.
const telComoFecha = { telefono: '+57 300 000 0005', comentarios: [{ autorId: 'importacion', texto: 'Fecha de nacimiento: 050-123-45-67' }] }
assert.strictEqual(S.filaParaSheets(telComoFecha, HOY).split('\t')[1], '')
const telComoFecha2 = { telefono: '+57 300 000 0006', comentarios: [{ autorId: 'importacion', texto: 'Fecha de nacimiento: +380501234567' }] }
assert.strictEqual(S.filaParaSheets(telComoFecha2, HOY).split('\t')[1], '')
console.log('OK 6: fecha y teléfono no se mezclan')

// 7) Un nombre como "B1" guardado por error no se copia como nombre; va a Información.
assert.deepStrictEqual(S.filaParaSheets({ nombre: 'B1', telefono: '+57 300 000 0030' }, HOY).split('\t'), ['', '', '', 'Colombia', '+57 300 000 0030', 'Nombre por revisar: B1'])
assert.strictEqual(S.filaParaSheets({ nombre: 'Sin nombre', telefono: '+57 300 000 0031' }, HOY).split('\t')[5], '')
console.log('OK 7: nombres por revisar')
console.log('TODO OK')

// Orden al copiar y al mandar: tanda más vieja primero; dentro de la tanda, como llegó (la rueda), sin agrupar por agente.
{
  const nombres = { a1: 'Zoe', a2: 'Ana' }
  const lista = [
    { nombre: 'Nuevo Zoe', agenteId: 'a1', loteId: 2000 },
    { nombre: 'Viejo Zoe', agenteId: 'a1', loteId: 1000 },
    { nombre: 'Viejo Ana 1', agenteId: 'a2', loteId: 1000 },
    { nombre: 'Nuevo Ana', agenteId: 'a2', loteId: 2000 },
    { nombre: 'Viejo Ana 2', agenteId: 'a2', loteId: 1000 },
  ]
  const copia = JSON.stringify(lista)
  const orden = S.ordenarParaSheets(lista, (id) => nombres[id]).map((c) => c.nombre)
  assert.deepStrictEqual(orden, ['Viejo Zoe', 'Viejo Ana 1', 'Viejo Ana 2', 'Nuevo Zoe', 'Nuevo Ana'])
  assert.strictEqual(JSON.stringify(lista), copia) // no cambia la lista original
  console.log('OK 6: orden por tanda y, dentro, como llegó')
}

// El número del día (numeroDia, que sigue la rueda) manda dentro de la tanda.
{
  const nombres = { v: 'Vini', e: 'Emiliana', d: 'Dickson', l: 'Lucas', g: 'Gregorio', m: 'Manuela' }
  const lista = [
    { id: '8', nombre: 'M1', agenteId: 'm', loteId: 1000, numeroDia: 6 },
    { id: '7', nombre: 'G1', agenteId: 'g', loteId: 1000, numeroDia: 5 },
    { id: '1', nombre: 'L1', agenteId: 'l', loteId: 1000, numeroDia: 4, telefono: '+573001112233' },
    { id: '2', nombre: 'D1', agenteId: 'd', loteId: 1000, numeroDia: 3 },
    { id: '3', nombre: 'V1', agenteId: 'v', loteId: 1000, numeroDia: 1 },
    { id: '4', nombre: 'E1', agenteId: 'e', loteId: 1000, numeroDia: 2 },
    { id: '5', nombre: 'V2', agenteId: 'v', loteId: 1000, numeroDia: 7 },
    { id: '6', nombre: 'V3', agenteId: 'v', loteId: 2000, numeroDia: 8 },
  ]
  const orden = S.ordenarParaSheets(lista, (id) => nombres[id]).map((c) => c.nombre)
  assert.deepStrictEqual(orden, ['V1', 'E1', 'D1', 'L1', 'G1', 'M1', 'V2', 'V3'])
  const filas = S.filasParaSheetsAuto(lista, (id) => nombres[id], new Date(2026, 11, 10))
  assert.deepStrictEqual(filas.map((f) => f.reclutador), ['Vini', 'Emiliana', 'Dickson', 'Lucas', 'Gregorio', 'Manuela', 'Vini', 'Vini'])
  assert.strictEqual(filas[3].telefono, '+573001112233')
  assert.deepStrictEqual(Object.keys(filas[0]), ['id', 'reclutador', 'nombre', 'edad', 'idioma', 'ciudad', 'telefono', 'informacion'])
  console.log('OK 8: rueda Vini → Emiliana → Dickson → Lucas → Gregorio → Manuela y filas para el envío automático')
}
