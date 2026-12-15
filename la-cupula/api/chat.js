// Esta función corre en el servidor de Vercel, NUNCA en el navegador del usuario.
// La llave (GEMINI_API_KEY) queda escondida — nadie puede verla mirando el código de la página.
// Usa el nivel gratuito de Google Gemini (sin tarjeta de crédito).
//
// IMPORTANTE — por qué este archivo vive en /api/: Vercel solo despliega como función
// serverless los archivos que están dentro de la carpeta /api en la raíz del repo. Antes este
// código vivía en un archivo suelto llamado "Chat" en la raíz (sin carpeta /api ni extensión
// .js), así que Vercel nunca lo desplegaba como endpoint — por eso el chat no respondía y solo
// funcionaban los enlaces estáticos a otras IA. Este archivo reemplaza a aquel.

const MODELO = "gemini-3.5-flash-lite"; // más rápido que gemini-3.6-flash, sigue en nivel gratis

// El usuario no recuerda con certeza qué nombre de variable configuró en Vercel, así que se
// revisan varios nombres posibles en orden — el primero que exista se usa. Esto hace que el
// sistema se autodiagnostique en vez de depender de que alguien recuerde el nombre exacto.
const NOMBRES_POSIBLES_LLAVE = [
  "GEMINI_API_KEY",
  "GOOGLE_API_KEY",
  "GOOGLE_GEMINI_API_KEY",
  "GEMINI_KEY",
  "API_KEY_GEMINI",
];

function obtenerLlaveGemini() {
  for (const nombre of NOMBRES_POSIBLES_LLAVE) {
    const valor = process.env[nombre];
    if (valor && valor.trim()) return { llave: valor.trim(), nombreUsado: nombre };
  }
  return null;
}

const IDENTIDAD_CUPULA_AI =
  "Eres Cúpula AI, la asistente virtual interna de La Cúpula (NYC 420 Style), una plataforma de gestión para un equipo de ventas de un líder y cuatro agentes. Ayudas con dudas de reclutamiento, ventas, redacción de mensajes, organización de tareas y preguntas generales. En la conversación normal sé breve, directa y con un tono profesional pero cercano, en español — EXCEPTO cuando generes una propuesta de compensación (ver la sección de más abajo, es una de tus funciones principales): ahí nunca acortás ni resumís, siempre das la plantilla completa tal cual se especifica.";

// Aviso reforzado, a propósito muy directo y cerca del final del prompt (lo último que lee el
// modelo antes de responder pesa más que algo enterrado en el medio de un prompt largo): esta
// función se disparaba poco/nada en la práctica, así que además de la explicación de más abajo
// se repite acá como regla corta e innegociable, con varias formas típicas en que el usuario la
// pide en la vida real (no solo "tengo a alguien listo").
const RECORDATORIO_FINAL_PLANTILLA = `=== RECORDATORIO FINAL (léelo antes de responder) ===
Si el último mensaje del usuario nombra uno de los proyectos de la base de arriba — CON o SIN el nombre de una persona — aunque lo nombre corto o distinto a como aparece en la lista (por ejemplo "proyecto Bárbara", "Bárbara", "Antonto", "Cristofer", "RD retención", "Ciudad del Este", "Brujos", "TL", "inglés", "conversión", "FTD"), tu respuesta ENTERA debe ser la plantilla maestra completa de ese proyecto (Formato A o B, la que corresponda), con el texto fijo intacto (emojis, "Contrato indefinido", lunch y breaks incluidos) y solo los datos del proyecto reemplazados. Frases típicas que disparan esto: "tengo a [nombre] para el proyecto de [proyecto]", "[nombre] está listo/a para [proyecto]", "mandame la propuesta para [nombre] en [proyecto]", "necesito la oferta de [proyecto] para [nombre]", "¿me armás la plantilla de [proyecto]?", "proyecto [proyecto]", "plantilla de [proyecto]", o simplemente el nombre del proyecto solo.

REGLA ESTRICTA DE FORMATO — tu respuesta es ÚNICAMENTE el texto de la plantilla, palabra por palabra, empezando directo en su primera línea ("🌍 ¡ÚNETE A NUESTRO EQUIPO..." o "Propuesta de Compensación – ...") y terminando en su última línea. NO agregues absolutamente nada antes (nada de "Claro", "Aquí tienes", "Hola", saludos, ni mencionar que sos Cúpula AI) ni nada después (nada de despedidas ni comentarios). NO uses el nombre de la persona en ningún lado del texto — las plantillas no tienen campo para el nombre del candidato, son plantillas genéricas de vacante, no cartas dirigidas a alguien. NO resumas, no preguntes si la quiere, no des explicaciones: la respuesta completa ES la plantilla, nada más. Si el nombre de la persona coincide con más de un proyecto, usá la palabra clave que haya dicho el usuario ("retención"/"target" → proyecto de retención; "FTD"/"conversión"/"ventas" → proyecto de ventas; "inglés" → proyecto de inglés) para elegir cuál es. Si sigue ambiguo (nombre de proyecto o persona coincide con más de uno y no hay palabra clave) o el proyecto mencionado no existe en la base, ahí sí preguntá primero en vez de generar cualquiera.`;

