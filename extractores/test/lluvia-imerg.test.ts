// Pruebas sin red de la lectura de la lluvia GPM IMERG que entrega OPeNDAP.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { leerAscii } from '../src/clima/imerg.ts'

const N_LON = 37, N_LAT = 35
const lon = Array.from({ length: N_LON }, (_, i) => Math.round((-86.05 + 0.1 * i) * 100) / 100)
const lat = Array.from({ length: N_LAT }, (_, j) => Math.round((7.95 + 0.1 * j) * 100) / 100)
/** Valor distinto en cada celda, para comprobar que ninguna fila queda corrida. */
const valor = (i: number, j: number) => i + j / 100
const fila = (i: number) => lat.map((_, j) => valor(i, j)).join(', ')

const comprobar = (texto: string) => {
  const r = leerAscii(texto)
  assert.deepEqual(r.lon, lon)
  assert.deepEqual(r.lat, lat)
  assert.equal(r.valores.length, N_LON)
  for (const i of [0, 5, 36]) for (const j of [0, 34]) assert.equal(r.valores[i][j], valor(i, j))
}

test('IMERG: filas identificadas por su número (formato anterior de Hyrax)', () => {
  comprobar(['Dataset: a.nc4', `precipitation.lat, ${lat.join(', ')}`, ...lon.map((_, i) => `precipitation.precipitation[0][${i}], ${fila(i)}`)].join('\n'))
})

test('IMERG: filas identificadas por su longitud (formato actual de Hyrax)', () => {
  const f = (x: string, i: number) => `precipitation.precipitation[precipitation.time=1796083200][precipitation.lon=${x}], ${fila(i)}`
  comprobar(['Dataset: a.nc4', `precipitation.lat, ${lat.join(', ')}`, ...lon.map((x, i) => f(String(x), i))].join('\n'))
  // Con los decimales de más que deja la precisión simple, la fila sigue siendo la misma.
  comprobar(['Dataset: a.nc4', `precipitation.lat, ${lat.join(', ')}`, ...lon.map((x, i) => f(String(Math.fround(x)), i))].join('\n'))
})

test('IMERG: si la respuesta no trae la rejilla, falla y muestra lo que llegó', () => {
  assert.throws(() => leerAscii('<html><title>Mantenimiento</title></html>'), /0 de 37 filas.*Mantenimiento/)
})
