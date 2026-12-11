-- Autoriza la nueva dirección de la web (solo el dominio, sin "/" final ni ruta).
insert into privado.origenes values ('https://TU-PROYECTO.pages.dev') on conflict do nothing;
-- Cuando ya no uses GitHub Pages, retíralo:
-- delete from privado.origenes where origen = 'https://nvyffrvn19.github.io';
