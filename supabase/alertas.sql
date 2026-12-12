-- Registro de actividad sospechosa (alertas). Pegar entero en Supabase > SQL Editor > Run. Se puede repetir.
-- Después, para mirar las alertas:  select * from privado.alertas order by momento desc limit 50;

create table if not exists privado.alertas (                      -- actividad sospechosa (sin datos personales)
  id bigint generated always as identity primary key,
  momento timestamptz not null default now(),
  tipo text not null,                                -- ENLACE_FALSO, LIMITE_IP, LIMITE_ENLACE
  ip text
);
create index if not exists alertas_momento on privado.alertas (momento);
create index if not exists alertas_ip_tipo on privado.alertas (ip, tipo, momento);

-- Anota una alerta, como mucho una por IP y tipo cada hora (así un ataque no llena el disco).
create or replace function privado.alertar(p_tipo text, p_ip text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from privado.alertas where ip = p_ip and tipo = p_tipo and momento > now() - interval '1 hour') then
    insert into privado.alertas (tipo, ip) values (p_tipo, p_ip);
  end if;
end $$;

create or replace function privado.purgar() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.guias where vence < now();
  delete from public.camioneros where creado < now() - interval '30 days';
  delete from privado.envios where momento < now() - interval '2 days';
  delete from privado.enlaces where vence < now();
  delete from privado.bitacora where momento < now() - interval '1 year';
  delete from privado.alertas where momento < now() - interval '1 year';
  return null;
end $$;
create or replace function public.registrar_camionero(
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


alter table privado.alertas enable row level security;
revoke all on privado.alertas from public, anon, authenticated;
revoke execute on function privado.alertar(text, text) from public, anon, authenticated;
revoke execute on function public.registrar_camionero(text, boolean, text, text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.registrar_camionero(text, boolean, text, text, text, text, text, text, text, text) to anon, authenticated;
select count(*) as alertas_guardadas from privado.alertas;
