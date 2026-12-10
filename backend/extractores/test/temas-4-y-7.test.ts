// Pruebas sin red de los temas 4 (estudio hídrico) y 7 (temperatura).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AguaZona, ClimaDiario } from '@terraformes/compartido'
import { corregirTemperatura, filasDistrito, PARAMETROS } from '../src/clima/power.ts'
import { celda, claveCelda, type SerieCelda } from '../src/comun/power.ts'
import { agregarClima, balance, inicioPeriodoCompleto, lunesDe } from '../src/agua/agregar.ts'

// ---------- Tema 7 ----------

test('corrección por altitud: 1000 m más alto que la celda → 6.5 °C menos', () => {
  assert.equal(corregirTemperatura(20, 1500, 500), 13.5)
  assert.equal(corregirTemperatura(20, 100, 600), 23.25)
  assert.equal(corregirTemperatura(null, 1500, 500), null)
  assert.equal(corregirTemperatura(20, null, 500), null) // sin altitud real no se guarda sin corregir
})

test('celdas de POWER: puntos cercanos comparten celda (una sola consulta)', () => {
  assert.equal(claveCelda(celda(9.93, -84.07)), claveCelda(celda(9.95, -84.1)))
  assert.notEqual(claveCelda(celda(9.93, -84.07)), claveCelda(celda(10.6, -85.45)))
})

const serie = (elev: number, t2m: Record<string, number>, lluvia: Record<string, number>): SerieCelda => ({
  elevacionM: elev,
  parametros: { T2M: t2m, T2M_MAX: t2m, T2M_MIN: t2m, PRECTOTCORR: lluvia, RH2M: {}, ALLSKY_SFC_SW_DWN: {}, WS2M: {} },
})

test('filas de POWER: corrige cada punto, promedia, -999 → null y omite días sin dato', () => {
  const series = new Map([['A', serie(1000, { '20261101': 20, '20261102': -999, '20261103': -999 }, { '20261101': 5, '20261102': 7, '20261103': -999 })]])
  const filas = filasDistrito('CR30110', [{ celda: 'A', altitudM: 2000 }, { celda: 'A', altitudM: 1000 }], series)
  assert.equal(filas.length, 2) // el 3 de noviembre no tiene ningún dato → no se guarda
  assert.equal(filas[0].temp_media_c, 16.75) // (13.5 + 20) / 2
  assert.equal(filas[0].lluvia_mm, 5)
  assert.equal(filas[1].temp_media_c, null) // -999 → null, nunca 0
  assert.equal(filas[1].lluvia_mm, 7)
  for (const f of filas) {
    assert.equal(f.fuente, 'nasa-power')
    assert.equal(f.temp_corregida_altitud, true)
    assert.equal(f.evapotranspiracion_ref_mm, null)
    assert.ok(ClimaDiario.safeParse(f).success)
  }
  assert.equal(Object.keys(PARAMETROS).length, 7)
})

// ---------- Tema 4 ----------

test('semanas de lunes a domingo, también en cambio de año', () => {
  assert.equal(lunesDe('2026-11-14'), '2026-11-09') // sábado → lunes 9
  assert.equal(lunesDe('2026-11-09'), '2026-11-09')
  assert.equal(lunesDe('2026-01-01'), '2025-12-29') // jueves 1 de enero
})

test('solo periodos enteros: el borde inicial de la ventana no se guarda a medias', () => {
  assert.equal(inicioPeriodoCompleto('2026-09-19', 'mes'), '2026-10-01')
  assert.equal(inicioPeriodoCompleto('2026-10-01', 'mes'), '2026-10-01')
  assert.equal(inicioPeriodoCompleto('2026-12-15', 'mes'), '2027-01-01')
  assert.equal(inicioPeriodoCompleto('2026-09-19', 'semana'), '2026-09-21') // sábado → lunes siguiente
  assert.equal(inicioPeriodoCompleto('2026-09-21', 'semana'), '2026-09-21')
})

test('balance: lluvia menos ET0; si falta una de las dos → null', () => {
  assert.equal(balance(100, 80), 20)
  assert.equal(balance(null, 80), null)
  assert.equal(balance(100, null), null)
})

test('agregar clima_diario por semana y mes', () => {
  const dia = (fecha: string, lluvia: number | null, et0: number | null) => ({ codigo_distrito: 'CR10101', fecha, lluvia_mm: lluvia, evapotranspiracion_ref_mm: et0 })
  const dias = [dia('2026-11-09', 10, 3), dia('2026-11-10', null, 3), dia('2026-11-11', 5, null), dia('2026-11-16', 2, 4)]
  const semanas = agregarClima(dias, 'semana', 'open-meteo')
  const s1 = semanas.find((s) => s.periodo === '2026-11-09')!
  assert.equal(s1.lluvia_mm, 15)
  assert.equal(s1.evapotranspiracion_ref_mm, 6)
  assert.equal(s1.balance_mm, 9) // 15 − 6
  const s2 = semanas.find((s) => s.periodo === '2026-11-16')!
  assert.equal(s2.balance_mm, -2) // 2 − 4
  const [mes] = agregarClima(dias, 'mes', 'open-meteo')
  assert.equal(mes.periodo, '2026-11-01')
  assert.equal(mes.lluvia_mm, 17)
  assert.ok(AguaZona.array().safeParse([...semanas, mes]).success)
})
