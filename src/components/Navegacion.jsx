import { useEffect, useRef, useState } from 'react';
import { SECCIONES, seccionActiva } from '../domain/navegacion.js';

export default function Navegacion() {
  const barra = useRef(null);
  const [activa, setActiva] = useState(0);

  useEffect(() => {
    const actualizar = () => {
      const tops = SECCIONES.map((s) => document.getElementById(s.id).getBoundingClientRect().top);
      const pagina = document.documentElement;
      const alFinal = window.scrollY > 0
        && window.scrollY + window.innerHeight >= pagina.scrollHeight - 4;
      setActiva(seccionActiva(tops, barra.current.offsetHeight + 40, alFinal));
    };
    actualizar();
    window.addEventListener('scroll', actualizar, { passive: true });
    window.addEventListener('resize', actualizar);
    return () => {
      window.removeEventListener('scroll', actualizar);
      window.removeEventListener('resize', actualizar);
    };
  }, []);

  return (
    <nav className="navegacion" aria-label="Secciones de la guía" ref={barra}>
      <ul>
        {SECCIONES.map((s, i) => (
          <li key={s.id}>
            <a href={`#${s.id}`} aria-current={i === activa ? 'location' : undefined}>
              {s.nombre}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
