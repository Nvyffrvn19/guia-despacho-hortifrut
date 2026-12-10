import { jsPDF } from 'jspdf';
import {
  ATMOSFERAS, CAMPOS_DESPACHO, CAMPOS_EMBARQUE, EMPRESA, MAX_PALLETS, TIPOS_TRASLADO,
} from '../config/catalogos.js';
import { formatearFecha, formatearTemperatura } from '../domain/formato.js';

// Todas las medidas en milímetros.
const MARGEN = 12;

/** Escribe un texto achicando la letra (y al final recortando) para que quepa. */
function ajustado(doc, valor, x, y, ancho, tamano = 11, opciones = {}) {
  let t = String(valor ?? '').trim();
  if (!t) return;
  let s = tamano;
  doc.setFontSize(s);
  while (s > 6 && doc.getTextWidth(t) > ancho) doc.setFontSize((s -= 0.5));
  while (t.length > 1 && doc.getTextWidth(t) > ancho) t = t.slice(0, -1);
  doc.text(t, x, y, opciones);
}

const negrita = (doc, si = true) => doc.setFont('helvetica', si ? 'bold' : 'normal');

/** Dato ingresado por el usuario: va en Times; lo impreso del formulario, en Helvetica. */
function dato(doc, valor, x, y, ancho, tamano, opciones) {
  doc.setFont('times', 'normal');
  ajustado(doc, valor, x, y, ancho, tamano + 1, opciones); // Times se ve más chica
  negrita(doc, false);
}

function planilla(doc, guia) {
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const centro = ancho / 2;

  negrita(doc);
  doc.setFontSize(12);
  doc.text(EMPRESA.nombre, centro, 14, { align: 'center' });
  doc.text(EMPRESA.departamento, centro, 19.5, { align: 'center' });
  doc.text(EMPRESA.titulo, centro, 25, { align: 'center' });
  negrita(doc, false);
  doc.setFontSize(8);
  doc.text(`Código: ${EMPRESA.codigo}`, ancho - MARGEN, 12, { align: 'right' });
  doc.text(`Versión ${EMPRESA.version}`, ancho - MARGEN, 16, { align: 'right' });
  negrita(doc);
  doc.setFontSize(10);
  doc.text('Fecha:', ancho - MARGEN - 38, 31);
  doc.line(ancho - MARGEN - 25, 31.5, ancho - MARGEN, 31.5);
  negrita(doc, false);
  dato(doc, formatearFecha(guia.fecha), ancho - MARGEN - 12.5, 30.5, 24, 10, { align: 'center' });

  const y0 = 34;
  const hCabecera = 7;
  const filasPorColumna = MAX_PALLETS / 2;
  const hFila = (alto - y0 - hCabecera - 28) / filasPorColumna;
  const separacion = 4;
  const anchoNumero = 7;
  const anchoBloque = (ancho - 2 * MARGEN - separacion) / 2;
  const anchoTabla = anchoBloque - anchoNumero;
  const wTemp = 15;
  const wEmb = 23;
  const wFolio = anchoTabla - wEmb - wTemp;

  [0, 1].forEach((col) => {
    const x = MARGEN + col * (anchoBloque + separacion) + anchoNumero;
    const xEmb = x + wFolio;
    const xTemp = xEmb + wEmb;
    negrita(doc);
    doc.setFontSize(7.5);
    doc.rect(x, y0, anchoTabla, hCabecera);
    doc.text('N° FOLIO DESPACHADO', x + wFolio / 2, y0 + 4.6, { align: 'center' });
    doc.text('EMBALAJE', xEmb + wEmb / 2, y0 + 4.6, { align: 'center' });
    doc.text('T°', xTemp + wTemp / 2, y0 + 4.6, { align: 'center' });

    for (let k = 0; k < filasPorColumna; k++) {
      const n = k * 2 + col + 1; // izquierda impares, derecha pares
      const y = y0 + hCabecera + k * hFila;
      doc.rect(x, y, anchoTabla, hFila);
      negrita(doc);
      doc.setFontSize(9);
      doc.text(String(n), x - 1.5, y + hFila - 1, { align: 'right' });
      const f = guia.filas[n - 1];
      if (!f || (!f.folio && !f.temperatura)) continue;
      negrita(doc, false);
      const base = y + hFila / 2 + 1.6;
      dato(doc, f.folio, x + 2, base, wFolio - 4, 13);
      dato(doc, f.embalaje, xEmb + wEmb / 2, base, wEmb - 2, 11, { align: 'center' });
      dato(doc, formatearTemperatura(f.temperatura), xTemp + wTemp / 2, base, wTemp - 2, 11, { align: 'center' });
    }
    const yFin = y0 + hCabecera + filasPorColumna * hFila;
    doc.line(xEmb, y0, xEmb, yFin);
    doc.line(xTemp, y0, xTemp, yFin);
  });

  const yPie = alto - 13;
  negrita(doc);
  doc.setFontSize(10);
  doc.text('Total Cajas Despacho', MARGEN, yPie);
  doc.line(MARGEN + 56, yPie - 2, MARGEN + 94, yPie - 2);
  doc.line(ancho - MARGEN - 80, yPie - 4, ancho - MARGEN, yPie - 4);
  doc.text('Nombre y Firma Responsable', ancho - MARGEN - 40, yPie, { align: 'center' });
  negrita(doc, false);
  dato(doc, guia.totalCajas, MARGEN + 75, yPie - 3.5, 36, 12, { align: 'center' });
  dato(doc, guia.responsable, ancho - MARGEN - 40, yPie - 5.5, 76, 11, { align: 'center' });
}

