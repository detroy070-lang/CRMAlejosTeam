export const ETAPAS = [
  { valor: 'nuevo', etiqueta: 'Nuevo' },
  { valor: 'contactado', etiqueta: 'Contactado' },
  { valor: 'interesado', etiqueta: 'Interesado' },
  { valor: 'cita', etiqueta: 'Cita' },
  { valor: 'cerrado', etiqueta: 'Cerrado' },
  { valor: 'perdido', etiqueta: 'Perdido' },
]

export const ESTADOS_LLAMADA = [
  { valor: 'sin_llamar', etiqueta: 'Sin llamar', color: 'gris' },
  { valor: 'no_contesta', etiqueta: 'No contesta', color: 'naranja' },
  { valor: 'buzon', etiqueta: 'Buzón de voz', color: 'naranja' },
  { valor: 'llamar_luego', etiqueta: 'Llamar luego', color: 'azul' },
  { valor: 'contesto', etiqueta: 'Contestó', color: 'verde' },
  { valor: 'numero_equivocado', etiqueta: 'Número equivocado', color: 'rojo' },
]

export const etiquetaEtapa = (v) => ETAPAS.find((e) => e.valor === v)?.etiqueta ?? v
export const estadoLlamada = (v) => ESTADOS_LLAMADA.find((e) => e.valor === v) ?? { etiqueta: v, color: 'gris' }

export const formatoFecha = (iso) =>
  iso ? new Date(iso).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' }) : ''
