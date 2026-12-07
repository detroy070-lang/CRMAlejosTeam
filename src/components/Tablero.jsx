import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { ETAPAS, estadoLlamada } from '../lib/catalogos.js'
import FichaProspecto from './FichaProspecto.jsx'

export default function Tablero({ perfil }) {
  const esLider = perfil.rol === 'lider'
  const [prospectos, setProspectos] = useState([])
  const [equipo, setEquipo] = useState([])
  const [filtroAgente, setFiltroAgente] = useState('todos')
  const [busqueda, setBusqueda] = useState('')
  const [abierto, setAbierto] = useState(null) // id, 'nuevo' o null
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    const { data, error: e } = await supabase
      .from('prospectos')
      .select('id, nombre, telefono, etapa, estado_llamada, proxima_llamada, agente_id, actualizado_en')
      .order('actualizado_en', { ascending: false })
    if (e) setError('No se pudieron cargar los prospectos.')
    else setProspectos(data)
  }, [])

  useEffect(() => {
    cargar()
    supabase
      .from('perfiles')
      .select('id, nombre, rol, activo')
      .eq('activo', true)
      .order('nombre')
      .then(({ data }) => setEquipo(data ?? []))
  }, [cargar])

  const nombreAgente = useMemo(() => {
    const mapa = Object.fromEntries(equipo.map((p) => [p.id, p.nombre]))
    return (id) => (id ? mapa[id] ?? '—' : 'Sin asignar')
  }, [equipo])

  const visibles = prospectos.filter((p) => {
    if (esLider && filtroAgente !== 'todos') {
      if (filtroAgente === 'sin_asignar' ? p.agente_id : p.agente_id !== filtroAgente) return false
    }
    const q = busqueda.trim().toLowerCase()
    return !q || p.nombre.toLowerCase().includes(q) || (p.telefono ?? '').includes(q)
  })

  return (
    <div className="app">
      <header className="barra">
        <strong>CRM Alejos Team</strong>
        <span className="usuario">
          {perfil.nombre} · {esLider ? 'Líder' : 'Agente'}
          <button className="secundario" onClick={() => supabase.auth.signOut()}>
            Cerrar sesión
          </button>
        </span>
      </header>

      <div className="herramientas">
        <button onClick={() => setAbierto('nuevo')}>+ Nuevo prospecto</button>
        <input placeholder="Buscar por nombre o teléfono" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        {esLider && (
          <select value={filtroAgente} onChange={(e) => setFiltroAgente(e.target.value)}>
            <option value="todos">Todos los agentes</option>
            <option value="sin_asignar">Sin asignar</option>
            {equipo.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && <p className="error">{error}</p>}

      <div className="columnas">
        {ETAPAS.map((etapa) => {
          const lista = visibles.filter((p) => p.etapa === etapa.valor)
          return (
            <section key={etapa.valor} className="columna">
              <h2>
                {etapa.etiqueta} <span className="contador">{lista.length}</span>
              </h2>
              {lista.map((p) => {
                const estado = estadoLlamada(p.estado_llamada)
                return (
                  <button key={p.id} className="ficha" onClick={() => setAbierto(p.id)}>
                    <span className="ficha-nombre">{p.nombre}</span>
                    {p.telefono && <span className="ficha-tel">{p.telefono}</span>}
                    <span className={`etiqueta ${estado.color}`}>{estado.etiqueta}</span>
                    {esLider && <span className="ficha-agente">{nombreAgente(p.agente_id)}</span>}
                  </button>
                )
              })}
              {lista.length === 0 && <p className="vacio">Sin prospectos</p>}
            </section>
          )
        })}
      </div>

      {abierto && (
        <FichaProspecto
          id={abierto === 'nuevo' ? null : abierto}
          perfil={perfil}
          equipo={equipo}
          nombreAgente={nombreAgente}
          alCerrar={() => setAbierto(null)}
          alGuardar={cargar}
        />
      )}
    </div>
  )
}
