// Mensajes de los rechazos de la base: los topes por cuenta (issue #40, migracion 022) se explican en pantalla.
import { describe, expect, it } from 'vitest';
import { clasificar } from '../src/errores';
import { en } from '../src/idiomas/en';
import { es } from '../src/idiomas/es';

describe('rechazos de la base', () => {
  it('cada tope tiene su propio aviso', () => {
    expect(clasificar('tope_fincas: la cuenta ya llegó al máximo de 50 (fincas)')).toBe('tope_fincas');
    expect(clasificar('tope_siembras: la cuenta ya llegó al máximo de 2000 (siembras)')).toBe('tope_siembras');
    expect(clasificar('tope_siembras_dia: la cuenta ya llegó al máximo de 50 (siembras_dia)')).toBe('tope_siembras_dia');
    expect(clasificar('tope_notas: la cuenta ya llegó al máximo de 100 (notas)')).toBe('tope_notas');
    expect(clasificar('tope_reportes: la cuenta ya llegó al máximo de 20 (reportes)')).toBe('tope_reportes');
  });

  it('los avisos de los topes existen en español y en inglés', () => {
    for (const c of ['tope_fincas', 'tope_siembras', 'tope_siembras_dia', 'tope_notas', 'tope_reportes'] as const) {
      expect(es.errores[c]).toBeTruthy();
      expect(en.errores[c]).toBeTruthy();
    }
  });

  it('los demás rechazos siguen igual', () => {
    expect(clasificar('finca_sin_espacio: la finca mide 1 ha')).toBe('finca_sin_espacio');
    expect(clasificar('new row violates row-level security policy')).toBe('permiso');
    expect(clasificar('algo inesperado')).toBe('servidor');
  });
});
