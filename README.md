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

## Camioneros (Excel del formulario)
El menú de tres rayas abre la sección **Camioneros**. Ahí se elige el Excel de respuestas (.xlsx).
Preguntas del formulario: `Nombre y Apellido`, `RUT`, `Número de Teléfono`, `Patente Camión`,
`Patente Chasis`, `N° Sello`, `N° Contenedor`, `Empresa Transporte`. Luego, al escribir el
contenedor en la guía se rellenan los datos del chofer.

El archivo se lee en el computador: no se sube a ningún servidor y los registros viven solo en
memoria. En Chrome y Edge se recuerda qué archivo era para releerlo. Los datos puestos en la guía
sí quedan en el borrador del navegador hasta presionar **Nueva guía**.

## Base de datos en línea (Hoja de Google)
1. Crea una hoja de cálculo en Google (idealmente con la cuenta de la empresa).
2. **Extensiones → Apps Script**, borra lo que haya, pega `google-apps-script/Codigo.gs` y guarda.
3. Elige la función `configurar` y presiona **Ejecutar**. Autoriza y copia la clave del registro.
4. **Implementar → Nueva implementación → Aplicación web**. Ejecutar como: **Yo**.
   Quién tiene acceso: **Cualquier usuario**. Copia la dirección que termina en `/exec`.
5. En la web: menú → **Camioneros**, pega la dirección y la clave.

La hoja sigue siendo privada; la web solo accede mediante la clave y por HTTPS. Quien tenga la
dirección **y** la clave puede leer y agregar registros: trátala como una contraseña y no la subas
a GitHub. Si se filtra, ejecuta `nuevaClave`. Si cambias el código, publica una **nueva versión**
de la implementación.

### Formulario para choferes
Conectada la hoja, en **Camioneros** usa **Copiar enlace para choferes** y envíalo. Ese enlace solo
permite agregar registros, no leerlos. Si se usa mal, ejecuta `nuevoEnlace` en Apps Script y copia
uno nuevo. El texto de autorización de datos debe revisarlo la empresa.

## Guías guardadas
**Guardar guía** deja la guía en este navegador para completarla e imprimirla otro día
(menú → **Guías guardadas**). Se borra sola al terminar el segundo día; imprimir no la borra.
No se comparte entre computadores. Para cambiar el plazo: `VIGENCIA_DIAS` en `src/domain/guardadas.js`.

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
