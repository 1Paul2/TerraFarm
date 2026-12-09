// Pruebas sin red de los reintentos ante caidas pasajeras de un servidor (comun/http.ts).
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { fetchConReintentos } from '../src/comun/http.ts'

const fetchReal = globalThis.fetch
afterEach(() => { globalThis.fetch = fetchReal })
/** Simula un servidor que contesta estos estados, uno por consulta. */
const servidor = (estados: number[]) => {
  let n = 0
  globalThis.fetch = (async () => new Response('x', { status: estados[n++] })) as typeof fetch
  return () => n
}

test('reintentos: una caída pasajera no cancela la descarga', async () => {
  const consultas = servidor([502, 503, 200])
  assert.equal((await fetchConReintentos('https://ejemplo.test', () => ({}), 4, 1)).status, 200)
  assert.equal(consultas(), 3)
})

test('reintentos: se rinde tras el máximo y no repite errores definitivos', async () => {
  const caido = servidor([503, 503, 503])
  assert.equal((await fetchConReintentos('https://ejemplo.test', () => ({}), 3, 1)).status, 503)
  assert.equal(caido(), 3)
  const sinPermiso = servidor([401, 200])
  assert.equal((await fetchConReintentos('https://ejemplo.test', () => ({}), 3, 1)).status, 401)
  assert.equal(sinPermiso(), 1)
})
