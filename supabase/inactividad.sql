-- Vencimiento de sesión por inactividad (6 horas, para cubrir la colación) en el servidor.
-- Pegar entero en Supabase > SQL Editor > Run. Se puede repetir. Quienes estén con sesión abierta deberán entrar de nuevo.

create table if not exists privado.actividad (                    -- última actividad de cada sesión (vence a las 6 horas sin uso)
  sesion uuid primary key,
  ultima timestamptz not null default now()
);


create or replace function privado.autorizado() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from privado.usuarios u where u.user_id = auth.uid())
     and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (select 1 from auth.sessions s
                  where s.id = (auth.jwt() ->> 'session_id')::uuid
                    and s.user_id = auth.uid()
                    and s.created_at > now() - interval '12 hours')
     and exists (select 1 from privado.actividad a
                  where a.sesion = (auth.jwt() ->> 'session_id')::uuid
                    and a.ultima > now() - interval '6 hours')
     and privado.origen_valido()
     and privado.red_valida()
$$;

-- Latido: la web lo llama mientras alguien usa la guía. Sin latidos por 6 horas la sesión se elimina
-- (aunque alguien tenga copiado el token) y hay que volver a entrar con contraseña y código.
create or replace function public.latir() returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_sesion uuid := (auth.jwt() ->> 'session_id')::uuid;
  v_ultima timestamptz;
begin
  if not exists (select 1 from privado.usuarios u where u.user_id = auth.uid())
     or coalesce(auth.jwt() ->> 'aal', '') <> 'aal2'
     or not privado.origen_valido() or not privado.red_valida()
     or not exists (select 1 from auth.sessions s where s.id = v_sesion and s.user_id = auth.uid()
                     and s.created_at > now() - interval '12 hours') then
    return false;
  end if;
  select ultima into v_ultima from privado.actividad where sesion = v_sesion for update;
  if not found then
    -- Solo una sesión recién iniciada puede empezar a latir; una vieja sin registro no se reactiva.
    if exists (select 1 from auth.sessions s where s.id = v_sesion and s.created_at > now() - interval '30 minutes') then
      insert into privado.actividad (sesion) values (v_sesion);
      return true;
    end if;
  elsif v_ultima > now() - interval '6 hours' then
    update privado.actividad set ultima = now() where sesion = v_sesion;
    return true;
  end if;
  delete from privado.actividad where sesion = v_sesion;
  insert into privado.bitacora (usuario, accion, tabla) values (auth.uid(), 'SESION_INACTIVA', 'sesiones');
  begin delete from auth.sessions where id = v_sesion; exception when others then null; end;
  return false;
end $$;

create or replace function privado.purgar() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.guias where vence < now();
  delete from public.camioneros where creado < now() - interval '30 days';
  delete from privado.envios where momento < now() - interval '2 days';
  delete from privado.enlaces where vence < now();
  delete from privado.bitacora where momento < now() - interval '1 year';
  delete from privado.alertas where momento < now() - interval '1 year';
  delete from privado.actividad where ultima < now() - interval '2 days';
  return null;
end $$;

alter table privado.actividad enable row level security;
revoke all on privado.actividad from public, anon, authenticated;
revoke execute on function public.latir() from public, anon, authenticated;
grant execute on function public.latir() to authenticated;
select count(*) as sesiones_registradas from privado.actividad;
