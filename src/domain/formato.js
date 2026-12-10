/** "02" | "0.2" | ",2" -> "0,2". Si no es un número, devuelve el texto tal cual. */
export function formatearTemperatura(texto) {
  let t = String(texto).replace(/°\s*C?/i, '').replace('\u2212', '-').trim().replace('.', ',');
  if (!t) return '';
  t = t.replace(/^(-?),/, '$10,').replace(/^(-?)0(\d)$/, '$10,$2');
  t = t.replace(/(,\d)0+$/, '$1'); // "0,20" de Excel; nunca se redondea
  const n = leerTemperatura(t);
  return n === null ? t : n.toFixed(1).replace('.', ',');
}

export function leerTemperatura(texto) {
  const t = String(texto).trim().replace(',', '.');
  return /^-?\d{1,2}(\.\d)?$/.test(t) ? Number(t) : null;
}

/** "123456785" -> "12.345.678-5" */
export function formatearRut(texto) {
  const limpio = String(texto).replace(/[^0-9kK]/g, '').toUpperCase();
  if (limpio.length < 2) return limpio;
  const cuerpo = limpio.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${cuerpo}-${limpio.slice(-1)}`;
}

/** Dígito verificador chileno (módulo 11). */
export function rutValido(texto) {
  const limpio = String(texto).replace(/[.\-\s]/g, '').toUpperCase();
  if (!/^\d{7,8}[0-9K]$/.test(limpio)) return false;
  let suma = 0;
  let factor = 2;
  for (let i = limpio.length - 2; i >= 0; i--) {
    suma += Number(limpio[i]) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const resto = 11 - (suma % 11);
  const dv = resto === 11 ? '0' : resto === 10 ? 'K' : String(resto);
  return limpio.at(-1) === dv;
}

/** "2026-12-10" -> "10-12-26" */
export function formatearFecha(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}-${m[2]}-${m[1].slice(2)}` : '';
}

export function hoyISO(d = new Date()) {
  const dos = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}