function casilla(doc, x, y, marcada) {
  doc.rect(x, y - 3.5, 4.5, 4.5);
  if (marcada) doc.line(x, y + 1, x + 4.5, y - 3.5);
}

// Medidas tomadas de la planilla original.
function identificacion(doc, guia) {
  const ancho = doc.internal.pageSize.getWidth();
  const wBloque = 91;
  const separacion = 13;
  const x0 = (ancho - 2 * wBloque - separacion) / 2;
  const xCaja = ancho / 2 - 52;

  doc.line(x0 - 4, 15, ancho - x0 + 4, 15);

  doc.rect(xCaja, 28, 93, 32);
  negrita(doc);
  doc.setFontSize(8.5);
  doc.text('IDENTIFICACION DEL TRASLADO Y CONDICIÓN', xCaja + 46.5, 32.5, { align: 'center' });
  negrita(doc, false);
  TIPOS_TRASLADO.forEach((t, i) => {
    const y = 40 + i * 8.5;
    doc.text(t, xCaja + 2, y + 1);
    casilla(doc, xCaja + 35, y, guia.traslado === t);
  });
  ATMOSFERAS.forEach((a, i) => {
    const y = 40 + i * 8.5;
    doc.text(a, xCaja + 43, y);
    casilla(doc, xCaja + 79, y, guia.atmosfera === a);
  });
  doc.text('Fecha', xCaja + 43, 57);
  doc.rect(xCaja + 58, 52.5, 26, 6.5);
  dato(doc, formatearFecha(guia.fecha), xCaja + 71, 57.2, 24, 11, { align: 'center' });

  const y0 = 68;
  const bloque = (x, titulo, campos, valores) => {
    doc.rect(x, y0, wBloque, 141);
    negrita(doc);
    doc.setFontSize(9);
    doc.text(titulo, x + 2, y0 + 4.5);
    campos.forEach((c, i) => {
      const y = y0 + 5.5 + i * 10.8;
      negrita(doc, false);
      ajustado(doc, c.impreso ?? c.label, x + 2, y + 6.8, 27, 9);
      doc.rect(x + 30.5, y, 53, 8.5);
      dato(doc, valores[c.id], x + 32.5, y + 5.9, 49, 11);
    });
  };
  bloque(x0, 'Datos Embarque', CAMPOS_EMBARQUE, guia.embarque);
  bloque(x0 + wBloque + separacion, 'Datos Despacho', CAMPOS_DESPACHO, guia.despacho);
}

export function crearPDF(guia) {
  const doc = new jsPDF({ unit: 'mm', format: guia.papel });
  doc.setProperties({ title: nombreArchivo(guia).replace(/\.pdf$/, '') });
  // Sugiere al visor: una hoja por ambos lados (giro por el borde largo) y tamaño real.
  doc.viewerPreferences({ Duplex: 'DuplexFlipLongEdge', PrintScaling: 'None' });
  doc.setLineWidth(0.3);
  planilla(doc, guia);
  doc.addPage();
  identificacion(doc, guia);
  return doc;
}

export function nombreArchivo(guia) {
  const orden = guia.despacho.ordenPedido.replace(/[^A-Za-z0-9._-]/g, '');
  return ['guia', orden, guia.fecha].filter(Boolean).join('_') + '.pdf';
}
