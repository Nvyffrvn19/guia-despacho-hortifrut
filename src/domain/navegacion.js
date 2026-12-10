export const SECCIONES = [
  { id: 'traslado', nombre: 'Traslado' },
  { id: 'despacho', nombre: 'Despacho' },
  { id: 'embarque', nombre: 'Embarque' },
  { id: 'folios', nombre: 'Folios' },
  { id: 'imprimir', nombre: 'Imprimir' },
];

/**
 * Índice de la sección visible: la última cuyo borde superior ya pasó bajo la barra.
 * Al llegar al final de la página gana la última, aunque no alcance a subir.
 */
export function seccionActiva(posiciones, limite, alFinal) {
  if (alFinal) return posiciones.length - 1;
  return Math.max(0, posiciones.findLastIndex((top) => top <= limite));
}
