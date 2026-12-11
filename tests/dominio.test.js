import { readFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { formatearFecha, formatearRut, formatearTemperatura, rutValido } from '../src/domain/formato.js';
import { foliosRepetidos, leerPegado, normalizarEmbalaje } from '../src/domain/folios.js';
import { camposSinRellenar, conFecha, guiaVacia, palletsBloqueados, sanearGuia } from '../src/domain/guia.js';
import { seccionActiva } from '../src/domain/navegacion.js';
import { acortarFolio, leerColumnas, leerExportacion } from '../src/domain/exportacion.js';
import { autocompletar, buscarCamionero, leerCamioneros } from '../src/domain/camioneros.js';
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
    expect(g.hoja).toBe('a4');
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
  const plantilla = readFileSync(new URL('../src/plantilla/R-OPE-10.pdf', import.meta.url));

  it('rellena la planilla oficial en A4, por ambos lados', async () => {
    const g = conFecha(guiaVacia());
    g.despacho.ordenPedido = 'PO.000000/54';
    g.despacho.chofer = 'Ñandú 😀\tPérez'; // lo que la tipografía no tiene se omite
    const doc = await PDFDocument.load(await crearPDF(g, plantilla));
    expect(doc.getPageCount()).toBe(2);
    expect(doc.getPage(0).getSize().height).toBeCloseTo(842, 0);
    const preferencias = doc.catalog.getViewerPreferences();
    expect(preferencias.getDuplex()).toBe('DuplexFlipLongEdge');
    expect(preferencias.getPrintScaling()).toBe('None');
    expect(nombreArchivo(g)).toBe(`guia_PO.00000054_${g.fecha}.pdf`);
  });

  it('ofrece Carta sin escalar', async () => {
    const doc = await PDFDocument.load(await crearPDF({ ...guiaVacia(), hoja: 'letter' }, plantilla));
    expect(doc.getPage(1).getSize()).toEqual({ width: 612, height: 792 });
  });
});

describe('navegación', () => {
  it('marca la sección que está bajo la barra', () => {
    expect(seccionActiva([100, 500, 900], 90, false)).toBe(0);
    expect(seccionActiva([-400, 60, 460], 90, false)).toBe(1);
    expect(seccionActiva([-800, -300, 200], 90, true)).toBe(2);
  });
});

describe('Excel de exportación', () => {
  // Datos inventados con el mismo formato de columnas.
  const fila = (po, material, folio, cajas) =>
    [po, 'SEA', '1077', material, '0009', folio, 'CLIENTE', 'USDA', cajas, '', '6', '709,500'].join('\t');
  const texto = [
    'PO Venta\tClase\tCentro\tMaterial',
    fila('PO00000000001', 'BCC12510NFNFBP', '780460912001750002', '100'),
    fila('PO00000000001', 'BOC08510NFNOBP', '780460912001700001', '1,200'),
    fila('PO00000000001', 'BOC12150NFNLMP', '78046091201900003', '300'),
    'PO00000000001 (3)\t\t\t\t\t\t\t\t1600',
    fila('PO00000000002', 'BOC12002NFNOBP', '780460912001700009', '204'),
  ].join('\r\n');

  it('quita lo que se repite en el folio', () => {
    expect(acortarFolio('780460912001000123')).toBe('1000123');
    expect(acortarFolio('78046091201000045')).toBe('1000045');
    expect(acortarFolio('1000123')).toBe('1000123');
  });
  it('separa por orden, ordena de menor a mayor y suma cajas', () => {
    const [uno, dos] = leerExportacion(texto);
    expect(uno.pallets.map((p) => p.folio)).toEqual(['1700001', '1750002', '1900003']);
    expect(uno.pallets.map((p) => p.embalaje)).toEqual(['08x18', '12x18', '']);
    expect(uno.totalCajas).toBe(1600);
    expect(dos.pallets[0].embalaje).toBe('Pinta');
  });
  it('no duplica una fila pegada dos veces', () => {
    const una = fila('PO00000000001', 'BCC12510NFNFBP', '780460912001750002', '100');
    expect(leerExportacion(`${una}\n${una}`)[0].totalCajas).toBe(100);
  });
  it('combina las dos columnas y las ordena juntas', () => {
    const { grupo, error } = leerColumnas(
      'Unidad manipulación\n780460912001750002\n\n780460912001700001\n',
      'Material\nBCC12510NFNFBP\n\nBOC08510NFNOBP\n');
    expect(error).toBe('');
    expect(grupo.pallets.map((p) => [p.folio, p.embalaje]))
      .toEqual([['1700001', '08x18'], ['1750002', '12x18']]);
  });
  it('no asigna embalajes si las cantidades no calzan', () => {
    const { grupo, error } = leerColumnas('1\n2\n3', '12x18\nPinta');
    expect(error).toContain('folios: 3, embalajes: 2');
    expect(grupo.pallets.every((p) => p.embalaje === '')).toBe(true);
  });
  it('deja en blanco un material desconocido', () => {
    expect(leerColumnas('1', 'BOC12150NFNLMP').grupo.pallets[0].embalaje).toBe('');
  });
  it('ignora texto sin folios', () => {
    expect(leerExportacion('hola\tmundo')).toEqual([]);
  });
});

