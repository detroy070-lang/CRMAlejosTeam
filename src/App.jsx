import { useEffect, useState } from 'react'
import { supabase, configurado } from './lib/supabase.js'
import Login from './components/Login.jsx'
import Tablero from './components/Tablero.jsx'

export default function App() {
  const [sesion, setSesion] = useState(undefined)
  const [perfil, setPerfil] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!configurado) return
    supabase.auth.getSession().then(({ data }) => setSesion(data.session))
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSesion(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!sesion) {
      setPerfil(null)
      return
    }
    supabase
      .from('perfiles')
      .select('id, nombre, rol, activo')
      .eq('id', sesion.user.id)
      .single()
      .then(({ data, error: e }) => {
        if (e) setError('No se pudo cargar tu perfil.')
        setPerfil(data)
      })
  }, [sesion])

  if (!configurado) {
    return (
      <main className="centro">
        <div className="tarjeta">
          <h1>CRM Alejos Team</h1>
          <p>Falta configurar la conexión con la base de datos.</p>
        </div>
      </main>
    )
  }

  if (sesion === undefined) return <main className="centro">Cargando…</main>
  if (!sesion) return <Login />
  if (error) return <main className="centro">{error}</main>
  if (!perfil) return <main className="centro">Cargando…</main>

  if (!perfil.activo) {
    return (
      <main className="centro">
        <div className="tarjeta">
          <h1>Cuenta pendiente</h1>
          <p>Tu cuenta aún no está activa. Pídele al líder del equipo que la active.</p>
          <button className="secundario" onClick={() => supabase.auth.signOut()}>
            Cerrar sesión
          </button>
        </div>
      </main>
    )
  }

  return <Tablero perfil={perfil} />
}
