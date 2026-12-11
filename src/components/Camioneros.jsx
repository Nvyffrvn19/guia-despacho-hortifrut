import { useState } from 'react';
import { useTarea } from '../hooks/useTarea.js';
import RegistroCamionero from './RegistroCamionero.jsx';

const VISIBLES = 50;

export default function Camioneros({ nube, registros, onUsar }) {
  const [busqueda, setBusqueda] = useState('');
  const [enlace, setEnlace] = useState({ texto: '', aviso: '', error: '', cargando: false });
  const tarea = useTarea();
  const copiar = () => tarea.ejecutar(async () => {
    setEnlace({ texto: '', aviso: '', error: '', cargando: true });
    try {
      const texto = await nube.enlaceChofer();
      const ok = await navigator.clipboard.writeText(texto).then(() => true, () => false);
      setEnlace({ texto, aviso: ok ? 'Enlace copiado.' : 'Selecciónalo y cópialo.', error: '', cargando: false });
    } catch (e) {
      setEnlace({ texto: '', aviso: '', error: e.message, cargando: false });
    }
  });
  const anular = async () => {
    try {
      await nube.anularEnlaces();
      setEnlace({ texto: '', aviso: 'Enlaces anulados.', error: '', cargando: false });
    } catch (e) {
      setEnlace((x) => ({ ...x, error: e.message }));
    }
  };

  const buscado = busqueda.trim().toLowerCase();
  const coincidencias = registros
    .filter((r) => !buscado || Object.values(r).join(' ').toLowerCase().includes(buscado))
    .reverse(); // lo más reciente primero

  return (
    <>
      <RegistroCamionero onRegistrar={nube.registrar} onUsar={onUsar} />
      <section className="tarjeta">
        <h2>Enlace para choferes</h2>
        <p className="ayuda">
          El chofer lo abre en su celular y envía sus datos. No puede ver nada más. Sirve 7 días y
          se puede anular en cualquier momento.
        </p>
        <div className="botones">
          <button type="button" disabled={enlace.cargando} onClick={copiar}>
            {enlace.cargando ? 'Creando enlace…' : 'Copiar enlace para choferes'}
          </button>
          <button type="button" className="secundario" disabled={enlace.cargando}
            onClick={() => window.confirm('Los enlaces enviados dejarán de funcionar. ¿Anularlos?') && anular()}>
            Anular todos los enlaces
          </button>
        </div>
        {enlace.aviso && <p className="ayuda" role="status">{enlace.aviso}</p>}
        {enlace.texto && <input readOnly aria-label="Enlace para choferes" value={enlace.texto}
          onFocus={(e) => e.target.select()} />}
        {enlace.error && <p className="mensaje-error" role="alert">{enlace.error}</p>}
      </section>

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
