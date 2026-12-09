// Prueba del idioma por usuario (Español por defecto, Português opcional).
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const fuente = fs.readFileSync(path.join(__dirname, '..', 'src', 'idioma.js'), 'utf8').replace(/^export /gm, '')
const I = new Function(fuente + '\nreturn { IDIOMAS, idiomaDeUsuario, fijarIdioma, tr, localeFechas, TEXTOS_PT };')()
const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8')

// 1) Idioma de cada persona: español por defecto; Vini en portugués hasta que elija otro.
assert.strictEqual(I.idiomaDeUsuario({ id: 'alejo', nombre: 'Alejo' }), 'es')
assert.strictEqual(I.idiomaDeUsuario({ id: 'vini', nombre: 'Vini' }), 'pt')
assert.strictEqual(I.idiomaDeUsuario({ id: 'x', nombre: 'VINÍ ' }), 'pt')
assert.strictEqual(I.idiomaDeUsuario({ id: 'vini', nombre: 'Vini', idioma: 'es' }), 'es')
assert.strictEqual(I.idiomaDeUsuario({ id: 'emiliana', nombre: 'Emiliana', idioma: 'pt' }), 'pt')
assert.strictEqual(I.idiomaDeUsuario({ id: 'lucas', nombre: 'Lucas', idioma: 'fr' }), 'es')
assert.strictEqual(I.idiomaDeUsuario(null), 'es')
console.log('OK 1: idioma por usuario')

// 2) En español todo queda igual (solo se llenan las variables).
I.fijarIdioma('es')
assert.strictEqual(I.tr('Hoy'), 'Hoy')
assert.strictEqual(I.tr('Faltan {n}', { n: 3 }), 'Faltan 3')
assert.strictEqual(I.tr('En tiempo: día 2 de 7'), 'En tiempo: día 2 de 7')
assert.strictEqual(I.localeFechas(), 'es-CO')
console.log('OK 2: español sin cambios')

// 3) En portugués se traduce la interfaz, pero los datos (nombres, notas) quedan tal cual.
I.fijarIdioma('pt')
assert.strictEqual(I.tr('Hoy'), 'Hoje')
assert.strictEqual(I.tr('Faltan {n}', { n: 3 }), 'Faltam 3')
assert.strictEqual(I.tr('Enviar a {nombre}', { nombre: 'Alejo' }), 'Enviar para Alejo')
assert.strictEqual(I.tr('En tiempo: día 4 de 7'), 'No prazo: dia 4 de 7')
assert.strictEqual(I.tr('Diciembre 2026'), 'Dezembro 2026')
assert.strictEqual(I.tr('El nombre no es claro ("ab12"). Escríbelo a mano.'), 'O nome não está claro ("ab12"). Escreva à mão.')
assert.strictEqual(I.tr('Juan Pérez'), 'Juan Pérez')
assert.strictEqual(I.tr('Tiene experiencia en ventas'), 'Tiene experiencia en ventas')
assert.strictEqual(I.tr(undefined), undefined)
assert.strictEqual(I.localeFechas(), 'pt-BR')
I.fijarIdioma('es')
console.log('OK 3: portugués')

// 4) Cada texto que la app pasa por tr("...") tiene su traducción, con las mismas variables.
function literalesDeTr(codigo) {
  const out = new Set()
  const re = /\btr\(/g
  let m
  while ((m = re.exec(codigo))) {
    let j = m.index + m[0].length, prof = 0
    const ini = j
    while (j < codigo.length) {
      const ch = codigo[j]
      if (ch === '"' || ch === '`') { const fin = ch; j++; while (codigo[j] !== fin) j += codigo[j] === '\\' ? 2 : 1; j++; continue }
      if ('([{'.includes(ch)) prof++
      else if (')]}'.includes(ch)) { if (prof === 0) break; prof-- }
      else if (ch === ',' && prof === 0) break
      j++
    }
    const arg = codigo.slice(ini, j)
    const lit = /(=== )?"((?:[^"\\]|\\.)*)"/g
    let l
    while ((l = lit.exec(arg))) if (!l[1]) out.add(l[2].replace(/\\"/g, '"'))
  }
  return out
}
const vars = (s) => (s.match(/\{\w+\}/g) || []).sort().join(',')
const faltan = []
for (const t of literalesDeTr(app)) {
  if (!Object.prototype.hasOwnProperty.call(I.TEXTOS_PT, t)) faltan.push(t)
  else assert.strictEqual(vars(I.TEXTOS_PT[t]), vars(t), 'variables distintas en: ' + t)
}
assert.deepStrictEqual(faltan, [], 'textos sin traducción')
console.log('OK 4: todos los textos de la app tienen traducción')

// 5) Textos que vienen de listas y de la lógica (menú, etapas, llamadas, comisiones, alertas).
const tramo = (a, b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a)))
const dinamicos = [
  ...[...tramo('const itemsLider', 'const items =').matchAll(/label: "([^"]+)"/g)].map((x) => x[1]),
  ...[...tramo('const ESTADOS_LLAMADA', 'const CUOTA_DIARIA_ENTREVISTA').matchAll(/label: "([^"]+)"/g)].map((x) => x[1]),
  ...[...tramo('const ETAPAS_PIPELINE', 'function etapaDe').matchAll(/label: "([^"]+)"/g)].map((x) => x[1]),
  ...[...tramo('const COMISION_CHECKPOINTS', '];').matchAll(/mensaje: "([^"]+)"/g)].map((x) => x[1]),
  ...[...tramo('function resumenComision', 'return { bono').matchAll(/estado = "([^"]+)"/g)].map((x) => x[1]),
  ...[...tramo('const ESTADO_TAREA_TEXTO', '\n').matchAll(/: "([^"]+)"/g)].map((x) => x[1]),
  ...[...tramo('function alertaExclusividad', 'function inicioYaLlego').matchAll(/texto: "([^"]+)"/g)].map((x) => x[1]),
  ...[...tramo('function proximaFechaCandidato', 'function fechaCorta').matchAll(/texto: "([^"]+)"/g)].map((x) => x[1]),
  ...[...tramo('const pasos = [', '];').matchAll(/"([^"]+)"\]/g)].map((x) => x[1]),
]
assert.ok(dinamicos.length > 40, 'se encontraron pocos textos: ' + dinamicos.length)
const sinTraducir = dinamicos.filter((t) => !Object.prototype.hasOwnProperty.call(I.TEXTOS_PT, t))
assert.deepStrictEqual(sinTraducir, [], 'textos de listas sin traducción')
console.log('OK 5: menú, etapas, estados y alertas traducidos')

// 6) Cambiar de idioma solo toca el campo "idioma" del propio usuario.
assert.ok(/u\.id === session\.id \? \{ \.\.\.u, idioma: id \} : u/.test(app))
console.log('TODO OK')
