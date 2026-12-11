import { useState } from 'react';

export default function ConexionNube({ nube }) {
  const [datos, setDatos] = useState({ url: '', clave: '' });
  const [ocupado, setOcupado] = useState(false);
  const [enlace, setEnlace] = useState({ texto: '', aviso: '' });

  const copiarEnlace = async () => {
    setEnlace({ texto: '', aviso: '' });
    try {
      const texto = await nube.enlaceChofer();
      const copiado = await navigator.clipboard.writeText(texto).then(() => true, () => false);
      setEnlace({ texto, aviso: copiado ? 'Enlace copiado.' : 'Selecciónalo y cópialo.' });
    } catch (e) {
      setEnlace({ texto: '', aviso: e.message });
    }
  };

  const conectar = async (e) => {
    e.preventDefault();
    setOcupado(true);
    await nube.conectar(datos);
    setOcupado(false);
  };

  return (
    <section className="tarjeta">
      <h2>Base de datos en línea</h2>
      {nube.conectada ? (
        <>
          <p className="listo" role="status">Conectada a tu hoja de Google. Registros recientes: {nube.registros.length}.</p>
          <div className="botones">
            <button type="button" onClick={copiarEnlace}>Copiar enlace para choferes</button>
            <button type="button" className="azul" onClick={nube.actualizar}>Actualizar</button>
            <button type="button" className="secundario" onClick={nube.desconectar}>Desconectar</button>
          </div>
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
            <button type="submit" disabled={ocupado}>{ocupado ? 'Conectando…' : 'Conectar'}</button>
          </div>
        </form>
      )}
      {nube.error && <p className="mensaje-error" role="alert">{nube.error}</p>}
    </section>
  );
}
