import { useRef, useState } from 'react';

/**
 * Estado de una operación que tarda: 'inactivo' | 'cargando' | 'error'.
 * Un solo valor evita combinaciones imposibles (cargando y con error a la vez),
 * y mientras una operación está en curso se ignoran los clics repetidos.
 */
export function useTarea() {
  const [tarea, setTarea] = useState({ estado: 'inactivo', error: '' });
  const ocupada = useRef(false);

  const ejecutar = async (operacion, mensaje) => {
    if (ocupada.current) return;
    ocupada.current = true;
    setTarea({ estado: 'cargando', error: '' });
    try {
      await operacion(); // se llama sin esperar nada antes: así se puede abrir una pestaña
      setTarea({ estado: 'inactivo', error: '' });
    } catch (e) {
      setTarea({ estado: 'error', error: mensaje ?? e.message });
    } finally {
      ocupada.current = false;
    }
  };

  return { cargando: tarea.estado === 'cargando', error: tarea.error, ejecutar };
}
