// Convierte el Excel del formulario de camioneros en registros y autocompleta la guía.
import { formatearRut, rutValido } from './formato.js';

/** Campo de cada registro -> campo de la guía que rellena. */
export const DESTINO = {
  nombre: 'chofer',
  rut: 'rutChofer',
  telefono: 'telefonoChofer',
  patenteCamion: 'patenteCamion',
  patenteChasis: 'patenteChasis',
  sello: 'sello',
  empresa: 'empresaTransporte',
};

// Cómo reconocer cada pregunta del formulario. Se prueban en orden de preferencia.
const COLUMNAS = {
  contenedor: [/contenedor|container/],
  rut: [/\brut\b/],
  telefono: [/telefono|fono|celular/],
  patenteChasis: [/chasis|rampla|semi/],
  patenteCamion: [/patente.*(camion|tracto)|(camion|tracto).*patente/, /patente/],
  sello: [/sello/],
  empresa: [/empresa|transportista|transporte/],
  // Microsoft Forms agrega una columna "Nombre" con la cuenta de quien responde:
  // por eso se prefiere la pregunta que habla del chofer o del apellido.
  nombre: [/apellido|chofer|conductor|camionero/, /nombre/],
  fecha: [/hora de finaliz|marca temporal|completion time|timestamp/, /fecha/],
};
const ETIQUETAS = {
  contenedor: 'Contenedor', nombre: 'Nombre y Apellido', rut: 'RUT', telefono: 'Teléfono',
  patenteCamion: 'Patente Camión', patenteChasis: 'Patente Chasis', sello: 'N° Sello',
  empresa: 'Empresa Transporte',
};

const simplificar = (t) =>
  String(t ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export const claveContenedor = (t) => String(t ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

function celda(valor) {
  if (valor instanceof Date) {
    const dos = (n) => String(n).padStart(2, '0');
    return `${dos(valor.getUTCDate())}-${dos(valor.getUTCMonth() + 1)}-${valor.getUTCFullYear()}`;
  }
  return String(valor ?? '').trim().slice(0, 60);
}

function ubicarColumnas(encabezados) {
  const titulos = encabezados.map(simplificar);
  const usadas = new Set();
  const indices = {};
  for (const [campo, patrones] of Object.entries(COLUMNAS)) {
    for (const patron of patrones) {
      const i = titulos.findIndex((t, j) => !usadas.has(j) && patron.test(t));
      if (i >= 0) {
        indices[campo] = i;
        usadas.add(i);
        break;
      }
    }
  }
  return indices;
}

/** `matriz`: filas del Excel, la primera con los títulos de las preguntas. */
export function leerCamioneros(matriz) {
  const [encabezados = [], ...filas] = matriz;
  const indices = ubicarColumnas(encabezados);
  if (indices.contenedor === undefined || indices.nombre === undefined) {
    throw new Error('El Excel necesita preguntas llamadas "N° Contenedor" y "Nombre y Apellido".');
  }
  const registros = filas.map((fila) => {
    const r = Object.fromEntries(
      Object.keys(COLUMNAS).map((campo) => [campo, celda(fila[indices[campo]])]));
    r.contenedor = claveContenedor(r.contenedor);
    r.patenteCamion = r.patenteCamion.toUpperCase();
    r.patenteChasis = r.patenteChasis.toUpperCase();
    if (rutValido(r.rut)) r.rut = formatearRut(r.rut);
    return r;
  }).filter((r) => r.contenedor);

  const faltan = Object.keys(ETIQUETAS).filter((c) => indices[c] === undefined).map((c) => ETIQUETAS[c]);
  return { registros, faltan };
}

/** El registro más reciente (el último del Excel) de ese contenedor. */
export function buscarCamionero(registros, contenedor) {
  const clave = claveContenedor(contenedor);
  return clave.length < 6 ? undefined : registros.findLast((r) => r.contenedor === clave);
}

/**
 * Rellena los datos del chofer según el contenedor.
 * - `cambio`: se escribió otro contenedor. Se borra TODO lo que venía del anterior.
 * - sin `cambio` (se releyó la base): nunca se pisa lo que corregiste a mano.
 */
export function autocompletar({ despacho, autollenado = {} }, registros, { cambio = false } = {}) {
  const registro = buscarCamionero(registros, despacho.contenedor);
  if (!cambio && !registro) return { despacho, autollenado };

  const nuevo = { ...despacho };
  for (const [campo, valor] of Object.entries(autollenado)) {
    if (cambio || nuevo[campo] === valor) nuevo[campo] = '';
  }
  const puesto = {};
  if (registro) {
    for (const [origen, destino] of Object.entries(DESTINO)) {
      if (!registro[origen]) continue;
      puesto[destino] = registro[origen];
      if (cambio || !nuevo[destino]) nuevo[destino] = registro[origen];
    }
  }
  return { despacho: nuevo, autollenado: puesto };
}
