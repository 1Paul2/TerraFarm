// Tiempo > Alertas: el pronóstico del IMN va aparte y solo el más nuevo; fechas en palabras (issue #56).
import { describe, expect, it } from 'vitest';
import { soloUltimoPronostico } from '../src/servicios/publico';
import type { RegistroAlerta } from '../src/tipos';
import { rangoEnPalabras } from '../src/utilidades';

const alerta = (id: string, pronostico?: RegistroAlerta['pronostico']): RegistroAlerta => ({
  objectID: id, fuente: 'IMN', tipo: 'Pronóstico', nivel: 'verde', titulo: id, descripcion: '',
  codigos_distrito: [], inicio: '2026-12-07', fin: '2026-12-13', ...(pronostico ? { pronostico } : {}),
});

describe('pronóstico subestacional del IMN', () => {
  it('cuando hay uno nuevo, el anterior deja de mostrarse y las alertas verdaderas se quedan', () => {
    const viejo = 'subestacional-2026-11-16_2026-12-13';
    const nuevo = 'subestacional-2026-11-30_2026-12-27';
    const lista = [
      alerta('viejo', { periodo: viejo, semana: null }),
      alerta('viejo-4', { periodo: viejo, semana: 4 }),
      alerta('nuevo', { periodo: nuevo, semana: null }),
      alerta('nuevo-2', { periodo: nuevo, semana: 2 }),
      alerta('sequia'),
    ];
    expect(soloUltimoPronostico(lista).map((a) => a.objectID)).toEqual(['nuevo', 'nuevo-2', 'sequia']);
  });
  it('sin pronósticos, la lista no cambia', () => {
    expect(soloUltimoPronostico([alerta('a'), alerta('b')]).map((a) => a.objectID)).toEqual(['a', 'b']);
  });
});

describe('fechas en palabras', () => {
  it('en español', () => {
    expect(rangoEnPalabras('2026-12-07', '2026-12-13', 'es-CR')).toBe('del 7 al 13 de diciembre');
    expect(rangoEnPalabras('2026-11-30T00:00:00-06:00', '2026-12-06T23:59:59-06:00', 'es-CR')).toBe('del 30 de noviembre al 6 de diciembre');
    expect(rangoEnPalabras('2026-12-28', '2027-01-03', 'es-CR')).toBe('del 28 de diciembre de 2026 al 3 de enero de 2027');
  });
  it('en inglés', () => {
    expect(rangoEnPalabras('2026-12-07', '2026-12-13', 'en-US')).toMatch(/^December 7\s*–\s*13$/);
  });
});
