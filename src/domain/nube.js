// Conexión con la hoja de Google (ver google-apps-script/Codigo.gs).
const CLAVE_LOCAL = 'guia-despacho:nube:v1';

// Solo se envía la clave a direcciones de Google Apps Script.
const DIRECCION = /^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/;

export const direccionValida = (url) => DIRECCION.test(String(url).trim());

/** Enlace para el chofer. Va tras el "#", así no llega al servidor de la web. */
export function crearEnlaceChofer(base, url, claveEnvio) {
  return `${base}#registro?${new URLSearchParams({ u: url, k: claveEnvio })}`;
}

/** null si no es un enlace de registro; {valido:false} si está incompleto. */
export function leerEnlaceChofer(hash) {
  if (!String(hash).startsWith('#registro')) return null;
  const datos = new URLSearchParams(hash.slice(hash.indexOf('?') + 1));
  const url = datos.get('u') ?? '';
  const clave = datos.get('k') ?? '';
  return { valido: direccionValida(url) && clave.length > 0, url, clave };
}

export function conexionGuardada() {
  try {
    const c = JSON.parse(localStorage.getItem(CLAVE_LOCAL));
    return c && direccionValida(c.url) && typeof c.clave === 'string' ? c : null;
  } catch {
    return null;
  }
}

export function guardarConexion(conexion) {
  try {
    if (conexion) localStorage.setItem(CLAVE_LOCAL, JSON.stringify(conexion));
    else localStorage.removeItem(CLAVE_LOCAL);
  } catch {
    // Sin almacenamiento: la conexión dura mientras la página esté abierta.
  }
}

export async function llamar({ url, clave }, accion, extra = {}) {
  if (!direccionValida(url)) throw new Error('La dirección debe terminar en /exec y ser de script.google.com.');
  let respuesta;
  try {
    const r = await fetch(url, {
      method: 'POST',
      // Texto plano: Apps Script no admite la consulta previa (preflight) de CORS.
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...extra, accion, clave }),
      signal: AbortSignal.timeout(20_000),
      referrerPolicy: 'no-referrer',
    });
    respuesta = await r.json();
  } catch {
    throw new Error('No hubo respuesta de la hoja. Revisa internet y que la implementación permita el acceso a "Cualquier usuario".');
  }
  if (!respuesta.ok) throw new Error(respuesta.error || 'La hoja rechazó el pedido.');
  return respuesta;
}
