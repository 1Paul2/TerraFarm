// Fechas y unidades que se muestran en pantalla (website/src/utilidades.ts).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { es } from '../src/idiomas/es';
import { fecha, hoy, porUnidad, sumarDias } from '../src/utilidades';

afterEach(() => vi.useRealTimers());

describe('fechas', () => {
  it('se muestran como día-mes-año; sin dato, una raya', () => {
    expect(fecha('2026-11-13')).toBe('13-11-2026');
    expect(fecha(null)).toBe('—');
  });
  it('sumarDias cruza de mes, de año y respeta los bisiestos', () => {
    expect(sumarDias('2026-12-30', 5)).toBe('2027-01-04');
    expect(sumarDias('2028-02-28', 1)).toBe('2028-02-29');
  });
  it('de noche en Costa Rica, hoy sigue siendo hoy', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T03:00:00Z')); // 9 de diciembre, 9 p. m. en Costa Rica
    expect(hoy()).toBe('2026-12-09');
  });
});

describe('porUnidad', () => {
  it('escribe completa la unidad de venta', () => {
    expect(porUnidad(es, 'saco 45 kg')).toContain('45');
    expect(porUnidad(es, 'saco 45 kg')).toMatch(/saco de 45/);
  });
});
