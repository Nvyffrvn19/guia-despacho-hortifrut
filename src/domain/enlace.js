/** Enlace para el chofer: va tras el "#", así el token no llega a ningún servidor por la dirección. */
const TOKEN = /^[a-f0-9]{64}$/;

export const crearEnlaceChofer = (base, token) => `${base}#registro?e=${token}`;

/** null si no es un enlace de registro; { valido:false } si está incompleto. */
export function leerEnlaceChofer(hash) {
  if (!String(hash).startsWith('#registro')) return null;
  const token = new URLSearchParams(hash.slice(hash.indexOf('?') + 1)).get('e') ?? '';
  return { valido: TOKEN.test(token), token };
}

const MENSAJES = {
  ENLACE: 'Este enlace ya no sirve. Pide uno nuevo en la planta.',
  LIMITE: 'Se hicieron demasiados envíos. Espera un rato e inténtalo otra vez.',
  CONSENTIMIENTO: 'Debes autorizar el uso de tus datos para enviarlos.',
  YA_REGISTRADO: 'Este contenedor ya fue registrado. Si hay un error, avisa al personal de la planta.',
  FALTAN_DATOS: 'Faltan datos obligatorios.',
  ORIGEN: 'Abre el formulario desde el enlace original.',
  SIN_PERMISO: 'Tu sesión no tiene permiso. Vuelve a iniciar sesión.',
};

/** Traduce los errores de la base a frases para la persona. */
export function mensajeDeError(error) {
  const texto = `${error?.message ?? ''} ${error?.details ?? ''}`;
  const clave = Object.keys(MENSAJES).find((k) => texto.includes(k));
  if (clave) return MENSAJES[clave];
  if (/rut_valido/.test(texto)) return 'El RUT no es válido.';
  if (/telefono_valido/.test(texto)) return 'El teléfono no es válido.';
  if (/contenedor_valido/.test(texto)) return 'El número de contenedor no es válido.';
  if (/(nombre|empresa)_valid/.test(texto)) return 'El nombre o la empresa tienen caracteres no permitidos.';
  if (/patente|sello/.test(texto)) return 'Revisa las patentes y el sello: solo letras, números y guiones.';
  if (/guia_valida/.test(texto)) return 'La guía tiene datos no válidos (¿temperatura fuera de -0,5 a 0,5?).';
  if (/row-level security|permission denied|JWT/i.test(texto)) return 'Tu sesión no tiene permiso o venció. Vuelve a iniciar sesión.';
  return 'No se pudo completar la operación. Revisa tu conexión e inténtalo otra vez.';
}
