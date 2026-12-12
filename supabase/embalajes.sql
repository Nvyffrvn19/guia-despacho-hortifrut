-- Embalajes que la planta enseña a la web (código de material de 5 dígitos -> embalaje).
-- Se pega en SQL Editor UNA vez si ya habías instalado la base. instalar.sql ya lo incluye en instalaciones nuevas.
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
