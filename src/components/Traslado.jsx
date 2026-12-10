import { ATMOSFERAS, TIPOS_TRASLADO } from '../config/catalogos.js';

function Opciones({ leyenda, nombre, opciones, valor, onCambio }) {
  return (
    <fieldset className="opciones">
      <legend>{leyenda}</legend>
      {opciones.map(([val, etiqueta]) => (
        <label key={val} className={valor === val ? 'chip activo' : 'chip'}>
          <input type="radio" name={nombre} checked={valor === val} onChange={() => onCambio(val)} />
          {etiqueta}
        </label>
      ))}
    </fieldset>
  );
}

export default function Traslado({ guia, onCambio }) {
  return (
    <section className="tarjeta">
      <h2>Identificación del traslado y condición</h2>
      <Opciones leyenda="Tipo de traslado" nombre="traslado" valor={guia.traslado}
        opciones={TIPOS_TRASLADO.map((t) => [t, t])}
        onCambio={(v) => onCambio('traslado', v)} />
      <Opciones leyenda="Atmósfera" nombre="atmosfera" valor={guia.atmosfera}
        opciones={[['', 'Ninguna'], ...ATMOSFERAS.map((a) => [a, a])]}
        onCambio={(v) => onCambio('atmosfera', v)} />
      <label className="campo corto">
        <span>Fecha (automática, puedes cambiarla)</span>
        <input type="date" value={guia.fecha} onChange={(e) => onCambio('fecha', e.target.value)} />
      </label>
    </section>
  );
}
