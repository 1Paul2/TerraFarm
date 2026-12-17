// Ícono del día según la probabilidad y la cantidad de lluvia (website/src/servicios/tiempo.ts, issue #55).
import { describe, expect, it } from 'vitest';
import { cieloDe, codigoDelDia } from '../src/servicios/tiempo';

const cieloDelDia = (codigo: number, prob: number | null, mm: number | null) => cieloDe(codigoDelDia(codigo, prob, mm));

describe('ícono del día', () => {
  it('con 12 % o 18 % de lluvia no muestra lluvia', () => {
    expect(cieloDelDia(61, 12, 0.2)).toBe('pocoNublado');
    expect(cieloDelDia(80, 18, 0)).toBe('pocoNublado');
    expect(cieloDelDia(95, 10, 0)).toBe('pocoNublado');
  });
  it('con 29 % tampoco: así no dice "Soleado" con ícono de lluvia', () => {
    expect(cieloDelDia(63, 29, 0.5)).toBe('pocoNublado');
  });
  it('entre 30 % y 49 % con casi nada de agua, nublado', () => {
    expect(cieloDelDia(61, 40, 0.4)).toBe('nublado');
  });
  it('entre 30 % y 49 % con 1 mm o más, sigue siendo lluvia', () => {
    expect(cieloDelDia(61, 45, 3)).toBe('lluvia');
  });
  it('con 80 % se respeta lo que dice Open-Meteo', () => {
    expect(cieloDelDia(65, 80, 20)).toBe('lluviaFuerte');
    expect(cieloDelDia(95, 80, 12)).toBe('tormenta');
  });
  it('los días sin lluvia y los que no traen probabilidad no cambian', () => {
    expect(cieloDelDia(1, 5, 0)).toBe('soleado');
    expect(cieloDelDia(3, 60, 2)).toBe('nublado');
    expect(cieloDelDia(45, 10, 0)).toBe('niebla');
    expect(cieloDelDia(61, null, null)).toBe('lluvia');
  });
});
