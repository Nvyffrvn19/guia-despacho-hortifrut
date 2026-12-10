import { useRef } from 'react';
import { EMBALAJES, MAX_PALLETS, TEMPERATURA } from '../config/catalogos.js';
import { formatearTemperatura } from '../domain/formato.js';
import { foliosRepetidos, leerPegado } from '../domain/folios.js';
import { MAX_TEXTO, temperaturaFueraDeRango } from '../domain/guia.js';
import ImportarExcel from './ImportarExcel.jsx';

const coma = (n) => n.toFixed(1).replace('.', ',');

export default function Pallets({ filas, cambiarFila, cantidadFilas, pegar, cargarOrden, embalajeATodos }) {
  const tabla = useRef(null);
  const repetidos = foliosRepetidos(filas);
  const llenos = filas.filter((f) => f.folio.trim()).length;

  // Propiedades comunes de cada celda: Enter baja por la columna y pegar rellena hacia abajo.
  const celda = (i, columna, etiqueta) => ({
    'aria-label': `${etiqueta} pallet ${i + 1}`,
    'data-celda': `${columna}-${i}`,
    value: filas[i][columna],
    onChange: (e) => cambiarFila(i, columna, e.target.value),
    onKeyDown: (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      tabla.current.querySelector(`[data-celda="${columna}-${i + (e.shiftKey ? -1 : 1)}"]`)?.focus();
    },
    onPaste: (e) => {
      const matriz = leerPegado(e.clipboardData.getData('text'), columna);
      if (matriz.length === 1 && matriz[0].length === 1) return; // un solo valor: pegado normal
      e.preventDefault();
      if (matriz.length) pegar(matriz, i, columna);
    },
  });

  return (
    <section className="tarjeta">
      <div className="titulo-fila">
        <h2>Folios, embalaje y temperatura</h2>
        <span className="contador" aria-live="polite">{llenos} de {filas.length} folios</span>
      </div>
      <ImportarExcel cargarOrden={cargarOrden} />
      <p className="ayuda">
        También puedes copiar una sola columna y pégala en la <strong>primera casilla</strong>: se rellena hacia abajo.
        En T°, <strong>02</strong> es 0,2. Permitido: {coma(TEMPERATURA.min)} a {coma(TEMPERATURA.max)} °C.
      </p>

      <div className="columnas" ref={tabla}>
        <div className="columna">
          <div className="columna-titulo"><strong>N° Folio</strong></div>
          {filas.map((f, i) => {
            const repetido = repetidos.has(f.folio.trim());
            return (
              <div className="celda" key={i}>
                <span className="numero">{i + 1}</span>
                <input {...celda(i, 'folio', 'Folio')} className={repetido ? 'aviso' : ''}
                  title={repetido ? 'Folio repetido' : undefined}
                  maxLength={MAX_TEXTO} autoComplete="off" inputMode="numeric" />
              </div>
            );
          })}
        </div>

        <div className="columna">
          <div className="columna-titulo">
            <strong>Embalaje</strong>
            <select aria-label="Aplicar embalaje a todos" value=""
              onChange={(e) => embalajeATodos(e.target.value)}>
              <option value="" disabled>Todos</option>
              {EMBALAJES.map((x) => <option key={x}>{x}</option>)}
            </select>
          </div>
          {filas.map((f, i) => (
            <div className="celda" key={i}>
              {/* Es un input (no un select) para que se pueda pegar sobre él. */}
              <input {...celda(i, 'embalaje', 'Embalaje')} list="embalajes"
                className={f.embalaje && !EMBALAJES.includes(f.embalaje) ? 'aviso' : ''}
                maxLength={20} autoComplete="off" />
            </div>
          ))}
          <datalist id="embalajes">
            {EMBALAJES.map((x) => <option key={x} value={x} />)}
          </datalist>
        </div>

        <div className="columna">
          <div className="columna-titulo"><strong>T°</strong></div>
          {filas.map((f, i) => {
            const fuera = temperaturaFueraDeRango(f.temperatura);
            const props = celda(i, 'temperatura', 'Temperatura');
            return (
              <div className="celda" key={i}>
                <input {...props} className={fuera ? 'error' : ''} aria-invalid={fuera}
                  maxLength={8} autoComplete="off"
                  onBlur={(e) => cambiarFila(i, 'temperatura', formatearTemperatura(e.target.value))} />
              </div>
            );
          })}
        </div>
      </div>

      <div className="botones">
        <button type="button" className="secundario" disabled={filas.length >= MAX_PALLETS}
          onClick={() => cantidadFilas(filas.length + 1)}>+ Agregar pallet</button>
        <button type="button" className="secundario" disabled={filas.length <= 1}
          onClick={() => cantidadFilas(filas.length - 1)}>− Quitar último</button>
      </div>
    </section>
  );
}
