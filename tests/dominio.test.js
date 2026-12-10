import { describe, expect, it } from 'vitest';
import { formatearFecha, formatearRut, formatearTemperatura, rutValido } from '../src/domain/formato.js';
import { foliosRepetidos, leerPegado, normalizarEmbalaje } from '../src/domain/folios.js';
import { camposSinRellenar, conFecha, guiaVacia, palletsBloqueados, sanearGuia } from '../src/domain/guia.js';
import { seccionActiva } from '../src/domain/navegacion.js';
import { crearPDF, nombreArchivo } from '../src/pdf/generarPDF.js';

describe('formato', () => {
  it('normaliza temperaturas', () => {
    for (const [entrada, salida] of [['02', '0,2'], ['0.4', '0,4'], [',5', '0,5'], ['-05', '-0,5'], ['1', '1,0'], ['abc', 'abc'], ['', '']]) {
      expect(formatearTemperatura(entrada)).toBe(salida);
    }
  });
  it('formatea y valida RUT', () => {
    expect(formatearRut('123456785')).toBe('12.345.678-5');
    expect(rutValido('12.345.678-5')).toBe(true);
    expect(rutValido('12.345.678-9')).toBe(false);
  });
  it('formatea la fecha como en la planilla', () => {
    expect(formatearFecha('2026-12-10')).toBe('10-12-26');
  });
});

describe('folios', () => {
  it('lee una columna pegada respetando filas vacías', () => {
    expect(leerPegado('170\r\n\r\n175\r\n', 'folio')).toEqual([['170'], [''], ['175']]);
  });
  it('lee listas en una línea sin romper la coma decimal', () => {
    expect(leerPegado('170, 171 172', 'folio')).toEqual([['170'], ['171'], ['172']]);
    expect(leerPegado('0,2 -0,3', 'temperatura')).toEqual([['0,2'], ['-0,3']]);
  });
  it('lee varias columnas de Excel', () => {
    expect(leerPegado('170\t12x18\t0,2', 'folio')).toEqual([['170', '12x18', '0,2']]);
  });
  it('normaliza embalajes', () => {
    expect(['pinta', '8 X 18', '12×18', 'otro'].map(normalizarEmbalaje))
      .toEqual(['Pinta', '08x18', '12x18', 'otro']);
  });
  it('detecta repetidos', () => {
    expect([...foliosRepetidos([{ folio: '1' }, { folio: '1' }, { folio: '' }])]).toEqual(['1']);
  });
});

describe('guía', () => {
  it('descarta datos corruptos del borrador', () => {
    const g = sanearGuia({ traslado: 'otro', filas: Array(99).fill({ folio: 5 }), papel: 'x' });
    expect(g.traslado).toBe('');
    expect(g.filas).toHaveLength(26);
    expect(g.filas[0].folio).toBe('');
    expect(g.papel).toBe('letter');
  });
  it('bloquea temperaturas fuera de -0,5 a 0,5, sin redondear', () => {
    const g = guiaVacia();
    ['-0,5', '05', '0,20', '0,6', '-0,6', '0,54', 'x', ''].forEach((temperatura, i) => {
      g.filas[i].temperatura = temperatura;
    });
    expect(palletsBloqueados(g)).toEqual([4, 5, 6, 7]);
  });
  it('mantiene Gorbea fijo aunque el borrador diga otra cosa', () => {
    const g = sanearGuia({ embarque: { plantaOrigen: 'OTRA' }, despacho: {} });
    expect(g.embarque.plantaOrigen).toBe('GORBEA');
    expect(g.despacho.plantaHF).toBe('GORBEA');
  });
  it('usa la fecha de hoy salvo que se elija otra', () => {
    expect(conFecha(guiaVacia()).fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(conFecha({ ...guiaVacia(), fecha: '2026-12-10' }).fecha).toBe('2026-12-10');
  });
  it('lista los campos en blanco sin incluir los fijos', () => {
    expect(camposSinRellenar(guiaVacia())).toHaveLength(22);
  });
  it('genera un PDF de dos páginas', () => {
    const g = conFecha(guiaVacia());
    g.despacho.ordenPedido = 'PO.000000/54';
    const doc = crearPDF(g);
    expect(doc.getNumberOfPages()).toBe(2);
    expect(doc.output()).toContain('/Duplex /DuplexFlipLongEdge');
    expect(doc.output()).toContain('/PrintScaling /None');
    expect(nombreArchivo(g)).toBe(`guia_PO.00000054_${g.fecha}.pdf`);
  });
});

describe('navegación', () => {
  it('marca la sección que está bajo la barra', () => {
    expect(seccionActiva([100, 500, 900], 90, false)).toBe(0);
    expect(seccionActiva([-400, 60, 460], 90, false)).toBe(1);
    expect(seccionActiva([-800, -300, 200], 90, true)).toBe(2);
  });
});
