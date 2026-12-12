import logo from '../assets/logo-hortifrut.png';
import { PLANTA } from '../config/catalogos.js';

/** Cabecera de marca. `children` va debajo del título (tablero, subtítulo…). */
export default function Cabecera({ titulo, children }) {
  return (
    <header className="cabecera">
      <div className="fila-marca">
        <span className="placa-logo">
          <img src={logo} alt="Hortifrut: Berries for the world every day" width="64" height="76" />
        </span>
        <div>
          <p className="marca"><strong>Hortifrut Chile</strong><span>Planta {PLANTA}</span></p>
          <h1>{titulo}</h1>
        </div>
      </div>
      {children}
    </header>
  );
}
