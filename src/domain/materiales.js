// Traduce el código de material del Excel (BCC12510NFNFBP) al embalaje de la planilla (12x18).
import { EMBALAJE_POR_MATERIAL, EMBALAJES } from '../config/catalogos.js';
import { normalizarEmbalaje } from './folios.js';

const CLAVE = 'guia-despacho:materiales:v1';
export const MATERIAL = /^[A-Z]{3}(\d{5})[A-Z]+$/i;

export const codigoDeMaterial = (texto) => MATERIAL.exec(String(texto).trim())?.[1] ?? '';

/** Embalajes que el usuario enseñó o corrigió en este navegador. */
export function aprendidos() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE)) ?? {};
    return Object.fromEntries(Object.entries(datos)
      .filter(([codigo, valor]) => /^\d{5}$/.test(codigo) && typeof valor === 'string')
      .map(([codigo, valor]) => [codigo, valor.slice(0, 20)]));
  } catch {
    return {};
  }
}

export function aprender(codigo, embalaje) {
  try {
    const datos = aprendidos();
    const valor = normalizarEmbalaje(embalaje).slice(0, 20);
    if (valor) datos[codigo] = valor;
    else delete datos[codigo];
    localStorage.setItem(CLAVE, JSON.stringify(datos));
  } catch {
    // Sin almacenamiento disponible: se completa a mano en la tabla.
  }
}

/** Acepta un código de material o un embalaje ya escrito. Vacío si no se conoce. */
export function embalajeDe(texto) {
  const codigo = codigoDeMaterial(texto);
  if (codigo) return aprendidos()[codigo] ?? EMBALAJE_POR_MATERIAL[codigo] ?? '';
  return normalizarEmbalaje(texto);
}

export const esEmbalajeConocido = (valor) =>
  EMBALAJES.includes(valor) || Object.values(aprendidos()).includes(valor);
