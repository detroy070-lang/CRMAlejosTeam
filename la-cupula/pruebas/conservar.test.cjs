// Un guardado con una lista incompleta (pantalla con copia vieja) NUNCA borra contactos de Tráfico.
// Solo se borran los ids que la papelera pide borrar a propósito.
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8')
const ini = app.indexOf('function conservarFaltantes')
const fin = app.indexOf('// Escribe en Firebase SOLO')
const { conservarFaltantes } = new Function(app.slice(ini, fin) + '\nreturn { conservarFaltantes };')()

const actual = [{ id: 'c3', nombre: 'Rosemary', telefono: '3114360875' }, { id: 'c2', nombre: 'Rosemary', telefono: '31140875' }, { id: 'c1', nombre: 'Ana' }]
// 1) Otra pantalla guarda un cambio sobre una copia vieja que no tenía c3 ni c2: no se pierden.
const vieja = [{ id: 'c1', nombre: 'Ana', intento1: true }]
const r1 = conservarFaltantes(actual, vieja)
assert.deepStrictEqual(r1.map((c) => c.id).sort(), ['c1', 'c2', 'c3'])
assert.strictEqual(r1.find((c) => c.id === 'c1').intento1, true, 'el cambio sí se guarda')
console.log('OK 1: una copia vieja no borra contactos (ni los repetidos)')
// 2) Vaciar papelera: solo se borra lo pedido.
const r2 = conservarFaltantes(actual, [actual[2]], ['c2'])
assert.deepStrictEqual(r2.map((c) => c.id).sort(), ['c1', 'c3'])
console.log('OK 2: la papelera sí borra lo que se pide')
// 3) Lista completa: se devuelve igual.
assert.strictEqual(conservarFaltantes(actual, actual), actual)
console.log('OK 3: sin faltantes no cambia nada')
