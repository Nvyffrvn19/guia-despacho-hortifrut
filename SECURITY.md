# Seguridad de la guía de despacho

Última revisión a fondo: 12-12-2026. Resultado: no se encontraron secretos filtrados ni vulnerabilidades conocidas en dependencias.

## Lo que ya protege la app (verificado con pruebas automáticas: `npm test`)

| Área | Protección |
|---|---|
| Contraseñas | Las guarda Supabase Auth con hash (bcrypt). La web nunca las guarda. |
| Autenticación | Correo + contraseña + código TOTP (aal2). Sesión máx. 12 h y **6 h sin actividad (cubre la colación), exigido por la base** (latido cada 2 min mientras se usa; sin latidos la sesión se elimina y el token copiado deja de servir). La hora de actividad se guarda en la pestaña, así que recargar no reinicia el plazo. Tokens solo en `sessionStorage`; no hay cookies. |
| Base de datos | RLS en todas las tablas; el esquema `privado` no está expuesto; funciones `security definer` con `search_path` vacío; permisos mínimos. |
| Validación en servidor | Restricciones y funciones SQL (RUT, patentes, teléfono, texto seguro, JSON de guía). Lo que haga el navegador no cuenta. |
| Consultas parametrizadas | Todo acceso va por supabase-js (PostgREST) o funciones SQL con parámetros. No hay SQL armado con texto. |
| XSS | React escapa todo; no hay `innerHTML`/`eval`; CSP sin `unsafe-inline` ni `unsafe-eval`. |
| CSRF | No hay cookies de sesión: el token viaja en cabecera `Authorization`, que un sitio ajeno no puede enviar. Además `form-action 'none'`. |
| HTTPS | Cloudflare + HSTS 1 año + `upgrade-insecure-requests`. |
| Cabeceras | CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, COOP/CORP (securityheaders.com: A+). |
| CORS / origen | La base solo acepta peticiones con `Origin` de `privado.origenes`. El CSP limita la web a **tu** proyecto de Supabase. |
| Límite de peticiones | Formulario del chofer: 10/hora por IP (IPv6 por /64), 200/día por enlace. |
| Actividad sospechosa | `privado.bitacora` (quién cambió qué) y `privado.alertas` (enlaces falsos, límites superados). Ver abajo. |
| Archivos subidos | La web no sube archivos (se quitó la carga de Excel). |
| Modo depuración | Sin `console.log`, sin sourcemaps en producción. |
| Enlaces que caducan | El enlace del chofer vence a los 7 días y se puede anular. |
| Secretos | Solo hay claves públicas en la web (URL y clave publishable). `.env*` ignorado; CI busca secretos en todo el historial (gitleaks). |
| Dependencias | `npm audit` en CI, Dependabot semanal, 0 paquetes sin uso. |

## Ver actividad sospechosa

En Supabase > SQL Editor:

```sql
select * from privado.alertas order by momento desc limit 50;
select * from privado.bitacora order by momento desc limit 50;
```

Muchas `ENLACE_FALSO` desde una IP = alguien adivinando enlaces. Se guardan 1 año.

## Lo que debes configurar tú en los paneles (no se puede desde el código)

**Supabase > Authentication**
- Providers > Email: **desactivar "Allow new users to sign up"** (el personal se crea a mano).
- Email: "OTP expiry" en **3600 s o menos** (así caducan los enlaces de recuperación). La app no tiene "olvidé mi contraseña"; si lo agregas, usa este plazo.
- Password: largo mínimo **12** y activar protección contra contraseñas filtradas (si tu plan la incluye).
- Rate Limits: dejar los valores por defecto o bajarlos.
- Sessions: tiempo máximo de sesión 12 h (si tu plan lo permite; la base ya lo exige).

**Supabase > Project Settings**
- Data API > Exposed schemas: **solo `public`**.
- Database > SSL: activar "Enforce SSL".
- Revisa "Security Advisor" y "Performance Advisor": no debe haber alertas rojas.

**GitHub > Settings > Code security**
- Activar "Secret scanning" y "Push protection". Proteger la rama `main` (exigir que pase la revisión).

**Cloudflare**
- SSL/TLS: modo Full (strict) y "Always Use HTTPS".

## Si una clave se filtra
1. Claves públicas (URL, publishable): no son secretas; no hace falta cambiarlas.
2. Cualquier otra (service_role, contraseña de la base, token de Cloudflare/GitHub): revocarla en su panel de inmediato y crear otra. Nunca van en el código ni en el chat.
