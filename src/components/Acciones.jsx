import { useState } from 'react';
import { useTarea } from '../hooks/useTarea.js';
import { imprimirPDF, puedeImprimirDirecto } from '../pdf/imprimir.js';
import Cargando from './Cargando.jsx';

// La librería de PDF es pesada: se descarga solo cuando se usa.
const cargarPDF = () => import('../pdf/pdfDeGuia.js');

export default function Acciones({ guia, avisos, pendientes, bloqueados, onCambio, onLimpiar, onGuardar, onImpresa, estaGuardada }) {
  const [errorGuardar, setErrorGuardar] = useState('');
  const [guardando, setGuardando] = useState(false);
  const pdf = useTarea();
  const bloqueado = bloqueados.length > 0;
  const sinPDF = bloqueado || pdf.cargando;
  const FALLO_PDF = 'No se pudo crear el PDF. Revisa tu conexión, recarga la página e inténtalo otra vez.';

  const crearPDF = async () => {
    const { pdfDeGuia } = await cargarPDF();
    return pdfDeGuia(guia);
  };
  const crearURL = async () => URL.createObjectURL((await crearPDF()).blob);

  const descargar = () => pdf.ejecutar(async () => {
    const { blob, nombre } = await crearPDF();
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(blob);
    enlace.download = nombre;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 60_000);
  }, FALLO_PDF);

  const abrirPestana = async () => {
    // La pestaña se abre antes de esperar, para que el navegador no la bloquee.
    const ventana = window.open('', '_blank');
    if (!ventana) throw new Error('El navegador bloqueó la pestaña. Permite las ventanas emergentes de este sitio.');
    ventana.opener = null;
    try {
      ventana.location.href = await crearURL();
    } catch {
      ventana.close();
      throw new Error(FALLO_PDF);
    }
  };
  const verEnPestana = () => pdf.ejecutar(abrirPestana);

  const imprimir = () => {
    // En celulares no hay impresión directa: se muestra el PDF en otra pestaña.
    if (!puedeImprimirDirecto()) return verEnPestana();
    return pdf.ejecutar(async () => {
      await imprimirPDF(await crearURL());
      onImpresa();
    },
      'No se pudo abrir la impresión. Usa "Ver en pestaña nueva".');
  };

  const limpiar = () => {
    if (estaGuardada || window.confirm('¿Borrar los datos en pantalla y empezar una guía nueva?')) onLimpiar();
  };

  const guardar = async () => {
    setGuardando(true);
    setErrorGuardar(await onGuardar());
    setGuardando(false);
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
        <select value={guia.hoja} onChange={(e) => onCambio('hoja', e.target.value)}>
          <option value="a4">A4 (original)</option>
          <option value="letter">Carta</option>
        </select>
      </label>
      <div className="botones">
        <button type="button" className="azul" disabled={guardando} onClick={guardar}>
          {guardando ? 'Guardando…' : 'Guardar guía'}
        </button>
        <button type="button" disabled={sinPDF} onClick={verEnPestana}>
          Ver en pestaña nueva
        </button>
        <button type="button" className="azul" disabled={sinPDF} onClick={imprimir}>Imprimir</button>
        <button type="button" className="secundario" disabled={sinPDF} onClick={descargar}>
          Descargar PDF
        </button>
        <button type="button" className="secundario" onClick={limpiar}>Nueva guía</button>
      </div>
      {estaGuardada && (
        <p className="listo" role="status">Guía guardada. La encuentras en el menú, en «Guías guardadas».</p>
      )}
      <p className="ayuda">
        Ver o imprimir no borra nada: puedes corregir un dato y volver a generarla.
      </p>
      {pdf.cargando && <Cargando>Preparando el PDF…</Cargando>}
      {pdf.error && <p className="mensaje-error" role="alert">{pdf.error}</p>}
      {errorGuardar && <p className="mensaje-error" role="alert">{errorGuardar}</p>}
    </section>
  );
}
