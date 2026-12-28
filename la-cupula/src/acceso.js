// ── Acceso del equipo (cuentas de Firebase) ──
//
// La persona sigue escribiendo su usuario y su contraseña de siempre. Por debajo, de esos dos datos
// sale una cuenta de Firebase (correo y clave derivados, nunca los reales), y la base solo responde a
// las cuentas anotadas en "accesos/<uid>" = { id, rol, activo } (ver firebase.rules.json).
//  - Cambiar la contraseña de alguien = cuenta nueva + quitar la anterior de "accesos".
//  - Desactivar a alguien = activo: false. La base deja de responderle en ese momento.
// "acceso_publico" guarda solo la clave web del proyecto (un dato público de Firebase). Mientras no
// exista, la app funciona exactamente como antes.

const RUTA_AUTH = "https://identitytoolkit.googleapis.com/v1/accounts";

const enHex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

export async function credencialesDe(usuario, clave) {
  const texto = new TextEncoder();
  const base = await crypto.subtle.importKey("raw", texto.encode(clave), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: texto.encode(`cupula|${String(usuario).trim().toLowerCase()}`), iterations: 210000 },
    base, 384,
  );
  const b = new Uint8Array(bits);
  return { correo: `u${enHex(b.slice(0, 16))}@example.com`, clave: enHex(b.slice(16)) };
}

const MENSAJES = {
  CONFIGURATION_NOT_FOUND: "Falta activar Authentication en Firebase.",
  OPERATION_NOT_ALLOWED: "Falta activar \"Correo electrónico/contraseña\" en Firebase, Authentication.",
  TOO_MANY_ATTEMPTS_TRY_LATER: "Firebase pidió esperar unos minutos. Vuelve a apretar el botón más tarde.",
};
export function mensajeDeAuth(codigo) {
  const c = String(codigo || "");
  if (/API key/i.test(c)) return "La clave web de Firebase no es correcta. Cópiala otra vez.";
  return MENSAJES[c.split(" ")[0]] || `Firebase respondió: ${c || "sin respuesta"}`;
}

async function pedirAuth(accion, apiKey, cuerpo, url = RUTA_AUTH) {
  const res = await fetch(`${url}:${accion}?key=${encodeURIComponent(apiKey)}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...cuerpo, returnSecureToken: true }),
  });
  const datos = await res.json().catch(() => null);
  if (!res.ok || !datos || !datos.localId) {
    const codigo = (datos && datos.error && datos.error.message) || `código ${res.status}`;
    throw Object.assign(new Error(mensajeDeAuth(codigo)), { codigo });
  }
  return datos.localId;
}

// Crea la cuenta de una persona (o encuentra la que ya tenía con esa misma contraseña) y devuelve su
// uid. No cambia la sesión de quien la está creando.
export async function uidPara(apiKey, usuario, clave, url) {
  const c = await credencialesDe(usuario, clave);
  const cuerpo = { email: c.correo, password: c.clave };
  try { return await pedirAuth("signUp", apiKey, cuerpo, url); } catch (e) {
    if (!/^EMAIL_EXISTS/.test(e.codigo || "")) throw e;
    return pedirAuth("signInWithPassword", apiKey, cuerpo, url);
  }
}

// Lista completa de accesos a partir de los usuarios. "sinClave" = los que no tienen contraseña hoy
// (tampoco pueden entrar hoy); el líder se la pone después en Usuarios.
export async function armarAccesos(apiKey, usuarios, url) {
  const accesos = {}, sinClave = [];
  for (const u of usuarios || []) {
    if (!u.password) { sinClave.push(u.nombre); continue; }
    const uid = await uidPara(apiKey, u.usuario, u.password, url);
    accesos[uid] = { id: u.id, rol: u.rol, activo: !u.desactivado };
  }
  return { accesos, sinClave };
}

// Qué hay que cambiar en "accesos" cuando el líder toca a una persona en Usuarios.
export function cambiosDeAcceso(accesos, usuario, uidNuevo) {
  const cambios = {};
  for (const [uid, a] of Object.entries(accesos || {})) {
    if (!a || a.id !== usuario.id) continue;
    if (uidNuevo && uid !== uidNuevo) cambios[uid] = null;
    else if (a.rol !== usuario.rol || a.activo !== !usuario.desactivado) cambios[uid] = { id: usuario.id, rol: usuario.rol, activo: !usuario.desactivado };
  }
  if (uidNuevo) cambios[uidNuevo] = { id: usuario.id, rol: usuario.rol, activo: !usuario.desactivado };
  return cambios;
}

export const esSinPermiso = (e) => /permission[_ ]denied/i.test(`${(e && e.code) || ""} ${(e && e.message) || e || ""}`);

// Limpieza al terminar: solo quedan cuentas de personas que están en Usuarios. Si la persona todavía
// tiene su contraseña guardada en la lista, solo vale la cuenta que sale de esa contraseña ("esperados").
export function depurarAccesos(accesos, esperados, usuarios) {
  const porId = new Map((usuarios || []).map((u) => [u.id, u]));
  const cambios = { ...esperados };
  for (const [uid, a] of Object.entries(accesos || {})) {
    if (esperados[uid]) continue;
    const u = a && porId.get(a.id);
    if (!u || u.password) cambios[uid] = null;
  }
  return cambios;
}
