# CRM Alejos Team

CRM del equipo (líder y agentes). Toda la interfaz está en español.

## Tecnología

- React + Vite (interfaz)
- Supabase (base de datos e inicio de sesión), proyecto `crm-alejos-team`
- Render (alojamiento como sitio estático, se despliega desde `main`)

## Desarrollo local

```bash
npm install
npm run dev
```

No subas claves ni contraseñas al repositorio. Las variables de entorno van en Vercel o en un archivo `.env.local` (ignorado por git).

## Configuración

En Render (sitio `crm-alejos-team` → Environment) agrega estas dos variables y vuelve a desplegar:

- `VITE_SUPABASE_URL`: la URL del proyecto de Supabase.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: la clave pública (publishable) del proyecto.

Son valores públicos: la seguridad la dan las reglas RLS de la base de datos (`supabase/migrations`).

## Cuentas

- No hay registro público: el líder crea las cuentas en Supabase → Authentication → Users.
- Cada cuenta nueva queda como agente **inactivo**. El líder la activa (y define su rol) en la tabla `perfiles`.
- Un agente solo ve y edita sus propios prospectos. El líder ve todos, los asigna y puede borrarlos.
