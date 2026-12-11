// Recuerda QUÉ archivo se eligió (no su contenido) para releerlo con un clic.
const BASE = 'guia-despacho';
const ALMACEN = 'archivos';
const CLAVE = 'camioneros';

function operar(modo, accion) {
  return new Promise((resolve, reject) => {
    const apertura = indexedDB.open(BASE, 1);
    apertura.onupgradeneeded = () => apertura.result.createObjectStore(ALMACEN);
    apertura.onerror = () => reject(apertura.error);
    apertura.onsuccess = () => {
      const bd = apertura.result;
      const transaccion = bd.transaction(ALMACEN, modo);
      const pedido = accion(transaccion.objectStore(ALMACEN));
      transaccion.oncomplete = () => { bd.close(); resolve(pedido.result); };
      transaccion.onerror = () => { bd.close(); reject(transaccion.error); };
    };
  });
}

export const recordar = (manejador) => operar('readwrite', (a) => a.put(manejador, CLAVE));
export const recordado = () => operar('readonly', (a) => a.get(CLAVE));
export const olvidar = () => operar('readwrite', (a) => a.delete(CLAVE));
