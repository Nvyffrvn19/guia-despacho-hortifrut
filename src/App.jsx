import { useEffect, useState } from 'react';
import Acciones from './components/Acciones.jsx';
import AvisoCamion from './components/AvisoCamion.jsx';
import Camioneros from './components/Camioneros.jsx';
import Cabecera from './components/Cabecera.jsx';
import Campos from './components/Campos.jsx';
import EstadoContenedor from './components/EstadoContenedor.jsx';
import GuiasGuardadas from './components/GuiasGuardadas.jsx';
import Menu, { VISTAS } from './components/Menu.jsx';
import Navegacion from './components/Navegacion.jsx';
import Pallets from './components/Pallets.jsx';
import Tablero from './components/Tablero.jsx';
import Traslado from './components/Traslado.jsx';
import { CAMPOS_DESPACHO, CAMPOS_EMBARQUE } from './config/catalogos.js';
import { autocompletar } from './domain/camioneros.js';
import { estadoCamion } from './domain/estadoCamion.js';
import { sinGuardar } from './domain/guardadas.js';
import { camposSinRellenar, conFecha, MAX_TEXTO, palletsBloqueados, revisarGuia } from './domain/guia.js';
import { useGuardadas } from './hooks/useGuardadas.js';
import { cargarEmbalajes } from './domain/materiales.js';
import { useGuia } from './hooks/useGuia.js';
import { useNube } from './hooks/useNube.js';

export default function App({ onSalir }) {
  const {
    guia: borrador, cambiar, cambiarEn, cambiarContenedor, refrescarChofer, limpiar, abrir, ...tabla
  } = useGuia();
  useEffect(() => { cargarEmbalajes().catch(() => {}); }, []); // si falla, se completan a mano
  const nube = useNube(borrador.despacho.contenedor, refrescarChofer);
  const registros = nube.registros;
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
  /** Devuelve '' si salió bien o el motivo del error. */
  const guardarGuia = async () => {
    // Se guarda sin fecha fija: al imprimirla otro día saldrá la fecha de ese día.
    const conId = { ...borrador, id: borrador.id || crypto.randomUUID() };
    const fallo = await guardadas.guardar(conId);
    if (!fallo) cambiar('id', conId.id);
    return fallo;
  };
  // Situación del camión de cada guía guardada (solo si hay una base con qué comparar).
  const camiones = Object.fromEntries(guardadas.lista
    .map((e) => [e.guia.id, e.guia.impresa ? 'completada' : estadoCamion(e.guia, registros)]));
  const novedades = Object.values(camiones).filter((x) => x === 'nuevo').length;
  const esperando = Object.values(camiones).includes('esperando');
  const { refrescar } = nube;

  // Mientras alguna guía espere camión, se revisa la hoja cada minuto y al volver a la página.
  useEffect(() => {
    if (!esperando) return undefined;
    const revisar = () => document.visibilityState === 'visible' && refrescar();
    const reloj = setInterval(revisar, 60_000);
    window.addEventListener('focus', revisar);
    return () => {
      clearInterval(reloj);
      window.removeEventListener('focus', revisar);
    };
  }, [esperando, refrescar]);

  // Al imprimir queda anotado en la guía guardada (si ya estaba guardada) para que todos vean que se completó.
  const marcarImpresa = () => {
    const impresa = new Date().toISOString();
    cambiar('impresa', impresa);
    if (borrador.id && guardadas.lista.some((e) => e.guia.id === borrador.id)) {
      guardadas.completar({ ...borrador, impresa });
    }
  };
  const cambiarCompletada = (elegida, hecha) => {
    const impresa = hecha ? new Date().toISOString() : '';
    if (elegida.id === borrador.id) cambiar('impresa', impresa);
    return guardadas.completar({ ...elegida, impresa });
  };

  const abrirGuardada = (elegida) => {
    if (elegida.id !== borrador.id && sinGuardar(borrador, guardadas.lista)
      && !window.confirm('La guía en pantalla tiene datos sin guardar y se perderán. ¿Abrir la otra?')) return;
    const situacion = camiones[elegida.id];
    // Los datos del camión que ya llegaron quedan puestos también en la copia guardada.
    const completa = { ...elegida, ...autocompletar(elegida, registros) };
    if (situacion === 'nuevo') guardadas.completar(completa);
    if (elegida.id !== borrador.id) {
      abrir(completa);
      setNumeroGuia((n) => n + 1);
    } else {
      refrescarChofer(registros);
    }
    nube.revisar();
    setAvisoDe(situacion === 'nuevo' || situacion === 'esperando' ? elegida.id : '');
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
      <Menu vista={vista} novedades={novedades} onSalir={onSalir} onIr={(destino) => {
        ir(destino);
        if (destino === 'guardadas') { nube.actualizar(); guardadas.recargar(); }
      }} />
      <Cabecera titulo={VISTAS.find((v) => v.id === vista).nombre}>
        {vista === 'guia' && <Tablero guia={guia} registros={registros} />}
      </Cabecera>
      {vista === 'guia' && <Navegacion />}
      {vista === 'camioneros' && (
        <main>
          <Camioneros nube={nube} registros={registros} onUsar={usarEnGuia} />
        </main>
      )}
      {vista === 'guardadas' && (
        <main>
          <GuiasGuardadas lista={guardadas.lista} abierta={borrador.id} camiones={camiones}
            cargando={nube.cargando} error={nube.error || guardadas.error} onRevisar={nube.actualizar}
            conectada
            onAbrir={abrirGuardada} onEliminar={guardadas.eliminar}
            onCompletada={cambiarCompletada} />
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
              enLinea buscando={nube.buscando} error={nube.error}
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
            onGuardar={guardarGuia} onImpresa={marcarImpresa} estaGuardada={Boolean(borrador.id)
              && !sinGuardar(borrador, guardadas.lista)} />
        </div>
      </main>
      {vista === 'guia' && avisoDe && avisoDe === borrador.id && (
        <AvisoCamion contenedor={guia.despacho.contenedor} registros={registros}
          buscando={nube.buscando} error={nube.error}
          onReintentar={nube.revisar} onCerrar={() => setAvisoDe('')} />
      )}
      <footer>
        Las guías guardadas y los camioneros están en la base protegida de la empresa; en este
        computador solo queda el borrador de la pestaña abierta, y se borra al cerrar sesión.
      </footer>
    </>
  );
}
