-- Hito 1: perfiles (líder/agente), prospectos y llamadas, con reglas de seguridad (RLS).

create type public.rol_usuario as enum ('lider', 'agente');
create type public.etapa_prospecto as enum ('nuevo', 'contactado', 'interesado', 'cita', 'cerrado', 'perdido');
create type public.estado_llamada as enum ('sin_llamar', 'no_contesta', 'buzon', 'llamar_luego', 'contesto', 'numero_equivocado');

-- Perfiles: uno por cada usuario de Supabase Auth.
-- Las cuentas nuevas quedan inactivas hasta que el líder las active.
create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null,
  rol public.rol_usuario not null default 'agente',
  activo boolean not null default false,
  creado_en timestamptz not null default now()
);

create table public.prospectos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) > 0),
  telefono text,
  email text,
  origen text,
  notas text,
  etapa public.etapa_prospecto not null default 'nuevo',
  estado_llamada public.estado_llamada not null default 'sin_llamar',
  proxima_llamada timestamptz,
  agente_id uuid references public.perfiles (id) on delete set null,
  creado_por uuid references public.perfiles (id) on delete set null default auth.uid(),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index prospectos_agente_id_idx on public.prospectos (agente_id);
create index prospectos_creado_por_idx on public.prospectos (creado_por);

create table public.llamadas (
  id uuid primary key default gen_random_uuid(),
  prospecto_id uuid not null references public.prospectos (id) on delete cascade,
  agente_id uuid references public.perfiles (id) on delete set null default auth.uid(),
  resultado public.estado_llamada not null check (resultado <> 'sin_llamar'),
  nota text,
  creado_en timestamptz not null default now()
);
create index llamadas_prospecto_id_idx on public.llamadas (prospecto_id);
create index llamadas_agente_id_idx on public.llamadas (agente_id);

-- Funciones de ayuda para las reglas.
create function public.es_miembro() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.perfiles where id = (select auth.uid()) and activo);
$$;

create function public.es_lider() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.perfiles where id = (select auth.uid()) and activo and rol = 'lider');
$$;

revoke execute on function public.es_miembro() from public, anon;
revoke execute on function public.es_lider() from public, anon;
grant execute on function public.es_miembro() to authenticated;
grant execute on function public.es_lider() to authenticated;

-- Crear el perfil automáticamente al crear un usuario (siempre como agente inactivo).
create function public.crear_perfil_usuario() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.perfiles (id, nombre)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'nombre'), ''), split_part(new.email, '@', 1)));
  return new;
end;
$$;
revoke execute on function public.crear_perfil_usuario() from public, anon, authenticated;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_perfil_usuario();

-- Fecha de actualización.
create function public.marcar_actualizado() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

create trigger prospectos_actualizado
  before update on public.prospectos
  for each row execute function public.marcar_actualizado();

-- Al registrar una llamada, el prospecto toma ese estado de llamada.
create function public.aplicar_resultado_llamada() returns trigger
language plpgsql set search_path = ''
as $$
begin
  update public.prospectos set estado_llamada = new.resultado where id = new.prospecto_id;
  return new;
end;
$$;

create trigger llamadas_aplicar_resultado
  after insert on public.llamadas
  for each row execute function public.aplicar_resultado_llamada();

-- Reglas de seguridad (RLS).
alter table public.perfiles enable row level security;
alter table public.prospectos enable row level security;
alter table public.llamadas enable row level security;

revoke all on public.perfiles, public.prospectos, public.llamadas from anon;

-- Perfiles: cada quien ve el suyo; los miembros activos ven al equipo; solo el líder cambia perfiles.
create policy "perfiles_ver" on public.perfiles for select to authenticated
  using (id = (select auth.uid()) or (select public.es_miembro()));
create policy "perfiles_editar_lider" on public.perfiles for update to authenticated
  using ((select public.es_lider())) with check ((select public.es_lider()));

-- Prospectos: el agente solo los suyos; el líder todos.
create policy "prospectos_ver" on public.prospectos for select to authenticated
  using ((select public.es_lider()) or ((select public.es_miembro()) and agente_id = (select auth.uid())));
create policy "prospectos_crear" on public.prospectos for insert to authenticated
  with check ((select public.es_lider()) or ((select public.es_miembro()) and agente_id = (select auth.uid())));
create policy "prospectos_editar" on public.prospectos for update to authenticated
  using ((select public.es_lider()) or ((select public.es_miembro()) and agente_id = (select auth.uid())))
  with check ((select public.es_lider()) or ((select public.es_miembro()) and agente_id = (select auth.uid())));
create policy "prospectos_borrar_lider" on public.prospectos for delete to authenticated
  using ((select public.es_lider()));

-- Llamadas: se ven y se registran solo en prospectos propios (el líder en todos).
create policy "llamadas_ver" on public.llamadas for select to authenticated
  using (
    (select public.es_lider())
    or ((select public.es_miembro()) and exists (
      select 1 from public.prospectos p where p.id = prospecto_id and p.agente_id = (select auth.uid())))
  );
create policy "llamadas_crear" on public.llamadas for insert to authenticated
  with check (
    agente_id = (select auth.uid())
    and (
      (select public.es_lider())
      or ((select public.es_miembro()) and exists (
        select 1 from public.prospectos p where p.id = prospecto_id and p.agente_id = (select auth.uid())))
    )
  );
create policy "llamadas_borrar_lider" on public.llamadas for delete to authenticated
  using ((select public.es_lider()));
