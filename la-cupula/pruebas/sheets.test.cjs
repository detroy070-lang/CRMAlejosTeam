// Prueba de "Copiar para Google Sheets": mismo orden que la tabla original de Tráfico.
// Nombre | Edad | Idioma | Ciudad | Número de teléfono | Información
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8')
const desde = app.indexOf('// ===== Copiar para Google Sheets =====')
const hasta = app.indexOf('// ===== Fin copiar para Google Sheets =====')
const S = new Function(app.slice(desde, hasta) + '\nreturn { filaParaSheets, textoParaSheets };')()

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
const raro = { nombre: 'Ana\tRara', telefono: '1', comentarios: [{ autorId: 'importacion', texto: 'Línea 1\nLínea 2' }] }
assert.deepStrictEqual(S.filaParaSheets(raro).split('\t'), ['Ana Rara', '', '', '', '1', 'Línea 1 Línea 2'])
assert.strictEqual(S.textoParaSheets([importado, telegram]).split('\n').length, 2)
console.log('OK 3: celdas limpias')
console.log('TODO OK')
