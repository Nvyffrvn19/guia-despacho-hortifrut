import { useCallback, useEffect, useState } from 'react';
import { fijarAprendidos } from '../domain/materiales.js';
import { supabase } from '../domain/supabase.js';

const INACTIVIDAD_MS = 30 * 60_000; // se cierra sola tras 30 minutos sin uso
const REVISION_MS = 5 * 60_000;

/**
 * Estado: 'cargando' | 'fuera' | 'segundo-factor' | 'dentro' | 'sin-permiso'
 * 'dentro' exige contraseña + código de 6 dígitos + estar en la lista autorizada (lo decide la base).
 */
export function useSesion() {
  const [estado, setEstado] = useState('cargando');
  const [motivo, setMotivo] = useState('');

  const evaluar = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return setEstado('fuera');
    const { data: nivel } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (nivel?.currentLevel !== 'aal2') return setEstado('segundo-factor');
    const { data: permitido, error } = await supabase.rpc('mi_acceso');
    if (error) return setEstado('fuera');
    return setEstado(permitido ? 'dentro' : 'sin-permiso');
  }, []);

  const salir = useCallback(async (aviso = '') => {
    await supabase.auth.signOut({ scope: 'local' }); // solo este computador
    window.sessionStorage.clear();
    fijarAprendidos([]); // la copia en memoria de lo enseñado // borra también el borrador de la guía
    setMotivo(aviso);
    setEstado('fuera');
  }, []);

  useEffect(() => {
    Promise.resolve().then(evaluar);
    const { data } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === 'SIGNED_OUT') setEstado('fuera');
    });
    return () => data.subscription.unsubscribe();
  }, [evaluar]);

  // Cierre por inactividad y revisión periódica (la base también vence la sesión a las 12 horas).
  useEffect(() => {
    if (estado !== 'dentro') return undefined;
    let ultimo = Date.now();
    const mover = () => { ultimo = Date.now(); };
    const eventos = ['pointerdown', 'keydown', 'scroll'];
    eventos.forEach((e) => window.addEventListener(e, mover, { passive: true }));
    const reloj = setInterval(async () => {
      if (Date.now() - ultimo > INACTIVIDAD_MS) return salir('Tu sesión se cerró por inactividad.');
      const { data } = await supabase.rpc('mi_acceso');
      if (data === false) return salir('Tu sesión venció. Vuelve a iniciar sesión.');
      return undefined;
    }, REVISION_MS);
    return () => {
      eventos.forEach((e) => window.removeEventListener(e, mover));
      clearInterval(reloj);
    };
  }, [estado, salir]);

  return { estado, motivo, evaluar, salir };
}
