const proximamente = [
  'Inicio de sesión para el líder y los agentes',
  'Embudo de prospectos con estado de llamadas',
  'Asignación y rotación de prospectos',
  'Asistencia, tareas y ranking',
  'Chat del equipo',
  'Embudo de candidatos',
]

export default function App() {
  return (
    <main className="contenedor">
      <h1>CRM Alejos Team</h1>
      <p className="subtitulo">El CRM del equipo está en construcción.</p>
      <section className="tarjeta">
        <h2>Próximamente</h2>
        <ul>
          {proximamente.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </main>
  )
}
