import { useCallback, useEffect, useRef, useState } from 'react';
import { claveContenedor } from '../domain/camioneros.js';
import { crearEnlaceChofer, mensajeDeError } from '../domain/enlace.js';
import { supabase } from '../domain/supabase.js';

const COLUMNAS = 'nombre, rut, telefono, patente_camion, patente_chasis, sello, contenedor, empresa, creado';
const fecha = (iso) => new Date(iso).toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric' });
const aRegistro = (f) => ({
  nombre: f.nombre, rut: f.rut, telefono: f.telefono, patenteCamion: f.patente_camion,
  patenteChasis: f.patente_chasis, sello: f.sello, contenedor: f.contenedor, empresa: f.empresa, fecha: fecha(f.creado),
});

/** Camioneros en la base compartida. El orden es del más antiguo al más nuevo. */
export function useNube(contenedor, alEncontrar) {
  const [registros, setRegistros] = useState([]);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [revision, setRevision] = useState(0);
  const [terminada, setTerminada] = useState('');
  const aviso = useRef(alEncontrar);
  useEffect(() => { aviso.current = alEncontrar; });

  const leer = useCallback(async () => {
    const { data, error: fallo } = await supabase.from('camioneros').select(COLUMNAS)
      .order('creado', { ascending: false }).limit(300);
    if (fallo) throw fallo;
    return data.map(aRegistro).reverse();
  }, []);

  const actualizar = useCallback(async () => {
    setCargando(true);
    try {
      setRegistros(await leer());
      setError('');
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  }, [leer]);

  useEffect(() => { Promise.resolve().then(actualizar); }, [actualizar]);

  /** Relee sin mostrar "cargando": para avisar de camiones recién registrados. */
  const refrescar = useCallback(async () => {
    try {
      const lista = await leer();
      setRegistros(lista);
      setError('');
      aviso.current(lista);
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }, [leer]);

  const revisar = useCallback(() => setRevision((n) => n + 1), []);
  useEffect(() => {
    window.addEventListener('focus', revisar);
    return () => window.removeEventListener('focus', revisar);
  }, [revisar]);

  // Al escribir un contenedor completo se consulta la base (puede estar más al día que la lista).
  const clave = claveContenedor(contenedor);
  const peticion = clave.length >= 11 ? `${clave}|${revision}` : '';
  useEffect(() => {
    if (!peticion) return undefined;
    let vigente = true;
    const espera = setTimeout(async () => {
      try {
        const { data, error: fallo } = await supabase.from('camioneros').select(COLUMNAS)
          .eq('contenedor', clave).order('creado', { ascending: false }).limit(1);
        if (fallo) throw fallo;
        if (vigente && data.length) {
          const registro = aRegistro(data[0]);
          setRegistros((l) => [...l.filter((r) => r.contenedor !== clave), registro]);
          aviso.current([registro]);
        }
        if (vigente) setError('');
      } catch (e) {
        if (vigente) setError(mensajeDeError(e));
      } finally {
        if (vigente) setTerminada(peticion);
      }
    }, 500);
    return () => { vigente = false; clearTimeout(espera); };
  }, [clave, peticion]);

  const registrar = async (d) => {
    const { error: fallo } = await supabase.from('camioneros').insert({
      nombre: d.nombre, rut: d.rut, telefono: d.telefono, patente_camion: d.patenteCamion,
      patente_chasis: d.patenteChasis, sello: d.sello, contenedor: d.contenedor, empresa: d.empresa,
    });
    if (fallo) throw new Error(mensajeDeError(fallo));
    setRegistros(await leer());
    return { ...d, contenedor: claveContenedor(d.contenedor) };
  };

  const enlaceChofer = async () => {
    const { data, error: fallo } = await supabase.rpc('crear_enlace_chofer');
    if (fallo) throw new Error(mensajeDeError(fallo));
    return crearEnlaceChofer(window.location.origin + window.location.pathname, data);
  };

  const anularEnlaces = async () => {
    const { error: fallo } = await supabase.rpc('anular_enlaces_chofer');
    if (fallo) throw new Error(mensajeDeError(fallo));
  };

  return {
    conectada: true, registros, error, cargando, buscando: Boolean(peticion) && terminada !== peticion,
    actualizar, refrescar, revisar, registrar, enlaceChofer, anularEnlaces,
  };
}
