import { describe, expect, it } from 'vitest';
import { autocompletar } from '../src/domain/camioneros.js';
import { estadoCamion } from '../src/domain/estadoCamion.js';
import { guiaVacia } from '../src/domain/guia.js';

const registros = [{ nombre: 'Chofer Uno', contenedor: 'ABCU1234567' }];
const guia = (contenedor) => {
  const g = guiaVacia();
  g.despacho.contenedor = contenedor;
  return g;
};

describe('estado del camión de una guía guardada', () => {
  it('distingue sin contenedor, esperando, nuevo y asignado', () => {
    expect(estadoCamion(guia(''), registros)).toBe('sin-contenedor');
    expect(estadoCamion(guia('XYZU7654321'), registros)).toBe('esperando');
    const g = guia('ABCU1234567');
    expect(estadoCamion(g, registros)).toBe('nuevo');
    expect(estadoCamion({ ...g, ...autocompletar(g, registros) }, registros)).toBe('asignado');
  });
});
