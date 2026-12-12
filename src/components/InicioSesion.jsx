import { useEffect, useState } from 'react';
import logoFondo from '../assets/logo-fondo.png';
import { PLANTA } from '../config/catalogos.js';
import { supabase } from '../domain/supabase.js';
import Cargando from './Cargando.jsx';

/** Contraseña y, después, código de 6 dígitos (se configura la primera vez). */
export default function InicioSesion({ estado, motivo, onListo, onSalir }) {
  const [datos, setDatos] = useState({ correo: '', clave: '' });
  const [codigo, setCodigo] = useState('');
  const [factor, setFactor] = useState(null); // { id, qr, secreto, nuevo }
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (estado !== 'segundo-factor') return undefined;
    let vigente = true;
    (async () => {
      const { data, error: fallo } = await supabase.auth.mfa.listFactors();
      if (fallo) return setError('No se pudo preparar el segundo paso.');
      const existente = data.totp[0];
      if (existente) return vigente && setFactor({ id: existente.id, nuevo: false });
      const { data: nuevo, error: fallo2 } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Celular' });
      if (fallo2) return setError('No se pudo preparar el segundo paso.');
      return vigente && setFactor({ id: nuevo.id, qr: nuevo.totp.qr_code, secreto: nuevo.totp.secret, nuevo: true });
    })();
    return () => { vigente = false; };
  }, [estado]);

  const entrar = async (e) => {
    e.preventDefault();
    setOcupado(true);
    setError('');
    const { error: fallo } = await supabase.auth.signInWithPassword({ email: datos.correo.trim(), password: datos.clave });
    setDatos((d) => ({ ...d, clave: '' }));
    if (fallo) setError('Correo o contraseña incorrectos.');
    else await onListo();
    setOcupado(false);
  };

  const verificar = async (e) => {
    e.preventDefault();
    setOcupado(true);
    setError('');
    const { error: fallo } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: codigo.trim() });
    setCodigo('');
    if (fallo) setError('Código incorrecto o vencido. Prueba con el siguiente.');
    else await onListo();
    setOcupado(false);
  };

  return (
    <div className="acceso">
      <img className="acceso-fondo" src={logoFondo} alt="" aria-hidden="true" width="519" height="591" />
      <main className="acceso-centro">
        <p className="marca"><strong>Hortifrut Chile</strong><span>Planta {PLANTA}</span></p>
        <h1>Guía de despacho</h1>
        <section className="acceso-panel">
          {motivo && <p className="avisos solo" role="status">{motivo}</p>}
          {estado === 'sin-permiso' && (
            <>
              <h2>Sin permiso</h2>
              <p>Tu cuenta no está autorizada. Pide acceso al administrador.</p>
              <div className="botones"><button type="button" onClick={() => onSalir()}>Salir</button></div>
            </>
          )}
          {estado === 'fuera' && (
            <form onSubmit={entrar}>
              <h2>Iniciar sesión</h2>
              <div className="rejilla">
                <label className="campo"><span>Correo</span>
                  <input type="email" required autoComplete="username" value={datos.correo}
                    onChange={(e) => setDatos({ ...datos, correo: e.target.value })} /></label>
                <label className="campo"><span>Contraseña</span>
                  <input type="password" required autoComplete="current-password" value={datos.clave}
                    onChange={(e) => setDatos({ ...datos, clave: e.target.value })} /></label>
              </div>
              <div className="botones"><button type="submit" disabled={ocupado}>{ocupado ? 'Entrando…' : 'Entrar'}</button></div>
            </form>
          )}
          {estado === 'segundo-factor' && (
            <form onSubmit={verificar}>
              <h2>Verificación en dos pasos</h2>
              {!factor && !error && <Cargando>Preparando…</Cargando>}
              {factor?.nuevo && (
                <>
                  <p className="ayuda">
                    Primera vez: escanea este código con una app como Google Authenticator o Microsoft
                    Authenticator y escribe el número de 6 dígitos que muestra.
                  </p>
                  <img className="qr" src={factor.qr} alt="Código QR para la app de verificación" width="180" height="180" />
                  <p className="ayuda">Si no puedes escanear, escribe esta clave en la app: <code>{factor.secreto}</code></p>
                </>
              )}
              {factor && (
                <>
                  <label className="campo"><span>Código de 6 dígitos</span>
                    <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required
                      value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} /></label>
                  <div className="botones">
                    <button type="submit" disabled={ocupado}>{ocupado ? 'Verificando…' : 'Verificar'}</button>
                    <button type="button" className="secundario" onClick={() => onSalir()}>Cancelar</button>
                  </div>
                </>
              )}
            </form>
          )}
          {error && <p className="mensaje-error" role="alert">{error}</p>}
        </section>
        <p className="acceso-pie">Acceso solo para personal autorizado. La sesión se cierra sola tras 30 minutos sin uso.</p>
      </main>
    </div>
  );
}
