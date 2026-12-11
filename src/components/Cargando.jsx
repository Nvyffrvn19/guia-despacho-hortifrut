export default function Cargando({ children }) {
  return (
    <p className="cargando" role="status">
      <span className="girando" aria-hidden="true" />
      {children}
    </p>
  );
}
