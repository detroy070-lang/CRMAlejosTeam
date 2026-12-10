// ===== Idioma de la app (Español / Português) =====
// Cada usuario puede ver la app en español (por defecto) o en portugués. Solo se traduce la
// interfaz (menús, botones, títulos, avisos). Los datos (nombres, notas, comentarios, proyectos,
// vacantes) se muestran tal cual se guardaron.
//
// Uso: tr("Texto en español") devuelve el texto en el idioma activo. Si una frase no está en el
// diccionario, se muestra en español (nunca se rompe nada). Con variables:
//   tr("Faltan {n}", { n: 3 })  →  "Faltan 3"  /  "Faltam 3"

export const IDIOMAS = [
  { id: "es", label: "Español" },
  { id: "pt", label: "Português" },
];
export const IDIOMA_POR_DEFECTO = "es";
export const IDIOMA_STORAGE_KEY = "cupula_idioma";

// Si alguien todavía no eligió idioma, se usa este según su nombre (Vini es de Brasil).
// En cuanto la persona (o el líder en "Usuarios") elige uno, manda lo elegido.
export const IDIOMA_PREFERIDO_POR_NOMBRE = { vini: "pt" };

function normalizarNombre(nombre) {
  return String(nombre == null ? "" : nombre).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

export function idiomaDeUsuario(u) {
  if (!u) return IDIOMA_POR_DEFECTO;
  if (u.idioma === "es" || u.idioma === "pt") return u.idioma;
  const nombre = normalizarNombre(u.nombre);
  const primero = nombre.split(/\s+/)[0];
  return IDIOMA_PREFERIDO_POR_NOMBRE[nombre] || IDIOMA_PREFERIDO_POR_NOMBRE[primero] || IDIOMA_POR_DEFECTO;
}

let idiomaActual = IDIOMA_POR_DEFECTO;
export function fijarIdioma(id) { idiomaActual = id === "pt" ? "pt" : "es"; }
export function idiomaActivo() { return idiomaActual; }
// Formato de fechas según el idioma (los dos usan día/mes).
export function localeFechas() { return idiomaActual === "pt" ? "pt-BR" : "es-CO"; }

const MESES_PT = {
  Enero: "Janeiro", Febrero: "Fevereiro", Marzo: "Março", Abril: "Abril", Mayo: "Maio", Junio: "Junho",
  Julio: "Julho", Agosto: "Agosto", Septiembre: "Setembro", Octubre: "Outubro", Noviembre: "Novembro", Diciembre: "Dezembro",
};

// Textos que vienen de la lógica con un número o un dato adentro.
export const PATRONES_PT = [
  [/^En tiempo: día (\d+) de 7$/, "No prazo: dia $1 de 7"],
  [/^El nombre no es claro \("(.*)"\)\. Escríbelo a mano\.$/, "O nome não está claro (\"$1\"). Escreva à mão."],
  [/^(Enero|Febrero|Marzo|Abril|Mayo|Junio|Julio|Agosto|Septiembre|Octubre|Noviembre|Diciembre) (\d{4})$/, (m, mes, anio) => `${MESES_PT[mes]} ${anio}`],
];

export const TEXTOS_PT = {
  // Menú y sesión
  "Hoy": "Hoje",
  "Resumen": "Resumo",
  "Tráfico": "Tráfego",
  "Importar": "Importar",
  "Asistencia": "Presença",
  "Candidatos": "Candidatos",
  "Comisiones": "Comissões",
  "Bonos": "Bônus",
  "Tareas": "Tarefas",
  "Mis tareas": "Minhas tarefas",
  "Ranking": "Ranking",
  "Chat": "Chat",
  "Cúpula AI": "Cúpula AI",
  "Cúpula Games": "Cúpula Games",
  "Papelera": "Lixeira",
  "Usuarios": "Usuários",
  "LÍDER": "LÍDER",
  "AGENTE": "AGENTE",
  "NIVEL": "NÍVEL",
  "IDIOMA": "IDIOMA",
  "CERRAR SESIÓN": "SAIR",

  // Inicio de sesión
  "Ingresa usuario y contraseña.": "Digite usuário e senha.",
  "ESCANEANDO IDENTIDAD...": "ESCANEANDO IDENTIDADE...",
  "IDENTIDAD VERIFICADA": "IDENTIDADE VERIFICADA",
  "ACCESO DENEGADO": "ACESSO NEGADO",
  "Usuario o contraseña incorrectos.": "Usuário ou senha incorretos.",
  "SISTEMA INTERNO — ACCESO RESTRINGIDO": "SISTEMA INTERNO — ACESSO RESTRITO",
  "USUARIO": "USUÁRIO",
  "Tu usuario": "Seu usuário",
  "CONTRASEÑA": "SENHA",
  "INGRESAR": "ENTRAR",

  // Hoy
  "Primero guarda la asistencia de hoy.": "Primeiro salve a presença de hoje.",
  "El líder aún no pasa la asistencia de hoy.": "O líder ainda não registrou a presença de hoje.",
  "Nadie está presente hoy para recibir contactos.": "Ninguém está presente hoje para receber contatos.",
  "Te toca a ti.": "É a sua vez.",
  "PRÓXIMO CONTACTO PARA": "PRÓXIMO CONTATO PARA",
  "Importar contactos →": "Importar contatos →",
  "Pasar asistencia →": "Registrar presença →",
  "POR LLAMAR HOY": "PARA LIGAR HOJE",
  "Faltan {n}": "Faltam {n}",
  "Al día": "Em dia",
  "No hay contactos de hoy sin llamar.": "Não há contatos de hoje sem ligação.",
  "y {n} más": "e mais {n}",
  "Llamar ahora →": "Ligar agora →",
  "EXCLUSIVIDAD": "EXCLUSIVIDADE",
  "1 vencida": "1 vencida",
  "{n} vencidas": "{n} vencidas",
  "{n} en atención": "{n} em atenção",
  "Todo en tiempo": "Tudo no prazo",
  "Ningún candidato está cerca de perder la exclusividad.": "Nenhum candidato está perto de perder a exclusividade.",
  "Revisar entrevistas →": "Revisar entrevistas →",
  "Ver mis candidatos →": "Ver meus candidatos →",
  "Vencida: pasaron 7 días o más": "Vencida: passaram 7 dias ou mais",
  "Atención: día 6, volver a postular mañana": "Atenção: dia 6, candidatar de novo amanhã",
  "Atención: día 5 de 7": "Atenção: dia 5 de 7",

  // Resumen del agente
  "META DEL MES: {n} CONTRATACIONES EFECTIVAS (+2 DÍAS)": "META DO MÊS: {n} CONTRATAÇÕES EFETIVAS (+2 DIAS)",
  "¡Meta cumplida!": "Meta cumprida!",
  "Falta 1 contratación": "Falta 1 contratação",
  "Faltan {n} contrataciones": "Faltam {n} contratações",
  "Avance": "Progresso",
  "Efectividad": "Efetividade",
  "1 alerta de exclusividad": "1 alerta de exclusividade",
  "{n} alertas de exclusividad": "{n} alertas de exclusividade",
  "Enviados a entrevista": "Enviados para entrevista",
  "Empezaron a trabajar": "Começaram a trabalhar",
  "Efectivas (+2 días)": "Efetivas (+2 dias)",
  "Bienvenido, {nombre}": "Bem-vindo, {nombre}",
  "1 TAREA PENDIENTE HOY": "1 TAREFA PENDENTE HOJE",
  "{n} TAREAS PENDIENTES HOY": "{n} TAREFAS PENDENTES HOJE",
  "Nivel": "Nível",
  "PUNTOS TOTALES": "PONTOS TOTAIS",
  "TAREAS DE HOY": "TAREFAS DE HOJE",
  "META DE HOY: ENVIADOS A ENTREVISTA": "META DE HOJE: ENVIADOS PARA ENTREVISTA",
  "{a} de {b}": "{a} de {b}",
  "Cumplida": "Cumprida",
  "MIS TAREAS": "MINHAS TAREFAS",
  "Pendiente": "Pendente",
  "En progreso": "Em andamento",
  "Completada": "Concluída",
  "Vencida": "Vencida",

  // Tráfico
  "No se pudo copiar solo — copia este texto manualmente (ya está seleccionado, solo Ctrl+C):": "Não deu para copiar automaticamente — copie este texto manualmente (já está selecionado, só Ctrl+C):",
  "asignado a": "atribuído a",
  "Idiomas": "Idiomas",
  "Experiencia": "Experiência",
  "Desechado": "Descartado",
  "Restaurar a la bandeja": "Restaurar para a lista",
  "Desechar (no se borra, solo se esconde)": "Descartar (não apaga, só esconde)",
  "Enviar a la papelera": "Enviar para a lixeira",
  "Llamado:": "Ligação:",
  "Se llamó en el intento {n}": "Ligou na tentativa {n}",
  "Contestó": "Atendeu",
  "No interesado": "Sem interesse",
  "Enviado al líder": "Enviado ao líder",
  "Disponible por 10 minutos desde el envío": "Disponível por 10 minutos após o envio",
  "Deshacer envío": "Desfazer envio",
  "Enviar al líder →": "Enviar ao líder →",
  "Contesta": "Atende",
  "No responde": "Não responde",
  "Cuelga": "Desliga",
  "Interesado": "Interessado",
  "Contactar más tarde": "Contatar mais tarde",
  "Envía requisitos": "Envia requisitos",
  "Por WhatsApp": "Por WhatsApp",
  "Por Telegram": "Por Telegram",
  "Apto para entrevista": "Apto para entrevista",
  "No apto": "Não apto",
  "En documentación": "Em documentação",
  "En polígrafo": "No polígrafo",
  "Tráfico de contactos": "Tráfego de contatos",
  "TOTAL DE PERSONAS EN TRÁFICO": "TOTAL DE PESSOAS NO TRÁFEGO",
  "PERSONAS EN TRÁFICO DE {nombre}": "PESSOAS NO TRÁFEGO DE {nombre}",
  "Incluye {n} desechados": "Inclui {n} descartados",
  "Ver por día": "Ver por dia",
  "POR DÍA (día en que le llegó)": "POR DIA (dia em que chegou)",
  "No tiene contactos en Tráfico.": "Não tem contatos no Tráfego.",
  "Sin fecha": "Sem data",
  "← Día anterior": "← Dia anterior",
  "Día siguiente →": "Próximo dia →",
  "Copia lo del día seleccionado (1 contacto) — Tráfico no cambia, solo se copia.": "Copia o dia selecionado (1 contato) — o Tráfego não muda, só é copiado.",
  "Copia lo del día seleccionado ({n} contactos) — Tráfico no cambia, solo se copia.": "Copia o dia selecionado ({n} contatos) — o Tráfego não muda, só é copiado.",
  "Copiado ✓ — pégalo en Sheets": "Copiado ✓ — cole no Sheets",
  "Copiar para Google Sheets": "Copiar para o Google Sheets",
  "CUOTA DE HOY — ENVIADOS A ENTREVISTA": "COTA DE HOJE — ENVIADOS PARA ENTREVISTA",
  "AGREGAR CANDIDATO NUEVO": "ADICIONAR NOVO CANDIDATO",
  "Nombre": "Nome",
  "Teléfono": "Telefone",
  "País": "País",
  "Agregar": "Adicionar",
  "Buscar por nombre o teléfono...": "Buscar por nome ou telefone...",
  "Todos": "Todos",
  "Pendientes por llamar": "Pendentes para ligar",
  "No contestó": "Não atendeu",
  "Desechados": "Descartados",
  "Todos los países": "Todos os países",
  "Todos los agentes": "Todos os agentes",
  "Solo los míos": "Só os meus",
  "Mis asignados": "Meus atribuídos",
  "Ver todos": "Ver todos",
  "No hay contactos que coincidan.": "Nenhum contato encontrado.",
  "AGREGADOS POR TI HOY — ya están en Candidatos": "ADICIONADOS POR VOCÊ HOJE — já estão em Candidatos",
  "En Candidatos": "Em Candidatos",
  "RECIÉN ENVIADOS": "RECÉM-ENVIADOS",
  "Actualización": "Atualização",
  "Ocultar enviados anteriormente": "Ocultar enviados anteriormente",
  "Ver enviados anteriormente ({n} más, este día)": "Ver enviados anteriormente (mais {n}, neste dia)",
  "ÚLTIMA TANDA": "ÚLTIMO LOTE",
  "ÚLTIMA": "ÚLTIMO",
  "Tanda {t} · {hora} · {rango}": "Lote {t} · {hora} · {rango}",
  "LIBRO DE ESTE DÍA — cada tanda es una página, de la primera a la última": "LIVRO DESTE DIA — cada lote é uma página, do primeiro ao último",
  "llegó a las {hora}": "chegou às {hora}",
  "Tanda que llegó a las {hora}": "Lote que chegou às {hora}",
  "1 contacto": "1 contato",
  "{n} contactos": "{n} contatos",
  "Copiar esta tanda": "Copiar este lote",
  "Copiar todo el día ({n})": "Copiar o dia todo ({n})",
  "Copiar solo la última tanda ({hora} · {n})": "Copiar só o último lote ({hora} · {n})",
  "Solo copia lo que llegó ESTE día (nada de días anteriores). Orden: de la tanda más vieja a la más nueva y, dentro de cada tanda, por agente.": "Só copia o que chegou NESTE dia (nada de dias anteriores). Ordem: do lote mais antigo ao mais novo e, dentro de cada lote, por agente.",
  "Columnas: Nombre · Edad · Idioma · Ciudad · Número de teléfono · Información. Tráfico no cambia, solo se copia.": "Colunas: Nome · Idade · Idioma · Cidade · Número de telefone · Informação. O Tráfego não muda, só é copiado.",

  // Importar
  "Importar contactos de Telegram": "Importar contatos do Telegram",
  "Falta llenar la asistencia de hoy": "Falta preencher a presença de hoje",
  "Antes de repartir contactos, ve a la pestaña \"Asistencia\" en el menú y marca quién llegó hoy. El reparto solo va a considerar a las personas presentes.": "Antes de distribuir contatos, vá à aba \"Presença\" no menu e marque quem chegou hoje. A distribuição só considera as pessoas presentes.",
  "Nadie fue marcado como presente hoy en Asistencia — no hay a quién repartir contactos.": "Ninguém foi marcado como presente hoje em Presença — não há para quem distribuir contatos.",
  "ÚLTIMO CONTACTO IMPORTADO — busca este nombre en Telegram para saber desde dónde seguir": "ÚLTIMO CONTATO IMPORTADO — procure este nome no Telegram para saber de onde continuar",
  "Tanda de las {hora}, {fecha}": "Lote das {hora}, {fecha}",
  "Última importación: {n} contacto(s), hace un momento.": "Última importação: {n} contato(s), há pouco.",
  "Deshacer última importación": "Desfazer última importação",
  "PRESENTES HOY": "PRESENTES HOJE",
  "¿Reiniciar el orden de reparto? El siguiente turno vuelve a empezar en el primer agente. Esto NO borra candidatos ni nada más.": "Reiniciar a ordem de distribuição? A próxima vez volta para o primeiro agente. Isso NÃO apaga candidatos nem nada mais.",
  "Reiniciar orden de reparto": "Reiniciar ordem de distribuição",
  "ELEGIR QUIÉN RECIBE EL PRÓXIMO CONTACTO:": "ESCOLHER QUEM RECEBE O PRÓXIMO CONTATO:",
  "Guarda primero los contactos analizados (o quítalos) para poder cambiar el turno.": "Salve primeiro os contatos analisados (ou remova-os) para poder mudar a vez.",
  "Después de esa persona, el reparto sigue el orden normal.": "Depois dessa pessoa, a distribuição segue a ordem normal.",
  "Mensajes de Telegram": "Mensagens do Telegram",
  "Tabla de la hoja de Tráfico": "Tabela da planilha de Tráfego",
  "COPIA LAS FILAS DE LA HOJA (INCLUYE LA FILA DE TÍTULOS) Y PÉGALAS AQUÍ": "COPIE AS LINHAS DA PLANILHA (INCLUINDO A LINHA DE TÍTULOS) E COLE AQUI",
  "PEGA AQUÍ TODOS LOS MENSAJES DEL GRUPO (separados por un espacio en blanco entre cada uno)": "COLE AQUI TODAS AS MENSAGENS DO GRUPO (separadas por uma linha em branco entre cada uma)",
  "Nota: esto solo procesa mensajes de texto. Los que llegan como foto/imagen no se pueden leer automáticamente aquí — pásalos manualmente o súbelos como imagen en el chat con Claude para que los transcriba.": "Nota: isto só processa mensagens de texto. As que chegam como foto/imagem não podem ser lidas automaticamente aqui — passe-as manualmente ou envie a imagem no chat com o Claude para ele transcrever.",
  "Analizar tabla": "Analisar tabela",
  "Analizar mensajes": "Analisar mensagens",
  "Próximo contacto para:": "Próximo contato para:",
  "{n} CONTACTO(S) DETECTADO(S) — REVISA Y CORRIGE ANTES DE CONFIRMAR": "{n} CONTATO(S) DETECTADO(S) — REVISE E CORRIJA ANTES DE CONFIRMAR",
  "Confirmar e importar todos": "Confirmar e importar todos",
  "{n} NO SE AGREGAN — REVÍSALOS Y PÁSALOS A MANO SI HACE FALTA": "{n} NÃO SERÃO ADICIONADOS — REVISE E PASSE À MÃO SE PRECISAR",
  "(mensaje vacío)": "(mensagem vazia)",
  "No se detectó ningún contacto con teléfono en el texto pegado. Revisa el formato e intenta de nuevo.": "Nenhum contato com telefone foi detectado no texto colado. Revise o formato e tente de novo.",
  "ASIGNADO A": "ATRIBUÍDO A",
  "Quitar": "Remover",
  "no tiene un número de teléfono claro": "não tem um número de telefone claro",
  "no tiene número de teléfono": "não tem número de telefone",
  "el número de teléfono no es claro": "o número de telefone não está claro",
  "ya está en la app (mismo número o Telegram)": "já está no app (mesmo número ou Telegram)",
  "No se encontró la línea del nombre. Escríbelo a mano.": "Não foi encontrada a linha do nome. Escreva à mão.",
  "La fila no tiene nombre. Escríbelo a mano.": "A linha não tem nome. Escreva à mão.",
  "La primera fila debe tener los títulos de la hoja (por ejemplo: Nombre, Numero telefono). Copia también la fila de títulos.": "A primeira linha deve ter os títulos da planilha (por exemplo: Nombre, Numero telefono). Copie também a linha de títulos.",
  "No se pudo leer el texto pegado. No se importó nada. Revisa el formato e intenta de nuevo.": "Não foi possível ler o texto colado. Nada foi importado. Revise o formato e tente de novo.",

  // Candidatos
  "Comentarios ({c}) y documentos ({d})": "Comentários ({c}) e documentos ({d})",
  "Adjuntar documento": "Anexar documento",
  "Escribe un comentario...": "Escreva um comentário...",
  "Enviar": "Enviar",
  "¿Sacar a {nombre} de Candidatos? Vuelve a Tráfico, no se borra del todo.": "Tirar {nombre} de Candidatos? Volta para o Tráfego, não é apagado.",
  "Buscar por nombre...": "Buscar por nome...",
  "Todas las etapas": "Todas as etapas",
  "Esperando entrevista": "Aguardando entrevista",
  "En revisión de documentos": "Em revisão de documentos",
  "Listo para trabajar": "Pronto para trabalhar",
  "Enviado al agente": "Enviado ao agente",
  "Exclusividad: atención o vencida": "Exclusividade: atenção ou vencida",
  "No hay candidatos en esta etapa todavía.": "Ainda não há candidatos nesta etapa.",
  "Ver solo lo principal": "Ver só o principal",
  "Ver todo el detalle": "Ver todos os detalhes",
  "NOMBRE": "NOME",
  "PROYECTO": "PROJETO",
  "VACANTE": "VAGA",
  "ETAPA": "ETAPA",
  "PRÓXIMA FECHA": "PRÓXIMA DATA",
  "Agente": "Agente",
  "Proyecto": "Projeto",
  "Vacante": "Vaga",
  "Próxima fecha": "Próxima data",
  "Cita de polígrafo": "Agendamento do polígrafo",
  "Empieza a trabajar": "Começa a trabalhar",
  "Vence la exclusividad": "Vence a exclusividade",
  "Ver menos ▴": "Ver menos ▴",
  "Ver más ▾": "Ver mais ▾",
  "Sacar de Candidatos (no pasó, no siguió, etc.)": "Tirar de Candidatos (não passou, não continuou, etc.)",
  "Sacar de Candidatos": "Tirar de Candidatos",
  "Enviado a entrevista": "Enviado para entrevista",
  "Entrevista aprobada": "Entrevista aprovada",
  "Documentos aprobados": "Documentos aprovados",
  "Polígrafo aprobado": "Polígrafo aprovado",
  "Enviar a {nombre}": "Enviar para {nombre}",
  "Enviado a {nombre}": "Enviado para {nombre}",
  "LISTO PARA EMPEZAR — define la fecha y hora de inicio": "PRONTO PARA COMEÇAR — defina a data e hora de início",
  "Fecha de inicio guardada": "Data de início salva",
  "Esperando que el líder complete el proceso (entrevista → documentos → polígrafo).": "Aguardando o líder completar o processo (entrevista → documentos → polígrafo).",
  "¿Fue a trabajar?": "Foi trabalhar?",
  "Sí": "Sim",
  "Días trabajados": "Dias trabalhados",
  "Contratado: ya trabajó 2 días o más": "Contratado: já trabalhou 2 dias ou mais",
  "No asistió": "Não compareceu",

  // Comisiones
  "Día {n}": "Dia {n}",
  "Inicio": "Início",
  "Proceso terminado": "Processo encerrado",
  "Día 2 · Primera meta": "Dia 2 · Primeira meta",
  "Día 10 · Mitad del bono": "Dia 10 · Metade do bônus",
  "Día 20 · Bono completo": "Dia 20 · Bônus completo",
  "🎯 Primera meta cumplida: ya trabajó 2 días.": "🎯 Primeira meta cumprida: já trabalhou 2 dias.",
  "💰 Ya trabajó 10 días: la mitad del bono está asegurada.": "💰 Já trabalhou 10 dias: metade do bônus está garantida.",
  "🏆 Ya trabajó 20 días: bono completo ganado. ¡Felicitaciones!": "🏆 Já trabalhou 20 dias: bônus completo ganho. Parabéns!",
  "Aún no llega a la primera meta (falta 1 día).": "Ainda não chegou à primeira meta (falta 1 dia).",
  "Aún no llega a la primera meta (faltan {n} días).": "Ainda não chegou à primeira meta (faltam {n} dias).",
  "Proyecto…": "Projeto…",
  "Vacante…": "Vaga…",
  "Bono base": "Bônus base",
  "fijado": "fixado",
  "general": "geral",
  "No asistió ($0)": "Não compareceu ($0)",
  "Ganado hasta hoy": "Ganho até hoje",
  "Sin bono en la tabla para esta combinación.": "Sem bônus na tabela para esta combinação.",
  "Elige proyecto y vacante para ver el bono.": "Escolha projeto e vaga para ver o bônus.",
  "Pagado completo": "Pago completo",
  "Pagado parcial": "Pago parcial",
  "Pendiente por pagar": "Pendente de pagamento",
  "Sin comisión aún": "Sem comissão ainda",
  "Pagado": "Pago",
  "Saldo por cobrar": "Saldo a receber",
  "Registrar pago": "Registrar pagamento",
  "Quitar este pago (fue un error)": "Remover este pagamento (foi um erro)",
  "Terminó su proceso en el día {n}": "Encerrou o processo no dia {n}",
  "quedó con:": "ficou com:",
  "quedó sin llegar a la primera meta.": "ficou sem chegar à primeira meta.",
  "Reanudar (fue un error)": "Retomar (foi um erro)",
  "Marcar que ya no continúa": "Marcar que não continua mais",
  "¿Marcar que {nombre} ya no continúa trabajando? El conteo de días queda congelado tal como está ahora mismo (se puede reanudar después si fue un error).": "Marcar que {nombre} não continua mais trabalhando? A contagem de dias fica congelada como está agora (dá para retomar depois se foi um erro).",
  "Monto pagado a {agente} por {nombre} (saldo {saldo}):": "Valor pago a {agente} por {nombre} (saldo {saldo}):",
  "Monto no válido.": "Valor inválido.",
  "¿Quitar el pago de {monto} del {fecha}?": "Remover o pagamento de {monto} de {fecha}?",
  "Ganado": "Ganho",
  "Saldo": "Saldo",
  "Todavía no hay nadie con fecha de inicio registrada.": "Ainda não há ninguém com data de início registrada.",
  "TOTAL DEL EQUIPO": "TOTAL DA EQUIPE",

  // Bonos
  "Escribe un monto válido en dólares (solo números, por ejemplo 400).": "Digite um valor válido em dólares (só números, por exemplo 400).",
  "¿Volver {combinacion} al valor de la hoja ({monto})?": "Voltar {combinacion} ao valor da planilha ({monto})?",
  "Escribe el nombre del proyecto.": "Digite o nome do projeto.",
  "Esa combinación ya existe: edítala en la tabla.": "Essa combinação já existe: edite-a na tabela.",
  "Bono base por contratación, según el proyecto y la vacante. Los valores vienen de la hoja \"Tabla de bonos\".": "Bônus base por contratação, conforme o projeto e a vaga. Os valores vêm da planilha \"Tabla de bonos\".",
  "Como líder puedes cambiar cualquier monto; el cambio lo ve todo el equipo al instante.": "Como líder você pode mudar qualquer valor; a equipe toda vê a mudança na hora.",
  "Solo el líder puede cambiar los montos.": "Só o líder pode mudar os valores.",
  "Si un proyecto no tiene esa vacante, se usa el valor de \"{general}\".": "Se um projeto não tem essa vaga, usa-se o valor de \"{general}\".",
  "Buscar proyecto o vacante": "Buscar projeto ou vaga",
  "Agregar proyecto o vacante": "Adicionar projeto ou vaga",
  "Monto ($)": "Valor ($)",
  "No hay resultados.": "Sem resultados.",
  "Guardar": "Salvar",
  "Cancelar": "Cancelar",
  "agregado": "adicionado",
  "hoja": "planilha",
  "Editar": "Editar",
  "Restaurar": "Restaurar",
};

export function tr(texto, vars) {
  if (texto === null || texto === undefined) return texto;
  let s = String(texto);
  if (idiomaActual === "pt") {
    if (Object.prototype.hasOwnProperty.call(TEXTOS_PT, s)) s = TEXTOS_PT[s];
    else {
      for (const [re, reemplazo] of PATRONES_PT) {
        if (re.test(s)) { s = s.replace(re, reemplazo); break; }
      }
    }
  }
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : m));
  return s;
}
// ===== Fin idioma =====
