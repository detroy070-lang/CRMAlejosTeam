// ===== Audios para Cúpula AI =====
// Antes el límite era 3.3MB por archivo (quedaba de cuando el servidor estaba en Vercel, que corta
// a 4.5MB). Con audios de buena calidad eso daba más o menos 1:30, así que los de 2 a 2:30 minutos
// fallaban. Ahora:
//  1) Se aceptan archivos de hasta 12MB tal cual (Gemini recibe hasta ~20MB por solicitud).
//  2) Si el archivo pesa más, el navegador lo convierte a voz liviana (WAV 16kHz mono, ~1.9MB por
//     minuto), que alcanza para audios de varios minutos y Gemini lo entiende igual de bien.

export const TAMANO_MAX_AUDIO_IA = 12 * 1024 * 1024; // lo que se manda a Gemini como máximo
export const FRECUENCIA_VOZ = 16000; // 16kHz: suficiente para voz, y Gemini la usa así por dentro

// Pasa un canal de audio de una frecuencia a otra (interpolación lineal). Función pura.
export function cambiarFrecuencia(muestras, frecuenciaOriginal, frecuenciaNueva) {
  if (frecuenciaOriginal === frecuenciaNueva) return Float32Array.from(muestras);
  const relacion = frecuenciaOriginal / frecuenciaNueva;
  const largo = Math.max(1, Math.floor(muestras.length / relacion));
  const salida = new Float32Array(largo);
  for (let i = 0; i < largo; i++) {
    const pos = i * relacion;
    const a = Math.floor(pos);
    const b = Math.min(a + 1, muestras.length - 1);
    const t = pos - a;
    salida[i] = muestras[a] * (1 - t) + muestras[b] * t;
  }
  return salida;
}

// Mezcla varios canales (estéreo, etc.) en uno solo.
export function mezclarCanales(canales) {
  if (canales.length === 1) return Float32Array.from(canales[0]);
  const largo = canales[0].length;
  const salida = new Float32Array(largo);
  for (let i = 0; i < largo; i++) {
    let suma = 0;
    for (const c of canales) suma += c[i];
    salida[i] = suma / canales.length;
  }
  return salida;
}

// Arma un archivo WAV (PCM 16 bits, mono) con las muestras dadas. Función pura.
export function codificarWav(muestras, frecuencia) {
  const bytesDatos = muestras.length * 2;
  const buffer = new ArrayBuffer(44 + bytesDatos);
  const v = new DataView(buffer);
  const texto = (pos, s) => { for (let i = 0; i < s.length; i++) v.setUint8(pos + i, s.charCodeAt(i)); };
  texto(0, "RIFF");
  v.setUint32(4, 36 + bytesDatos, true);
  texto(8, "WAVE");
  texto(12, "fmt ");
  v.setUint32(16, 16, true); // tamaño del bloque fmt
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, frecuencia, true);
  v.setUint32(28, frecuencia * 2, true); // bytes por segundo
  v.setUint16(32, 2, true); // bytes por muestra
  v.setUint16(34, 16, true); // bits por muestra
  texto(36, "data");
  v.setUint32(40, bytesDatos, true);
  let pos = 44;
  for (let i = 0; i < muestras.length; i++, pos += 2) {
    const s = Math.max(-1, Math.min(1, muestras[i]));
    v.setInt16(pos, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Uint8Array(buffer);
}

// "2:31" a partir de segundos.
export function formatoDuracion(segundos) {
  if (!isFinite(segundos) || segundos <= 0) return "";
  const s = Math.round(segundos);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function bytesABase64(bytes) {
  let binario = "";
  const trozo = 0x8000;
  for (let i = 0; i < bytes.length; i += trozo) binario += String.fromCharCode.apply(null, bytes.subarray(i, i + trozo));
  return btoa(binario);
}

function leerComoDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("No se pudo leer el audio."));
    reader.readAsDataURL(file);
  });
}

// Solo en el navegador: convierte el archivo a WAV 16kHz mono. Devuelve null si el navegador no
// puede leer ese formato (entonces se manda el original si el peso lo permite).
async function convertirAVozLiviana(file) {
  const Contexto = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
  if (!Contexto) return null;
  const ctx = new Contexto();
  try {
    const datos = await file.arrayBuffer();
    const audio = await new Promise((resolve, reject) => ctx.decodeAudioData(datos, resolve, reject));
    const canales = [];
    for (let c = 0; c < audio.numberOfChannels; c++) canales.push(audio.getChannelData(c));
    const mono = cambiarFrecuencia(mezclarCanales(canales), audio.sampleRate, FRECUENCIA_VOZ);
    return { bytes: codificarWav(mono, FRECUENCIA_VOZ), duracion: audio.duration };
  } catch {
    return null;
  } finally {
    try { ctx.close(); } catch {}
  }
}

// Prepara el audio del candidato para Cúpula AI: { nombre, tipo, base64, duracion }.
export async function prepararAudioParaIA(file) {
  const mb = (n) => (n / 1024 / 1024).toFixed(1).replace(".", ",");
  if (file.size <= TAMANO_MAX_AUDIO_IA) {
    const dataUrl = await leerComoDataUrl(file);
    return { nombre: file.name, tipo: file.type || "audio/ogg", base64: String(dataUrl).split(",")[1], duracion: 0 };
  }
  const liviano = await convertirAVozLiviana(file);
  if (!liviano) {
    throw new Error(`El audio pesa ${mb(file.size)}MB y este navegador no pudo comprimirlo (máximo ${mb(TAMANO_MAX_AUDIO_IA)}MB). Mándalo como nota de voz de WhatsApp (.ogg) o en .mp3.`);
  }
  if (liviano.bytes.length > TAMANO_MAX_AUDIO_IA) {
    throw new Error(`El audio dura ${formatoDuracion(liviano.duracion)} y es demasiado largo para Cúpula AI (máximo unos 6 minutos).`);
  }
  return { nombre: file.name, tipo: "audio/wav", base64: bytesABase64(liviano.bytes), duracion: liviano.duracion };
}
// ===== Fin audios para Cúpula AI =====
