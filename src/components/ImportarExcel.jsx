import { useState } from 'react';
import { MAX_PALLETS } from '../config/catalogos.js';
import { leerExportacion } from '../domain/exportacion.js';

export default function ImportarExcel({ cargarOrden }) {
  const [grupos, setGrupos] = useState([]);
  const [cargado, setCargado] = useState(null);
  const [error, setError] = useState('');

  const cargar = (grupo) => {
    setError('');
    if (grupo.pallets.length > MAX_PALLETS) {
      setError(`Son ${grupo.pallets.length} folios y la planilla admite ${MAX_PALLETS}. Copia menos filas.`);
      return;
    }
    cargarOrden(grupo);
    setCargado(grupo);
    setGrupos([]);
  };

  const leer = (texto) => {
    setCargado(null);
    setError('');
    const encontrados = leerExportacion(texto);
    setGrupos(encontrados.length > 1 ? encontrados : []);
    if (encontrados.length === 1) cargar(encontrados[0]);
    if (!encontrados.length && texto.trim()) {
      setError('No encontré folios. Copia las filas completas desde el Excel.');
    }
  };

  const materiales = cargado
    ? [...new Map(cargado.pallets.filter((p) => p.material).map((p) => [p.material, p.embalaje]))]
    : [];

  return (
    <div className="importar">
      <label className="campo">
        <span>Pega aquí las filas del Excel (Ctrl + V)</span>
        <textarea rows={2} value="" placeholder="Los folios se acortan y ordenan solos"
          onChange={(e) => leer(e.target.value)} />
      </label>

      {grupos.length > 0 && (
        <div className="ordenes">
          <p>Pegaste varias órdenes. Elige la de esta guía:</p>
          {grupos.map((g) => (
            <button type="button" className="secundario" key={g.orden} onClick={() => cargar(g)}>
              {g.orden || 'Sin orden'} · {g.pallets.length} pallets · {g.totalCajas} cajas
            </button>
          ))}
        </div>
      )}

      {cargado && (
        <div className="listo" role="status">
          <strong>{cargado.pallets.length} folios cargados</strong>
          {cargado.orden && ` de ${cargado.orden}`}
          {cargado.totalCajas > 0 && ` · ${cargado.totalCajas} cajas`}. Falta la temperatura.
          {materiales.length > 0 && (
            <ul>
              {materiales.map(([material, embalaje]) => (
                <li key={material} className={embalaje ? undefined : 'falta'}>
                  {material}: {embalaje || 'embalaje desconocido, complétalo a mano'}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {error && <p className="mensaje-error" role="alert">{error}</p>}
    </div>
  );
}
