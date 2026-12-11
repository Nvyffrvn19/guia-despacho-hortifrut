-- ORDEN IMPORTANTE: crea a la persona, pídele que entre UNA vez a la web y configure su código de
-- 6 dígitos, y RECIÉN ENTONCES ejecuta esto. Así nadie con solo su contraseña puede registrar su propio celular.
-- 1) Crea a la persona en Supabase: Authentication > Users > Add user (con "Auto Confirm User").
-- 2) Cambia el correo y el nombre de abajo y ejecuta.
insert into privado.usuarios (user_id, nombre)
select id, 'Nombre Apellido' from auth.users where email = 'persona@empresa.cl'
on conflict (user_id) do nothing;

-- Quitar acceso:
-- delete from privado.usuarios where user_id = (select id from auth.users where email = 'persona@empresa.cl');
-- Perdió el celular (volver a configurar el segundo factor):
-- delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'persona@empresa.cl');
-- Opcional, permitir solo la red de la planta (OJO: bloquea cualquier otra red):
-- insert into privado.redes values ('203.0.113.10/32');
