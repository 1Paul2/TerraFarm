// Rotación: qué cultivo sembrar después (website/src/logica/recomendacion.ts).
import { describe, expect, it } from 'vitest';
import { APTITUD } from '../src/datos-ejemplo/publicos';
import { recomendarSiguiente } from '../src/logica/recomendacion';
import type { RegistroAptitud } from '../src/tipos';

/** Un registro de aptitud con el cultivo, el puntaje y el nivel que interesan; lo demás, de los datos de ejemplo. */
const aptitud = (cultivo_id: string, puntaje: number, nivel: RegistroAptitud['nivel'] = 'bueno'): RegistroAptitud => ({
  ...APTITUD[0], objectID: cultivo_id, cultivo_id, puntaje, nivel,
});
const ids = (r: ReturnType<typeof recomendarSiguiente>) => r.sugerencias.map((s) => s.a.cultivo_id);

describe('recomendarSiguiente', () => {
  it('sin cultivo anterior ni plaga, ordena por puntaje', () => {
    expect(ids(recomendarSiguiente([aptitud('maiz', 60), aptitud('frijol', 80)]))).toEqual(['frijol', 'maiz']);
  });

  it('no repite la familia: después de papa evita tomate y explica por qué', () => {
    const r = recomendarSiguiente([aptitud('tomate', 95), aptitud('frijol', 60)], { anterior: 'papa' });
    expect(ids(r)).toEqual(['frijol']);
    expect(r.evitados).toEqual([{ cultivo: 'tomate', motivo: { tipo: 'familia', cultivo: 'papa' } }]);
  });

  it('un cultivo recomendado para rotar sube 10 puntos, sin pasar de 100', () => {
    const r = recomendarSiguiente([aptitud('frijol', 95)], { anterior: 'papa' });
    expect(r.sugerencias[0].a.puntaje).toBe(100);
    expect(r.sugerencias[0].razones).toContainEqual({ tipo: 'rotacion', cultivo: 'papa' });
  });

  it('nunca sugiere cultivos descartados o no recomendados', () => {
    expect(ids(recomendarSiguiente([aptitud('maiz', 90, 'descartado'), aptitud('frijol', 85, 'no_recomendado')]))).toEqual([]);
  });

  it('sugiere cuatro como máximo', () => {
    const muchos = ['frijol', 'maiz', 'papa', 'cebolla', 'yuca', 'repollo'].map((c, i) => aptitud(c, 50 + i));
    expect(recomendarSiguiente(muchos).sugerencias).toHaveLength(4);
  });
});
