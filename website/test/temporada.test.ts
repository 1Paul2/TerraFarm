// Cuándo se siembra cada cultivo (website/src/logica/temporada.ts).
import { describe, expect, it } from 'vitest';
import { proximaSiembra, separarPorTemporada } from '../src/logica/temporada';

const diciembre = new Date(2026, 11, 9);

describe('proximaSiembra', () => {
  it('cuenta los meses que faltan aunque se cruce de año', () => {
    expect(proximaSiembra([2, 9], diciembre)).toEqual({ mes: 2, faltan: 2 });
  });
  it('0 si se siembra este mismo mes', () => {
    expect(proximaSiembra([12], diciembre)).toEqual({ mes: 12, faltan: 0 });
  });
  it('null si no hay calendario', () => {
    expect(proximaSiembra([], diciembre)).toBeNull();
  });
});

describe('separarPorTemporada', () => {
  // Un cultivo que no está en el catálogo usa el mes que trae su registro.
  const c = (cultivo_id: string, mes_siembra: number, puntaje: number) => ({ cultivo_id, mes_siembra, puntaje });
  it('"ahora" es este mes y los dos siguientes, ordenado por puntaje', () => {
    const r = separarPorTemporada([c('x-dic', 12, 60), c('x-feb', 2, 90), c('x-mar', 3, 99)], diciembre);
    expect(r.ahora.map((a) => a.cultivo_id)).toEqual(['x-feb', 'x-dic']);
    expect(r.otrosMeses.map((a) => a.cultivo_id)).toEqual(['x-mar']);
  });
  it('si empatan en puntaje, va primero el que se siembra antes', () => {
    const r = separarPorTemporada([c('x-feb', 2, 80), c('x-dic', 12, 80)], diciembre);
    expect(r.ahora.map((a) => a.cultivo_id)).toEqual(['x-dic', 'x-feb']);
  });
});
