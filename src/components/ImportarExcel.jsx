import { useState, useSyncExternalStore } from 'react';
import { EMBALAJES, MAX_PALLETS } from '../config/catalogos.js';
import { leerColumnas, leerExportacion } from '../domain/exportacion.js';
import { mensajeDeError } from '../domain/enlace.js';
import {
  aprender, codigoDeMaterial, embalajeDe, errorDeCarga, suscribirMateriales, versionMateriales,
} from '../domain/materiales.js';

/** Interpreta ambas casillas. Si en la de folios vienen filas completas, usa esas. */
function analizar(folios, embalajes, orden) {
  const ordenes = folios.includes('\t') ? leerExportacion(folios) : [];
  const completas = ordenes.some((o) => o.totalCajas || o.orden || o.pallets.some((p) => p.material));
  const { grupo, error } = completas
    ? { grupo: ordenes.length === 1 ? ordenes[0] : ordenes.find((o) => o.orden === orden), error: '' }
    : leerColumnas(folios, embalajes);

  if (grupo && grupo.pallets.length > MAX_PALLETS) {
    return { ordenes: [], grupo: null, completas,
      error: `Son ${grupo.pallets.length} folios y la planilla admite ${MAX_PALLETS}. Copia menos filas.` };
  }
  return { ordenes: completas && ordenes.length > 1 ? ordenes : [], grupo, completas, error };
}

export default function ImportarExcel({ cargarOrden }) {
  useSyncExternalStore(suscribirMateriales, versionMateriales); // se redibuja al cargar lo enseñado
  const [errorMaterial, setErrorMaterial] = useState('');
  const [entrada, setEntrada] = useState({ folios: '', embalajes: '', orden: '' });
  const { ordenes, grupo, completas, error } = analizar(entrada.folios, entrada.embalajes, entrada.orden);
  const pallets = grupo?.pallets ?? [];

  const actualizar = (cambios) => {
    const nueva = { ...entrada, ...cambios };
    setEntrada(nueva);
    const resultado = analizar(nueva.folios, nueva.embalajes, nueva.orden);
    if (resultado.grupo?.pallets.length) cargarOrden(resultado.grupo);
  };

  // Un renglón por código de material encontrado, para revisarlo o corregirlo.
  const codigos = [...new Map(pallets.filter((p) => codigoDeMaterial(p.material))
    .map((p) => [codigoDeMaterial(p.material), p.material]))];
  const desconocidos = [...new Set(pallets
    .filter((p) => p.material && !codigoDeMaterial(p.material) && !EMBALAJES.includes(p.embalaje))
    .map((p) => p.material))];

  const enseniar = async (codigo, valor, anterior) => {
    if (valor.trim() === anterior) return;
    try {
      await aprender(codigo, valor); // queda en la base: lo recuerdan todos, para siempre
      setErrorMaterial('');
      actualizar({});
    } catch (e) {
      setErrorMaterial(`No se pudo guardar el embalaje. ${mensajeDeError(e)} (${[e.code, e.message].filter(Boolean).join(': ')})`);
    }
  };

  return (
    <div className="importar">
      {errorDeCarga() && (
        <p className="mensaje-error" role="alert">
          No se pudieron cargar los embalajes que ya enseñaste ({errorDeCarga()}). Recarga la página.
        </p>
      )}
      <div className="casillas">
        <label className="campo">
          <span>Pega todos los folios</span>
          <textarea rows={6} value={entrada.folios} spellCheck="false"
            placeholder={'Columna "Unidad manipulación"'}
            onChange={(e) => actualizar({ folios: e.target.value, orden: '' })} />
        </label>
        <label className="campo">
          <span>Pega todos los embalajes</span>
          <textarea rows={6} value={entrada.embalajes} spellCheck="false" disabled={completas}
            placeholder={completas ? 'Ya vienen en las filas pegadas' : 'Columna "Material"'}
            onChange={(e) => actualizar({ embalajes: e.target.value })} />
        </label>
      </div>

      {ordenes.length > 0 && (
        <div className="ordenes">
          <p>Hay varias órdenes. Elige la de esta guía:</p>
          {ordenes.map((o) => (
            <button type="button" key={o.orden} aria-pressed={o.orden === entrada.orden}
              className="secundario" onClick={() => actualizar({ orden: o.orden })}>
              {o.orden || 'Sin orden'} · {o.pallets.length} pallets · {o.totalCajas} cajas
            </button>
          ))}
        </div>
      )}

      {error && <p className="mensaje-error" role="alert">{error}</p>}

      {pallets.length > 0 && (
        <div className="listo" role="status">
          <strong>{pallets.length} folios cargados</strong>, de menor a mayor.
          {grupo.totalCajas > 0
            ? ` ${grupo.orden} · ${grupo.totalCajas} cajas.`
            : ' Revisa el Total Cajas y la Orden de Pedido: no vienen en estas columnas.'}
          {codigos.map(([codigo, material]) => {
            const actual = embalajeDe(material);
            return (
              <label key={`${codigo}-${actual}`} className={actual ? 'material' : 'material falta'}>
                <span>{actual ? material : `¿Qué embalaje es ${material}?`}</span>
                <input list="embalajes" defaultValue={actual} maxLength={20} placeholder="Ej: 12x18"
                  onBlur={(e) => enseniar(codigo, e.target.value, actual)}
                  onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
              </label>
            );
          })}
          {errorMaterial && <p className="mensaje-error" role="alert">{errorMaterial}</p>}
          {desconocidos.length > 0 && (
            <p className="falta">No reconozco: {desconocidos.join(', ')}. Revisa la tabla.</p>
          )}
        </div>
      )}
    </div>
  );
}
