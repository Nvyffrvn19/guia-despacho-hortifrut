import { VIGENCIA_DIAS, conNumeroDeCarga, venceEl } from '../domain/guardadas.js';
import { camposSinRellenar } from '../domain/guia.js';
import Cargando from './Cargando.jsx';

const CAMION = {
  nuevo: 'Datos del camión disponibles',
  esperando: 'Esperando camión',
  asignado: 'Camión asignado',
  completada: 'Guía completada',
  'sin-contenedor': 'Sin contenedor',
};

const fecha = (ms) => new Date(ms).toLocaleDateString('es-CL', { weekday: 'short', day: '2-digit', month: '2-digit' });
const hora = (ms) => new Date(ms).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });

export default function GuiasGuardadas({
  lista, abierta, camiones, conectada, cargando, error, onRevisar, onAbrir, onEliminar, onCompletada,
}) {
  return (
    <section className="tarjeta">
      <h2>Guías guardadas</h2>
      <p className="ayuda">
        Las ve cualquier persona autorizada, desde cualquier computador, y se borran solas {VIGENCIA_DIAS} días después de guardarlas.
        Al imprimir desde la app quedan como «Guía completada»; no se borran.
      </p>
      {!lista.length && (
        <p className="listo">No hay guías guardadas. Usa «Guardar guía» al final de la Guía de Despacho.</p>
      )}
      {conectada && lista.length > 0 && cargando && <Cargando>Revisando camiones…</Cargando>}
      {conectada && lista.length > 0 && !cargando && error && (
        <p className="mensaje-error" role="alert">
          No se pudo revisar los camiones. {error}{' '}
          <button type="button" className="enlace" onClick={onRevisar}>Reintentar</button>
        </p>
      )}
      <ul className="lista">
        {conNumeroDeCarga(lista).map(({ guia, guardada, vence, carga }) => {
          const folios = guia.filas.filter((f) => f.folio);
          const sinTemperatura = folios.filter((f) => !f.temperatura).length;
          const pendientes = camposSinRellenar(guia).length;
          const nombre = guia.despacho.ordenPedido || 'Sin orden de pedido';
          return (
            <li key={guia.id}>
              <div>
                <span className={`circulo${guia.impresa ? ' hecho' : ''}`}
                  title={carga ? `Carga ${carga}: orden de pedido ${carga === 1 ? 'más pequeña' : 'en orden'}` : 'Sin orden de pedido'}>
                  {carga ? `C${carga}` : '–'}
                </span>
                <strong>{nombre}</strong> · {guia.despacho.contenedor || 'sin contenedor'}
                {guia.id === abierta && ' · abierta ahora'}
                <div className="estados">
                  {camiones[guia.id] && (
                    <span className={`camion ${camiones[guia.id]}`}>
                      {CAMION[camiones[guia.id]]}
                      {guia.impresa && ` · impresa ${fecha(Date.parse(guia.impresa))} ${hora(Date.parse(guia.impresa))}`}
                    </span>
                  )}
                  {!guia.impresa && <span className="pendiente-imprimir">Pendiente de imprimir</span>}
                </div>
                <small>
                  Folios: {folios.length} · Sin temperatura: {sinTemperatura} · Campos sin rellenar: {pendientes}
                </small>
                <small>
                  Guardada {fecha(guardada)} {hora(guardada)} · disponible hasta {fecha(vence ?? venceEl(guardada))}
                </small>
              </div>
              <div className="acciones-guardada">
                <button type="button" className="azul" onClick={() => onAbrir(guia)}>Abrir</button>
                <button type="button" className="secundario" onClick={() => onCompletada(guia, !guia.impresa)}>
                  {guia.impresa ? 'Reabrir' : 'Marcar completada'}
                </button>
                <button type="button" className="secundario"
                  onClick={() => window.confirm(`¿Eliminar la guía «${nombre}»?`) && onEliminar(guia.id)}>
                  Eliminar
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
