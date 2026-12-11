// Guías preparadas para imprimir otro día. Quedan solo en este navegador y vencen solas.
import { sanearGuia } from './guia.js';

const canonico = (v) => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x)
  ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));

export const VIGENCIA_DIAS = 2;
export const CLAVE_GUARDADAS = 'guia-despacho:guardadas:v1';

/** Último instante en que está disponible: el final del 2º día después de guardarla. */
export function venceEl(guardada) {
  const d = new Date(guardada);
  d.setDate(d.getDate() + VIGENCIA_DIAS);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

/** Limpia datos no confiables y descarta las vencidas. */
export function vigentes(lista, ahora = Date.now()) {
  if (!Array.isArray(lista)) return [];
  return lista
    .filter((e) => Number.isFinite(e?.guardada) && venceEl(e.guardada) >= ahora && e.guia?.id)
    .map((e) => ({ guardada: e.guardada, guia: sanearGuia(e.guia) }))
    .filter((e) => e.guia.id);
}

/** Pone (o actualiza) la guía al principio de la lista. */
export const conGuia = (lista, guia, ahora = Date.now()) =>
  [{ guardada: ahora, guia }, ...lista.filter((e) => e.guia.id !== guia.id)];

/** ¿Hay en pantalla algo escrito que se perdería al abrir otra guía? */
export function sinGuardar(guia, lista) {
  const guardada = lista.find((e) => e.guia.id === guia.id);
  if (guardada) return canonico(sanearGuia(guia)) !== canonico(guardada.guia);
  return Boolean(guia.traslado || guia.totalCajas || guia.responsable
    || guia.filas.some((f) => f.folio || f.temperatura)
    || guia.despacho.ordenPedido || guia.despacho.contenedor || guia.embarque.booking);
}
