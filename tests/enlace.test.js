import { describe, expect, it } from 'vitest';
import { crearEnlaceChofer, leerEnlaceChofer } from '../src/domain/nube.js';

const url = 'https://script.google.com/macros/s/PRUEBA_123/exec';

describe('enlace para choferes', () => {
  it('se crea y se lee', () => {
    const enlace = crearEnlaceChofer('https://ejemplo.cl/guia/', url, 'abc123');
    expect(leerEnlaceChofer(new URL(enlace).hash)).toEqual({ valido: true, url, clave: 'abc123' });
  });
  it('rechaza direcciones que no son de Apps Script', () => {
    expect(leerEnlaceChofer('#registro?u=https://otro.cl/x&k=1').valido).toBe(false);
    expect(leerEnlaceChofer('#folios')).toBeNull();
  });
});