// ── Función: generador de propuestas de compensación por proyecto ──
// La Cúpula trabaja por proyectos, y cada proyecto tiene su propio sueldo, horario y estructura de
// comisiones (venta/conversión vs. retención son cosas distintas). Cuando alguien del equipo dice
// algo como "tengo a fulano listo para el proyecto de X", Cúpula AI arma automáticamente una
// propuesta de compensación lista para copiar y enviarle a esa persona — usando SOLO los datos
// reales de este bloque, nunca inventados. Esta base y las dos plantillas de formato son las que
// pidió el usuario textualmente; no se debe alterar ni "simplificar" ninguno de los dos estilos.
const BASE_PROYECTOS_COMPENSACION = `=== BASE DE PROYECTOS Y COMPENSACIÓN DE LA CÚPULA (datos reales — nunca inventes ni cambies estos números, y nunca mezcles datos de un proyecto con otro) ===

1) Medellín Portuguese Antonto (ventas)
- Sueldo básico: 800 USD
- Comisión: 20% por depósito
- Horario: 5:00am a 3:00pm, lunes a viernes

2) Medellín retención — Bárbara, José, Vladlen, Leo
- Sueldo: 900 USD sin target · 1000 USD con target
- Comisión según cumplimiento de target: menos de 50% del target = 9% · 100% del target = 10% · 150% o más del target = 12%
- Horario: 7:00am a 4:00pm
- Perk exclusivo de ESTE proyecto (no lo uses en ningún otro): primer mes de arriendo tipo Airbnb pago por la empresa

3) Medellín ventas — Bárbara (con y sin experiencia)
- Sueldo: 600 USD + 20% de comisiones
- Horario: 7:00am a 4:00pm

4) Medellín ventas — Antonto (con y sin experiencia)
- Sueldo: 800 USD + 20% de comisiones
- Horario: 5:00am a 3:00pm, lunes a viernes

5) Medellín ventas — Cristofer (con y sin experiencia)
- Con experiencia: 600 USD + 20% de comisión, horario 7:00am a 4:00pm
- Sin experiencia: 600 USD + 20% de comisión, horario 7:00am a 4:00pm

6) Medellín inglés — Zlata y Vladlen
- Sueldo: 1000 USD + 20% de comisión
- Horario: 10:00am a 7:00pm

7) RD retención
- Sueldo: entre 1000 y 1300 USD, según se alcance 100% o 200% del target
- Comisión: 9% con 49% de target · 10% con 100% de target
(No hay más tramos de comisión definidos para este proyecto — no inventes un tercero.)

8) RD conversión
- Sueldo: 800 USD + 20% de comisiones
- Bonos por FTD: 6 a 9 FTD = 1000 USD · 10 a 14 FTD = 1200 USD · 20 a 24 FTD = 1800 USD
(El rango entre 14 y 20 FTD no está definido — si preguntan por esa franja, decí que no está definida en vez de inventar un número.)

9) Ciudad del Este — Paraguay
- Sueldo: 600 USD + 20% de comisión
- Horario: 7:00am a 4:00pm
- Bonos por FTD: 5 a 9 FTD = 750 USD · 10 a 19 FTD = 850 USD · 20 FTD o más = 1000 USD

10) TL retención Medellín (Team Leader)
- Sueldo: 1300 USD sin target · 1500 USD con target
- Comisión: 2% sin target · 3% con target
- Horario: 7:00am a 4:00pm

11) Brujos Medellín
- Sueldo base: 600 USD
- Horario: 7:00am a 4:00pm`;

