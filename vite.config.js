import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// La política de seguridad (CSP) solo se inyecta en producción:
// el servidor de desarrollo necesita scripts en línea para recargar.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  // El propio sitio (planilla en blanco) y la hoja de Google de camioneros.
  "connect-src 'self' https://script.google.com https://script.googleusercontent.com",
  "frame-src blob:", // el PDF que se manda a imprimir
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const csp = () => ({
  name: 'csp',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
  ],
});

export default defineConfig({
  base: './', // funciona en https://usuario.github.io/<cualquier-nombre-de-repo>/
  plugins: [react(), csp()],
});
