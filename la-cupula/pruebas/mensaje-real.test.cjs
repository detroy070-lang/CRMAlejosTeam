// Prueba con el formato REAL de los mensajes que llegan por Telegram (enviados por Alejandro López).
// De cada mensaje: Ім`я → nombre · Вік → fecha de nacimiento (edad) · Мобільний → teléfono
// (si no hay, "Актуальний номер Telegram/WhatsApp") · bandera + palabras → país y ciudad ·
// Якими мовами володіє → idiomas · Чи був досвід в Колл Центрі → experiencia.
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8')
const sec = (a, b) => app.slice(app.indexOf(a), app.indexOf(b))
const X = new Function(
  sec('// ===== Edad y país (lectura de datos) =====', '// ===== Fin edad y país =====') +
  sec('// ===== Nombres (lectura de datos) =====', '// ===== Fin nombres =====') +
  sec('const IDIOMAS_CONOCIDOS', '// ===== Edad y país (lectura de datos) =====') +
  sec('// Extrae nombre, teléfono', 'function todayStr') +
  sec('// ===== Copiar para Google Sheets =====', '// ===== Fin copiar para Google Sheets =====') +
  '\nreturn { analizarMensajesTelegram, filaParaSheets, leerEncabezado };')()
const HOY = new Date(2026, 11, 9)

// El mensaje exacto que mandó Daniel, con el nombre del que lo envía arriba.
const JOHAN = [
  'alejandro lopez',
  '🇨🇴Cali Ісп БО🇪🇸',
  'Ім`я : Johan',
  '',
  'Вік : 2001-05-14',
  '',
  'Якими мовами володіє : Español e inglés',
  '',
  'Чи був досвід в Колл Центрі: Más de 2 años',
  '',
  'Актуальний номер Telegram/WhatsApp : Wpp 3207517478',
  '',
  'Мобільний : +573207517478',
].join('\n')

let r = X.analizarMensajesTelegram(JOHAN)
assert.deepStrictEqual(r.omitidos, [])
assert.strictEqual(r.contactos.length, 1)
const j = r.contactos[0]
assert.strictEqual(j.nombre, 'Johan') // nunca "alejandro lopez"
assert.strictEqual(j.telefono, '+573207517478') // Мобільний gana
assert.strictEqual(j.pais, 'Colombia') // 🇨🇴
assert.strictEqual(j.idiomas, 'Español e inglés')
assert.strictEqual(j.experiencia, 'Sí')
assert.strictEqual(j.notas, 'Fecha de nacimiento: 2001-05-14 · Ciudad: Cali · Experiencia en call center: Más de 2 años')
assert.ok(!j.revisar)
console.log('OK 1: mensaje de Johan, campo por campo')

// Hasta la fila de Google Sheets: Nombre | Edad | Idioma | Ciudad | Teléfono | Información
const guardado = { ...j, contestado: true, llamado: true, comentarios: [{ autorId: 'importacion', texto: j.notas }] }
assert.deepStrictEqual(X.filaParaSheets(guardado, HOY).split('\t'), [
  'Johan', '25', 'Español e inglés', 'Cali', '+573207517478', 'Experiencia en call center: Más de 2 años · Contestó',
])
console.log('OK 2: fila para Google Sheets')

// Varios mensajes seguidos, cada uno con el remitente arriba; ninguno se pierde ni cambia de orden.
const otro = (n, ciudad, bandera, tel, extra = []) => [
  'alejandro lopez', `${bandera}${ciudad} Ісп БО🇪🇸`, `Ім’я : ${n}`, 'Вік : 1999-01-20', ...extra,
  'Якими мовами володіє : Español', 'Чи був досвід в Колл Центрі: No', ...(tel ? [`Мобільний : ${tel}`] : []),
].join('\n')
const varios = [
  JOHAN,
  otro('Maria Prueba', 'Santa Marta', '🇨🇴', '+573000000041'),
  otro('Luis Prueba', 'Caracas', '🇻🇪', '', ['Актуальний номер Telegram/WhatsApp : Wpp 4120000042']),
  otro('Ana Prueba', 'Lima', '🇵🇪', '', ['Актуальний номер Telegram/WhatsApp : @ana_prueba']),
  otro('Sin Numero', 'Quito', '🇪🇨', ''),
].join('\n\n')
r = X.analizarMensajesTelegram(varios)
assert.deepStrictEqual(r.contactos.map((c) => [c.nombre, c.telefono, c.pais]), [
  ['Johan', '+573207517478', 'Colombia'],
  ['Maria Prueba', '+573000000041', 'Colombia'],
  ['Luis Prueba', '4120000042', 'Venezuela'], // sin Мобільний: número de WhatsApp; país por la bandera
  ['Ana Prueba', '@ana_prueba', 'Perú'],
])
assert.ok(/Ciudad: Santa Marta/.test(r.contactos[1].notas))
assert.ok(/Ciudad: Caracas/.test(r.contactos[2].notas))
// Regla de Daniel (17 dic): sin teléfono no es un contacto. No se cuenta, pero se avisa.
assert.deepStrictEqual(r.omitidos.map((o) => o.motivo), ['Sin teléfono: no es un contacto'])
assert.ok(r.contactos.every((c) => !/alejandro/i.test(c.nombre)))
console.log('OK 3: varios mensajes seguidos')