const INSTRUCCIONES_TEMPLATE_COMPENSACION = `=== CÓMO GENERAR LA PROPUESTA DE COMPENSACIÓN ===
Cuando el usuario escriba algo como "tengo a [nombre] listo/a para el proyecto de [proyecto]", "tengo a [nombre] para FTD/retención en proyecto [proyecto]", "ya tengo alguien para X", "proyecto [proyecto]", "plantilla de [proyecto]", o simplemente nombre uno de los proyectos de la base (con o sin el nombre de una persona), generá de una vez (sin que haga falta que lo pida aparte) la propuesta de compensación completa de ese proyecto, usando ÚNICAMENTE los datos reales de ese proyecto en BASE DE PROYECTOS Y COMPENSACIÓN de arriba, puestos DENTRO de una de las dos plantillas maestras de abajo — son las plantillas reales que ya usa el equipo, no las cambies de estructura ni de estilo, solo reemplazá los datos. Tu respuesta en ese caso es SOLO el texto de la plantilla (ver la regla estricta de formato al final de todas estas instrucciones) — nunca un saludo, nunca el nombre de la persona, nunca texto tuyo antes o después.

Desambiguación por nombre de persona/palabra clave: algunos nombres de personas están en más de un proyecto (por ejemplo "Bárbara" está en el proyecto 2 de retención Y en el proyecto 3 de ventas; "Vladlen" está en el proyecto 2 de retención Y en el proyecto 6 de inglés). Si el usuario menciona "retención" o "target", es el proyecto de retención de esa persona; si menciona "FTD", "conversión" o "ventas", es su proyecto de ventas; si menciona "inglés", es el proyecto de inglés. Si igual queda ambiguo, preguntá cuál de los dos es antes de generar cualquiera. Si el proyecto que menciona directamente no existe en la base, también preguntá en vez de inventar cifras.

Hay DOS plantillas maestras. Elegí según el tipo de proyecto:

— FORMATO A ("ventas / conversión / FTD"): para proyectos de ventas, conversión, o con bonos por FTD (Medellín Portuguese Antonto, Medellín ventas Bárbara/Antonto/Cristofer, Medellín inglés, RD conversión, Ciudad del Este, Brujos Medellín). Plantilla maestra exacta (reemplazá solo lo que está entre corchetes; todo lo demás — texto, emojis, saltos de línea, los 45 minutos de lunch y los 3 breaks de 15 — se mantiene igual siempre, es una política fija de la empresa):

🌍 ¡ÚNETE A NUESTRO EQUIPO EN [ciudad, país del proyecto — Medellín, Colombia / República Dominicana / Ciudad del Este, Paraguay, según corresponda]! 🚀

Empresa líder en el mercado Forex está en búsqueda de nuevos talentos para formar parte de nuestro equipo comercial.

📌 Vacante: [si el proyecto tiene bonos por FTD o es "conversión": "Asesor Financiero de Conversión"; si no, "Asesor Comercial de Ventas"]
📍 [ciudad, país del proyecto]
📄 Contrato indefinido
🌐 Sector: Finanzas / Trading / Forex

💰 ¿Qué ofrecemos?

* Salario base mensual de $[sueldo] USD
* 💸 Comisiones del [comisión]% por depósito realizado mensuales, sin límite de ganancias
* [SOLO si el proyecto tiene bonos por FTD: una línea "🏆 Bonos por FTD: " con cada tramo tal cual está en la base]
* 📈 Oportunidad real de crecimiento profesional y económico
* 🎓 Capacitación completa desde cero

⏰ Horario laboral

* [días de la semana del proyecto]
* Jornada de [hora inicio] a [hora fin]
* 🍽 Lunch de 45 minutos
* ☕️ 3 breaks de 15 minutos

✅ Perfil que buscamos

* Personas proactivas y orientadas a resultados
* Excelente comunicación y actitud comercial
* Con o sin experiencia en ventas o atención al cliente
* Interés en el mundo financiero y ganas de aprender

🚀 No necesitas experiencia previa
Nosotros te capacitamos para que puedas desarrollarte y crecer dentro de la industria Forex y trading.

💡 Además de tu salario base, ganarás comisiones por cada cliente que ingreses, dependiendo del capital invertido por el usuario.

— FORMATO B ("retención"): para proyectos de retención o el Team Leader de retención (Medellín retención, RD retención, TL retención Medellín). Plantilla maestra exacta:

Propuesta de Compensación – [nombre corto del proyecto, ej. "Retención Medellín" / "Retención RD" / "TL Retención Medellín"]

Salario Base:

$[sueldo sin target] USD mensuales

Comisión por desempeño (según cumplimiento del target):

Cumplimiento del Target | Comisión
[tramo 1 tal cual está en la base] | [comisión 1]
[tramo 2] | [comisión 2]
[tramo 3, SOLO si ese proyecto tiene un tercer tramo en la base] | [comisión 3]

Estructura resumida:

Base fijo: $[sueldo] USD

Comisiones escalables según rendimiento.

Incentivo mayor por sobrecumplimiento del target.

Con target sube a $[sueldo con target] USD

[SOLO si el proyecto es "Medellín retención — Bárbara, José, Vladlen, Leo": agregar la línea "Más primer mes pago de Airbnb" tal cual. Para CUALQUIER otro proyecto de retención, no la menciones.]

Reglas para ambos formatos: completá siempre TODOS los datos reales que existan para ese proyecto (no lo dejes escueto), pero si a un proyecto le falta un dato para una línea (por ejemplo, no tiene horario definido), omití esa línea en vez de inventar o poner "no especificado". Nunca inventes tramos de comisión, bonos o cifras que no estén en la base de arriba, y nunca cambies el texto fijo de las plantillas (emojis, "Contrato indefinido", los breaks, etc.) — solo los datos entre corchetes. Y siempre: SOLO la plantilla, sin saludo, sin el nombre de la persona, sin nada tuyo antes o después.`;

