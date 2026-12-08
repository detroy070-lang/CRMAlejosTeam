// Prueba de la tabla de bonos (proyecto × vacante → bono base) y de los cambios del líder.
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8')
const desde = app.indexOf('const PROYECTO_GENERAL')
const hasta = app.indexOf('// ===== Fin tabulador de bonos (lógica) =====')
const B = new Function(app.slice(desde, hasta) + '\nreturn { TABULADOR_BONOS_BASE, PROYECTO_GENERAL, claveBono, tabuladorEfectivo, bonoBase, bonoGanadoPorDias, leerMontoBono };')()

// 1) La tabla trae las 75 filas de la hoja, con valores clave correctos.
const tabla = B.tabuladorEfectivo({})
assert.strictEqual(tabla.length, 75)
assert.strictEqual(B.bonoBase('Paraguay', 'Retención', {}).monto, 400)
assert.strictEqual(B.bonoBase('Colombia', 'TL de retención', {}).monto, 800)
assert.strictEqual(B.bonoBase('República Dominicana', 'Sales', {}).monto, 300)
assert.strictEqual(B.bonoBase('Annie', 'FTD Portugués sin experiencia', {}).monto, 200)
console.log('OK 1: 75 filas de la hoja')

// 2) Proyecto sin fila propia usa "Proyectos Generales / Otros"; sin datos devuelve null.
assert.deepStrictEqual(B.bonoBase('Leo', 'Sales con experiencia', {}), { monto: 200, proyectoUsado: B.PROYECTO_GENERAL })
assert.strictEqual(B.bonoBase('Leo', 'FTD Portugués con experiencia', {}), null)
assert.strictEqual(B.bonoBase(undefined, 'Retención', {}), null)
console.log('OK 2: respaldo general y datos faltantes')

// 3) El cambio del líder gana sobre la hoja; uno nuevo se agrega; uno inválido se ignora.
const cambios = {
  [B.claveBono('Paraguay', 'Retención')]: { proyecto: 'Paraguay', vacante: 'Retención', monto: 450, por: 'Alejo', ts: 1 },
  [B.claveBono('Leo', 'Brujos')]: { proyecto: 'Leo', vacante: 'Brujos', monto: 120 },
  [B.claveBono('Cali', 'Brujos')]: { proyecto: 'Cali', vacante: 'Brujos', monto: -5 },
}
assert.strictEqual(B.bonoBase('Paraguay', 'Retención', cambios).monto, 450)
assert.strictEqual(B.bonoBase('Leo', 'Brujos', cambios).monto, 120)
assert.strictEqual(B.bonoBase('Cali', 'Brujos', cambios).monto, 100)
assert.strictEqual(B.tabuladorEfectivo(cambios).length, 76)
assert.strictEqual(B.TABULADOR_BONOS_BASE['Paraguay']['Retención'], 400, 'la base no se modifica')
console.log('OK 3: cambios del líder')

// 4) Ganado por días: 0 antes del día 10, mitad desde el 10, completo desde el 20.
assert.strictEqual(B.bonoGanadoPorDias(400, 9), 0)
assert.strictEqual(B.bonoGanadoPorDias(400, 10), 200)
assert.strictEqual(B.bonoGanadoPorDias(400, 25), 400)
assert.strictEqual(B.bonoGanadoPorDias(null, 25), 0)
console.log('OK 4: ganado por días')

// 5) Montos escritos por el líder.
assert.strictEqual(B.leerMontoBono('400'), 400)
assert.strictEqual(B.leerMontoBono('$ 1.200'), 1200)
assert.strictEqual(B.leerMontoBono('abc'), null)
assert.strictEqual(B.leerMontoBono('-5'), null)
assert.strictEqual(B.leerMontoBono(''), null)
console.log('OK 5: lectura de montos')


// 6) Pagos: pagado, saldo y estado; el bono fijado manda sobre la tabla.
const B2 = new Function(app.slice(desde, hasta) + '\nreturn { resumenComision, montoBonoDe, claveBono };')()
const contratado = { bonoProyecto: 'Paraguay', bonoVacante: 'Retención' }
let r = B2.resumenComision(contratado, {}, 12)
assert.deepStrictEqual([r.bono, r.ganado, r.pagado, r.saldo, r.estado], [400, 200, 0, 200, 'Pendiente por pagar'])
r = B2.resumenComision({ ...contratado, pagos: [{ id: 'p1', monto: 200, ts: 1 }], bonoFijado: 400 }, {}, 25)
assert.deepStrictEqual([r.ganado, r.pagado, r.saldo, r.estado], [400, 200, 200, 'Pagado parcial'])
r = B2.resumenComision({ ...contratado, pagos: [{ id: 'p1', monto: 200 }, { id: 'p2', monto: 200 }], bonoFijado: 400 }, {}, 25)
assert.deepStrictEqual([r.saldo, r.estado], [0, 'Pagado completo'])
const subida = { [B2.claveBono('Paraguay', 'Retención')]: { proyecto: 'Paraguay', vacante: 'Retención', monto: 900 } }
assert.strictEqual(B2.montoBonoDe(contratado, subida), 900, 'sin pagos sigue la tabla')
assert.strictEqual(B2.montoBonoDe({ ...contratado, bonoFijado: 400 }, subida), 400, 'con bono fijado no cambia')
r = B2.resumenComision({ ...contratado, sePresento: false }, {}, 25)
assert.deepStrictEqual([r.ganado, r.estado], [0, 'Sin comisión aún'])
assert.strictEqual(B2.resumenComision({}, {}, 30).estado, 'Sin comisión aún', 'candidatos viejos sin proyecto')
console.log('OK 6: pagos, saldo y bono fijado')
console.log('TODO OK')