// Encabezado: primera bandera = país; ciudad = palabras latinas antes de las abreviaturas.
assert.deepStrictEqual(X.leerEncabezado('🇨🇴Cali Ісп БО🇪🇸'), { pais: 'Colombia', ciudad: 'Cali' })
assert.deepStrictEqual(X.leerEncabezado('🇨🇴 Bogotá Ісп🇪🇸'), { pais: 'Colombia', ciudad: 'Bogotá' })
assert.deepStrictEqual(X.leerEncabezado('🇲🇽Ісп БО🇪🇸'), { pais: 'México', ciudad: '' })
assert.strictEqual(X.leerEncabezado('alejandro lopez'), null)
console.log('OK 4: encabezado con bandera')

// 5) Daniel, 2026-12-17: mandó 64 y detectaba 65. La línea "[fecha hora] Alejandro Lopez:" que
// Telegram pone al copiar no es un contacto; los contactos reales (también repetidos) sí entran.
{
  const PEGADO = ['[12/17/2026 5:32 AM] Alejandro Lopez:', JOHAN, '', '[12/17/2026 5:33 AM] Alejandro Lopez:', JOHAN, '', '[12/17/2026 5:34 AM] Alejandro Lopez: Ім`я : Ana', 'Мобільний : +573001112233'].join('\n')
  const r5 = X.analizarMensajesTelegram(PEGADO)
  assert.strictEqual(r5.contactos.length, 3)
  assert.deepStrictEqual(r5.contactos.map((c) => c.nombre), ['Johan', 'Johan', 'Ana'])
  assert.ok(r5.contactos.every((c) => !/sin número/i.test(c.notas || '')))
  assert.deepStrictEqual(r5.omitidos, [])
  // Un bloque sin nombre ni teléfono no es contacto, pero se avisa.
  const r6 = X.analizarMensajesTelegram('alejandro lopez\nhola equipo\n\nІм`я : Ana\nМобільний : +573001112233')
  assert.strictEqual(r6.contactos.length, 1)
  console.log('OK 5: encabezados de Telegram no cuentan como contactos')
}
// 6) Sección 7 de la especificación: el texto de hoy, 64 contactos con UN encabezado de Telegram arriba.
//    Debe contar exactamente 64: con repetidos, con uno sin nombre (entra como "Sin nombre"), con uno
//    que solo trae WhatsApp y uno que solo trae usuario de Telegram. Un bloque sin teléfono no cuenta.
{
  const ciudades = [['🇨🇴', 'Medellín'], ['🇨🇴', 'Cali'], ['🇻🇪', 'Caracas'], ['🇵🇪', 'Lima'], ['🇲🇽', 'CDMX'], ['🇪🇨', 'Quito']]
  const bloques = []
  for (let i = 0; i < 64; i++) {
    const [b, c] = ciudades[i % ciudades.length]
    if (i === 10 || i === 11) { bloques.push(JOHAN); continue } // el mismo contacto, repetido
    if (i === 20) { bloques.push([`${b}${c} Ісп БО🇪🇸`, 'Вік : 1998-02-03', 'Якими мовами володіє : Español', 'Мобільний : +573110000020'].join('\n')); continue } // sin nombre
    if (i === 30) { bloques.push(otro(`Persona ${i}`, c, b, '', ['Актуальний номер Telegram/WhatsApp : Wpp 3120000030'])); continue }
    if (i === 40) { bloques.push(otro(`Persona ${i}`, c, b, '', ['Актуальний номер Telegram/WhatsApp : @persona_40'])); continue }
    bloques.push(otro(`Persona ${i}`, c, b, `+5730000${String(i).padStart(5, '0')}`))
  }
  const HOY_TEXTO = ['[12/17/2026 5:32 AM] Alejandro Lopez:', ...bloques].join('\n\n')
  const r6 = X.analizarMensajesTelegram(HOY_TEXTO)
  assert.strictEqual(r6.contactos.length, 64, `contó ${r6.contactos.length}`)
  assert.deepStrictEqual(r6.omitidos, [])
  assert.strictEqual(r6.contactos.filter((c) => c.nombre === 'Johan').length, 2) // el repetido entra las 2 veces
  assert.strictEqual(r6.contactos[20].nombre, 'Sin nombre')
  assert.strictEqual(r6.contactos[20].telefono, '+573110000020')
  assert.strictEqual(r6.contactos[19].telefono, '+573000000019') // el de arriba no se comió al de abajo
  assert.ok(r6.contactos.every((c) => c.telefono), 'todos tienen teléfono')
  // Lo mismo pegado sin líneas en blanco entre mensajes: también 64.
  assert.strictEqual(X.analizarMensajesTelegram(HOY_TEXTO.replace(/\n\n/g, '\n')).contactos.length, 64)
  // Con un bloque sin teléfono en el medio: sigue contando 64 y ese bloque se muestra como omitido.
  const conBasura = HOY_TEXTO.replace('[12/17/2026 5:32 AM] Alejandro Lopez:', '[12/17/2026 5:32 AM] Alejandro Lopez:\n\nІм`я : Nadie\nЯкими мовами володіє : Español')
  const r7 = X.analizarMensajesTelegram(conBasura)
  assert.strictEqual(r7.contactos.length, 64)
  assert.deepStrictEqual(r7.omitidos.map((o) => o.motivo), ['Sin teléfono: no es un contacto'])
  console.log('OK 6: el texto de hoy (64 con un encabezado de Telegram) cuenta 64')
}
console.log('TODO OK')
