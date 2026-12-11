import { useState } from 'react';
import Acciones from './components/Acciones.jsx';
import AvisoCamion from './components/AvisoCamion.jsx';
import Camioneros from './components/Camioneros.jsx';
import Campos from './components/Campos.jsx';
import ConexionNube from './components/ConexionNube.jsx';
import EstadoContenedor from './components/EstadoContenedor.jsx';
import GuiasGuardadas from './components/GuiasGuardadas.jsx';
import Menu, { VISTAS } from './components/Menu.jsx';
import Navegacion from './components/Navegacion.jsx';
import Pallets from './components/Pallets.jsx';
import RegistroCamionero from './components/RegistroCamionero.jsx';
import Traslado from './components/Traslado.jsx';
import { CAMPOS_DESPACHO, CAMPOS_EMBARQUE, EMPRESA } from './config/catalogos.js';
import { sinGuardar } from './domain/guardadas.js';
import { camposSinRellenar, conFecha, MAX_TEXTO, palletsBloqueados, revisarGuia } from './domain/guia.js';
import { useCamioneros } from './hooks/useCamioneros.js';
import { useGuardadas } from './hooks/useGuardadas.js';
import { useGuia } from './hooks/useGuia.js';
import { useNube } from './hooks/useNube.js';

export default function App() {
  const {
    guia: borrador, cambiar, cambiarEn, cambiarContenedor, refrescarChofer, limpiar, abrir, ...tabla
  } = useGuia();
  const camioneros = useCamioneros(refrescarChofer);
  const nube = useNube(borrador.despacho.contenedor, refrescarChofer);
  // La base en línea manda; el archivo Excel queda como alternativa.
  const registros = nube.conectada ? nube.registros : camioneros.registros;
  const [vista, setVista] = useState('guia');
  const guia = conFecha(borrador);
  const [numeroGuia, setNumeroGuia] = useState(0);
  const nuevaGuia = () => {
    limpiar();
    setNumeroGuia((n) => n + 1); // vacía las casillas de pegado
  };

  const ir = (destino) => {
    setVista(destino);
    window.scrollTo(0, 0);
  };
  const guardadas = useGuardadas();
  const [avisoDe, setAvisoDe] = useState(''); // id de la guía guardada recién abierta
  const guardarGuia = () => {
    // Se guarda sin fecha fija: al imprimirla otro día saldrá la fecha de ese día.
    const conId = { ...borrador, id: borrador.id || crypto.randomUUID() };
    if (!guardadas.guardar(conId)) return false;
    cambiar('id', conId.id);
    return true;
  };
  const abrirGuardada = (elegida) => {
    if (elegida.id !== borrador.id && sinGuardar(borrador, guardadas.lista)
      && !window.confirm('La guía en pantalla tiene datos sin guardar y se perderán. ¿Abrir la otra?')) return;
    if (elegida.id !== borrador.id) {
      abrir(elegida);
      refrescarChofer(registros);
      setNumeroGuia((n) => n + 1);
    }
    nube.revisar(); // el chofer pudo registrarse después de guardarla
    setAvisoDe(elegida.id);
    ir('guia');
  };
  const usarEnGuia = (contenedor) => {
    cambiarContenedor(contenedor, registros);
    ir('guia');
  };
  const cambiarDespacho = (campo, valor) => (campo === 'contenedor'
    ? cambiarContenedor(valor, registros)
    : cambiarEn('despacho', campo, valor));

  return (
    <>
      <Menu vista={vista} onIr={ir} />
      <header className="cabecera">
        <h1>{VISTAS.find((v) => v.id === vista).nombre}</h1>
        <p>{EMPRESA.nombre} · Planilla de embarque y temperatura</p>
      </header>
      {vista === 'guia' && <Navegacion />}
      {vista === 'camioneros' && (
        <main>
          <ConexionNube nube={nube} />
          {nube.conectada && <RegistroCamionero onRegistrar={nube.registrar} onUsar={usarEnGuia} />}
          <Camioneros fuente={camioneros} registros={registros} enLinea={nube.conectada} onUsar={usarEnGuia} />
        </main>
      )}
      {vista === 'guardadas' && (
        <main>
          <GuiasGuardadas lista={guardadas.lista} abierta={borrador.id}
            onAbrir={abrirGuardada} onEliminar={guardadas.eliminar} />
        </main>
      )}
      {/* La guía se oculta, no se desmonta: así no se pierde lo pegado. */}
      <main hidden={vista !== 'guia'}>
        <div id="traslado">
          <Traslado guia={guia} onCambio={cambiar} />
        </div>
        <div id="despacho">
          <Campos titulo="Datos Despacho" campos={CAMPOS_DESPACHO} valores={guia.despacho}
            onCambio={cambiarDespacho}>
            <EstadoContenedor contenedor={guia.despacho.contenedor} registros={registros}
              enLinea={nube.conectada} buscando={nube.buscando} error={nube.error}
              onIr={() => ir('camioneros')} onReintentar={nube.revisar} />
          </Campos>
        </div>
        <div id="embarque">
          <Campos titulo="Datos Embarque" campos={CAMPOS_EMBARQUE} valores={guia.embarque}
            onCambio={(c, v) => cambiarEn('embarque', c, v)} />
        </div>
        <div id="folios">
          <Pallets key={numeroGuia} filas={guia.filas} {...tabla} />
        </div>
        <div id="imprimir">
          <section className="tarjeta">
            <h2>Cierre</h2>
            <div className="rejilla">
              <label className="campo">
                <span>Total Cajas Despacho</span>
                <input inputMode="numeric" value={guia.totalCajas} maxLength={10}
                  onChange={(e) => cambiar('totalCajas', e.target.value.replace(/\D/g, ''))} />
              </label>
              <label className="campo">
                <span>Nombre Responsable</span>
                <input value={guia.responsable} maxLength={MAX_TEXTO}
                  onChange={(e) => cambiar('responsable', e.target.value)} />
              </label>
            </div>
          </section>
          <Acciones guia={guia} avisos={revisarGuia(guia)}
            pendientes={camposSinRellenar(guia)}
            bloqueados={palletsBloqueados(guia)} onCambio={cambiar} onLimpiar={nuevaGuia}
            onGuardar={guardarGuia} estaGuardada={Boolean(borrador.id)
              && !sinGuardar(borrador, guardadas.lista)} />
        </div>
      </main>
      {vista === 'guia' && avisoDe && avisoDe === borrador.id && (
        <AvisoCamion contenedor={guia.despacho.contenedor} registros={registros}
          conectada={nube.conectada} buscando={nube.buscando} error={nube.error}
          onReintentar={nube.revisar} onCerrar={() => setAvisoDe('')} />
      )}
      <footer>
        {nube.conectada
          ? 'La guía queda en este navegador. Los camioneros se guardan en tu hoja de Google.'
          : 'Los datos quedan solo en este navegador; no se envían a ningún servidor.'}
      </footer>
    </>
  );
}
