import { useCallback, useEffect, useRef, useState } from 'react';
import { olvidar, recordado, recordar } from '../domain/archivoRecordado.js';
import { leerCamioneros } from '../domain/camioneros.js';

const MAXIMO = 10 * 1024 * 1024;
const VACIO = { registros: [], faltan: [], archivo: '', leido: null };

export const puedeRecordarArchivo = () => typeof window.showOpenFilePicker === 'function';

/**
 * El Excel del formulario es la base de datos: se lee desde este computador y los registros
 * viven solo en memoria (se olvidan al cerrar la página).
 */
export function useCamioneros(alLeer) {
  const [datos, setDatos] = useState(VACIO);
  const [manejador, setManejador] = useState(null);
  const [error, setError] = useState('');
  const [leyendo, setLeyendo] = useState(false);
  const aviso = useRef(alLeer);

  useEffect(() => { aviso.current = alLeer; });

  const leer = useCallback(async (archivo) => {
    setError('');
    setLeyendo(true);
    try {
      if (archivo.size > MAXIMO) throw new Error('El archivo es demasiado grande (máximo 10 MB).');
      const { readSheet } = await import('read-excel-file/universal-single-thread');
      const { registros, faltan } = leerCamioneros(await readSheet(archivo));
      setDatos({ registros, faltan, archivo: archivo.name, leido: new Date() });
      aviso.current(registros);
    } catch (e) {
      setError(e.message.startsWith('El ') ? e.message : 'No pude leer el archivo. Debe ser un Excel .xlsx.');
    } finally {
      setLeyendo(false);
    }
  }, []);

  /** Relee el archivo recordado. `pedirPermiso` solo funciona tras un clic. */
  const releer = useCallback(async (h, pedirPermiso) => {
    try {
      let permiso = await h.queryPermission({ mode: 'read' });
      if (permiso !== 'granted' && pedirPermiso) permiso = await h.requestPermission({ mode: 'read' });
      if (permiso === 'granted') await leer(await h.getFile());
    } catch {
      setError('No encontré el archivo. Vuelve a elegirlo.');
    }
  }, [leer]);

  useEffect(() => {
    recordado().then((h) => {
      if (!h) return;
      setManejador(h);
      releer(h, false);
    }).catch(() => {});
  }, [releer]);

  // Al volver a la pestaña se relee: así aparecen las respuestas nuevas.
  useEffect(() => {
    if (!manejador) return undefined;
    const alVolver = () => releer(manejador, false);
    window.addEventListener('focus', alVolver);
    return () => window.removeEventListener('focus', alVolver);
  }, [manejador, releer]);

  const elegir = async () => {
    try {
      const [h] = await window.showOpenFilePicker({
        types: [{
          description: 'Excel',
          accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] },
        }],
      });
      setManejador(h);
      recordar(h).catch(() => {});
      await leer(await h.getFile());
    } catch (e) {
      if (e.name !== 'AbortError') setError('No pude abrir el archivo.');
    }
  };

  const desconectar = async () => {
    // Se espera el borrado: la pantalla solo se limpia cuando el archivo ya se olvidó.
    try {
      await olvidar();
    } catch {
      if (manejador) {
        setError('No pude olvidar el archivo. Borra los datos del sitio en el navegador.');
        return;
      }
    }
    setManejador(null);
    setDatos(VACIO);
    setError('');
  };

  return {
    ...datos,
    error,
    leyendo,
    nombreRecordado: manejador?.name ?? '',
    elegir,
    leer,
    actualizar: manejador ? () => releer(manejador, true) : null,
    desconectar,
  };
}
