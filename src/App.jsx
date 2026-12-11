import { useState } from 'react';
import Acciones from './components/Acciones.jsx';
import Camioneros from './components/Camioneros.jsx';
import Campos from './components/Campos.jsx';
import EstadoContenedor from './components/EstadoContenedor.jsx';
import Menu, { VISTAS } from './components/Menu.jsx';
import Navegacion from './components/Navegacion.jsx';
import Pallets from './components/Pallets.jsx';
import Traslado from './components/Traslado.jsx';
import { CAMPOS_DESPACHO, CAMPOS_EMBARQUE, EMPRESA } from './config/catalogos.js';
import { camposSinRellenar, conFecha, MAX_TEXTO, palletsBloqueados, revisarGuia } from './domain/guia.js';
import { useCamioneros } from './hooks/useCamioneros.js';
import { useGuia } from './hooks/useGuia.js';

export default function App() {
  const {
    guia: borrador, cambiar, cambiarEn, cambiarContenedor, refrescarChofer, limpiar, ...tabla
  } = useGuia();
  const camioneros = useCamioneros(refrescarChofer);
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
  const usarEnGuia = (contenedor) => {
    cambiarContenedor(contenedor, camioneros.registros);
    ir('guia');
  };
  const cambiarDespacho = (campo, valor) => (campo === 'contenedor'
    ? cambiarContenedor(valor, camioneros.registros)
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
          <Camioneros fuente={camioneros} onUsar={usarEnGuia} />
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
            <EstadoContenedor contenedor={guia.despacho.contenedor} registros={camioneros.registros}
              onIr={() => ir('camioneros')} />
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
            bloqueados={palletsBloqueados(guia)} onCambio={cambiar} onLimpiar={nuevaGuia} />
        </div>
      </main>
      <footer>Los datos quedan solo en este navegador; no se envían a ningún servidor.</footer>
    </>
  );
}
