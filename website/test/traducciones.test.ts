// Versión en inglés: unidades de precios y temas de cursos sin palabras en español (issue #59).
import { describe, expect, it } from 'vitest';
import { en } from '../src/idiomas/en';
import { es } from '../src/idiomas/es';
import { porUnidad, traducirDato } from '../src/utilidades';

/** Palabras en español que no deberían quedar con la app en inglés. */
const ESPANOL = /\b(por|de|caja|plástica|mata|rollo|rollitos|saco|unidades|todas|capacitación|agricultura)\b/i;

describe('unidades de los precios en inglés', () => {
  it.each([
    ['caja plástica', 'per plastic crate'],
    ['mata', 'per plant'],
    ['rollo de 10 rollitos', 'per roll of 10 small rolls'],
    ['saco 45 kg', 'per sack of 45 kg'],
    ['caja 100 unidades', 'per box of 100 units'],
    ['Java', 'per java (wooden crate)'],
  ])('«%s» → «%s»', (unidad, esperado) => {
    expect(porUnidad(en, unidad)).toBe(esperado);
    expect(porUnidad(en, unidad).replace('java', '')).not.toMatch(ESPANOL);
  });
  it('en español no cambia', () => {
    expect(porUnidad(es, 'rollo de 10 rollitos')).toBe('por rollo de 10 rollitos');
    expect(porUnidad(es, 'caja plástica')).toBe('por caja plástica');
  });
});

describe('temas de los cursos en inglés', () => {
  // Áreas y tipos que escribe el extractor del INA, tal como llegan (con espacios invisibles y en mayúsculas).
  it.each(['Agric​​ultura ', 'AGRICULTURA', 'Forestal', 'Ganadería', 'Gestión de la producción agropecuaria',
    'Programa de formación', 'Capacitación', 'Curso', 'Todas'])('«%s» tiene traducción', (valor) => {
    expect(traducirDato(en, valor)).not.toMatch(ESPANOL);
    expect(traducirDato(en, valor)).not.toBe(valor.trim());
  });
  it('en español solo se limpian los espacios invisibles', () => {
    expect(traducirDato(es, 'Agric​​ultura ')).toBe('Agricultura');
  });
});
