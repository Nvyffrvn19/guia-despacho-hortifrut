// Ejecuta supabase/instalar.sql en un Postgres real (embebido) y ataca sus reglas.
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

const WEB = 'https://nvyffrvn19.github.io';
const JEFA = '00000000-0000-0000-0000-000000000001';
const EXTRANO = '00000000-0000-0000-0000-000000000002';
const SESION = '00000000-0000-0000-0000-0000000000aa';
const SESION_EXTRANO = '00000000-0000-0000-0000-0000000000bb';
const GUIA = '11111111-1111-1111-1111-111111111111';

let db;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    grant usage on schema public to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create table auth.sessions (id uuid primary key, user_id uuid, created_at timestamptz default now());
    create function auth.jwt() returns jsonb language sql stable as
      $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    insert into auth.users values ('${JEFA}', 'jefa@x.cl'), ('${EXTRANO}', 'otro@x.cl');
    insert into auth.sessions (id, user_id) values ('${SESION}', '${JEFA}'), ('${SESION_EXTRANO}', '${EXTRANO}');
  `);
  await db.exec(readFileSync(new URL('../supabase/instalar.sql', import.meta.url), 'utf8'));
  await db.exec(`insert into privado.usuarios values ('${JEFA}', 'Jefa');`);
});

beforeEach(async () => {
  await db.exec(`reset role; delete from public.guias; delete from public.camioneros;
    delete from privado.envios; delete from privado.redes; delete from privado.alertas;
    insert into auth.sessions (id, user_id) values ('${SESION}', '${JEFA}'), ('${SESION_EXTRANO}', '${EXTRANO}') on conflict do nothing;
    update auth.sessions set created_at = now();
    delete from privado.actividad;
    insert into privado.actividad (sesion) values ('${SESION}'), ('${SESION_EXTRANO}');`);
});

/** Hace como la API de Supabase: fija rol, credenciales y cabeceras. */
async function como(rol, { sub = JEFA, aal = 'aal2', sesion = SESION, origen = WEB, ip = '200.1.1.1' } = {}) {
  await db.exec('reset role');
  const claims = rol === 'anon' ? {} : { sub, aal, session_id: sesion };
  await db.query("select set_config('request.jwt.claims', $1, false), set_config('request.headers', $2, false)",
    [JSON.stringify(claims), JSON.stringify({ origin: origen, 'cf-connecting-ip': ip })]);
  await db.exec(`set role ${rol}`);
}

const CHOFER = ['Chofer Prueba', '12.345.678-5', '911111111', 'abcd11', 'efgh22', 'sl1', 'abcu 123456-7', 'Transportes Uno'];
// La función devuelve null si salió bien o un código ('ENLACE', 'LIMITE'…).
const enviar = async (enlace, datos = CHOFER, acepta = true) => (await db.query(
  'select public.registrar_camionero($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) as r', [enlace, acepta, ...datos])).rows[0].r;
const nuevoEnlace = async () => {
  await como('authenticated');
  return (await db.query('select public.crear_enlace_chofer() as e')).rows[0].e;
};
const contar = async (tabla) => (await db.query(`select count(*)::int as n from ${tabla}`)).rows[0].n;
const guardar = (temperatura = '0,2') => db.query('insert into public.guias (id, datos) values ($1, $2)',
  [GUIA, { id: GUIA, filas: [{ folio: '101', temperatura }] }]);

describe('quién puede ver y cambiar', () => {
  beforeEach(async () => { await como('authenticated'); await guardar(); });

  it('la persona autorizada ve la guía', async () => {
    expect(await contar('public.guias')).toBe(1);
    expect((await db.query('select public.mi_acceso() as ok')).rows[0].ok).toBe(true);
  });

  it.each([
    ['otra cuenta que no está en la lista', { sub: EXTRANO, sesion: SESION_EXTRANO }],
    ['sin segundo factor', { aal: 'aal1' }],
    ['con una sesión que no existe', { sesion: SESION_EXTRANO }],
    ['desde otra página web', { origen: 'https://malo.example' }],
  ])('no deja ver ni escribir: %s', async (_, cambios) => {
    await como('authenticated', cambios);
    expect(await contar('public.guias')).toBe(0);
    await db.query('delete from public.guias');
    await expect(db.query("insert into public.camioneros (nombre, contenedor) values ('Abc Def', 'ABCU1234567')"))
      .rejects.toThrow(/row-level security/);
    await como('authenticated');
    expect(await contar('public.guias')).toBe(1);
  });

  it('la sesión vence a las 12 horas', async () => {
    await db.exec("reset role; update auth.sessions set created_at = now() - interval '13 hours'");
    await como('authenticated');
    expect(await contar('public.guias')).toBe(0);
  });

  it('se puede limitar a una red', async () => {
    await db.exec("reset role; insert into privado.redes values ('200.1.1.0/24')");
    await como('authenticated');
    expect(await contar('public.guias')).toBe(1);
    await como('authenticated', { ip: '8.8.8.8' });
    expect(await contar('public.guias')).toBe(0);
  });

  it('sin iniciar sesión no se lee nada ni se usan funciones del personal', async () => {
    await como('anon');
    await expect(db.query('select * from public.guias')).rejects.toThrow(/permission denied/);
    await expect(db.query('select * from public.camioneros')).rejects.toThrow(/permission denied/);
    await expect(db.query('select public.crear_enlace_chofer()')).rejects.toThrow(/permission denied/);
    await expect(db.query('select * from privado.enlaces')).rejects.toThrow(/permission denied/);
  });
});

describe('formulario del chofer', () => {
  it('guarda normalizando y no permite leer', async () => {
    const enlace = await nuevoEnlace();
    await como('anon');
    await enviar(enlace);
    await expect(db.query('select * from public.camioneros')).rejects.toThrow(/permission denied/);
    await como('authenticated');
    const [r] = (await db.query('select * from public.camioneros')).rows;
    expect(r).toMatchObject({ contenedor: 'ABCU1234567', patente_camion: 'ABCD11', origen: 'chofer' });
  });

  it('exige enlace vigente, autorización y la web correcta', async () => {
    const enlace = await nuevoEnlace();
    await como('anon');
    expect(await enviar('inventado')).toBe('ENLACE');
    await expect(enviar(enlace, CHOFER, false)).rejects.toThrow('CONSENTIMIENTO');
    await como('anon', { origen: 'https://malo.example' });
    await expect(enviar(enlace)).rejects.toThrow('ORIGEN');
    await como('authenticated');
    await db.query('select public.anular_enlaces_chofer()');
    await como('anon');
    expect(await enviar(enlace)).toBe('ENLACE');
  });

  it.each([
    ['RUT falso', 1, '12.345.678-9', /rut_valido/],
    ['código en el nombre', 0, '<script>x</script>', /nombre_valido/],
    ['fórmula de Excel', 7, '=HYPERLINK(1)', /empresa_valida/],
    ['contenedor vacío', 6, '--', /contenedor_valido/],
    ['teléfono con letras', 2, 'llamame', /telefono_valido/],
  ])('rechaza %s', async (_, i, valor, error) => {
    const enlace = await nuevoEnlace();
    await como('anon');
    await expect(enviar(enlace, CHOFER.map((v, j) => (j === i ? valor : v)))).rejects.toThrow(error);
  });

  it('limita los envíos por IP', async () => {
    const enlace = await nuevoEnlace();
    await como('anon');
    const otro = (n) => CHOFER.map((v, j) => (j === 6 ? n : v));
    for (let i = 0; i < 10; i += 1) expect(await enviar(enlace, otro(`ABCU12345${i}${i}`))).toBeNull();
    expect(await enviar(enlace, otro('QQQU1111111'))).toBe('LIMITE');
    await como('anon', { ip: '200.9.9.9' });
    expect(await enviar(enlace, otro('ZZZU7654321'))).toBeNull();
  });

  it('falsificar x-forwarded-for no evita el límite, y los intentos con enlace falso cuentan', async () => {
    await como('anon');
    for (let i = 0; i < 10; i += 1) {
      await db.query("select set_config('request.headers', $1, false)",
        [JSON.stringify({ origin: WEB, 'x-forwarded-for': `9.9.9.${i}, 200.5.5.5` })]);
      expect(await enviar('falso')).toBe('ENLACE');
    }
    expect(await enviar('falso')).toBe('LIMITE');
  });

  it('anota la actividad sospechosa, una vez por hora y tipo, y nadie de la web puede leerla', async () => {
    await como('anon');
    for (let i = 0; i < 12; i += 1) await enviar('falso');
    const verAlertas = async () => (await db.query('select tipo, ip from privado.alertas order by id')).rows;
    await db.exec('reset role');
    expect(await verAlertas()).toEqual([{ tipo: 'ENLACE_FALSO', ip: '200.1.1.1/32' }, { tipo: 'LIMITE_IP', ip: '200.1.1.1/32' }]);
    for (const rol of ['anon', 'authenticated']) {
      await como(rol);
      await expect(db.query('select * from privado.alertas')).rejects.toThrow();
      await expect(db.query("select privado.alertar('X', '1.1.1.1')")).rejects.toThrow();
    }
  });

  it('IPv6 de una misma red /64 cuenta como una sola', async () => {
    const enlace = await nuevoEnlace();
    for (let i = 0; i < 10; i += 1) {
      await como('anon', { ip: `2800:1:2:3:${i}::1` });
      await enviar('falso');
    }
    expect(await enviar(enlace)).toBe('LIMITE');
  });

  it('un enlace no puede pisar un contenedor ya registrado', async () => {
    const enlace = await nuevoEnlace();
    await como('anon');
    expect(await enviar(enlace)).toBeNull();
    expect(await enviar(enlace, CHOFER.map((v, j) => (j === 3 ? 'ZZZZ99' : v)))).toBe('YA_REGISTRADO');
    await como('authenticated');
    expect((await db.query('select patente_camion from public.camioneros')).rows).toEqual([{ patente_camion: 'ABCD11' }]);
  });
});

describe('sesión que vence por inactividad', () => {
  const latir = async () => (await db.query('select public.latir() as r')).rows[0].r;
  const hace = (min) => db.exec(`reset role; update privado.actividad set ultima = now() - interval '${min} minutes'`);

  it('una sesión recién iniciada empieza a latir y queda autorizada', async () => {
    await db.exec('delete from privado.actividad');
    await como('authenticated');
    expect((await db.query('select public.mi_acceso() as r')).rows[0].r).toBe(false); // sin latido aún
    expect(await latir()).toBe(true);
    expect((await db.query('select public.mi_acceso() as r')).rows[0].r).toBe(true);
  });

  it('con actividad reciente sigue dentro y el latido renueva el plazo', async () => {
    await hace(5 * 60);
    await como('authenticated');
    expect(await latir()).toBe(true);
    await db.exec('reset role');
    expect((await db.query("select ultima > now() - interval '1 minute' as ok from privado.actividad where sesion = $1", [SESION])).rows[0].ok).toBe(true);
  });

  it('a las 6 horas sin latir pierde el acceso a los datos y no puede reactivarse con el mismo token', async () => {
    await como('authenticated');
    await guardar();
    await hace(6 * 60 + 1);
    await como('authenticated');
    expect(await contar('public.guias')).toBe(0); // RLS: ya no ve nada
    expect(await latir()).toBe(false);
    await expect(guardar()).rejects.toThrow();
    await db.exec('reset role');
    expect((await db.query('select count(*)::int as n from auth.sessions where id = $1', [SESION])).rows[0].n).toBe(0); // sesión eliminada
    await como('authenticated');
    expect(await latir()).toBe(false); // el token viejo no revive
    await db.exec('reset role');
    expect((await db.query("select count(*)::int as n from privado.bitacora where accion = 'SESION_INACTIVA'")).rows[0].n).toBe(1);
  });

  it('una sesión vieja sin registro de actividad no se puede activar', async () => {
    await db.exec(`delete from privado.actividad; update auth.sessions set created_at = now() - interval '2 hours'`);
    await como('authenticated');
    expect(await latir()).toBe(false);
  });

  it('la base acepta la marca de guía impresa (una fecha) y rechaza texto raro en ese campo', async () => {
    await como('authenticated');
    await guardar();
    const marcar = (v) => db.query('update public.guias set datos = jsonb_set(datos, \'{impresa}\', to_jsonb($1::text)) where id = $2', [v, GUIA]);
    await marcar('2026-12-12T17:30:00.000Z');
    await expect(marcar('<img src=x onerror=alert(1)>')).rejects.toThrow();
  });

  it('quien no está en la lista no puede latir', async () => {
    await como('authenticated', { sub: EXTRANO, sesion: SESION_EXTRANO });
    expect(await latir()).toBe(false);
  });
});

describe('embalajes enseñados', () => {
  it('los ve y cambia solo el personal autorizado, y valida el formato', async () => {
    await como('authenticated');
    await db.query("insert into public.embalajes_material (codigo, embalaje) values ('12150', '12x18')");
    await expect(db.query("insert into public.embalajes_material (codigo, embalaje) values ('abc', '12x18')"))
      .rejects.toThrow(/check/);
    await expect(db.query("insert into public.embalajes_material (codigo, embalaje) values ('12170', '<b>')"))
      .rejects.toThrow(/check/);
    await como('authenticated', { aal: 'aal1' });
    expect(await contar('public.embalajes_material')).toBe(0);
    await como('anon');
    await expect(db.query('select * from public.embalajes_material')).rejects.toThrow(/permission denied/);
  });
});

describe('guías', () => {
  beforeEach(() => como('authenticated'));

  it('rechaza código en cualquier campo, id cambiado y texto engañoso', async () => {
    const malo = (extra) => db.query('insert into public.guias (id, datos) values ($1, $2)',
      [GUIA, { id: GUIA, filas: [], ...extra }]);
    await expect(malo({ despacho: { chofer: '<script>x</script>' } })).rejects.toThrow(/guia_valida/);
    await expect(malo({ responsable: '=CMD|calc' })).rejects.toThrow(/guia_valida/);
    await expect(malo({ responsable: 'a\u202Eb' })).rejects.toThrow(/guia_valida/);
    await expect(db.query('insert into public.guias (id, datos) values ($1, $2)',
      [GUIA, { id: 'otro', filas: [] }])).rejects.toThrow(/guia_mismo_id/);
    await malo({ responsable: "Ana O'Higgins", filas: [{ temperatura: '-0,5' }] });
  });

  it('rechaza temperaturas fuera de rango', async () => {
    await expect(guardar('0,8')).rejects.toThrow(/guia_valida/);
    await expect(guardar('abc')).rejects.toThrow(/guia_valida/);
  });

  it('detecta cambios simultáneos y solo renueva el plazo al guardar', async () => {
    await guardar();
    const antes = (await db.query('select vence, guardada from public.guias')).rows[0];
    const cambiar = (version) => db.query(
      'update public.guias set datos = datos where id = $1 and version = $2 returning version, vence, guardada', [GUIA, version]);
    const [primero] = (await cambiar(1)).rows;
    expect(primero.version).toBe(2);
    expect(primero.guardada).toEqual(antes.guardada);
    expect((await cambiar(1)).rows).toHaveLength(0);
  });

  it('oculta las vencidas y las borra', async () => {
    await guardar();
    await db.exec(`reset role; alter table public.guias disable trigger antes;
      update public.guias set vence = now() - interval '1 minute';
      alter table public.guias enable trigger antes;`);
    await como('authenticated');
    expect(await contar('public.guias')).toBe(0);
    await db.query("insert into public.camioneros (nombre, contenedor) values ('Abc Def', 'ABCU1234567')");
    await db.exec('reset role');
    expect(await contar('public.guias')).toBe(0);
  });

  it('anota quién hizo los cambios', async () => {
    await guardar();
    await db.exec('reset role');
    const { rows } = await db.query("select usuario, accion from privado.bitacora where tabla = 'guias' order by id desc limit 1");
    expect(rows[0]).toEqual({ usuario: JEFA, accion: 'INSERT' });
  });
});
