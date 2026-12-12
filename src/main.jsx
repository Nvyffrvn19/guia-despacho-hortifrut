import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import FormularioChofer from './components/FormularioChofer.jsx';
import LimiteDeError from './components/LimiteDeError.jsx';
import SinConexion from './components/SinConexion.jsx';
import InicioSesion from './components/InicioSesion.jsx';
import { leerEnlaceChofer } from './domain/enlace.js';
import { configurado } from './domain/supabase.js';
import { useSesion } from './hooks/useSesion.js';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import './styles/app.css';

const enlace = leerEnlaceChofer(window.location.hash);
// Si en la misma pestaña se abre o se deja un enlace de chofer, se vuelve a cargar.
window.addEventListener('hashchange', () => {
  if (Boolean(leerEnlaceChofer(window.location.hash)) !== Boolean(enlace)) window.location.reload();
});

function Personal() {
  const { estado, motivo, evaluar, salir } = useSesion();
  if (estado === 'cargando') return <p className="arranque">Comprobando tu sesión…</p>;
  if (estado !== 'dentro') return <InicioSesion estado={estado} motivo={motivo} onListo={evaluar} onSalir={salir} />;
  return <App onSalir={() => salir()} />;
}

function Raiz() {
  if (!configurado) {
    return <p className="mensaje-error" role="alert">Falta configurar la base de datos (ver README).</p>;
  }
  return enlace ? <FormularioChofer enlace={enlace} /> : <Personal />;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LimiteDeError>
      <SinConexion />
      <Raiz />
    </LimiteDeError>
  </StrictMode>,
);
