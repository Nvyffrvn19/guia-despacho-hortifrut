import { Component } from 'react';

/** Si una pantalla falla, muestra qué hacer en vez de dejar la página en blanco. */
export default class LimiteDeError extends Component {
  state = { fallo: false };

  static getDerivedStateFromError() {
    return { fallo: true };
  }

  render() {
    if (!this.state.fallo) return this.props.children;
    return (
      <main>
        <section className="tarjeta" role="alert">
          <h2>Algo salió mal</h2>
          <p>La página tuvo un error. Tus guías guardadas no se han borrado.</p>
          <div className="botones">
            <button type="button" onClick={() => window.location.reload()}>Recargar la página</button>
          </div>
        </section>
      </main>
    );
  }
}
