// El cuadro de impresión (impresora, copias, color) es del navegador: aquí solo se abre.

/** En celulares y tablets, imprimir desde un marco oculto no es confiable. */
export function puedeImprimirDirecto() {
  return navigator.pdfViewerEnabled !== false && !window.matchMedia('(pointer: coarse)').matches;
}

let anterior;

/** Carga el PDF en un marco invisible y abre el cuadro de impresión, sin descargar. */
export function imprimirPDF(url) {
  anterior?.marco.remove();
  if (anterior) URL.revokeObjectURL(anterior.url);
  const marco = document.createElement('iframe');
  marco.className = 'marco-impresion';
  marco.title = 'Guía para imprimir';
  anterior = { marco, url };

  return new Promise((resolve, reject) => {
    marco.onload = () => {
      // Pequeña espera para que el visor de PDF termine de dibujar.
      setTimeout(() => {
        try {
          marco.contentWindow.focus();
          marco.contentWindow.print();
          resolve();
        } catch (error) {
          reject(error);
        }
      }, 300);
    };
    marco.src = url;
    document.body.append(marco);
  });
}
