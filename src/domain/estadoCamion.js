import { autocompletar, buscarCamionero, claveContenedor } from './camioneros.js';

/**
 * Situación del camión de una guía guardada:
 *  'sin-contenedor' | 'esperando' (aún no se registra) | 'nuevo' (hay datos sin poner) | 'asignado'
 */
export function estadoCamion(guia, registros) {
  if (claveContenedor(guia.despacho.contenedor).length < 11) return 'sin-contenedor';
  if (!buscarCamionero(registros, guia.despacho.contenedor)) return 'esperando';
  const { despacho } = autocompletar(guia, registros);
  const cambia = Object.keys(despacho).some((k) => despacho[k] !== guia.despacho[k]);
  return cambia ? 'nuevo' : 'asignado';
}
