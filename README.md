# Guía de Despacho

Aplicación web (React + Vite) para llenar por teclado la planilla de embarque y temperatura
y obtener un PDF de 2 páginas listo para imprimir por ambos lados.
Los datos se escriben sobre la planilla oficial en blanco: `src/plantilla/R-OPE-10.pdf`.
Si la empresa cambia el formulario, hay que reemplazar ese archivo y ajustar las medidas en
`src/pdf/generarPDF.js`.

## Publicar en GitHub Pages
1. Crea un repositorio nuevo en GitHub (sin README).
2. Sube el contenido de esta carpeta a la rama `main`, incluida la carpeta oculta `.github`:
   ```bash
   git init -b main
   git add .
   git commit -m "Primera versión"
   git remote add origin https://github.com/Nvyffrvn19/guia-despacho-hortifrut.git
   git push -u origin main
   ```
3. En el repositorio: **Settings → Pages → Source: GitHub Actions**.
4. En **Actions**, espera el check verde (si falló antes del paso 3, usa *Re-run all jobs*).
   El link queda en `https://nvyffrvn19.github.io/guia-despacho-hortifrut/`.

## Desarrollo local (Node 22.12 o superior)
```bash
npm install
npm run dev     # abre el sitio en tu equipo
npm test        # pruebas
npm run lint    # revisión de código
npm run build   # versión de producción en dist/
```

## Cargar desde el Excel
En **Folios**, pega la columna de folios en una casilla y la columna **Material** en la otra
(las mismas filas). Si un material no se conoce, la web pregunta su embalaje y lo recuerda en ese
navegador. Si pegas filas completas en la casilla de folios, además suma las cajas y anota la orden.
La web quita la parte repetida del folio,
ordena de menor a mayor, pone el embalaje según el material, suma las cajas y anota la orden.
La temperatura se digita aparte. No subas exportaciones reales al repositorio.

## Camioneros
El menú de tres rayas abre **Camioneros**: ahí se registra a un chofer o se copia el enlace para que él mismo
envíe sus datos desde el celular. Al escribir el contenedor en la guía se rellenan chofer, RUT, teléfono,
patentes, sello y empresa.

## Base de datos y seguridad (Supabase)
Guías y camioneros viven en una base compartida: cualquier persona autorizada los ve desde cualquier
computador. En el computador solo queda el borrador de la pestaña abierta (se borra al cerrar sesión).

**Configuración (una vez)**
1. Crea un proyecto en supabase.com (idealmente con el correo de la empresa; región São Paulo).
2. En **SQL Editor** pega `supabase/instalar.sql` completo y ejecútalo.
3. En **Authentication → Sign In / Providers**: desactiva *Allow new users to sign up* y deja activo *Multi-Factor (TOTP)*.
4. En **Authentication → Users → Add user** crea a cada persona (*Auto Confirm User*) y ejecuta `supabase/dar-acceso.sql` con su correo.
5. En GitHub: **Settings → Secrets and variables → Actions → Variables**: crea `VITE_SUPABASE_URL` y
   `VITE_SUPABASE_ANON_KEY` (clave *anon/publishable*, que es pública por diseño).
6. Para probar en tu computador, copia `.env.example` a `.env.local`.

**Nunca** pongas la clave `service_role` ni la contraseña de la base en la web, en GitHub ni en el chat.

**Capas de protección**
- Sin sesión no se lee nada. Entrar exige contraseña + código de 6 dígitos (verificado por la base) y estar en la lista autorizada.
- RLS: las reglas de acceso están en la base, no en la web (que cualquiera puede inspeccionar).
- La sesión vence a las 12 horas (regla en la base) y a las 6 horas sin uso (web y base).
- Validación en la base: RUT con dígito verificador, teléfono, patentes, contenedor, temperatura de -0,5 a 0,5, texto sin código ni fórmulas de Excel, tamaño máximo.
- Choferes: enlace secreto de 7 días (solo se guarda su huella), anulable; solo pueden enviar; límite de 10 envíos por hora por IP y 200 por día por enlace.
- Solo acepta peticiones desde la web publicada (`privado.origenes`) y, opcionalmente, solo desde las redes de la planta (`privado.redes`; ver `dar-acceso.sql`).
- Minimización: las guías se borran a los 2 días y los camioneros a los 30; la bitácora (quién hizo qué, sin copiar datos) dura un año.
- Dos personas editando la misma guía: la segunda recibe un aviso en vez de pisar el trabajo.
- Cifrado: HTTPS siempre y base cifrada en reposo por Supabase.

**Límites a tener presentes:** el cifrado en reposo es del proveedor (no de extremo a extremo); el plan gratuito
puede pausar el proyecto tras una semana sin uso; la IP del chofer la informa el proveedor y no es infalsificable.

## Publicación en Cloudflare Pages
Gratis, permite uso comercial y no cobra por estar sin uso en invierno. Las cabeceras de seguridad
están en `public/_headers` (CSP estricto, HSTS, anti-clickjacking, sin cámara ni micrófono).
Se publica como Worker con sitio estático (`wrangler.jsonc`; Deploy command `npx wrangler deploy`). Variables `NODE_VERSION=22`,
`VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. Tras cambiar de dirección, agrega la nueva en
`privado.origenes` (ver `supabase/origen.sql`). Si cambias de proyecto Supabase, actualiza `connect-src` en `_headers`.

## Ajustes
Embalajes, plantas, rango de temperatura (fuera de él no se genera el PDF) y cantidad de pallets: `src/config/catalogos.js`.

## Estructura
| Carpeta | Contenido |
|---|---|
| `src/config` | Catálogos editables |
| `src/domain` | Formatos y validaciones (con pruebas en `tests/`) |
| `src/components` | Pantallas |
| `src/pdf` | Escritura de datos sobre la planilla e impresión |
| `src/plantilla` | Planilla oficial en blanco |

## Seguridad y privacidad
- No hay servidor ni base de datos: la información no sale del navegador.
- La producción incluye una Content Security Policy que bloquea conexiones externas.
- El borrador (incluye RUT y teléfono del chofer) se guarda en `localStorage`.
  En un computador compartido, usa **Nueva guía** al terminar.
- El borrador es por sitio: otras páginas publicadas bajo el mismo `TU_USUARIO.github.io`
  podrían leerlo. Publica ahí solo sitios de confianza.
- GitHub Pages es público: cualquiera con el link ve el formulario vacío. No subas guías
  ni fotos con datos reales. La planilla en blanco y su logo están publicados con autorización.
