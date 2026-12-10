import { useState } from 'react';
import { imprimirPDF, puedeImprimirDirecto } from '../pdf/imprimir.js';

// La librería de PDF es pesada: se descarga solo cuando se usa.
const cargarPDF = () => import('../pdf/generarPDF.js');

export default function Acciones({ guia, avisos, pendientes, bloqueados, onCambio, onLimpiar }) {
  const [error, setError] = useState('');
  const bloqueado = bloqueados.length > 0;

  const descargar = async () => {
    setError('');
    try {
      const { crearPDF, nombreArchivo } = await cargarPDF();
      crearPDF(guia).save(nombreArchivo(guia));
    } catch {
      setError('No se pudo crear el PDF. Recarga la página e inténtalo otra vez.');
    }
  };

  const imprimir = async () => {
    setError('');
    const directo = puedeImprimirDirecto();
    // Si hace falta otra pestaña, se abre antes de esperar para que no la bloqueen.
    const ventana = directo ? null : window.open('', '_blank');
    if (!directo && !ventana) {
      setError('El navegador bloqueó la pestaña. Usa "Descargar PDF".');
      return;
    }
    if (ventana) ventana.opener = null;
    try {
      const { crearPDF } = await cargarPDF();
      const url = crearPDF(guia).output('bloburl').toString();
      if (ventana) ventana.location.href = url;
      else await imprimirPDF(url);
    } catch {
      ventana?.close();
      setError('No se pudo abrir la impresión. Usa "Descargar PDF".');
    }
  };

  const limpiar = () => {
    if (window.confirm('¿Borrar todos los datos y empezar una guía nueva?')) onLimpiar();
  };

  return (
    <section className="tarjeta">
      <h2>Revisar e imprimir</h2>
      {bloqueado && (
        <p className="bloqueo" role="alert">
          No se puede generar el PDF: temperatura no permitida en pallet {bloqueados.join(', ')}.
        </p>
      )}
      {avisos.length > 0 && (
        <ul className="avisos">{avisos.map((a) => <li key={a}>{a}</li>)}</ul>
      )}
      {pendientes.length > 0 && (
        <div className="pendientes">
          <p>Sin rellenar (opcional). Toca uno para completarlo:</p>
          {pendientes.map((c) => (
            <button type="button" key={c.id} onClick={() => document.getElementById(c.id).focus()}>
              {c.label}
            </button>
          ))}
        </div>
      )}
      {!bloqueado && !avisos.length && !pendientes.length && <p className="listo">Todo listo para imprimir.</p>}
      <label className="campo corto">
        <span>Tamaño de papel</span>
        <select value={guia.papel} onChange={(e) => onCambio('papel', e.target.value)}>
          <option value="letter">Carta</option>
          <option value="a4">A4</option>
        </select>
      </label>
      <div className="botones">
        <button type="button" disabled={bloqueado} onClick={imprimir}>Imprimir</button>
        <button type="button" className="secundario" disabled={bloqueado} onClick={descargar}>
          Descargar PDF
        </button>
        <button type="button" className="secundario" onClick={limpiar}>Nueva guía</button>
      </div>
      <p className="ayuda">
        Imprimir no borra nada: puedes corregir un dato e imprimir otra vez.
      </p>
      {error && <p className="mensaje-error" role="alert">{error}</p>}
    </section>
  );
}
