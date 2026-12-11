import { useRef } from 'react';

export const VISTAS = [
  { id: 'guia', nombre: 'Guía de Despacho' },
  { id: 'guardadas', nombre: 'Guías guardadas' },
  { id: 'camioneros', nombre: 'Camioneros' },
];

/** Menú lateral oculto que se abre con el botón de tres rayas. */
export default function Menu({ vista, onIr }) {
  const panel = useRef(null);
  const cerrar = () => panel.current.close();

  return (
    <>
      <button type="button" className="hamburguesa" aria-label="Abrir menú"
        onClick={() => panel.current.showModal()}>
        <span /><span /><span />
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
            </button>
          ))}
        </nav>
      </dialog>
    </>
  );
}
