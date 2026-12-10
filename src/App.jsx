import { useState } from 'react';
import Acciones from './components/Acciones.jsx';
import Campos from './components/Campos.jsx';
import Navegacion from './components/Navegacion.jsx';
import Pallets from './components/Pallets.jsx';
import Traslado from './components/Traslado.jsx';
import { CAMPOS_DESPACHO, CAMPOS_EMBARQUE, EMPRESA } from './config/catalogos.js';
import { camposSinRellenar, conFecha, MAX_TEXTO, palletsBloqueados, revisarGuia } from './domain/guia.js';
import { useGuia } from './hooks/useGuia.js';

export default function App() {
  const { guia: borrador, cambiar, cambiarEn, limpiar, ...tabla } = useGuia();
  const guia = conFecha(borrador);
  const [numeroGuia, setNumeroGuia] = useState(0);
  const nuevaGuia = () => {
    limpiar();
    setNumeroGuia((n) => n + 1); // vacía las casillas de pegado
  };

  return (
    <>
      <header className="cabecera">
        <h1>Guía de Despacho</h1>
        <p>{EMPRESA.nombre} · Planilla de embarque y temperatura</p>
      </header>
      <Navegacion />
      <main>
        <div id="traslado">
          <Traslado guia={guia} onCambio={cambiar} />
        </div>
        <div id="despacho">
          <Campos titulo="Datos Despacho" campos={CAMPOS_DESPACHO} valores={guia.despacho}
            onCambio={(c, v) => cambiarEn('despacho', c, v)} />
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
