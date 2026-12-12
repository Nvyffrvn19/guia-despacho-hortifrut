import { PLANTA } from '../config/catalogos.js';
import { mensajeDeError } from '../domain/enlace.js';
import { supabase } from '../domain/supabase.js';
import RegistroCamionero from './RegistroCamionero.jsx';

/** Página para el chofer: solo envía. No muestra la guía ni registros de otros. */
export default function FormularioChofer({ enlace }) {
  const enviar = async (d, acepta) => {
    const { data: codigo, error } = await supabase.rpc('registrar_camionero', {
      p_enlace: enlace.token, p_acepta: acepta, p_nombre: d.nombre, p_rut: d.rut, p_telefono: d.telefono,
      p_patente_camion: d.patenteCamion, p_patente_chasis: d.patenteChasis, p_sello: d.sello,
      p_contenedor: d.contenedor, p_empresa: d.empresa,
    });
    if (error) throw new Error(mensajeDeError(error));
    if (codigo) throw new Error(mensajeDeError({ message: codigo }));
    return d;
  };

  return (
    <>
      <header className="cabecera">
        <p className="marca"><strong>Hortifrut Chile</strong><span>Planta {PLANTA}</span></p>
        <h1>Registro de transportista</h1>
      </header>
      <main>
        {enlace.valido
          ? <RegistroCamionero chofer onRegistrar={enviar} />
          : <p className="mensaje-error" role="alert">Este enlace está incompleto. Pide uno nuevo en la planta.</p>}
      </main>
    </>
  );
}
