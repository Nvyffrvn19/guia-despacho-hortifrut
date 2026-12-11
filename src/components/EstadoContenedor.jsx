import { buscarCamionero, claveContenedor } from '../domain/camioneros.js';

/** Dice de dónde salieron los datos del chofer, para revisarlos antes de imprimir. */
export default function EstadoContenedor({ contenedor, registros, onIr }) {
  if (!registros.length) {
    return (
      <p className="ayuda">
        Para rellenar al chofer con el contenedor,{' '}
        <button type="button" className="enlace" onClick={onIr}>conecta el Excel de camioneros</button>.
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
  return (
    <p className="ayuda" role="status">
      {claveContenedor(contenedor).length >= 11
        ? 'Ese contenedor no está en el Excel. Actualiza la lista o escribe los datos a mano.'
        : 'Escribe el N° Contenedor completo y se rellenan los datos del chofer.'}
    </p>
  );
}
