import { describe, expect, it } from 'vitest';
import { conGuia, sinGuardar, venceEl, vigentes } from '../src/domain/guardadas.js';
import { guiaVacia } from '../src/domain/guia.js';

const guia = (id, folio = '101') => {
  const g = { ...guiaVacia(), id };
  g.filas[0] = { folio, embalaje: 'Pinta', temperatura: '' };
  return g;
};
const dia = (d, h = 12) => new Date(2026, 11, d, h).getTime();

describe('guías guardadas', () => {
  it('duran hasta el final del segundo día', () => {
    const lista = conGuia([], guia('a'), dia(10, 15));
    expect(venceEl(dia(10, 15))).toBe(new Date(2026, 11, 12, 23, 59, 59, 999).getTime());
    expect(vigentes(lista, dia(12, 23))).toHaveLength(1);
    expect(vigentes(lista, dia(13, 1))).toHaveLength(0);
  });
  it('guardar de nuevo actualiza sin duplicar', () => {
    const lista = conGuia(conGuia([], guia('a'), 1), guia('a', '999'), 2);
    expect(lista).toHaveLength(1);
    expect(lista[0].guia.filas[0].folio).toBe('999');
  });
  it('avisa si hay datos sin guardar', () => {
    const lista = conGuia([], guia('a'));
    expect(sinGuardar(guia('a'), lista)).toBe(false);
    expect(sinGuardar(guia('a', '555'), lista)).toBe(true);
    expect(sinGuardar(guiaVacia(), lista)).toBe(false);
  });
  it('ignora datos corruptos', () => {
    expect(vigentes('x')).toEqual([]);
    expect(vigentes([null, { guardada: 'ayer' }])).toEqual([]);
  });
});
