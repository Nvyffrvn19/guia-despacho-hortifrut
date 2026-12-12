import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// La política de seguridad (CSP) solo se inyecta en producción:
// el servidor de desarrollo necesita scripts en línea para recargar.
const politica = (baseDeDatos) => [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  // El propio sitio (planilla en blanco) y SOLO tu proyecto de Supabase (no cualquier *.supabase.co).
  `connect-src 'self' ${baseDeDatos}`,
  "frame-src blob:", // el PDF que se manda a imprimir
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const csp = (baseDeDatos) => ({
  name: 'csp',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: politica(baseDeDatos) }, injectTo: 'head-prepend' },
  ],
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  let baseDeDatos = '';
  try { baseDeDatos = new URL(env.VITE_SUPABASE_URL).origin; } catch { /* sin dirección: la web no se conecta a nada */ }
  return {
    base: './',
    build: { sourcemap: false }, // el código fuente no se publica en producción
    plugins: [react(), csp(baseDeDatos)],
  };
});
