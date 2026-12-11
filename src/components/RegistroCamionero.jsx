import { useState } from 'react';
import { EMPRESA } from '../config/catalogos.js';
import { formatearRut, rutValido } from '../domain/formato.js';

const CAMPOS = [
  { id: 'nombre', label: 'Nombre y Apellido', obligatorio: true },
  { id: 'rut', label: 'RUT', delChofer: true },
  { id: 'telefono', label: 'Número de Teléfono', tipo: 'tel', delChofer: true },
  { id: 'patenteCamion', label: 'Patente Camión', mayusculas: true, delChofer: true },
  { id: 'patenteChasis', label: 'Patente Chasis', mayusculas: true },
  { id: 'sello', label: 'N° Sello (Naviera)', mayusculas: true },
  { id: 'contenedor', label: 'N° Contenedor', mayusculas: true, obligatorio: true },
  { id: 'empresa', label: 'Empresa Transporte' },
];
const vacio = () => Object.fromEntries(CAMPOS.map((c) => [c.id, '']));

/** `chofer`: versión pública, con más campos obligatorios y aviso de privacidad. */
export default function RegistroCamionero({ onRegistrar, onUsar, chofer = false }) {
  const [datos, setDatos] = useState(vacio);
  const [acepta, setAcepta] = useState(false);
  const [estado, setEstado] = useState({ guardando: false, guardado: null, error: '' });
  const rutRaro = datos.rut && !rutValido(datos.rut);

  const enviar = async (e) => {
    e.preventDefault();
    setEstado({ guardando: true, guardado: null, error: '' });
    try {
      const guardado = await onRegistrar(datos, acepta);
      setDatos(vacio());
      setAcepta(false);
      setEstado({ guardando: false, guardado, error: '' });
    } catch (error) {
      setEstado({ guardando: false, guardado: null, error: error.message });
    }
  };

  return (
    <section className="tarjeta">
      <h2>{chofer ? 'Tus datos' : 'Registrar camionero'}</h2>
      <form onSubmit={enviar}>
        <div className="rejilla">
          {CAMPOS.map((c) => {
            const obligatorio = c.obligatorio || (chofer && c.delChofer);
            return (
            <label key={c.id} className="campo">
              <span>{c.label}{obligatorio ? ' *' : ''}</span>
              <input type={c.tipo ?? 'text'} required={obligatorio} maxLength={60} autoComplete="off"
                value={datos[c.id]}
                className={c.id === 'rut' && rutRaro ? 'aviso' : ''}
                onChange={(e) => setDatos({
                  ...datos, [c.id]: c.mayusculas ? e.target.value.toUpperCase() : e.target.value,
                })}
                onBlur={c.id === 'rut'
                  ? (e) => setDatos((d) => ({ ...d, rut: formatearRut(e.target.value) })) : undefined} />
            </label>
            );
          })}
        </div>
        {rutRaro && <p className="ayuda">El RUT no parece válido; revísalo antes de guardar.</p>}
        {chofer && (
          <label className="consentimiento">
            <input type="checkbox" required checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />
            <span>
              Autorizo a {EMPRESA.nombre} a registrar estos datos para preparar la guía de despacho
              y controlar la carga. Puedo pedir verlos, corregirlos o eliminarlos al personal de la planta.
            </span>
          </label>
        )}
        <div className="botones">
          <button type="submit" disabled={estado.guardando}>
            {estado.guardando ? 'Enviando…' : chofer ? 'Enviar mis datos' : 'Guardar camionero'}
          </button>
        </div>
      </form>
      {estado.guardado && chofer && (
        <p className="listo" role="status">Datos enviados. Muchas gracias.</p>
      )}
      {estado.guardado && !chofer && (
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
