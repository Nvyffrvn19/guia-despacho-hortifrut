import { buscarCamionero } from '../domain/camioneros.js';
import { camposSinRellenar, palletsBloqueados } from '../domain/guia.js';

/** Cifras de la guía en curso, a la vista mientras se completa. */
export default function Tablero({ guia, registros }) {
  const folios = guia.filas.filter((f) => f.folio);
  const conTemperatura = folios.filter((f) => f.temperatura).length;
  const fuera = palletsBloqueados(guia).length;
  const pendientes = camposSinRellenar(guia).length;
  const camion = buscarCamionero(registros, guia.despacho.contenedor);
  const avance = folios.length ? Math.round((conTemperatura / folios.length) * 100) : 0;

  const celdas = [
    { clave: 'folios', cifra: `${folios.length}`, de: `/ ${guia.filas.length}`, texto: 'Folios cargados' },
    {
      clave: 'temperatura', cifra: `${conTemperatura}`, de: `/ ${folios.length}`,
      texto: fuera ? `${fuera} fuera de rango` : 'Con temperatura', alerta: fuera > 0, avance,
    },
    { clave: 'pendientes', cifra: `${pendientes}`, texto: pendientes === 1 ? 'Campo sin rellenar' : 'Campos sin rellenar' },
    {
      clave: 'camion', cifra: camion ? 'Asignado' : 'Sin asignar', texto: camion ? camion.nombre : 'Camión', texto2: true,
      listo: Boolean(camion),
    },
  ];

  return (
    <dl className="tablero">
      {celdas.map((c) => (
        <div key={c.clave} className={`celda-tablero${c.alerta ? ' alerta' : ''}${c.listo ? ' asignado' : ''}`}>
          <dt>{c.texto}</dt>
          <dd className={c.clave === 'camion' ? 'texto' : undefined}>
            {c.cifra}{c.de && <small>{c.de}</small>}
          </dd>
          {c.avance !== undefined && (
            <span className="barra" aria-hidden="true"><i style={{ width: `${c.avance}%` }} /></span>
          )}
        </div>
      ))}
    </dl>
  );
}
