import { buscarCamionero, claveContenedor } from '../domain/camioneros.js';
import Cargando from './Cargando.jsx';

/** Dice de dónde salieron los datos del chofer, para revisarlos antes de imprimir. */
export default function EstadoContenedor({ contenedor, registros, enLinea, buscando, error, onIr, onReintentar }) {
  if (!registros.length && !enLinea) {
    return (
      <p className="ayuda">
        Para rellenar al chofer con el contenedor,{' '}
        <button type="button" className="enlace" onClick={onIr}>conecta la base de camioneros</button>.
      </p>
    );
  }
  const registro = buscarCamionero(registros, contenedor);
  if (registro) {
    return (
      <p className="listo" role="status">
        Datos de <strong>{registro.nombre}</strong>
        {registro.fecha && ` (registro del ${registro.fecha})`}. Revísalos antes de imprimir.
      </p>
    );
  }
  if (buscando) return <Cargando>Buscando en la base…</Cargando>;
  if (error) {
    return (
      <p className="mensaje-error" role="alert">
        {error}{' '}
        <button type="button" className="enlace" onClick={onReintentar}>Reintentar</button>
      </p>
    );
  }
  return (
    <p className="ayuda" role="status">
      {claveContenedor(contenedor).length >= 11
        ? 'Todavía no hay un camión registrado para este contenedor. Puedes esperar su registro o escribir los datos a mano.'
        : 'Escribe el N° Contenedor completo y se rellenan los datos del chofer.'}
    </p>
  );
}