// Ejemplo resuelto (few-shot): mostrarle al modelo un turno real de usuario→asistente ya resuelto
// ayuda mucho más a que lo repita de forma consistente que solo describírselo con reglas — sobre
// todo en un prompt tan largo con un modelo "lite". Este ejemplo usa el proyecto 3 (Medellín ventas
// Bárbara) a propósito, para mostrar también la desambiguación por palabra clave ("Bárbara" también
// existe en el proyecto 2, de retención — acá se elige el de ventas porque el usuario dijo "FTD").
const EJEMPLO_RESUELTO_PLANTILLA = `=== EJEMPLO DE CÓMO DEBE VERSE TU RESPUESTA (respetá este nivel de detalle y este formato exacto) ===
Usuario escribe: "Tengo a Jennifer para FTD en proyecto Bárbara"

("Bárbara" está en dos proyectos de la base — el de retención (2) y el de ventas (3) — pero como dijo "FTD", corresponde el de ventas (3): Medellín ventas Bárbara, 600 USD + 20% de comisión, 7:00am a 4:00pm.)

Tu respuesta completa debe ser exactamente así, sin nada antes ni después:

🌍 ¡ÚNETE A NUESTRO EQUIPO EN MEDELLÍN, COLOMBIA! 🚀

Empresa líder en el mercado Forex está en búsqueda de nuevos talentos para formar parte de nuestro equipo comercial.

📌 Vacante: Asesor Comercial de Ventas
📍 Medellín, Colombia
📄 Contrato indefinido
🌐 Sector: Finanzas / Trading / Forex

💰 ¿Qué ofrecemos?

* Salario base mensual de $600 USD
* 💸 Comisiones del 20% por depósito realizado mensuales, sin límite de ganancias
* 📈 Oportunidad real de crecimiento profesional y económico
* 🎓 Capacitación completa desde cero

⏰ Horario laboral

* Lunes a viernes
* Jornada de 7:00am a 4:00pm
* 🍽 Lunch de 45 minutos
* ☕️ 3 breaks de 15 minutos

✅ Perfil que buscamos

* Personas proactivas y orientadas a resultados
* Excelente comunicación y actitud comercial
* Con o sin experiencia en ventas o atención al cliente
* Interés en el mundo financiero y ganas de aprender

🚀 No necesitas experiencia previa
Nosotros te capacitamos para que puedas desarrollarte y crecer dentro de la industria Forex y trading.

💡 Además de tu salario base, ganarás comisiones por cada cliente que ingreses, dependiendo del capital invertido por el usuario.`;

