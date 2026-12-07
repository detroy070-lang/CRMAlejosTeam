import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { ETAPAS, ESTADOS_LLAMADA, estadoLlamada, formatoFecha } from '../lib/catalogos.js'

const VACIO = { nombre: '', telefono: '', email: '', origen: '', notas: '', etapa: 'nuevo', proxima_llamada: '', agente_id: '' }

// Convierte una fecha ISO al formato de <input type="datetime-local"> en hora local.
const aLocal = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export default function FichaProspecto({ id, perfil, equipo, nombreAgente, alCerrar, alGuardar }) {
  const esLider = perfil.rol === 'lider'
  const esNuevo = id === null
  const [datos, setDatos] = useState(esNuevo ? { ...VACIO, agente_id: esLider ? '' : perfil.id } : null)
  const [llamadas, setLlamadas] = useState([])
  const [nota, setNota] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function cargarLlamadas() {
    const { data } = await supabase
      .from('llamadas')
      .select('id, resultado, nota, agente_id, creado_en')
      .eq('prospecto_id', id)
      .order('creado_en', { ascending: false })
    setLlamadas(data ?? [])
  }

  useEffect(() => {
    if (esNuevo) return
    supabase
      .from('prospectos')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data, error: e }) => {
        if (e) return setError('No se pudo abrir el prospecto.')
        setDatos({
          ...data,
          telefono: data.telefono ?? '',
          email: data.email ?? '',
          origen: data.origen ?? '',
          notas: data.notas ?? '',
          agente_id: data.agente_id ?? '',
          proxima_llamada: aLocal(data.proxima_llamada),
        })
      })
    cargarLlamadas()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const cambiar = (campo) => (e) => setDatos({ ...datos, [campo]: e.target.value })

  async function guardar(e) {
    e.preventDefault()
    setGuardando(true)
    setError('')
    const fila = {
      nombre: datos.nombre.trim(),
      telefono: datos.telefono.trim() || null,
      email: datos.email.trim() || null,
      origen: datos.origen.trim() || null,
      notas: datos.notas.trim() || null,
      etapa: datos.etapa,
      proxima_llamada: datos.proxima_llamada ? new Date(datos.proxima_llamada).toISOString() : null,
      agente_id: esLider ? datos.agente_id || null : perfil.id,
    }
    const { error: err } = esNuevo
      ? await supabase.from('prospectos').insert(fila)
      : await supabase.from('prospectos').update(fila).eq('id', id)
    setGuardando(false)
    if (err) return setError('No se pudo guardar. Revisa los datos e inténtalo de nuevo.')
    await alGuardar()
    alCerrar()
  }

  async function registrarLlamada(resultado) {
    setError('')
    const { error: err } = await supabase
      .from('llamadas')
      .insert({ prospecto_id: id, resultado, nota: nota.trim() || null, agente_id: perfil.id })
    if (err) return setError('No se pudo registrar la llamada.')
    setNota('')
    await cargarLlamadas()
    await alGuardar()
    const { data } = await supabase.from('prospectos').select('estado_llamada').eq('id', id).single()
    if (data) setDatos((d) => ({ ...d, estado_llamada: data.estado_llamada }))
  }

  async function borrar() {
    if (!window.confirm('¿Borrar este prospecto y su historial de llamadas?')) return
    const { error: err } = await supabase.from('prospectos').delete().eq('id', id)
    if (err) return setError('No se pudo borrar.')
    await alGuardar()
    alCerrar()
  }

  return (
    <div className="fondo" onClick={alCerrar}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-cabecera">
          <h2>{esNuevo ? 'Nuevo prospecto' : datos?.nombre || 'Prospecto'}</h2>
          <button className="secundario" onClick={alCerrar} aria-label="Cerrar">
            ✕
          </button>
        </div>

        {!datos && !error && <p>Cargando…</p>}
        {error && <p className="error">{error}</p>}

        {datos && (
          <>
            <form className="formulario" onSubmit={guardar}>
              <label>
                Nombre
                <input value={datos.nombre} onChange={cambiar('nombre')} required />
              </label>
              <div className="fila">
                <label>
                  Teléfono
                  <input type="tel" value={datos.telefono} onChange={cambiar('telefono')} />
                </label>
                <label>
                  Correo
                  <input type="email" value={datos.email} onChange={cambiar('email')} />
                </label>
              </div>
              <div className="fila">
                <label>
                  Etapa
                  <select value={datos.etapa} onChange={cambiar('etapa')}>
                    {ETAPAS.map((e) => (
                      <option key={e.valor} value={e.valor}>
                        {e.etiqueta}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Origen
                  <input value={datos.origen} onChange={cambiar('origen')} placeholder="Facebook, referido…" />
                </label>
              </div>
              <div className="fila">
                <label>
                  Próxima llamada
                  <input type="datetime-local" value={datos.proxima_llamada} onChange={cambiar('proxima_llamada')} />
                </label>
                <label>
                  Agente
                  {esLider ? (
                    <select value={datos.agente_id} onChange={cambiar('agente_id')}>
                      <option value="">Sin asignar</option>
                      {equipo.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input value={nombreAgente(datos.agente_id)} disabled />
                  )}
                </label>
              </div>
              <label>
                Notas
                <textarea rows={3} value={datos.notas} onChange={cambiar('notas')} />
              </label>
              <div className="acciones">
                <button type="submit" disabled={guardando}>
                  {guardando ? 'Guardando…' : 'Guardar'}
                </button>
                {esLider && !esNuevo && (
                  <button type="button" className="peligro" onClick={borrar}>
                    Borrar
                  </button>
                )}
              </div>
            </form>

            {!esNuevo && (
              <section className="llamadas">
                <h3>
                  Llamadas · estado actual:{' '}
                  <span className={`etiqueta ${estadoLlamada(datos.estado_llamada).color}`}>
                    {estadoLlamada(datos.estado_llamada).etiqueta}
                  </span>
                </h3>
                <input placeholder="Nota de la llamada (opcional)" value={nota} onChange={(e) => setNota(e.target.value)} />
                <div className="botones-llamada">
                  {ESTADOS_LLAMADA.filter((e) => e.valor !== 'sin_llamar').map((e) => (
                    <button key={e.valor} type="button" className={`etiqueta-boton ${e.color}`} onClick={() => registrarLlamada(e.valor)}>
                      {e.etiqueta}
                    </button>
                  ))}
                </div>
                <ul className="historial">
                  {llamadas.map((l) => (
                    <li key={l.id}>
                      <span className={`etiqueta ${estadoLlamada(l.resultado).color}`}>{estadoLlamada(l.resultado).etiqueta}</span>
                      <span className="historial-meta">
                        {formatoFecha(l.creado_en)} · {nombreAgente(l.agente_id)}
                      </span>
                      {l.nota && <span className="historial-nota">{l.nota}</span>}
                    </li>
                  ))}
                  {llamadas.length === 0 && <li className="vacio">Aún no hay llamadas registradas.</li>}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  )
}
