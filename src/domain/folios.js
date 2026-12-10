import { EMBALAJES } from '../config/catalogos.js';

export const COLUMNAS = ['folio', 'embalaje', 'temperatura'];

// En una sola línea cada columna admite separadores distintos (la T° usa coma decimal).
const SEPARADORES = { folio: /[\s,;]+/, embalaje: /[,;]+/, temperatura: /[\s;]+/ };

/**
 * Convierte el texto pegado en una matriz [fila][columna], partiendo en `columna`.
 * Acepta una columna de Excel, varias columnas juntas o una lista en una línea.
 */
export function leerPegado(texto, columna) {
  const limpio = String(texto).replace(/\r/g, '').replace(/\n+$/, '');
  if (!limpio.trim()) return [];
  if (/[\n\t]/.test(limpio)) return limpio.split('\n').map((l) => l.split('\t').map((v) => v.trim()));
  return limpio.split(SEPARADORES[columna]).map((v) => v.trim()).filter(Boolean).map((v) => [v]);
}

/** "8 X 18" -> "08x18", "pinta" -> "Pinta" */
export function normalizarEmbalaje(texto) {
  const t = String(texto).trim();
  const clave = t.toLowerCase().replace(/\s+/g, '').replace('\u00d7', 'x').replace(/^8x/, '08x');
  return EMBALAJES.find((e) => e.toLowerCase() === clave) ?? t;
}

export function foliosRepetidos(filas) {
  const vistos = new Set();
  const repetidos = new Set();
  for (const { folio } of filas) {
    const f = folio.trim();
    if (!f) continue;
    if (vistos.has(f)) repetidos.add(f);
    vistos.add(f);
  }
  return repetidos;
}
