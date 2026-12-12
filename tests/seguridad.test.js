// Comprobaciones automáticas de seguridad del código y de la configuración publicada.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const leer = (r) => readFileSync(new URL(`../${r}`, import.meta.url), 'utf8');
const archivos = (dir) => readdirSync(dir).flatMap((n) => {
  const ruta = join(dir, n);
  return statSync(ruta).isDirectory() ? archivos(ruta) : [ruta];
});
const fuentes = archivos(new URL('../src', import.meta.url).pathname).filter((f) => /\.(jsx?|html)$/.test(f));
const codigo = fuentes.map((f) => [f, readFileSync(f, 'utf8')]);

describe('código de la web', () => {
  it('no usa nada que abra la puerta a XSS', () => {
    const peligros = /dangerouslySetInnerHTML|\.innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function\(/;
    expect(codigo.filter(([, t]) => peligros.test(t)).map(([f]) => f)).toEqual([]);
  });

  it('no deja registros de depuración ni guarda datos en el navegador de forma permanente', () => {
    const malos = /console\.(log|debug)|debugger|localStorage|document\.cookie/;
    expect(codigo.filter(([, t]) => malos.test(t)).map(([f]) => f)).toEqual([]);
  });

  it('no sube archivos: no hay campos de archivo', () => {
    expect(codigo.filter(([, t]) => /type=["']file["']|FileReader|FormData/.test(t)).map(([f]) => f)).toEqual([]);
  });

  it('no lleva claves secretas ni contraseñas escritas en el código', () => {
    const secretos = /service_role|sb_secret_|BEGIN [A-Z ]*PRIVATE KEY|ghp_[A-Za-z0-9]{20,}|postgres(ql)?:\/\/[^\s'"]+:[^\s'"]+@/;
    const todos = [...codigo, ['index.html', leer('index.html')], ['vite.config.js', leer('vite.config.js')], ['wrangler.jsonc', leer('wrangler.jsonc')]];
    expect(todos.filter(([, t]) => secretos.test(t)).map(([f]) => f)).toEqual([]);
  });
});

describe('configuración publicada', () => {
  const cabeceras = leer('public/_headers');
  it('manda las cabeceras de seguridad', () => {
    for (const c of ['Content-Security-Policy', 'Strict-Transport-Security', 'X-Content-Type-Options: nosniff',
      'X-Frame-Options: DENY', 'Referrer-Policy', 'Permissions-Policy', 'Cross-Origin-Opener-Policy']) {
      expect(cabeceras).toContain(c);
    }
  });

  it('la política de contenido cierra scripts, marcos, formularios y conexiones ajenas', () => {
    const csp = cabeceras.match(/Content-Security-Policy: (.*)/)[1];
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("form-action 'none'");
    expect(csp).toContain('upgrade-insecure-requests');
    expect(csp).not.toMatch(/unsafe-inline|unsafe-eval|script-src[^;]*\*/);
    expect(csp.match(/connect-src ([^;]*)/)[1]).not.toContain('*');
  });

  it('el HSTS dura al menos un año', () => {
    expect(Number(cabeceras.match(/max-age=(\d+)/)[1])).toBeGreaterThanOrEqual(31536000);
  });
});

describe('secretos y dependencias', () => {
  it('los archivos .env se ignoran pero la plantilla .env.example sí se sube', () => {
    const ignorado = leer('.gitignore');
    expect(ignorado).toMatch(/^\.env\*/m);
    expect(ignorado).toMatch(/^!\.env\.example/m);
    expect(leer('.env.example')).not.toMatch(/service_role\s*=|eyJ/);
  });

  it('ningún archivo con secretos o datos reales está en el repositorio', () => {
    if (!existsSync(new URL('../.git', import.meta.url))) return;
    const subidos = execSync('git ls-files', { cwd: new URL('..', import.meta.url) }).toString().split('\n');
    expect(subidos.filter((f) => /(^|\/)\.env(\.(?!example$)[^/]*)?$|\.(xlsx|csv|pem|key|p12)$/i.test(f))).toEqual([]);
  });

  it('las dependencias que se publican no son las de pruebas', () => {
    const { dependencies } = JSON.parse(leer('package.json'));
    expect(Object.keys(dependencies)).not.toEqual(expect.arrayContaining(['@electric-sql/pglite', 'vitest']));
  });
});
