// Prueba de Cúpula AI: audios largos (2 a 3 minutos) y ficha corta del candidato.
const fs = require('fs')
const path = require('path')
const assert = require('assert')

const fuente = fs.readFileSync(path.join(__dirname, '..', 'src', 'audioIA.js'), 'utf8').replace(/^export /gm, '')
const A = new Function(fuente + '\nreturn { TAMANO_MAX_AUDIO_IA, FRECUENCIA_VOZ, cambiarFrecuencia, mezclarCanales, codificarWav, formatoDuracion };')()
const app = fs.readFileSync(path.join(__dirname, '..', 'src', 'App.jsx'), 'utf8')
const servidor = fs.readFileSync(path.join(__dirname, '..', 'servidor-ai', 'server.mjs'), 'utf8')

// 1) Ya no hay tope de 3.3MB: el límite nuevo es 12MB y el servidor acepta el base64 de eso.
assert.ok(!/TAMANO_MAX_AUDIO\s*=\s*3\.3/.test(app), 'sigue el tope viejo de 3.3MB')
assert.ok(app.includes('prepararAudioParaIA(file)'), 'App.jsx no usa prepararAudioParaIA')
assert.strictEqual(A.TAMANO_MAX_AUDIO_IA, 12 * 1024 * 1024)
const limiteServidor = Number(servidor.match(/LIMITE_BYTES = (\d+) \* 1024 \* 1024/)[1]) * 1024 * 1024
assert.ok(limiteServidor > A.TAMANO_MAX_AUDIO_IA * 4 / 3 + 64 * 1024, 'el servidor no aguanta un audio de 12MB en base64')
console.log('OK 1: límites de tamaño')

// 2) Un audio de 2:30 a 128kbps (mp3 típico, ~2.4MB) y uno de 3:00 a 256kbps (~5.8MB) entran directo.
assert.ok(150 * 128000 / 8 <= A.TAMANO_MAX_AUDIO_IA)
assert.ok(180 * 256000 / 8 <= A.TAMANO_MAX_AUDIO_IA)
// Si pesa más, se comprime a WAV 16kHz mono: 2:30 ocupa ~4.8MB y 6 minutos aún caben.
assert.ok(44 + 150 * A.FRECUENCIA_VOZ * 2 < A.TAMANO_MAX_AUDIO_IA)
assert.ok(44 + 360 * A.FRECUENCIA_VOZ * 2 < A.TAMANO_MAX_AUDIO_IA)
console.log('OK 2: duraciones de 2 a 3 minutos caben')

// 3) WAV bien armado (encabezado, mono, 16 bits, 16kHz) y muestras recortadas a [-1, 1].
const wav = A.codificarWav(Float32Array.from([0, 0.5, -0.5, 2, -2]), 16000)
const v = new DataView(wav.buffer)
const txt = (p, n) => String.fromCharCode(...wav.slice(p, p + n))
assert.strictEqual(txt(0, 4), 'RIFF')
assert.strictEqual(txt(8, 4), 'WAVE')
assert.strictEqual(txt(36, 4), 'data')
assert.strictEqual(v.getUint16(22, true), 1)
assert.strictEqual(v.getUint32(24, true), 16000)
assert.strictEqual(v.getUint16(34, true), 16)
assert.strictEqual(v.getUint32(40, true), 10)
assert.strictEqual(wav.length, 54)
assert.strictEqual(v.getInt16(44 + 6, true), 32767)
assert.strictEqual(v.getInt16(44 + 8, true), -32768)
console.log('OK 3: WAV')

// 4) Cambio de frecuencia y mezcla de canales.
const seg48k = new Float32Array(48000).fill(0.25)
const seg16k = A.cambiarFrecuencia(seg48k, 48000, 16000)
assert.strictEqual(seg16k.length, 16000)
assert.ok(Math.abs(seg16k[100] - 0.25) < 1e-6)
const mono = A.mezclarCanales([Float32Array.from([1, 0]), Float32Array.from([0, 1])])
assert.deepStrictEqual(Array.from(mono), [0.5, 0.5])
assert.strictEqual(A.formatoDuracion(151), '2:31')
assert.strictEqual(A.formatoDuracion(0), '')
console.log('OK 4: frecuencia, canales y duración')

// 5) El servidor manda el audio a Gemini con la ficha nueva y temperatura baja.
;(async () => {
  const { default: handler } = await import(path.join(__dirname, '..', 'api', 'chat.js'))
  process.env.GEMINI_API_KEY = 'llave-de-prueba'
  let enviado = null
  global.fetch = async (_url, opciones) => {
    enviado = JSON.parse(opciones.body)
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: 'Tipo de perfil: Sin experiencia' }] } }] }) }
  }
  const res = {
    codigo: 0, datos: null,
    status(c) { this.codigo = c; return this },
    json(d) { this.datos = d; return this },
  }
  await handler({ method: 'POST', body: { messages: [{ role: 'user', content: '🎤 Audio enviado: a.ogg (2:31)' }], audio: { mimeType: 'audio/ogg', data: 'QUJD' } } }, res)
  assert.strictEqual(res.codigo, 200)
  const prompt = enviado.system_instruction.parts[0].text
  assert.ok(prompt.includes('Tipo de perfil: Con experiencia'))
  assert.ok(prompt.includes('📊 RESULTADOS'))
  assert.ok(prompt.includes('máximo 2 frases'))
  assert.ok(!prompt.includes('3 a 5 líneas'), 'sigue la regla vieja del perfil largo')
  assert.strictEqual(enviado.generationConfig.temperature, 0.2)
  const partes = enviado.contents[enviado.contents.length - 1].parts
  assert.strictEqual(partes[partes.length - 1].inline_data.data, 'QUJD')
  console.log('OK 5: ficha nueva en el servidor')

  // 6) El chat normal no cambia: sin audio no hay generationConfig y usa el prompt de siempre.
  await handler({ method: 'POST', body: { messages: [{ role: 'user', content: 'hola' }] } }, res)
  assert.strictEqual(enviado.generationConfig, undefined)
  assert.ok(enviado.system_instruction.parts[0].text.startsWith('Eres Cúpula AI'))
  console.log('OK 6: chat normal sin cambios')
})().catch((e) => { console.error(e); process.exit(1) })
