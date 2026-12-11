import { useEffect, useState } from 'react';
import { MAX_PALLETS, PALLETS_POR_DEFECTO } from '../config/catalogos.js';
import { autocompletar, claveContenedor } from '../domain/camioneros.js';
import { acortarFolio } from '../domain/exportacion.js';
import { COLUMNAS } from '../domain/folios.js';
import { embalajeDe } from '../domain/materiales.js';
import { formatearTemperatura } from '../domain/formato.js';
import { filaVacia, guiaVacia, MAX_TEXTO, sanearGuia } from '../domain/guia.js';

const CLAVE = 'guia-despacho:borrador:v1';

const NORMALIZAR = {
  folio: acortarFolio,
  embalaje: (v) => embalajeDe(v) || v,
  temperatura: formatearTemperatura,
};

function cargar() {
  try {
    return sanearGuia(JSON.parse(window.sessionStorage.getItem(CLAVE)));
  } catch {
    return guiaVacia();
  }
}

/** Estado de la guía con borrador automático en este navegador. */
export function useGuia() {
  const [guia, setGuia] = useState(cargar);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(CLAVE, JSON.stringify(guia));
    } catch {
      // Navegación privada o almacenamiento bloqueado: se sigue sin borrador.
    }
  }, [guia]);

  const cambiar = (campo, valor) => setGuia((g) => ({ ...g, [campo]: valor }));

  const cambiarEn = (grupo, campo, valor) =>
    setGuia((g) => ({ ...g, [grupo]: { ...g[grupo], [campo]: valor } }));

  const cambiarFila = (i, campo, valor) =>
    setGuia((g) => ({
      ...g,
      filas: g.filas.map((f, j) => (j === i ? { ...f, [campo]: valor } : f)),
    }));

  const cantidadFilas = (n) =>
    setGuia((g) => {
      const total = Math.min(MAX_PALLETS, Math.max(1, n));
      const filas = Array.from({ length: total }, (_, i) =>
        g.filas[i] ?? filaVacia());
      return { ...g, filas };
    });

  /** Escribe un bloque pegado desde la fila y columna indicadas. */
  const pegar = (matriz, fila, columna) =>
    setGuia((g) => {
      const filas = g.filas.map((f) => ({ ...f }));
      const inicio = COLUMNAS.indexOf(columna);
      matriz.slice(0, MAX_PALLETS - fila).forEach((valores, k) => {
        const i = fila + k;
        while (filas.length <= i) filas.push(filaVacia());
        valores.slice(0, COLUMNAS.length - inicio).forEach((v, j) => {
          const col = COLUMNAS[inicio + j];
          filas[i][col] = NORMALIZAR[col](v).slice(0, MAX_TEXTO);
        });
      });
      return { ...g, filas };
    });

  const embalajeATodos = (embalaje) =>
    setGuia((g) => ({ ...g, filas: g.filas.map((f) => ({ ...f, embalaje })) }));

  /** Carga una orden leída del Excel; conserva las temperaturas de folios ya digitados. */
  const cargarOrden = ({ orden, pallets, totalCajas }) =>
    setGuia((g) => {
      const temperaturas = new Map(g.filas.map((f) => [f.folio, f.temperatura]));
      const filas = Array.from({ length: Math.max(PALLETS_POR_DEFECTO, pallets.length) }, (_, i) => {
        const p = pallets[i];
        return p
          ? { folio: p.folio, embalaje: p.embalaje, temperatura: temperaturas.get(p.folio) ?? '' }
          : filaVacia();
      });
      return {
        ...g,
        filas,
        totalCajas: totalCajas ? String(totalCajas) : g.totalCajas,
        despacho: orden ? { ...g.despacho, ordenPedido: orden } : g.despacho,
      };
    });

  /** Cambia el contenedor y trae los datos de su chofer. */
  const cambiarContenedor = (contenedor, registros) =>
    setGuia((g) => {
      const cambio = claveContenedor(contenedor) !== claveContenedor(g.despacho.contenedor);
      const conNuevo = { ...g, despacho: { ...g.despacho, contenedor } };
      return { ...conNuevo, ...autocompletar(conNuevo, registros, { cambio }) };
    });

  /** Tras leer el Excel: completa el contenedor que ya estaba escrito. */
  const refrescarChofer = (registros) =>
    setGuia((g) => ({ ...g, ...autocompletar(g, registros) }));

  const limpiar = () => setGuia(guiaVacia());
  const abrir = (guardada) => setGuia(sanearGuia(guardada));

  return { guia, cambiarContenedor, refrescarChofer, cambiar, cambiarEn, cambiarFila, cantidadFilas, pegar, cargarOrden, embalajeATodos, limpiar, abrir };
}
