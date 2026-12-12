import { describe, expect, it } from 'vitest';
import { conGuia, conNumeroDeCarga, sinGuardar, venceEl, vigentes } from '../src/domain/guardadas.js';
import { guiaVacia, sanearGuia } from '../src/domain/guia.js';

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

describe('número de carga', () => {
  const g = (id, po) => ({ guardada: 1, guia: { ...guiaVacia(), id, despacho: { ...guiaVacia().despacho, ordenPedido: po } } });
  it('la orden de pedido más pequeña es C1 y sigue en orden', () => {
    const r = conNumeroDeCarga([g('b', 'PO9000010'), g('a', 'PO9000002'), g('c', 'PO10000001')]);
    expect(r.map((e) => [e.guia.id, e.carga])).toEqual([['a', 1], ['b', 2], ['c', 3]]);
  });
  it('las guías sin orden de pedido van al final sin número', () => {
    const r = conNumeroDeCarga([g('x', ''), g('a', 'PO1')]);
    expect(r.map((e) => [e.guia.id, e.carga])).toEqual([['a', 1], ['x', 0]]);
  });
});

describe('guía completada', () => {
  it('conserva solo una fecha válida', () => {
    expect(sanearGuia({ impresa: '2026-12-12T17:30:00.000Z' }).impresa).toBe('2026-12-12T17:30:00.000Z');
    for (const malo of ['ayer', '<script>', 5, null]) expect(sanearGuia({ impresa: malo }).impresa).toBe('');
  });
});
