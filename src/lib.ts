import { createClient } from '@supabase/supabase-js';

console.log('SUPABASE URL:', import.meta.env.VITE_SUPABASE_URL ? 'DETECTADA' : 'NO DETECTADA');
console.log('SUPABASE KEY:', import.meta.env.VITE_SUPABASE_ANON_KEY ? 'DETECTADA' : 'NO DETECTADA');

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const configured = Boolean(url && key);

export const supabase = configured
  ? createClient(url!, key!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  : null;

export const points = [-300, -200, -100, 0, 100, 200, 300];
export const labels = ['Muy malo', 'Malo', 'Mediocre', 'Normal', 'Bueno', 'Muy bueno', 'Excelente'];

export type Player = {
  id: string;
  name: string;
  is_host: boolean;
  ready?: boolean;
};

export async function ensureSession() {
  if (!supabase) throw new Error('Falta configurar Supabase. Revisá el archivo .env.local.');

  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  if (!data.session) {
    const r = await supabase.auth.signInAnonymously();
    if (r.error) throw r.error;
  }
}

export function errorText(e: unknown) {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'message' in e && typeof (e as { message?: unknown }).message === 'string') {
    return (e as { message: string }).message;
  }
  return typeof e === 'string' ? e : 'Ocurrió un error inesperado.';
}
