-- Base de datos de la Guía de Despacho. Pegar completo en Supabase > SQL Editor y ejecutar UNA vez.
-- Aquí no hay claves ni datos reales: este archivo puede estar en GitHub.
--
-- Principio: la web es pública y no es de fiar. Todo permiso y validación se decide AQUÍ.

create schema if not exists privado;               -- no se expone por la API
revoke all on schema privado from public;

-- ───────────────────────── Configuración (solo desde el panel de Supabase) ─────────────────────
create table privado.usuarios (                     -- quién puede entrar
  user_id uuid primary key references auth.users (id) on delete cascade,
  nombre  text not null default ''
);
create table privado.redes (red cidr primary key);  -- vacío = cualquier red
create table privado.origenes (origen text primary key);
insert into privado.origenes values ('https://nvyffrvn19.github.io');

create table privado.enlaces (                      -- enlaces de choferes (solo se guarda su huella)
  huella text primary key,
  creado_por uuid,
  vence timestamptz not null
);
create table privado.envios (ip text, huella text, momento timestamptz not null default now());
create index on privado.envios (ip, momento);
create index on privado.envios (huella, momento);

create table privado.actividad (                    -- última actividad de cada sesión (vence a los 30 minutos)
  sesion uuid primary key,
  ultima timestamptz not null default now()
);

create table privado.bitacora (                     -- quién hizo qué (sin copiar los datos)
  id bigint generated always as identity primary key,
  momento timestamptz not null default now(),
  usuario uuid,
  accion text not null,
  tabla text not null,
  registro uuid
);

create table privado.alertas (                      -- actividad sospechosa (sin datos personales)
  id bigint generated always as identity primary key,
  momento timestamptz not null default now(),
  tipo text not null,                                -- ENLACE_FALSO, LIMITE_IP, LIMITE_ENLACE
  ip text
);
create index on privado.alertas (momento);
create index on privado.alertas (ip, tipo, momento);

-- Anota una alerta, como mucho una por IP y tipo cada hora (así un ataque no llena el disco).
create function privado.alertar(p_tipo text, p_ip text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from privado.alertas where ip = p_ip and tipo = p_tipo and momento > now() - interval '1 hour') then
    insert into privado.alertas (tipo, ip) values (p_tipo, p_ip);
  end if;
end $$;

-- ───────────────────────── Funciones de control ────────────────────────────────────────────────
create function privado.cabecera(nombre text) returns text language sql stable set search_path = '' as $$
  select nullif(current_setting('request.headers', true), '')::json ->> nombre
$$;

-- La IP la pone el proxy del proveedor. Se usa cf-connecting-ip; si falta, el ÚLTIMO valor de
-- x-forwarded-for (el primero lo escribe el cliente y es falsificable). IPv6 se agrupa por /64.
create function privado.ip() returns text language plpgsql stable set search_path = '' as $$
declare
  cruda text := coalesce(privado.cabecera('cf-connecting-ip'),
    nullif(trim(regexp_replace(coalesce(privado.cabecera('x-forwarded-for'), ''), '^.*,', '')), ''));
  ip inet := cruda::inet;
begin
  return network(set_masklen(ip, case when family(ip) = 6 then 64 else 32 end))::text;
exception when others then
  return 'desconocida';
end $$;

-- Solo la web publicada (los navegadores no permiten falsear el origen).
create function privado.origen_valido() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from privado.origenes where origen = privado.cabecera('origin'))
$$;

create function privado.red_valida() returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from privado.redes) then return true; end if;
  return exists (select 1 from privado.redes where split_part(privado.ip(), '/', 1)::inet <<= red);
exception when others then
  return false;
end $$;

-- Personal autorizado: en la lista, con segundo factor, sesión de menos de 12 horas y con actividad en los
-- últimos 30 minutos, web y red válidas.
create function privado.autorizado() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from privado.usuarios u where u.user_id = auth.uid())
     and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (select 1 from auth.sessions s
                  where s.id = (auth.jwt() ->> 'session_id')::uuid
                    and s.user_id = auth.uid()
                    and s.created_at > now() - interval '12 hours')
     and exists (select 1 from privado.actividad a
                  where a.sesion = (auth.jwt() ->> 'session_id')::uuid
                    and a.ultima > now() - interval '30 minutes')
     and privado.origen_valido()
     and privado.red_valida()
$$;

create function privado.rut_valido(rut text) returns boolean language plpgsql immutable set search_path = '' as $$
declare
  limpio text := upper(replace(replace(rut, '.', ''), '-', ''));
  cuerpo text := left(limpio, -1);
  suma int := 0;
  factor int := 2;
  resto int;
