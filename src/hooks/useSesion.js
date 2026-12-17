import { useCallback, useEffect, useState } from 'react';
import { fijarAprendidos } from '../domain/materiales.js';
import { supabase } from '../domain/supabase.js';

const INACTIVIDAD_MS = 6 * 60 * 60_000; // se cierra sola tras 6 horas sin uso, para cubrir la colación (la base lo exige igual)
const REVISION_MS = 60_000;
const LATIDO_MS = 2 * 60_000;
const CLAVE = 'ultima-actividad';

// La última actividad se guarda en la pestaña: recargar o volver al día siguiente no reinicia el plazo.
const leerUltima = () => {
  try { return Number(window.sessionStorage.getItem(CLAVE)) || 0; } catch { return 0; }
};
const anotarUltima = (t) => {
  try { window.sessionStorage.setItem(CLAVE, String(t)); } catch { /* sin almacenamiento: queda la copia en memoria */ }
};

/** Avisa a la base que hay alguien usando la sesión. Con una base antigua (sin `latir`) usa la comprobación simple. */
async function latir() {
  const { data, error } = await supabase.rpc('latir');
  if (!error) return data === true;
  if (error.code === 'PGRST202') {
    const { data: simple, error: fallo } = await supabase.rpc('mi_acceso');
    return !fallo && simple === true;
  }
  return false;
}

/**
 * Estado: 'cargando' | 'fuera' | 'segundo-factor' | 'dentro' | 'sin-permiso'
 * 'dentro' exige contraseña + código de 6 dígitos + estar en la lista autorizada + actividad reciente (lo decide la base).
 */
export function useSesion() {
  const [estado, setEstado] = useState('cargando');
  const [motivo, setMotivo] = useState('');

  const salir = useCallback(async (aviso = '') => {
    await supabase.auth.signOut({ scope: 'local' }); // solo este computador
    window.sessionStorage.clear(); // borra también el borrador de la guía y la hora de actividad
    fijarAprendidos([]); // la copia en memoria de lo enseñado
    setMotivo(aviso);
    setEstado('fuera');
  }, []);

  const evaluar = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return setEstado('fuera');
    const ultima = leerUltima();
    if (ultima && Date.now() - ultima > INACTIVIDAD_MS) return salir('Tu sesión se cerró por inactividad.');
    anotarUltima(Date.now());
    const { data: nivel } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (nivel?.currentLevel !== 'aal2') return setEstado('segundo-factor');
    const permitido = await latir();
    if (!permitido) return salir('No se pudo confirmar tu acceso. Entra de nuevo; si sigue igual, pide acceso al administrador.');
    return setEstado('dentro');
  }, [salir]);

  useEffect(() => {
    Promise.resolve().then(evaluar);
    const { data } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === 'SIGNED_OUT') setEstado('fuera');
    });
    return () => data.subscription.unsubscribe();
  }, [evaluar]);

  // Mientras se usa: anota la actividad, avisa a la base cada 2 minutos y cierra a las 6 horas sin uso.
  // También revisa al volver a la pestaña (el computador pudo dormirse y los relojes quedan detenidos).
  useEffect(() => {
    if (estado !== 'dentro') return undefined;
    let ultimo = leerUltima() || Date.now();
    let ultimoLatido = Date.now();
    let escrito = 0;
    const mover = () => {
      ultimo = Date.now();
      if (ultimo - escrito > 5_000) { escrito = ultimo; anotarUltima(ultimo); }
    };
    const revisar = async () => {
      const ahora = Date.now();
      ultimo = Math.max(ultimo, leerUltima()); // otra pestaña pudo estar activa
      if (ahora - ultimo > INACTIVIDAD_MS) return salir('Tu sesión se cerró por inactividad.');
      if (ultimo > ultimoLatido && ahora - ultimoLatido >= LATIDO_MS) {
        ultimoLatido = ahora;
        if (!(await latir())) return salir('Tu sesión venció. Vuelve a iniciar sesión.');
      }
      return undefined;
    };
    const alVolver = () => { if (document.visibilityState === 'visible') revisar(); };
    const eventos = ['pointerdown', 'keydown', 'scroll'];
    eventos.forEach((e) => window.addEventListener(e, mover, { passive: true }));
    document.addEventListener('visibilitychange', alVolver);
    const reloj = setInterval(revisar, REVISION_MS);
    return () => {
      eventos.forEach((e) => window.removeEventListener(e, mover));
      document.removeEventListener('visibilitychange', alVolver);
      clearInterval(reloj);
    };
  }, [estado, salir]);

  return { estado, motivo, evaluar, salir };
}
