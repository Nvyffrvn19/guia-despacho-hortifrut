import { formatearRut } from '../domain/formato.js';
import { MAX_TEXTO } from '../domain/guia.js';

export default function Campos({ titulo, campos, valores, onCambio, children }) {
  return (
    <section className="tarjeta">
      <h2>{titulo}</h2>
      {children}
      <div className="rejilla">
        {campos.map((c) => (
          <label key={c.id} className="campo">
            <span>{c.label}{c.fijo ? ' (fijo)' : ''}</span>
            <input
              id={`campo-${c.id}`}
              readOnly={Boolean(c.fijo)}
              type={c.tipo ?? 'text'}
              value={valores[c.id]}
              maxLength={MAX_TEXTO}
              autoComplete="off"
              onChange={(e) =>
                onCambio(c.id, c.mayusculas ? e.target.value.toUpperCase() : e.target.value)}
              onBlur={c.formato === 'rut'
                ? (e) => onCambio(c.id, formatearRut(e.target.value))
                : undefined}
            />
          </label>
        ))}
      </div>
    </section>
  );
}
