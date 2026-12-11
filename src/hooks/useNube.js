import { useCallback, useEffect, useRef, useState } from 'react';
import { claveContenedor } from '../domain/camioneros.js';
import { conexionGuardada, crearEnlaceChofer, guardarConexion, llamar } from '../domain/nube.js';

/** Base de datos en línea. Los registros viven solo en memoria. */
export function useNube(contenedor, alEncontrar) {
  const [conexion, setConexion] = useState(conexionGuardada);
  const [registros, setRegistros] = useState([]);
  const [error, setError] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [revision, setRevision] = useState(0);
  const aviso = useRef(alEncontrar);
  const revisar = useCallback(() => setRevision((n) => n + 1), []);

  // El chofer puede registrarse mientras la página sigue abierta: al volver a ella se busca otra vez.
  useEffect(() => {
    window.addEventListener('focus', revisar);
    return () => window.removeEventListener('focus', revisar);
  }, [revisar]);

  useEffect(() => { aviso.current = alEncontrar; });

  const actualizar = useCallback(async (c) => {
    setError('');
    try {
      const { registros: lista } = await llamar(c, 'listar');
      setRegistros(lista);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  }, []);

  useEffect(() => {
    const guardada = conexionGuardada();
    if (guardada) llamar(guardada, 'listar').then((r) => setRegistros(r.registros), (e) => setError(e.message));
  }, []);

  // Se consulta la hoja al escribir un contenedor, al abrir una guía guardada y al volver a la página.
  useEffect(() => {
    const clave = claveContenedor(contenedor);
    if (!conexion || clave.length < 11) return undefined;
    let vigente = true;
    const espera = setTimeout(async () => {
      setBuscando(true);
      try {
        const { registro } = await llamar(conexion, 'buscar', { contenedor: clave });
        if (vigente && registro) {
          setRegistros((lista) => [...lista.filter((r) => r.contenedor !== clave), registro]);
          aviso.current([registro]);
        }
        if (vigente) setError('');
      } catch (e) {
        if (vigente) setError(e.message);
      } finally {
        setBuscando(false);
      }
    }, 500);
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [conexion, contenedor, revision]);

  const conectar = async (nueva) => {
    const limpia = { url: nueva.url.trim(), clave: nueva.clave.trim() };
    if (!(await actualizar(limpia))) return;
    guardarConexion(limpia);
    setConexion(limpia);
  };

  const desconectar = () => {
    guardarConexion(null);
    setConexion(null);
    setRegistros([]);
    setError('');
  };

  const registrar = async (datos) => {
    const { registro } = await llamar(conexion, 'guardar', { datos });
    setRegistros((lista) => [...lista, registro]);
    return registro;
  };

  const enlaceChofer = async () => {
    const { claveEnvio } = await llamar(conexion, 'enlace');
    const base = window.location.origin + window.location.pathname;
    return crearEnlaceChofer(base, conexion.url, claveEnvio);
  };

  return {
    revisar, enlaceChofer, conectada: Boolean(conexion), registros, error, buscando,
    conectar, desconectar, registrar, actualizar: () => actualizar(conexion),
  };
}
