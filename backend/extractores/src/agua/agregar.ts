// Tema 4 · Sumas y promedios por semana y por mes (funciones puras, sin red ni base).
//   semana = lunes a domingo; `periodo` = fecha del lunes.
//   mes    = `periodo` = día 1 del mes.
import type { AguaZona } from '@terraformes/compartido'

export type TipoPeriodo = 'semana' | 'mes'

/** Lunes (AAAA-MM-DD) de la semana de una fecha. */
export function lunesDe(fecha: string): string {
  const d = new Date(`${fecha}T12:00:00Z`)
  const dia = (d.getUTCDay() + 6) % 7 // lunes = 0 … domingo = 6
  d.setUTCDate(d.getUTCDate() - dia)
  return d.toISOString().slice(0, 10)
}

export const primerDiaMes = (fecha: string) => `${fecha.slice(0, 7)}-01`
export const periodoDe = (fecha: string, tipo: TipoPeriodo) => (tipo === 'semana' ? lunesDe(fecha) : primerDiaMes(fecha))

/**
 * Primer periodo que cabe ENTERO a partir de `desde`: si `desde` no es lunes (semana) o día 1 (mes),
 * el periodo siguiente. Sirve para no guardar sumas parciales del borde de la ventana leída, que
 * pisarían con el upsert un valor completo ya guardado.
 */
export function inicioPeriodoCompleto(desde: string, tipo: TipoPeriodo): string {
  const inicio = periodoDe(desde, tipo)
  if (inicio === desde) return desde
  const d = new Date(`${inicio}T12:00:00Z`)
  if (tipo === 'semana') d.setUTCDate(d.getUTCDate() + 7)
  else d.setUTCMonth(d.getUTCMonth() + 1)
  return d.toISOString().slice(0, 10)
}

const redondear = (x: number | null, dec = 2) => (x === null ? null : Math.round(x * 10 ** dec) / 10 ** dec)
const sumar = (xs: Array<number | null | undefined>) => {
  const v = xs.filter((x): x is number => typeof x === 'number' && Number.isFinite(x))
  return v.length ? v.reduce((a, b) => a + b, 0) : null
}

// Correccion - Poll: el balance preferia la ET real de ECOSTRESS, que no se actualizaba; ahora siempre usa la ET0.
/** Balance: lluvia − ET0. Si falta alguna de las dos → null. */
export function balance(lluvia: number | null, et0: number | null): number | null {
  return lluvia === null || et0 === null ? null : redondear(lluvia - et0)
}

export interface DiaClima { codigo_distrito: string; fecha: string; lluvia_mm: number | null; evapotranspiracion_ref_mm: number | null }

/** Suma lluvia y ET0 diarias por distrito y periodo → filas de agua_zona. */
export function agregarClima(dias: DiaClima[], tipo: TipoPeriodo, fuente: string): AguaZona[] {
  const grupos = new Map<string, DiaClima[]>()
  for (const d of dias) {
    const k = `${d.codigo_distrito}|${periodoDe(d.fecha, tipo)}`
    const g = grupos.get(k)
    if (g) g.push(d)
    else grupos.set(k, [d])
  }
  return [...grupos].map(([k, g]) => {
    const [codigo_distrito, periodo] = k.split('|')
    const lluvia = redondear(sumar(g.map((d) => d.lluvia_mm)), 1)
    const et0 = redondear(sumar(g.map((d) => d.evapotranspiracion_ref_mm)), 1)
    return {
      codigo_distrito, periodo, tipo_periodo: tipo, fuente,
      lluvia_mm: lluvia,
      evapotranspiracion_ref_mm: et0,
      evapotranspiracion_real_mm: null,
      balance_mm: balance(lluvia, et0),
      estres_hidrico_esi: null,
    }
  })
}
