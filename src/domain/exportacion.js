// Lee lo pegado desde el Excel de exportación y lo ordena por pallet.
import { PREFIJO_FOLIO } from '../config/catalogos.js';
import { embalajeDe, MATERIAL } from './materiales.js';

const FOLIO = new RegExp(`^${PREFIJO_FOLIO}\\d{8,9}$`);
const ORDEN = /^PO\d+$/;

/** "780460912001000123" -> "1000123" (quita lo que se repite en todos los folios). */
export function acortarFolio(texto) {
  const t = String(texto).trim();
  return FOLIO.test(t) ? t.slice(PREFIJO_FOLIO.length).replace(/^0+/, '') : t;
}

const porFolio = (a, b) => a.folio.localeCompare(b.folio, 'es', { numeric: true });

/**
 * Filas completas: un grupo por orden de pedido { orden, pallets, totalCajas }.
 * Ignora encabezados y filas de totales; los pallets van de menor a mayor folio.
 */
export function leerExportacion(texto) {
  const ordenes = new Map();
  for (const linea of String(texto).split(/\r?\n/)) {
    const celdas = linea.split('\t').map((c) => c.trim());
    const posicion = celdas.findIndex((c) => FOLIO.test(c));
    if (posicion < 0) continue;

    const orden = celdas.find((c) => ORDEN.test(c)) ?? '';
    const material = celdas.find((c) => MATERIAL.test(c)) ?? '';
    // "Cantidad embalada" es el primer número entero después del folio.
    const cantidad = celdas.slice(posicion + 1).find((c) => /^\d{1,3}([.,]\d{3})?$/.test(c));
    const cajas = cantidad ? Number(cantidad.replace(/[.,]/g, '')) : 0;

    if (!ordenes.has(orden)) ordenes.set(orden, new Map());
    const pallets = ordenes.get(orden);
    const folio = acortarFolio(celdas[posicion]);
    const embalaje = material ? embalajeDe(material) : '';
    const previo = pallets.get(folio);
    if (!previo) {
      pallets.set(folio, { folio, embalaje, material, cajas, lineas: new Set([linea]) });
    } else if (!previo.lineas.has(linea)) {
      // Pallet mixto: mismo folio con otra línea de producto.
      previo.lineas.add(linea);
      previo.cajas += cajas;
      if (previo.embalaje !== embalaje) previo.embalaje = [previo.embalaje, embalaje].filter(Boolean).join('/');
    }
  }

  return [...ordenes].map(([orden, mapa]) => {
    const pallets = [...mapa.values()]
      .map(({ folio, embalaje, material, cajas }) => ({ folio, embalaje, material, cajas }))
      .sort(porFolio);
    return { orden, pallets, totalCajas: pallets.reduce((s, p) => s + p.cajas, 0) };
  });
}

/**
 * Dos columnas pegadas por separado. Van en el mismo orden del Excel (fila 1 con fila 1)
 * y se ordenan juntas. Si no calzan las cantidades, no se asigna ningún embalaje.
 */
export function leerColumnas(textoFolios, textoEmbalajes) {
  const folios = String(textoFolios).split(/[\s,;]+/).filter((t) => /\d/.test(t));
  const materiales = String(textoEmbalajes).split(/[\r\n\t;,]+/).map((t) => t.trim())
    .filter((t) => t && !/^(material|embalaje)$/i.test(t));

  const todosIguales = materiales.length === 1; // un solo valor se aplica a todos
  const calzan = !materiales.length || todosIguales || materiales.length === folios.length;
  const error = folios.length && !calzan
    ? `No calzan (folios: ${folios.length}, embalajes: ${materiales.length}). Copia las mismas filas en ambas casillas.`
    : '';

  const pallets = folios.map((folio, i) => {
    const material = calzan ? materiales[todosIguales ? 0 : i] ?? '' : '';
    return { folio: acortarFolio(folio), material, embalaje: material ? embalajeDe(material) : '', cajas: 0 };
  }).sort(porFolio);

  return { grupo: { orden: '', pallets, totalCajas: 0 }, error };
}
