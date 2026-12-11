import { useState } from 'react';

export default function ConexionNube({ nube }) {
  const [datos, setDatos] = useState({ url: '', clave: '' });
  const [ocupado, setOcupado] = useState(false);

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
            <button type="button" className="azul" onClick={nube.actualizar}>Actualizar</button>
            <button type="button" className="secundario" onClick={nube.desconectar}>Desconectar</button>
          </div>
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
