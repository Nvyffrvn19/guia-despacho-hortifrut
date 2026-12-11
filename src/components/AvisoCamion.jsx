import { buscarCamionero, claveContenedor } from '../domain/camioneros.js';

/**
 * Aviso al abrir una guía a la que le faltaba el camión. Solo informa lo útil: que se está
 * buscando, que se rellenó, o que la consulta falló. Si aún no llega, no molesta.
 */
export default function AvisoCamion({ contenedor, registros, buscando, error, onReintentar, onCerrar }) {
  if (claveContenedor(contenedor).length < 11) return null;
  const registro = buscarCamionero(registros, contenedor);

  let tipo = 'buscando';
  let texto = 'Buscando camión asignado a este contenedor…';
  if (!buscando && registro) {
    tipo = 'listo';
    texto = `Se rellenaron los datos del camión de ${registro.nombre}. Revísalos antes de imprimir.`;
  } else if (!buscando) {
    if (!error) return null;
    tipo = 'error';
    texto = `No se pudo consultar la base. ${error}`;
  }

  return (
    <div className={`aviso-camion ${tipo}`} role={tipo === 'error' ? 'alert' : 'status'}>
      {tipo === 'buscando' && <span className="girando" aria-hidden="true" />}
      <p><strong>{contenedor}</strong>{texto}</p>
      {tipo === 'error' && (
        <button type="button" className="secundario" onClick={onReintentar}>Reintentar</button>
      )}
      <button type="button" className="enlace" onClick={onCerrar}>Cerrar</button>
    </div>
  );
}