describe('camioneros', () => {
  // Datos inventados, con las columnas que agrega Microsoft Forms.
  const matriz = [
    ['Id', 'Hora de finalización', 'Nombre', 'Nombre y Apellido', 'RUT', 'Número de Teléfono',
      'Patente Camión', 'Patente Chasis', 'Sello Naviera (N° Sello)', 'N° Contenedor', 'Empresa Transporte'],
    [1, new Date(Date.UTC(2026, 11, 9)), 'Cuenta Empresa', 'Chofer Uno', '123456785', 911111111,
      'abcd11', 'efgh22', 'S-1', 'ABCU 123456-7', 'Transportes Uno'],
    [2, new Date(Date.UTC(2026, 11, 10)), 'Cuenta Empresa', 'Chofer Dos', '', '', '', '', '', 'XYZU7654321', ''],
  ];
  const { registros, faltan } = leerCamioneros(matriz);
  const despacho = (contenedor, extra) => ({
    contenedor, chofer: '', rutChofer: '', telefonoChofer: '', patenteCamion: '',
    patenteChasis: '', sello: '', empresaTransporte: '', ...extra,
  });

  it('reconoce las preguntas y toma el nombre del chofer, no el de la cuenta', () => {
    expect(faltan).toEqual([]);
    expect(registros[0]).toMatchObject({
      nombre: 'Chofer Uno', rut: '12.345.678-5', telefono: '911111111', patenteCamion: 'ABCD11',
      patenteChasis: 'EFGH22', sello: 'S-1', contenedor: 'ABCU1234567', fecha: '09-12-2026',
    });
  });
  it('autocompleta al escribir el contenedor', () => {
    const r = autocompletar({ despacho: despacho('abcu1234567') }, registros);
    expect(r.despacho).toMatchObject({ chofer: 'Chofer Uno', sello: 'S-1', empresaTransporte: 'Transportes Uno' });
  });
  it('no deja datos del chofer anterior al cambiar de contenedor', () => {
    const uno = autocompletar({ despacho: despacho('ABCU1234567') }, registros);
    const corregido = { ...uno.despacho, contenedor: 'XYZU7654321', sello: 'CORREGIDO' };
    const dos = autocompletar({ ...uno, despacho: corregido }, registros, { cambio: true });
    expect(dos.despacho).toMatchObject({ chofer: 'Chofer Dos', rutChofer: '', sello: '' });
    const nada = autocompletar({ ...dos, despacho: { ...dos.despacho, contenedor: 'XYZU765432' } }, [], { cambio: true });
    expect(nada.despacho.chofer).toBe('');
  });
  it('respeta lo que se escribió a mano', () => {
    const r = autocompletar({ despacho: despacho('NADA0000000', { chofer: 'A mano' }) }, registros);
    expect(r.despacho.chofer).toBe('A mano');
  });
  it('al releer la base no pisa una corrección hecha a mano', () => {
    const uno = autocompletar({ despacho: despacho('ABCU1234567') }, registros);
    const r = autocompletar({ ...uno, despacho: { ...uno.despacho, sello: 'S-NUEVO' } }, registros);
    expect(r.despacho).toMatchObject({ sello: 'S-NUEVO', chofer: 'Chofer Uno' });
  });
  it('usa la respuesta más reciente', () => {
    expect(buscarCamionero([...registros, { ...registros[0], nombre: 'Nuevo' }], 'ABCU1234567').nombre).toBe('Nuevo');
  });
  it('explica si faltan preguntas obligatorias', () => {
    expect(() => leerCamioneros([['Hola']])).toThrow(/Contenedor/);
  });
});
