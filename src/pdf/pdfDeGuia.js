import urlPlantilla from '../plantilla/R-OPE-10.pdf?url';
import { crearPDF, nombreArchivo } from './generarPDF.js';

/** Descarga la planilla en blanco (del mismo sitio) y la rellena. */
export async function pdfDeGuia(guia) {
  const respuesta = await fetch(urlPlantilla, { signal: AbortSignal.timeout(20_000) });
  if (!respuesta.ok) throw new Error('No se encontró la planilla');
  const bytes = await crearPDF(guia, await respuesta.arrayBuffer());
  return { blob: new Blob([bytes], { type: 'application/pdf' }), nombre: nombreArchivo(guia) };
}
