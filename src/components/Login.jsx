import { useState } from 'react'
import { supabase } from '../lib/supabase.js'

export default function Login() {
  const [email, setEmail] = useState('')
  const [clave, setClave] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function entrar(e) {
    e.preventDefault()
    setEnviando(true)
    setError('')
    const { error: err } = await supabase.auth.signInWithPassword({ email, password: clave })
    if (err) {
      setError(
        err.status === 400
          ? 'Correo o contraseña incorrectos.'
          : 'No se pudo conectar. Revisa tu internet e inténtalo de nuevo.',
      )
    }
    setEnviando(false)
  }

  return (
    <main className="centro">
      <form className="tarjeta login" onSubmit={entrar}>
        <h1>CRM Alejos Team</h1>
        <p className="subtitulo">Inicia sesión para continuar</p>
        <label>
          Correo electrónico
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label>
          Contraseña
          <input type="password" value={clave} onChange={(e) => setClave(e.target.value)} required autoComplete="current-password" />
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </main>
  )
}
