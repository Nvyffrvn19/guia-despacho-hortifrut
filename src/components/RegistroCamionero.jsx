import { useState } from 'react';
import { formatearRut, rutValido } from '../domain/formato.js';

const CAMPOS = [
  { id: 'nombre', label: 'Nombre y Apellido', obligatorio: true },
  { id: 'rut', label: 'RUT' },
  { id: 'telefono', label: 'Número de Teléfono', tipo: 'tel' },
  { id: 'patenteCamion', label: 'Patente Camión', mayusculas: true },
  { id: 'patenteChasis', label: 'Patente Chasis', mayusculas: true },
  { id: 'sello', label: 'N° Sello (Naviera)', mayusculas: true },
  { id: 'contenedor', label: 'N° Contenedor', mayusculas: true, obligatorio: true },
  { id: 'empresa', label: 'Empresa Transporte' },
];
const vacio = () => Object.fromEntries(CAMPOS.map((c) => [c.id, '']));

export default function RegistroCamionero({ onRegistrar, onUsar }) {
  const [datos, setDatos] = useState(vacio);
  const [estado, setEstado] = useState({ guardando: false, guardado: null, error: '' });
  const rutRaro = datos.rut && !rutValido(datos.rut);

  const enviar = async (e) => {
    e.preventDefault();
    setEstado({ guardando: true, guardado: null, error: '' });
    try {
      const guardado = await onRegistrar(datos);
      setDatos(vacio());
      setEstado({ guardando: false, guardado, error: '' });
    } catch (error) {
      setEstado({ guardando: false, guardado: null, error: error.message });
    }
  };

  return (
    <section className="tarjeta">
      <h2>Registrar camionero</h2>
      <form onSubmit={enviar}>
        <div className="rejilla">
          {CAMPOS.map((c) => (
            <label key={c.id} className="campo">
              <span>{c.label}{c.obligatorio ? ' *' : ''}</span>
              <input type={c.tipo ?? 'text'} required={c.obligatorio} maxLength={60} autoComplete="off"
                value={datos[c.id]}
                className={c.id === 'rut' && rutRaro ? 'aviso' : ''}
                onChange={(e) => setDatos({
                  ...datos, [c.id]: c.mayusculas ? e.target.value.toUpperCase() : e.target.value,
                })}
                onBlur={c.id === 'rut'
                  ? (e) => setDatos((d) => ({ ...d, rut: formatearRut(e.target.value) })) : undefined} />
            </label>
          ))}
        </div>
        {rutRaro && <p className="ayuda">El RUT no parece válido; revísalo antes de guardar.</p>}
        <div className="botones">
          <button type="submit" disabled={estado.guardando}>
            {estado.guardando ? 'Guardando…' : 'Guardar camionero'}
          </button>
        </div>
      </form>
      {estado.guardado && (
        <div className="listo guardado" role="status">
          Guardado: <strong>{estado.guardado.nombre}</strong> · {estado.guardado.contenedor}
          <button type="button" className="secundario" onClick={() => onUsar(estado.guardado.contenedor)}>
            Usar en la guía
          </button>
        </div>
      )}
      {estado.error && <p className="mensaje-error" role="alert">{estado.error}</p>}
    </section>
  );
}
