import { useCallback, useEffect, useRef, useState } from 'react';
import { mensajeDeError } from '../domain/enlace.js';
import { sanearGuia } from '../domain/guia.js';
import { supabase } from '../domain/supabase.js';

const aEntrada = (f) => ({
  guardada: Date.parse(f.guardada), vence: Date.parse(f.vence), version: f.version, guia: sanearGuia(f.datos),
});

/** Guías compartidas en la base: las ve cualquier persona autorizada, desde cualquier computador. */
export function useGuardadas() {
  const [lista, setLista] = useState([]);
  const [error, setError] = useState('');
  const actual = useRef(lista);
  useEffect(() => { actual.current = lista; });

  const leer = useCallback(async () => {
    const { data, error: fallo } = await supabase.from('guias').select('datos, guardada, vence, version')
      .order('guardada', { ascending: false });
    if (fallo) throw fallo;
    return data.map(aEntrada).filter((e) => e.guia.id);
  }, []);

  const recargar = useCallback(async () => {
    try {
      setLista(await leer());
      setError('');
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }, [leer]);

  useEffect(() => {
    Promise.resolve().then(recargar);
    // Otra persona puede guardar o cambiar guías: se relee cada minuto y al volver a la pestaña.
    const revisar = () => document.visibilityState === 'visible' && recargar();
    const reloj = setInterval(revisar, 60_000);
    window.addEventListener('focus', revisar);
    return () => { clearInterval(reloj); window.removeEventListener('focus', revisar); };
  }, [recargar]);

  /** Devuelve '' si salió bien, o el motivo del error. `renovar`: reinicia el plazo de 2 días. */
  const escribir = async (guia, renovar) => {
    const previa = actual.current.find((e) => e.guia.id === guia.id);
    if (!previa) {
      const { error: fallo } = await supabase.from('guias').insert({ id: guia.id, datos: guia });
      if (fallo) return fallo.code === '23505' ? 'Otra persona ya guardó esta guía. Ábrela desde «Guías guardadas».' : mensajeDeError(fallo);
    } else {
      const cambios = renovar ? { datos: guia, guardada: new Date().toISOString() } : { datos: guia };
      const { data, error: fallo } = await supabase.from('guias').update(cambios)
        .eq('id', guia.id).eq('version', previa.version).select('version');
      if (fallo) return mensajeDeError(fallo);
      if (!data.length) {
        await recargar();
        return 'Otra persona cambió esta guía mientras la editabas. Ábrela de nuevo para ver sus cambios.';
      }
    }
    await recargar();
    return '';
  };

  const guardar = (guia) => escribir(guia, true);
  const completar = (guia) => escribir(guia, false);

  const eliminar = async (id) => {
    const { error: fallo } = await supabase.from('guias').delete().eq('id', id);
    if (fallo) setError(mensajeDeError(fallo));
    else await recargar();
  };

  return { lista, error, guardar, completar, eliminar, recargar };
}
