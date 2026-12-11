import { useState } from 'react';
import { puedeRecordarArchivo } from '../hooks/useCamioneros.js';
import Cargando from './Cargando.jsx';

const VISIBLES = 50;

export default function Camioneros({ fuente, registros, enLinea, onUsar }) {
  const [busqueda, setBusqueda] = useState('');
  const { registros: delArchivo, faltan, archivo, leido, leyendo, error, nombreRecordado, elegir, leer, actualizar, desconectar } = fuente;

  const buscado = busqueda.trim().toLowerCase();
  const coincidencias = registros
    .filter((r) => !buscado || Object.values(r).join(' ').toLowerCase().includes(buscado))
    .reverse(); // lo más reciente primero

  return (
    <>
      {!enLinea && (
      <section className="tarjeta">
        <h2>O usar un archivo Excel</h2>
        {archivo ? (
          <p className="listo" role="status">
            <strong>{archivo}</strong>: {delArchivo.length} registros, leído a las{' '}
            {leido.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false })}.
          </p>
        ) : (
          <p className="ayuda">
            Elige el Excel con las respuestas del formulario. Se lee en este computador:
            no se sube a internet ni se guarda una copia.
          </p>
        )}
        {leyendo && <Cargando>Leyendo el Excel…</Cargando>}
        {faltan.length > 0 && <p className="avisos solo">No encontré estas preguntas: {faltan.join(', ')}.</p>}
        {error && <p className="mensaje-error" role="alert">{error}</p>}

        <div className="botones">
          {puedeRecordarArchivo() ? (
            <button type="button" onClick={elegir}>{archivo ? 'Elegir otro archivo' : 'Elegir Excel'}</button>
          ) : (
            <label className="campo">
              <span>Elegir Excel (.xlsx)</span>
              <input type="file" accept=".xlsx"
                onChange={(e) => { if (e.target.files[0]) leer(e.target.files[0]); e.target.value = ''; }} />
            </label>
          )}
          {actualizar && (
            <button type="button" className="azul" onClick={actualizar}>
              {archivo ? 'Actualizar' : `Reconectar ${nombreRecordado}`}
            </button>
          )}
          {(archivo || nombreRecordado) && (
            <button type="button" className="secundario" onClick={desconectar}>Desconectar</button>
          )}
        </div>
      </section>
      )}

      {registros.length > 0 && (
        <section className="tarjeta">
          <h2>Camioneros</h2>
          <label className="campo">
            <span>Buscar por contenedor, nombre, RUT, patente o empresa</span>
            <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          </label>
          <ul className="lista">
            {coincidencias.slice(0, VISIBLES).map((r, i) => (
              <li key={`${r.contenedor}-${i}`}>
                <div>
                  <strong>{r.contenedor}</strong> · {r.nombre}
                  <small>
                    {[r.rut, r.telefono, r.empresa].filter(Boolean).join(' · ')}
                    <br />
                    {[r.patenteCamion && `Camión ${r.patenteCamion}`, r.patenteChasis && `Chasis ${r.patenteChasis}`,
                      r.sello && `Sello ${r.sello}`, r.fecha].filter(Boolean).join(' · ')}
                  </small>
                </div>
                <button type="button" className="secundario" onClick={() => onUsar(r.contenedor)}>
                  Usar en la guía
                </button>
              </li>
            ))}
          </ul>
          <p className="ayuda">
            {coincidencias.length > VISIBLES
              ? `Se muestran ${VISIBLES} de ${coincidencias.length}. Usa el buscador.`
              : `${coincidencias.length} resultados.`}
          </p>
        </section>
      )}
    </>
  );
}
