import { buscarCamionero, claveContenedor } from '../domain/camioneros.js';

/** Qué pasó con el camión al abrir una guía guardada. No encontrarlo NO es un error. */
function estado({ contenedor, registros, conectada, buscando, error }) {
  if (claveContenedor(contenedor).length < 11) {
    return { tipo: 'info', texto: 'Esta guía no tiene un contenedor completo. Escríbelo y se buscará el camión.' };
  }
  if (buscando) return { tipo: 'buscando', texto: 'Buscando camión asignado a este contenedor…' };
  const registro = buscarCamionero(registros, contenedor);
  if (registro) {
    return { tipo: 'listo', texto: `Camión encontrado: se rellenaron los datos de ${registro.nombre}. Revísalos antes de imprimir.` };
  }
  if (error) return { tipo: 'error', texto: `No se pudo consultar la base. ${error}` };
  if (!conectada && !registros.length) {
    return { tipo: 'info', texto: 'No hay una base de camioneros conectada, así que no se pudo buscar.' };
  }
  return {
    tipo: 'info',
    texto: 'Todavía no hay un camión registrado para este contenedor. Puede que aún no haya ingresado a la planta.',
  };
}

export default function AvisoCamion({ onReintentar, onCerrar, ...datos }) {
  const { tipo, texto } = estado(datos);
  const puedeBuscar = datos.conectada && claveContenedor(datos.contenedor).length >= 11;
  return (
    <div className={`aviso-camion ${tipo}`} role={tipo === 'error' ? 'alert' : 'status'}>
      {tipo === 'buscando' && <span className="girando" aria-hidden="true" />}
      <p>
        {datos.contenedor && <strong>{datos.contenedor}</strong>}
        {texto}
      </p>
      {puedeBuscar && (tipo === 'info' || tipo === 'error') && (
        <button type="button" className="secundario" onClick={onReintentar}>Buscar de nuevo</button>
      )}
      <button type="button" className="enlace" onClick={onCerrar}>Cerrar</button>
    </div>
  );
}
