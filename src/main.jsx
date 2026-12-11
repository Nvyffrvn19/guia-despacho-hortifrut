import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import FormularioChofer from './components/FormularioChofer.jsx';
import LimiteDeError from './components/LimiteDeError.jsx';
import SinConexion from './components/SinConexion.jsx';
import { leerEnlaceChofer } from './domain/nube.js';
import './styles/app.css';

const enlace = leerEnlaceChofer(window.location.hash);
// Si en la misma pestaña se abre o se deja un enlace de chofer, se vuelve a cargar.
window.addEventListener('hashchange', () => {
  if (Boolean(leerEnlaceChofer(window.location.hash)) !== Boolean(enlace)) window.location.reload();
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LimiteDeError>
      <SinConexion />
      {enlace ? <FormularioChofer enlace={enlace} /> : <App />}
    </LimiteDeError>
  </StrictMode>,
);