begin
  if length(rut) > 14 or limpio !~ '^[0-9]{7,8}[0-9K]$' then return false; end if;
  for i in reverse length(cuerpo)..1 loop
    suma := suma + substr(cuerpo, i, 1)::int * factor;
    factor := case when factor = 7 then 2 else factor + 1 end;
  end loop;
  resto := 11 - suma % 11;
  return right(limpio, 1) = case resto when 11 then '0' when 10 then 'K' else resto::text end;
end $$;

-- Texto libre: sin etiquetas, sin caracteres de control y sin comienzo de fórmula de Excel.
create function privado.texto_seguro(t text, maximo int) returns boolean language sql immutable set search_path = '' as $$
  select length(t) <= maximo and t !~ '[<>{}\;"|`[:cntrl:]]' and t !~ '^[=+@-]'
     and t !~ '[​-‏‪-‮⁦-⁩]'
$$;

create function privado.guia_valida(datos jsonb) returns boolean language plpgsql immutable set search_path = '' as $$
declare
  fila jsonb;
  t text;
begin
  if jsonb_typeof(datos) <> 'object' or octet_length(datos::text) > 20000 then return false; end if;
  if jsonb_typeof(datos -> 'filas') is distinct from 'array' or jsonb_array_length(datos -> 'filas') > 26 then
    return false;
  end if;
  for fila in select * from jsonb_array_elements(datos -> 'filas') loop
    if jsonb_typeof(fila) <> 'object' then return false; end if;
    t := replace(coalesce(fila ->> 'temperatura', ''), ',', '.');
    if t <> '' then
      if t !~ '^[+-]?[0-9]{1,2}(\.[0-9]{1,2})?$' then return false; end if;
      if t::numeric not between -0.5 and 0.5 then return false; end if;
    end if;
  end loop;
  -- Todo texto de la guía (no solo las temperaturas) pasa por el filtro de caracteres.
  if exists (select 1 from jsonb_path_query(datos, 'strict $.**') v
              where jsonb_typeof(v) = 'string' and (v #>> '{}') !~ '^[+-]?[0-9]+([.,][0-9]+)?$'
                and not privado.texto_seguro(v #>> '{}', 200)) then
    return false;
  end if;
  return true;
end $$;

-- ───────────────────────── Tablas ──────────────────────────────────────────────────────────────
create table public.camioneros (
  id uuid primary key default gen_random_uuid(),
  creado timestamptz not null default now(),
  origen text not null default 'planta',
  nombre text not null,
  rut text not null default '',
  telefono text not null default '',
  patente_camion text not null default '',
  patente_chasis text not null default '',
  sello text not null default '',
  contenedor text not null,
  empresa text not null default '',
  constraint nombre_valido check (length(nombre) >= 3 and privado.texto_seguro(nombre, 60)),
  constraint rut_valido check (rut = '' or privado.rut_valido(rut)),
  constraint telefono_valido check (telefono ~ '^(\+?[0-9 ]{8,15})?$'),
  constraint patente_camion_valida check (patente_camion ~ '^[A-Z0-9 -]{0,10}$'),
  constraint patente_chasis_valida check (patente_chasis ~ '^[A-Z0-9 -]{0,10}$'),
  constraint sello_valido check (sello ~ '^[A-Z0-9 /-]{0,30}$'),
  constraint contenedor_valido check (contenedor ~ '^[A-Z0-9]{4,15}$'),
  constraint empresa_valida check (privado.texto_seguro(empresa, 60))
);
create index on public.camioneros (contenedor, creado desc);

create table public.guias (
  id uuid primary key,
  datos jsonb not null,
  guardada timestamptz not null default now(),
  vence timestamptz not null default now(),
  version int not null default 1,
  actualizada_por uuid,
  constraint guia_valida check (privado.guia_valida(datos)),
  constraint guia_mismo_id check (datos ->> 'id' = id::text)
);

create index on public.camioneros (creado);
create index on public.guias (vence);
create index on privado.enlaces (vence);
create index on privado.bitacora (momento);
create index on privado.envios (momento);

-- ───────────────────────── Automatismos ────────────────────────────────────────────────────────
create function privado.antes_camionero() returns trigger language plpgsql set search_path = '' as $$
begin
  new.creado := now();  -- no se puede falsear la fecha
  new.nombre := trim(new.nombre);
  new.rut := upper(trim(new.rut));
  new.telefono := trim(new.telefono);
  new.patente_camion := upper(trim(new.patente_camion));
  new.patente_chasis := upper(trim(new.patente_chasis));
  new.sello := upper(trim(new.sello));
  new.contenedor := regexp_replace(upper(new.contenedor), '[^A-Z0-9]', '', 'g');
  new.empresa := trim(new.empresa);
  return new;
end $$;
create trigger antes before insert on public.camioneros for each row execute function privado.antes_camionero();

create function privado.antes_guia() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.version := 1;
  else
    new.id := old.id;
    new.version := old.version + 1;
  end if;
  -- El plazo (hasta el final del 2º día) solo se renueva cuando se guarda a propósito.
  if tg_op = 'INSERT' or new.guardada is distinct from old.guardada then
    new.guardada := now();
    new.vence := (date_trunc('day', now() at time zone 'America/Santiago') + interval '3 days')
                 at time zone 'America/Santiago';
  else
    new.vence := old.vence;
  end if;
  new.actualizada_por := auth.uid();
  return new;
end $$;
create trigger antes before insert or update on public.guias for each row execute function privado.antes_guia();

-- Minimización de datos: lo vencido se borra de verdad.
create function privado.purgar() returns trigger language plpgsql security definer set search_path = '' as $$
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
create trigger purga before insert on public.guias for each statement execute function privado.purgar();
create trigger purga after insert on public.camioneros for each statement execute function privado.purgar();

create function privado.anotar() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into privado.bitacora (usuario, accion, tabla, registro)
  values (auth.uid(), tg_op, tg_table_name, case when tg_op = 'DELETE' then old.id else new.id end);
  return null;
end $$;
create trigger bitacora after insert or update or delete on public.guias for each row execute function privado.anotar();
create trigger bitacora after insert or update or delete on public.camioneros for each row execute function privado.anotar();

-- Las tablas internas no se tocan desde la API, ni siquiera por error.
alter table privado.usuarios enable row level security;
alter table privado.redes enable row level security;
alter table privado.origenes enable row level security;
alter table privado.enlaces enable row level security;
alter table privado.envios enable row level security;
alter table privado.bitacora enable row level security;
alter table privado.alertas enable row level security;
alter table privado.actividad enable row level security;
revoke all on all tables in schema privado from public, anon, authenticated;
alter default privileges in schema privado revoke all on tables from public, anon, authenticated;

-- ───────────────────────── RLS: nadie ve ni toca nada sin permiso ──────────────────────────────
alter table public.camioneros enable row level security;
alter table public.guias enable row level security;

revoke all on public.camioneros, public.guias from anon, authenticated;
grant select, insert, delete on public.camioneros to authenticated;
grant select, insert, update, delete on public.guias to authenticated;

create policy ver on public.camioneros for select to authenticated
  using ((select privado.autorizado()) and creado > now() - interval '30 days');
create policy agregar on public.camioneros for insert to authenticated
  with check ((select privado.autorizado()) and origen = 'planta');
create policy borrar on public.camioneros for delete to authenticated
  using ((select privado.autorizado()));

create policy ver on public.guias for select to authenticated
  using ((select privado.autorizado()) and vence > now());
create policy agregar on public.guias for insert to authenticated
  with check ((select privado.autorizado()));
create policy cambiar on public.guias for update to authenticated
  using ((select privado.autorizado()) and vence > now())
  with check ((select privado.autorizado()));
create policy borrar on public.guias for delete to authenticated
  using ((select privado.autorizado()));

-- ───────────────────────── Operaciones que la web puede llamar ─────────────────────────────────
create function public.mi_acceso() returns boolean language sql stable security definer set search_path = '' as $$
  select privado.autorizado()
$$;

-- Latido: la web lo llama mientras alguien usa la guía. Sin latidos por 30 minutos la sesión se elimina
-- (aunque alguien tenga copiado el token) y hay que volver a entrar con contraseña y código.
create function public.latir() returns boolean language plpgsql security definer set search_path = '' as $$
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
  elsif v_ultima > now() - interval '30 minutes' then
    update privado.actividad set ultima = now() where sesion = v_sesion;
    return true;
  end if;
  delete from privado.actividad where sesion = v_sesion;
  insert into privado.bitacora (usuario, accion, tabla) values (auth.uid(), 'SESION_INACTIVA', 'sesiones');
  begin delete from auth.sessions where id = v_sesion; exception when others then null; end;
  return false;
end $$;

create function public.crear_enlace_chofer() returns text language plpgsql security definer set search_path = '' as $$
declare
  enlace text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not privado.autorizado() then raise exception 'SIN_PERMISO'; end if;
  insert into privado.bitacora (usuario, accion, tabla) values (auth.uid(), 'CREAR_ENLACE', 'enlaces');
  insert into privado.enlaces values (encode(sha256(convert_to(enlace, 'UTF8')), 'hex'), auth.uid(), now() + interval '7 days');
  return enlace;
end $$;

create function public.anular_enlaces_chofer() returns void language plpgsql security definer set search_path = '' as $$
begin
  if not privado.autorizado() then raise exception 'SIN_PERMISO'; end if;
  insert into privado.bitacora (usuario, accion, tabla) values (auth.uid(), 'ANULAR_ENLACES', 'enlaces');
  delete from privado.enlaces where true;
end $$;

-- Única puerta sin iniciar sesión: el chofer envía sus datos. No puede leer nada.
-- Devuelve null si todo salió bien, o un código ('ENLACE', 'LIMITE', 'YA_REGISTRADO').
create function public.registrar_camionero(
  p_enlace text, p_acepta boolean, p_nombre text, p_rut text, p_telefono text, p_patente_camion text,
  p_patente_chasis text, p_sello text, p_contenedor text, p_empresa text
) returns text language plpgsql security definer set search_path = '' as $$
declare
  v_huella text := encode(sha256(convert_to(coalesce(p_enlace, ''), 'UTF8')), 'hex');
  v_ip text := privado.ip();
  v_contenedor text := regexp_replace(upper(coalesce(p_contenedor, '')), '[^A-Z0-9]', '', 'g');
begin
  if not privado.origen_valido() then raise exception 'ORIGEN'; end if;
  if p_acepta is not true then raise exception 'CONSENTIMIENTO'; end if;
  perform pg_advisory_xact_lock(hashtext(v_ip));      -- un envío a la vez por IP
  -- Todo intento cuenta, también los de enlace falso: 10 por hora por IP.
  if (select count(*) from privado.envios where ip = v_ip and momento > now() - interval '1 hour') >= 10 then
    perform privado.alertar('LIMITE_IP', v_ip);
    return 'LIMITE';
  end if;
  if not exists (select 1 from privado.enlaces e where e.huella = v_huella and e.vence > now()) then
    insert into privado.envios (ip, huella) values (v_ip, null);
    perform privado.alertar('ENLACE_FALSO', v_ip);
    return 'ENLACE';
  end if;
  if (select count(*) from privado.envios where huella = v_huella and momento > now() - interval '1 day') >= 200 then
    perform privado.alertar('LIMITE_ENLACE', v_ip);
    return 'LIMITE';
  end if;
  insert into privado.envios (ip, huella) values (v_ip, v_huella);
  if coalesce(p_rut, '') = '' or coalesce(p_telefono, '') = '' or coalesce(p_patente_camion, '') = '' then
    raise exception 'FALTAN_DATOS';
  end if;
  -- Un enlace no puede pisar el registro de un contenedor: si ya existe, lo corrige el personal.
  if exists (select 1 from public.camioneros where contenedor = v_contenedor) then return 'YA_REGISTRADO'; end if;
  insert into public.camioneros (origen, nombre, rut, telefono, patente_camion, patente_chasis, sello, contenedor, empresa)
  values ('chofer', p_nombre, p_rut, p_telefono, p_patente_camion, coalesce(p_patente_chasis, ''),
          coalesce(p_sello, ''), p_contenedor, coalesce(p_empresa, ''));
  return null;
end $$;

-- Permisos de ejecución mínimos.
revoke execute on all functions in schema privado from public;
grant usage on schema privado to authenticated;
grant execute on function privado.autorizado(), privado.rut_valido(text), privado.texto_seguro(text, int),
  privado.guia_valida(jsonb) to authenticated;

revoke execute on function public.mi_acceso(), public.latir(), public.crear_enlace_chofer(), public.anular_enlaces_chofer(),
  public.registrar_camionero(text, boolean, text, text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.mi_acceso(), public.latir(), public.crear_enlace_chofer(), public.anular_enlaces_chofer() to authenticated;
grant execute on function public.registrar_camionero(text, boolean, text, text, text, text, text, text, text, text)
  to anon, authenticated;

-- Embalajes que la planta enseña a la web.
create table if not exists public.embalajes_material (
  codigo text primary key check (codigo ~ '^[0-9]{5}$'),
  embalaje text not null check (embalaje ~ '^[A-Za-z0-9x ]{1,20}$'),
  actualizado timestamptz not null default now()
);
alter table public.embalajes_material enable row level security;
revoke all on public.embalajes_material from anon, authenticated;
grant select, insert, update, delete on public.embalajes_material to authenticated;

drop policy if exists ver on public.embalajes_material;
drop policy if exists agregar on public.embalajes_material;
drop policy if exists cambiar on public.embalajes_material;
drop policy if exists borrar on public.embalajes_material;
create policy ver on public.embalajes_material for select to authenticated using ((select privado.autorizado()));
create policy agregar on public.embalajes_material for insert to authenticated with check ((select privado.autorizado()));
create policy cambiar on public.embalajes_material for update to authenticated
  using ((select privado.autorizado())) with check ((select privado.autorizado()));
create policy borrar on public.embalajes_material for delete to authenticated using ((select privado.autorizado()));

-- Comprobación: si esta línea falla, avisar antes de usar la web.
select count(*) as sesiones_legibles from auth.sessions;
