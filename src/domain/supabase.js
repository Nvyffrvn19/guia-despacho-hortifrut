import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const clave = import.meta.env.VITE_SUPABASE_ANON_KEY; // clave pública: sin sesión no da acceso a nada

export const configurado = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url ?? '') && Boolean(clave);

// La sesión vive en sessionStorage: al cerrar la pestaña se cierra, y no queda en el computador.
export const supabase = configurado
  ? createClient(url, clave, {
    auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  })
  : null;
