import { useSyncExternalStore } from 'react';

const suscribir = (avisar) => {
  window.addEventListener('online', avisar);
  window.addEventListener('offline', avisar);
  return () => {
    window.removeEventListener('online', avisar);
    window.removeEventListener('offline', avisar);
  };
};

export default function SinConexion() {
  const enLinea = useSyncExternalStore(suscribir, () => navigator.onLine);
  if (enLinea) return null;
  return (
    <p className="sin-conexion" role="alert">
      Sin conexión a internet. Puedes seguir escribiendo y guardando guías; la búsqueda de camioneros
      no funcionará.
    </p>
  );
}
