import { useEffect, useState } from 'react';
import { CLAVE_GUARDADAS, conGuia, vigentes } from '../domain/guardadas.js';

// Siempre se parte de lo almacenado, para no pisar lo guardado desde otra pestaña.
function leer() {
  try {
    return vigentes(JSON.parse(localStorage.getItem(CLAVE_GUARDADAS)));
  } catch {
    return [];
  }
}

function escribir(lista) {
  try {
    localStorage.setItem(CLAVE_GUARDADAS, JSON.stringify(lista));
    return true;
  } catch {
    return false;
  }
}

export function useGuardadas() {
  const [lista, setLista] = useState(leer);

  useEffect(() => {
    // Borra las vencidas al abrir, al volver a la pestaña y cuando otra pestaña guarda.
    const purgar = () => {
      const actual = leer();
      escribir(actual);
      setLista(actual);
    };
    purgar();
    window.addEventListener('focus', purgar);
    window.addEventListener('storage', purgar);
    return () => {
      window.removeEventListener('focus', purgar);
      window.removeEventListener('storage', purgar);
    };
  }, []);

  const guardar = (guia) => {
    const nueva = conGuia(leer(), guia);
    if (!escribir(nueva)) return false;
    setLista(nueva);
    return true;
  };

  /** Cambia el contenido sin renovar el plazo de vencimiento. */
  const completar = (guia) => {
    const nueva = leer().map((e) => (e.guia.id === guia.id ? { ...e, guia } : e));
    escribir(nueva);
    setLista(nueva);
  };

  const eliminar = (id) => {
    const nueva = leer().filter((e) => e.guia.id !== id);
    escribir(nueva);
    setLista(nueva);
  };

  return { lista, guardar, completar, eliminar };
}
