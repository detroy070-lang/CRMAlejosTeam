// Servidor pequeño para Cúpula AI en Render.
// Usa SIN CAMBIOS la misma función de siempre (api/chat.js, la que antes corría en Vercel):
// mismo prompt, mismo modelo y misma llave GEMINI_API_KEY (configurada en Render, nunca en el código).
import http from "node:http";
import handler from "../api/chat.js";

const PUERTO = process.env.PORT || 3000;
// Los audios de candidatos van en base64 (~33% más pesados): un audio de 12MB llega como ~16MB.
const LIMITE_BYTES = 20 * 1024 * 1024;

function adaptarRespuesta(res) {
  res.status = (codigo) => { res.statusCode = codigo; return res; };
  res.json = (datos) => {
    if (!res.headersSent) res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(datos));
    return res;
  };
  return res;
}

const servidor = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") { res.statusCode = 204; res.end(); return; }
  adaptarRespuesta(res);
  if (req.url === "/" || req.url === "/salud") { res.status(200).json({ ok: true }); return; }
  if (!req.url.startsWith("/api/chat")) { res.status(404).json({ error: "No encontrado" }); return; }

  let tamano = 0;
  const partes = [];
  req.on("data", (parte) => {
    tamano += parte.length;
    if (tamano > LIMITE_BYTES) { res.status(413).json({ error: "El archivo es demasiado pesado." }); req.destroy(); return; }
    partes.push(parte);
  });
  req.on("end", async () => {
    if (res.writableEnded) return;
    try {
      req.body = partes.length ? JSON.parse(Buffer.concat(partes).toString("utf8")) : {};
    } catch {
      res.status(400).json({ error: "La solicitud no es JSON válido." });
      return;
    }
    try {
      await handler(req, res);
    } catch (err) {
      if (!res.writableEnded) res.status(500).json({ error: String(err && err.message ? err.message : err) });
    }
  });
});

servidor.listen(PUERTO, () => console.log(`Cúpula AI escuchando en el puerto ${PUERTO}`));
