// Acceso del equipo: credenciales derivadas y cambios de acceso (sin red, datos inventados).
const assert = require('assert')
const path = require('path')
const { pathToFileURL } = require('url')
;(async () => {
  const A = await import(pathToFileURL(path.join(__dirname, '..', 'src', 'acceso.js')))
  const c1 = await A.credencialesDe('Ana', 'x1'), c2 = await A.credencialesDe(' ana ', 'x1'), c3 = await A.credencialesDe('ana', 'X1')
  assert.deepStrictEqual(c1, c2); assert.notStrictEqual(c1.correo, c3.correo)
  assert.ok(c1.clave.length >= 32 && !c1.correo.includes('ana'))
  console.log('OK 1: mismo usuario y contraseña = misma cuenta; mayúsculas de la contraseña cuentan')

  const accesos = { viejo: { id: 'ana', rol: 'agente', activo: true }, otro: { id: 'beto', rol: 'lider', activo: true } }
  assert.deepStrictEqual(A.cambiosDeAcceso(accesos, { id: 'ana', rol: 'agente' }, 'nuevo'), { viejo: null, nuevo: { id: 'ana', rol: 'agente', activo: true } })
  assert.deepStrictEqual(A.cambiosDeAcceso(accesos, { id: 'ana', rol: 'agente', desactivado: true }), { viejo: { id: 'ana', rol: 'agente', activo: false } })
  assert.deepStrictEqual(A.cambiosDeAcceso(accesos, { id: 'ana', rol: 'agente' }), {})
  console.log('OK 2: cambiar contraseña quita la cuenta anterior; desactivar la apaga')

  const usuarios = [{ id: 'ana', password: 'x1' }, { id: 'beto', password: null }]
  const sucio = { bueno: { id: 'ana' }, intruso: { id: 'ana' }, otro: { id: 'beto' }, fantasma: { id: 'nadie' } }
  assert.deepStrictEqual(A.depurarAccesos(sucio, { bueno: { id: 'ana' } }, usuarios), { bueno: { id: 'ana' }, intruso: null, fantasma: null })
  console.log('OK 3: la limpieza saca cuentas que no son del equipo')
  assert.ok(A.esSinPermiso({ code: 'PERMISSION_DENIED' }) && A.esSinPermiso(new Error('Permission denied')) && !A.esSinPermiso(new Error('network')))
})().catch((e) => { console.error(e); process.exit(1) })
