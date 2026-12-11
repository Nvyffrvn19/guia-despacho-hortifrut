import { useRef } from 'react';

export const VISTAS = [
  { id: 'guia', nombre: 'Guía de Despacho' },
  { id: 'guardadas', nombre: 'Guías guardadas' },
  { id: 'camioneros', nombre: 'Camioneros' },
];

/** Menú lateral oculto que se abre con el botón de tres rayas. */
export default function Menu({ vista, novedades, onIr, onSalir }) {
  const panel = useRef(null);
  const cerrar = () => panel.current.close();

  return (
    <>
      <button type="button" className="hamburguesa" aria-label="Abrir menú"
        title={novedades ? 'Llegaron datos de camiones' : undefined}
        onClick={() => panel.current.showModal()}>
        <span /><span /><span />
        {novedades > 0 && <i className="punto-menu" aria-hidden="true" />}
      </button>
      {/* <dialog> atrapa el foco y se cierra con Escape; clic fuera también lo cierra. */}
      <dialog ref={panel} className="menu" aria-label="Menú principal"
        onClick={(e) => e.target === panel.current && cerrar()}>
        <nav>
          <button type="button" className="cerrar" aria-label="Cerrar menú" onClick={cerrar}>×</button>
          {VISTAS.map((v) => (
            <button type="button" key={v.id} className="opcion"
              aria-current={v.id === vista ? 'page' : undefined}
              onClick={() => { cerrar(); onIr(v.id); }}>
              {v.nombre}
              {v.id === 'guardadas' && novedades > 0 && (
                <span className="globo" aria-label={`${novedades} con datos de camión nuevos`}>{novedades}</span>
              )}
            </button>
          ))}
          <button type="button" className="opcion salir" onClick={() => { cerrar(); onSalir(); }}>
            Cerrar sesión
          </button>
        </nav>
      </dialog>
    </>
  );
}
