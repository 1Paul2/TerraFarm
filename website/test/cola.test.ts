// Reportes de plaga guardados en el teléfono: pendientes y rechazados se pueden ver, corregir, reenviar y borrar (#53).
import { beforeEach, describe, expect, it, vi } from 'vitest';

const reportarPlaga = vi.fn();
vi.mock('../src/servicios/supabase', () => ({ datos: { reportarPlaga: (r: unknown) => reportarPlaga(r) } }));

import { ErrorApp } from '../src/errores';
import { cola, type Reporte } from '../src/offline/cola';
import { guardar, leer } from '../src/servicios/almacen';

const reporte: Reporte = {
  siembra_id: null, codigo_distrito: 'CR30101', tipo: 'hongo', plaga_id: 'tizon-tardio',
  sintomas: 'Manchas', gravedad: 'leve', con_foto: false, fecha: '2026-12-30',
};
const rechazo = () => new ErrorApp('tope_reportes');

beforeEach(() => {
  (globalThis as { window?: EventTarget }).window = new EventTarget();
  Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true });
  guardar('tf-cola-reportes', []);
  guardar('tf-cola-rechazados', []);
  reportarPlaga.mockReset();
});

/** Manda la cola hasta que el reporte pasa a los rechazados (5 rechazos del servidor). */
async function rechazarCinco() {
  reportarPlaga.mockRejectedValue(rechazo());
  for (let i = 0; i < 5; i++) await cola.enviar('u1');
}

describe('cola de reportes', () => {
  it('cada reporte guardado tiene un id y se puede buscar y borrar', () => {
    cola.agregar(reporte, 'u1');
    const [r] = cola.pendientes('u1');
    expect(r.id).toBeTruthy();
    expect(cola.buscar(r.id, 'u1')?.sintomas).toBe('Manchas');
    expect(cola.buscar(r.id, 'otra')).toBeUndefined();
    cola.quitar(r.id);
    expect(cola.pendientes('u1')).toEqual([]);
  });

  it('los reportes de antes, sin id, reciben uno', () => {
    guardar('tf-cola-rechazados', [{ ...reporte, dueno: 'u1' }]);
    const [r] = cola.rechazados('u1');
    expect(r.id).toBeTruthy();
    expect(cola.rechazados('u1')[0].id).toBe(r.id);
  });

  it('tras 5 rechazos el reporte pasa a los rechazados con el motivo, y no viaja nada del teléfono a la base', async () => {
    cola.agregar(reporte, 'u1');
    await rechazarCinco();
    expect(cola.pendientes('u1')).toEqual([]);
    expect(cola.rechazados('u1')[0].motivo).toBe('tope_reportes');
    expect(reportarPlaga.mock.calls[0][0]).toEqual(reporte);
  });

  it('volver a enviar: si pasa, sale de la lista', async () => {
    cola.agregar(reporte, 'u1');
    await rechazarCinco();
    const id = cola.rechazados('u1')[0].id;
    reportarPlaga.mockResolvedValue({});
    expect(await cola.reenviar(id, 'u1')).toBe('enviado');
    expect(cola.rechazados('u1')).toEqual([]);
  });

  it('volver a enviar sin señal: pasa a los pendientes para enviarse solo', async () => {
    cola.agregar(reporte, 'u1');
    await rechazarCinco();
    const id = cola.rechazados('u1')[0].id;
    reportarPlaga.mockRejectedValue(new ErrorApp('sin_conexion'));
    expect(await cola.reenviar(id, 'u1')).toBe('en_cola');
    expect(cola.rechazados('u1')).toEqual([]);
    expect(cola.pendientes('u1')[0]).toMatchObject({ id, fallos: 0 });
  });

  it('volver a enviar y el servidor lo rechaza otra vez: queda con el motivo nuevo', async () => {
    cola.agregar(reporte, 'u1');
    await rechazarCinco();
    const id = cola.rechazados('u1')[0].id;
    reportarPlaga.mockRejectedValue(new ErrorApp('permiso'));
    expect(await cola.reenviar(id, 'u1')).toBe('permiso');
    expect(leer<{ motivo: string }[]>('tf-cola-rechazados', [])[0].motivo).toBe('permiso');
  });
});
