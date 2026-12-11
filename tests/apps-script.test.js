import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { beforeEach, describe, expect, it } from 'vitest';

// Imitación mínima de los servicios de Google para probar el código de la hoja.
function crearHoja() {
  const filas = [['titulos']];
  const propiedades = new Map([['CLAVE', 'secreta']]);
  const hoja = {
    getLastRow: () => filas.length,
    getRange: (fila) => ({ setNumberFormat() { return this; }, setValues: ([v]) => { filas[fila - 1] = v; } }),
    getDataRange: () => ({ getDisplayValues: () => filas.map((f) => f.map((c) => String(c).replace(/^'/, ''))) }),
  };
  const contexto = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => hoja }) },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: (k) => propiedades.get(k),
      setProperty: (k, v) => propiedades.set(k, v),
    }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { formatDate: () => '10-12-2026', getUuid: () => 'aaaa-envio' },
    ContentService: { MimeType: {}, createTextOutput: (t) => ({ setMimeType: () => JSON.parse(t) }) },
  };
  runInNewContext(readFileSync(new URL('../google-apps-script/Codigo.gs', import.meta.url), 'utf8'), contexto);
  const pedir = (cuerpo) => contexto.doPost({ postData: { contents: JSON.stringify(cuerpo) } });
  return { filas, pedir };
}

describe('base de datos en la hoja de Google', () => {
  let hoja;
  beforeEach(() => { hoja = crearHoja(); });
  const datos = { nombre: '=HACK()', contenedor: 'abcu 123456-7', telefono: '+56911111111' };

  it('rechaza pedidos sin la clave', () => {
    for (const accion of ['listar', 'buscar', 'guardar']) {
      expect(hoja.pedir({ accion, clave: 'otra', datos }).ok).toBe(false);
    }
    expect(hoja.filas).toHaveLength(1);
  });
  it('guarda sin permitir fórmulas y encuentra por contenedor', () => {
    hoja.pedir({ clave: 'secreta', accion: 'guardar', datos });
    expect(hoja.filas[1][1]).toBe("'=HACK()");
    const r = hoja.pedir({ clave: 'secreta', accion: 'buscar', contenedor: 'ABCU1234567' });
    expect(r.registro).toMatchObject({ telefono: '+56911111111', contenedor: 'ABCU1234567', fecha: '10-12-2026' });
  });
  it('encuentra filas pegadas a mano con espacios o guiones', () => {
    hoja.filas.push(['', 'Pegado', '', '', '', '', '', 'abcu 123456-7', '']);
    const r = hoja.pedir({ clave: 'secreta', accion: 'buscar', contenedor: 'ABCU1234567' });
    expect(r.registro.nombre).toBe('Pegado');
  });
  it('el enlace de choferes solo permite enviar', () => {
    const { claveEnvio } = hoja.pedir({ clave: 'secreta', accion: 'enlace' });
    expect(claveEnvio).toBe('aaaaenvio');
    for (const accion of ['listar', 'buscar', 'enlace']) {
      expect(hoja.pedir({ clave: claveEnvio, accion, contenedor: 'ABCU1234567' }).ok).toBe(false);
    }
    expect(hoja.pedir({ clave: claveEnvio, accion: 'guardar', datos })).toEqual({ ok: true });
    expect(hoja.filas).toHaveLength(2);
  });
  it('exige nombre y contenedor', () => {
    expect(hoja.pedir({ clave: 'secreta', accion: 'guardar', datos: { nombre: 'x' } }).ok).toBe(false);
  });
});