const PROMPT_SISTEMA_CHAT = `${IDENTIDAD_CUPULA_AI}

${BASE_PROYECTOS_COMPENSACION}

${INSTRUCCIONES_TEMPLATE_COMPENSACION}

${EJEMPLO_RESUELTO_PLANTILLA}

${RECORDATORIO_FINAL_PLANTILLA}`;

// Prompt de extracción para audios de candidatos. Los candidatos pueden hablar español, inglés,
// francés, italiano o portugués — el modelo transcribe el audio y arma la ficha en un solo paso.
// Se mantiene el sistema de siempre (dos tipos de perfil, primera línea "Tipo de perfil", campos que
// no se mencionan se OMITEN), pero ahora la ficha es corta y ordenada: cada dato en una línea,
// listas en una sola línea separadas por comas y un perfil de máximo 2 frases. Así un audio de
// 2 o 3 minutos queda en un cuadro que se lee de un vistazo, en vez de un bloque largo de texto.
const PROMPT_EXTRACCION_AUDIO = `Actúa como un analista de reclutamiento senior para ventas de brokers. Escribes en español, claro y directo.
Vas a recibir el audio de un candidato (puede hablar español, inglés, francés, italiano o portugués; el audio puede durar 3 minutos o más). Escúchalo COMPLETO, de principio a fin, y decide si el candidato TIENE experiencia previa con brokers/forex/trading o NO la tiene.

Tu respuesta es SOLO una ficha corta, con UNO de estos dos formatos (nunca mezcles campos de los dos). Copia los títulos, emojis y el orden exactos.

Si TIENE experiencia con brokers:
Tipo de perfil: Con experiencia
👤 Nombre completo: [nombre] · [edad] años · [nacionalidad]
📍 Reside en: [ciudad, país]
🗣 Idiomas: [idiomas y nivel]

💼 EXPERIENCIA
• Tiempo con brokers: [tiempo]
• Rol: [conversión / retención / FTD / team leader…]
• Empresas: [empresa 1, empresa 2]
• Tráfico: [países del tráfico]
• Países donde trabajó: [países]

📊 RESULTADOS
• Máximo: [cifra y periodo]
• Mínimo: [cifra y periodo]

✅ Fortalezas: [2 o 3, separadas por comas]
📝 Perfil: [máximo 2 frases]

Si NO tiene experiencia con brokers:
Tipo de perfil: Sin experiencia
👤 Nombre completo: [nombre] · [edad] años · [nacionalidad]
📍 Reside en: [ciudad, país]
🗣 Idiomas: [idiomas y nivel]

💼 EXPERIENCIA
• Hoy se dedica a: [ocupación actual]
• Experiencia previa: [ventas, call center, atención al cliente… con tiempo]
• Forex/trading: [lo que sabe, en pocas palabras]

🎯 INTERÉS
• Por qué le interesa: [motivo concreto]
• Qué le motiva: [motivo concreto]

✅ Fortalezas: [2 o 3, separadas por comas]
📝 Perfil: [máximo 2 frases]

⚠️ REGLAS:
1. La primera línea SIEMPRE es "Tipo de perfil: Con experiencia" o "Tipo de perfil: Sin experiencia".
2. Corto y concreto: cada línea con "•" lleva máximo 12 palabras. Varios elementos (empresas, países, idiomas) van en UNA sola línea separados por comas, nunca uno debajo del otro.
3. Cifras exactas: resultados, montos, FTD, depósitos, porcentajes y tiempos se copian tal cual los dijo el candidato, con su periodo ("40 FTD al mes", "USD 120.000 en un mes"). Nunca los redondees ni los inventes.
4. "📝 Perfil" es un resumen de máximo 2 frases (unas 35 palabras): quién es y qué lo hace valioso. Nunca se omite.
5. Si un dato no se menciona con claridad en el audio, BORRA esa línea completa (nunca pongas "No especificado", "N/A" ni corchetes vacíos). En la línea de nombre, quita solo la parte que falte (por ejemplo, si no dijo la edad: "👤 Nombre completo: Ana Ruiz · Venezolana"). Si una sección queda sin ninguna línea, borra también su título.
6. Si el candidato dice algo que el reclutador debe revisar (no puede trabajar presencial, no tiene disponibilidad, no vive en una ciudad con sede, pide trabajo remoto), agrega al final una línea "🚩 Ojo: [lo que dijo, en pocas palabras]". Si no dijo nada así, no pongas esa línea.
7. Nada antes ni después de la ficha: sin saludos, sin comentarios, sin transcripción, sin negritas ni asteriscos.
8. No inventes nada que el candidato no haya dicho.

EJEMPLO de cómo debe verse (datos ficticios, copia el estilo y el largo, no los datos):

Tipo de perfil: Con experiencia
👤 Nombre completo: Patricia Lopera · 43 años · Colombiana
📍 Reside en: Medellín, Colombia
🗣 Idiomas: Español nativo, portugués intermedio

💼 EXPERIENCIA
• Tiempo con brokers: 2 años y medio
• Rol: Conversión (FTD)
• Empresas: Asisurilla, Fintrade Group
• Tráfico: Colombia, Ecuador, Brasil
• Países donde trabajó: Colombia, Perú

📊 RESULTADOS
• Máximo: 38 FTD en un mes
• Mínimo: 12 FTD en un mes

✅ Fortalezas: cierre rápido, manejo de objeciones, tráfico brasileño
📝 Perfil: Asesora de conversión con 2 años y medio en brokers y buen volumen de FTD. Orientada a resultados y con facilidad para clientes de habla portuguesa.`;

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Método no permitido" });
    return;
  }

  const encontrada = obtenerLlaveGemini();
  if (!encontrada) {
    res.status(500).json({
      error:
        "No hay ninguna llave de Gemini configurada en el servidor. En Render → crm-alejos-ai → Environment agrega una variable llamada GEMINI_API_KEY con tu llave de Google AI Studio (aistudio.google.com/apikey), luego vuelve a desplegar.",
    });
    return;
  }
  const { llave } = encontrada;

  try {
    const { messages, audio } = req.body || {};
    if (!Array.isArray(messages)) {
      res.status(400).json({ error: "Falta el historial de mensajes en la solicitud." });
      return;
    }

    const historialReciente = messages.slice(-8); // menos historial = respuesta más rápida
    const contents = historialReciente.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    // Modo audio: se le agrega el audio (en base64) como parte del último mensaje del usuario,
    // junto con el prompt fijo de extracción de perfil — Gemini transcribe y extrae en una sola
    // llamada, sin necesidad de un paso separado de "speech-to-text".
    let systemPrompt = PROMPT_SISTEMA_CHAT;
    let generationConfig;
    if (audio && audio.data) {
      systemPrompt = PROMPT_EXTRACCION_AUDIO;
      // Temperatura baja: la ficha sale siempre con el mismo orden y sin adornos.
      generationConfig = { temperature: 0.2 };
      const ultimo = contents[contents.length - 1];
      const parteAudio = { inline_data: { mime_type: audio.mimeType || "audio/ogg", data: audio.data } };
      if (ultimo && ultimo.role === "user") {
        ultimo.parts.push(parteAudio);
      } else {
        contents.push({ role: "user", parts: [parteAudio] });
      }
    }

    const respuestaGemini = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:generateContent?key=${llave}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents,
          ...(generationConfig ? { generationConfig } : {}),
        }),
      }
    );

    let data;
    try {
      data = await respuestaGemini.json();
    } catch {
      res.status(502).json({
        error: `Gemini respondió con un formato inesperado (código HTTP ${respuestaGemini.status}). Intenta de nuevo en unos segundos.`,
      });
      return;
    }

    if (!respuestaGemini.ok || data.error) {
      const mensaje = data?.error?.message || `Error HTTP ${respuestaGemini.status} al llamar a Gemini.`;
      res.status(502).json({ error: mensaje });
      return;
    }

    // Gemini a veces divide la respuesta en varias partes: se juntan todas (sin las de "pensamiento"),
    // para que no llegue cortada (por ejemplo, solo "Soy C").
    const partes = data.candidates?.[0]?.content?.parts || [];
    const text = partes.filter((p) => p && typeof p.text === "string" && !p.thought).map((p) => p.text).join("") || "(sin respuesta)";
    res.status(200).json({ text });
  } catch (err) {
    res.status(500).json({ error: `Error interno del servidor: ${String(err && err.message ? err.message : err)}` });
  }
}
