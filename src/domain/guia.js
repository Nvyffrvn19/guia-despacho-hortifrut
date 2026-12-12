import {
  CAMPOS_DESPACHO, CAMPOS_EMBARQUE, MAX_PALLETS, PALLETS_POR_DEFECTO,
  TEMPERATURA, TIPOS_TRASLADO, ATMOSFERAS,
} from '../config/catalogos.js';
import { DESTINO } from './camioneros.js';
import { formatearTemperatura, hoyISO, leerTemperatura, rutValido } from './formato.js';
import { foliosRepetidos } from './folios.js';
import { esEmbalajeConocido } from './materiales.js';

export const MAX_TEXTO = 60;

export const filaVacia = () => ({ folio: '', embalaje: '', temperatura: '' });
const camposVacios = (campos) => Object.fromEntries(campos.map((c) => [c.id, c.fijo ?? '']));

export function guiaVacia() {
  return {
    id: '', // se asigna al guardarla para otro día
    impresa: '', // momento (ISO) en que se imprimió o se marcó como completada; vacía = pendiente
    traslado: '',
    atmosfera: '',
    fecha: '', // vacía = automática (hoy)
    embarque: camposVacios(CAMPOS_EMBARQUE),
    despacho: camposVacios(CAMPOS_DESPACHO),
    filas: Array.from({ length: PALLETS_POR_DEFECTO }, filaVacia),
    totalCajas: '',
    autollenado: {}, // datos del chofer puestos por el contenedor
    responsable: '',
    hoja: 'a4', // tamaño de la planilla original
  };
}

const texto = (v) => (typeof v === 'string' ? v.slice(0, MAX_TEXTO) : '');

/** Reconstruye una guía a partir de datos no confiables (borrador guardado). */
export function sanearGuia(datos) {
  const base = guiaVacia();
  if (!datos || typeof datos !== 'object') return base;
  const grupo = (campos, origen) =>
    Object.fromEntries(campos.map((c) => [c.id, c.fijo ?? texto(origen?.[c.id])]));
  const filas = Array.isArray(datos.filas) && datos.filas.length
    ? datos.filas.slice(0, MAX_PALLETS).map((f) => ({
        folio: texto(f?.folio),
        embalaje: texto(f?.embalaje),
        temperatura: texto(f?.temperatura),
      }))
    : base.filas;
  return {
    id: /^[\w-]{1,40}$/.test(datos.id) ? datos.id : '',
    impresa: typeof datos.impresa === 'string' && /^\d{4}-\d{2}-\d{2}T[\d:.]{8,12}Z$/.test(datos.impresa) ? datos.impresa : '',
    traslado: TIPOS_TRASLADO.includes(datos.traslado) ? datos.traslado : '',
    atmosfera: ATMOSFERAS.includes(datos.atmosfera) ? datos.atmosfera : '',
    fecha: /^\d{4}-\d{2}-\d{2}$/.test(datos.fecha) ? datos.fecha : base.fecha,
    embarque: grupo(CAMPOS_EMBARQUE, datos.embarque),
    despacho: grupo(CAMPOS_DESPACHO, datos.despacho),
    filas,
    totalCajas: texto(datos.totalCajas),
    autollenado: Object.fromEntries(Object.values(DESTINO)
      .map((k) => [k, texto(datos.autollenado?.[k])])
      .filter(([, v]) => v)),
    responsable: texto(datos.responsable),
    hoja: datos.hoja === 'letter' ? 'letter' : 'a4',
  };
}

export function temperaturaFueraDeRango(valor) {
  if (!valor.trim()) return false;
  const n = leerTemperatura(formatearTemperatura(valor));
  return n === null || n < TEMPERATURA.min || n > TEMPERATURA.max;
}

/** Pallets cuya temperatura impide generar el PDF. */
export function palletsBloqueados(guia) {
  return guia.filas.flatMap((f, i) => (temperaturaFueraDeRango(f.temperatura) ? [i + 1] : []));
}

/** Pone la fecha de hoy cuando no se eligió una. */
export const conFecha = (guia) => ({ ...guia, fecha: guia.fecha || hoyISO() });

/** Campos de la segunda hoja que quedaron en blanco (son opcionales). */
export function camposSinRellenar(guia) {
  const vacios = (grupo, campos) =>
    campos.filter((c) => !guia[grupo][c.id].trim())
      .map((c) => ({ id: `campo-${c.id}`, label: c.label }));
  return [...vacios('despacho', CAMPOS_DESPACHO), ...vacios('embarque', CAMPOS_EMBARQUE)];
}

/** Avisos para revisar antes de imprimir. Ninguno bloquea el PDF. */
export function revisarGuia(guia) {
  const avisos = [];
  if (!guia.traslado) avisos.push('Falta marcar el tipo de traslado.');
  const usadas = guia.filas
    .map((f, i) => ({ ...f, n: i + 1 }))
    .filter((f) => f.folio || f.temperatura);
  if (!usadas.length) avisos.push('No hay folios ingresados.');
  const filas = (lista) => lista.map((f) => f.n).join(', ');
  const sinFolio = usadas.filter((f) => !f.folio);
  const sinTemp = usadas.filter((f) => !f.temperatura);
  const raros = usadas.filter((f) => f.embalaje && !esEmbalajeConocido(f.embalaje));
  if (sinFolio.length) avisos.push(`Sin folio en pallet: ${filas(sinFolio)}.`);
  if (sinTemp.length) avisos.push(`Sin temperatura en pallet: ${filas(sinTemp)}.`);
  if (raros.length) avisos.push(`Embalaje no reconocido en pallet: ${filas(raros)}.`);
  const repetidos = foliosRepetidos(guia.filas);
  if (repetidos.size) avisos.push(`Folios repetidos: ${[...repetidos].join(', ')}.`);
  const rut = guia.despacho.rutChofer;
  if (rut && !rutValido(rut)) avisos.push('El RUT del chofer no es válido.');
  return avisos;
}
