// Traduce el código de material del Excel (BCC12510NFNFBP) al embalaje de la planilla (12x18).
import { EMBALAJE_POR_MATERIAL, EMBALAJES } from '../config/catalogos.js';
import { normalizarEmbalaje } from './folios.js';
import { supabase } from './supabase.js';

export const MATERIAL = /^[A-Z]{3}(\d{5})[A-Z]+$/i;

export const codigoDeMaterial = (texto) => MATERIAL.exec(String(texto).trim())?.[1] ?? '';

// Lo que la planta enseñó vive en la base compartida; aquí solo hay una copia en memoria.
let enseñados = {};
let version = 0;
const oyentes = new Set();
const avisar = () => { version += 1; oyentes.forEach((f) => f()); };

/** Para useSyncExternalStore: la pantalla se redibuja cuando cambia lo enseñado. */
export const suscribirMateriales = (f) => { oyentes.add(f); return () => oyentes.delete(f); };
export const versionMateriales = () => version;
let falloCarga = '';
export const errorDeCarga = () => falloCarga;

export const aprendidos = () => ({ ...enseñados });

export function fijarAprendidos(filas) {
  enseñados = Object.fromEntries(filas
    .filter((f) => /^\d{5}$/.test(f.codigo) && typeof f.embalaje === 'string')
    .map((f) => [f.codigo, f.embalaje.slice(0, 20)]));
  avisar();
}

export async function cargarEmbalajes() {
  const { data, error } = await supabase.from('embalajes_material').select('codigo, embalaje');
  if (error) {
    falloCarga = [error.code, error.message].filter(Boolean).join(': ');
    avisar();
    throw error;
  }
  falloCarga = '';
  fijarAprendidos(data);
}

/** Guarda (o borra, si `embalaje` queda vacío) lo que la planta enseñó. Lanza si la base lo rechaza. */
export async function aprender(codigo, embalaje) {
  const valor = normalizarEmbalaje(embalaje).slice(0, 20);
  const { error } = valor
    ? await supabase.from('embalajes_material').upsert({ codigo, embalaje: valor, actualizado: new Date().toISOString() })
    : await supabase.from('embalajes_material').delete().eq('codigo', codigo);
  if (error) throw error;
  if (valor) enseñados = { ...enseñados, [codigo]: valor };
  else delete enseñados[codigo];
  avisar();
}

/** Acepta un código de material o un embalaje ya escrito. Vacío si no se conoce. */
export function embalajeDe(texto) {
  const codigo = codigoDeMaterial(texto);
  if (codigo) return aprendidos()[codigo] ?? EMBALAJE_POR_MATERIAL[codigo] ?? '';
  return normalizarEmbalaje(texto);
}

export const esEmbalajeConocido = (valor) =>
  EMBALAJES.includes(valor) || Object.values(aprendidos()).includes(valor);
