import { useState } from 'react';
import { useTarea } from '../hooks/useTarea.js';
import Cargando from './Cargando.jsx';

export default function ConexionNube({ nube }) {
  const [datos, setDatos] = useState({ url: '', clave: '' });
  const [enlace, setEnlace] = useState({ texto: '', aviso: '' });
  const copia = useTarea();

  const conectar = (e) => {
    e.preventDefault();
    nube.conectar(datos);
  };

  const copiarEnlace = () => {
    setEnlace({ texto: '', aviso: '' });
    copia.ejecutar(async () => {
      const texto = await nube.enlaceChofer();
      const copiado = await navigator.clipboard.writeText(texto).then(() => true, () => false);
      setEnlace({ texto, aviso: copiado ? 'Enlace copiado.' : 'Selecciónalo y cópialo.' });
    });
  };

  return (
    <section className="tarjeta">
      <h2>Base de datos en línea</h2>
      {nube.conectada ? (
        <>
          {nube.cargando && <Cargando>Leyendo la hoja de Google…</Cargando>}
          {!nube.cargando && !nube.error && (
            <p className="listo" role="status">Conectada a tu hoja de Google. Registros recientes: {nube.registros.length}.</p>
          )}
          <div className="botones">
            <button type="button" disabled={copia.cargando} onClick={copiarEnlace}>
              {copia.cargando ? 'Creando enlace…' : 'Copiar enlace para choferes'}
            </button>
            <button type="button" className="azul" disabled={nube.cargando} onClick={nube.actualizar}>
              {nube.error ? 'Reintentar' : 'Actualizar'}
            </button>
            <button type="button" className="secundario" onClick={nube.desconectar}>Desconectar</button>
          </div>
          {copia.error && <p className="mensaje-error" role="alert">{copia.error}</p>}
          {enlace.aviso && <p className="ayuda" role="status">{enlace.aviso}</p>}
          {enlace.texto && (
            <input readOnly aria-label="Enlace para choferes" value={enlace.texto}
              onFocus={(e) => e.target.select()} />
          )}
        </>
      ) : (
        <form onSubmit={conectar}>
          <div className="rejilla">
            <label className="campo">
              <span>Dirección de la hoja (termina en /exec)</span>
              <input type="url" required autoComplete="off" value={datos.url}
                onChange={(e) => setDatos({ ...datos, url: e.target.value })} />
            </label>
            <label className="campo">
              <span>Clave</span>
              <input type="password" required autoComplete="off" value={datos.clave}
                onChange={(e) => setDatos({ ...datos, clave: e.target.value })} />
            </label>
          </div>
          <div className="botones">
            <button type="submit" disabled={nube.cargando}>{nube.cargando ? 'Conectando…' : 'Conectar'}</button>
          </div>
        </form>
      )}
      {nube.error && <p className="mensaje-error" role="alert">{nube.error}</p>}
    </section>
  );
}
