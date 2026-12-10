// La planilla oficial R-OPE-10 (src/plantilla) se usa como fondo: aquí solo se escriben los datos.
import { Duplex, PDFDocument, PrintScaling, StandardFonts } from 'pdf-lib';
import {
  ATMOSFERAS, CAMPOS_DESPACHO, CAMPOS_EMBARQUE, MAX_PALLETS, TIPOS_TRASLADO,
} from '../config/catalogos.js';
import { formatearFecha, formatearTemperatura } from '../domain/formato.js';

// Medidas en puntos sobre la planilla original (A4), con el origen ARRIBA a la izquierda.
const ALTO_A4 = 842;

// Hoja 1: columnas de cada tabla (izquierda impares, derecha pares).
const TABLAS = [
  { folio: [43, 191.8], embalaje: [191.8, 257.7], temperatura: [257.7, 296.2] },
  { folio: [314, 462.9], embalaje: [462.9, 526.7], temperatura: [526.7, 565.3] },
];
const PRIMERA_FILA = 74;
const ALTO_FILA = 51.36;

// Hoja 2: esquina superior izquierda de cada casilla, en el orden de los campos.
const CAJAS_EMBARQUE = [
  [96.4, 174.1], [95.9, 201.1], [95.9, 229.2], [95.9, 259.4], [95.3, 289.7], [95.3, 319.9],
  [94.7, 348.5], [94.7, 378.7], [94.7, 407.9], [94.1, 438.1], [94.1, 466.8], [94.7, 494.9],
];
const CAJAS_DESPACHO = [
  [389, 173.5], [389.6, 202.7], [390.2, 234.1], [390.7, 262.1], [390.7, 291.2], [391.3, 318.8],
  [391.3, 347.4], [392.5, 375.5], [393.1, 405.2], [393.1, 433.8], [393.1, 461.9], [393.7, 491],
];
const MARCAS_TRASLADO = [[231.7, 58], [231.7, 85.5], [231.1, 113.6]];
const MARCAS_ATMOSFERA = [[346.4, 58.5], [346.4, 86.6]];

/** Quita caracteres que la tipografía no puede escribir (por ejemplo, emojis). */
function limpiar(fuente, valor) {
  const permitidos = new Set(fuente.getCharacterSet());
  return [...String(valor ?? '')].filter((c) => permitidos.has(c.codePointAt(0))).join('').trim();
}

/** Escribe achicando la letra (y al final recortando) para que quepa en la casilla. */
function escribir(pagina, fuente, valor, { x, base, ancho, tamano = 12, centrado = false }) {
  let texto = limpiar(fuente, valor);
  if (!texto) return;
  let t = tamano;
  while (t > 7 && fuente.widthOfTextAtSize(texto, t) > ancho) t -= 0.5;
  while (texto.length > 1 && fuente.widthOfTextAtSize(texto, t) > ancho) texto = texto.slice(0, -1);
  const desplazamiento = centrado ? (ancho - fuente.widthOfTextAtSize(texto, t)) / 2 : 0;
  pagina.drawText(texto, { x: x + desplazamiento, y: ALTO_A4 - base, size: t, font: fuente });
}

function llenarPlanilla(pagina, fuente, guia) {
  escribir(pagina, fuente, formatearFecha(guia.fecha), { x: 489, base: 56, ancho: 68, tamano: 11, centrado: true });

  guia.filas.slice(0, MAX_PALLETS).forEach((fila, i) => {
    if (!fila.folio && !fila.temperatura) return;
    const columnas = TABLAS[i % 2];
    const base = PRIMERA_FILA + Math.floor(i / 2) * ALTO_FILA + ALTO_FILA / 2 + 4;
    const centrada = ([desde, hasta], tamano) =>
      ({ x: desde + 2, base, ancho: hasta - desde - 4, tamano, centrado: true });
    const [desde, hasta] = columnas.folio;
    escribir(pagina, fuente, fila.folio, { x: desde + 6, base, ancho: hasta - desde - 12, tamano: 14 });
    escribir(pagina, fuente, fila.embalaje, centrada(columnas.embalaje, 12));
    escribir(pagina, fuente, formatearTemperatura(fila.temperatura), centrada(columnas.temperatura, 12));
  });

  escribir(pagina, fuente, guia.totalCajas, { x: 192, base: 755, ancho: 65, tamano: 12, centrado: true });
  escribir(pagina, fuente, guia.responsable, { x: 314, base: 755, ancho: 149, tamano: 12, centrado: true });
}

function llenarIdentificacion(pagina, fuente, guia) {
  const marcar = ([x, top]) => pagina.drawLine({
    start: { x, y: ALTO_A4 - top - 9.4 }, end: { x: x + 10.6, y: ALTO_A4 - top }, thickness: 1.2,
  });
  const traslado = TIPOS_TRASLADO.indexOf(guia.traslado);
  const atmosfera = ATMOSFERAS.indexOf(guia.atmosfera);
  if (traslado >= 0) marcar(MARCAS_TRASLADO[traslado]);
  if (atmosfera >= 0) marcar(MARCAS_ATMOSFERA[atmosfera]);
  escribir(pagina, fuente, formatearFecha(guia.fecha), { x: 292, base: 122.5, ancho: 66, tamano: 12, centrado: true });

  const llenar = (campos, cajas, valores) => campos.forEach((campo, i) => {
    const [x, top] = cajas[i];
    escribir(pagina, fuente, valores[campo.id], { x: x + 6, base: top + 15.5, ancho: 129, tamano: 12 });
  });
  llenar(CAMPOS_EMBARQUE, CAJAS_EMBARQUE, guia.embarque);
  llenar(CAMPOS_DESPACHO, CAJAS_DESPACHO, guia.despacho);
}

export function nombreArchivo(guia) {
  const orden = guia.despacho.ordenPedido.replace(/[^A-Za-z0-9._-]/g, '');
  return ['guia', orden, guia.fecha].filter(Boolean).join('_') + '.pdf';
}

/** Devuelve los bytes del PDF a partir de los datos y de la planilla en blanco. */
export async function crearPDF(guia, plantilla) {
  const doc = await PDFDocument.load(plantilla);
  const fuente = await doc.embedFont(StandardFonts.TimesRoman);
  const [cara, contra] = doc.getPages();
  llenarPlanilla(cara, fuente, guia);
  llenarIdentificacion(contra, fuente, guia);

  // En Carta se mantiene el tamaño real: solo se recorta margen vacío de abajo.
  if (guia.hoja === 'letter') {
    for (const pagina of [cara, contra]) {
      pagina.setMediaBox(-8.5, 50, 612, 792);
      pagina.setCropBox(-8.5, 50, 612, 792);
    }
  }

  doc.setTitle(nombreArchivo(guia).replace(/\.pdf$/, ''), { showInWindowTitleBar: true });
  // Sugiere al visor: una hoja por ambos lados (giro por el borde largo) y tamaño real.
  const preferencias = doc.catalog.getOrCreateViewerPreferences();
  preferencias.setDuplex(Duplex.DuplexFlipLongEdge);
  preferencias.setPrintScaling(PrintScaling.None);
  return doc.save();
}
