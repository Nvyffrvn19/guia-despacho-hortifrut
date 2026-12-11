import { EMPRESA } from '../config/catalogos.js';
import { llamar } from '../domain/nube.js';
import RegistroCamionero from './RegistroCamionero.jsx';

/** Página para el chofer: solo envía. No muestra la guía ni registros de otros. */
export default function FormularioChofer({ enlace }) {
  const enviar = async (datos) => {
    await llamar(enlace, 'guardar', { datos });
    return datos;
  };

  return (
    <>
      <header className="cabecera">
        <h1>Registro de transportista</h1>
        <p>{EMPRESA.nombre}</p>
      </header>
      <main>
        {enlace.valido
          ? <RegistroCamionero chofer onRegistrar={enviar} />
          : <p className="mensaje-error" role="alert">Este enlace está incompleto. Pide uno nuevo en la planta.</p>}
      </main>
    </>
  );
}
