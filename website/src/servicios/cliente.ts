// Cliente de Supabase para la web. Usa SOLO llaves públicas (VITE_*): la llave anon está protegida
// por las reglas RLS de la base (cada usuario ve solo lo suyo; los datos extraídos son de lectura pública).
// Sin estas variables (por ejemplo, una copia local sin .env), la web funciona en modo demo con datos de ejemplo.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { errorServidor } from '../errores';
import { borrar, guardar, leer } from './almacen';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const llave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/**
 * Dirección pública de la página (GitHub Pages). Los correos de Supabase (confirmar la cuenta) llevan aquí: no a la
 * dirección desde donde se creó la cuenta, que en la app de Android o en una computadora de pruebas no se abre.
 */
// Correccion - Poll: apuntaba a la página del repositorio anterior, y ahí terminaban los correos de confirmar la cuenta.
export const SITIO_PUBLICO = (import.meta.env.VITE_SITIO_URL as string | undefined) || 'https://1paul2.github.io/TerraFarm/';

/** true = base real de Supabase; false = datos de ejemplo guardados en el navegador. */
export const modoReal = Boolean(url && llave);
const CLAVE_DEMO_AISLADO = 'tf-demo-aislado';

export const modoDemoAislado = () => leer(CLAVE_DEMO_AISLADO, false);
export const activarDemoAislado = () => guardar(CLAVE_DEMO_AISLADO, true);
export const desactivarDemoAislado = () => borrar(CLAVE_DEMO_AISLADO);
export const modoRealActual = () => modoReal && !modoDemoAislado();

/** Tiempo máximo de una consulta a la base: con mala señal, después de esto se usa la copia guardada. */
export const TIEMPO_MAXIMO_MS = 8000;

/**
 * fetch con tiempo máximo para las consultas a las tablas (/rest/v1/). Sin esto, si la base recibe la consulta
 * pero no contesta, la pantalla se queda en "Cargando…" sin fin. Las fotos y la cuenta usan su propio tiempo.
 */
const fetchConTiempo: typeof fetch = (entrada, opciones) => {
  const direccion = typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
  if (!direccion.includes('/rest/v1/') || typeof AbortSignal.timeout !== 'function') return fetch(entrada, opciones);
  const limite = AbortSignal.timeout(TIEMPO_MAXIMO_MS);
  const propia = opciones?.signal;
  const signal = propia && typeof AbortSignal.any === 'function' ? AbortSignal.any([propia, limite]) : propia ?? limite;
  return fetch(entrada, { ...opciones, signal });
};

export const supa: SupabaseClient | null = modoReal
  ? createClient(url!, llave!, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'tf-auth' },
    global: { fetch: fetchConTiempo },
  })
  : null;

/** Devuelve los datos o lanza un error con código (sin conexión, sin permiso o del servidor). */
// Correccion - Poll: el error llevaba el mensaje crudo del servidor ("Leer fincas: TypeError: Failed to fetch") y
// llegaba asi a la pantalla; ahora el detalle va a la consola y la pantalla recibe un codigo que traduce.
export function datosDe<T>(r: { data: T | null; error: { message: string } | null }, que: string): T {
  if (r.error) throw errorServidor(que, r.error);
  return r.data as T;
}
