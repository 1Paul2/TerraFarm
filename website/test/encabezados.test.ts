// Encabezados de seguridad de Vercel (vercel.json, issue #38).
// El código en línea de website/index.html (tema antes de pintar) está permitido por su huella sha256: si alguien
// cambia ese código sin actualizar la huella en vercel.json, el navegador lo bloquearía. Esta prueba lo avisa.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Correccion - Poll: en Windows git entrega index.html con saltos de linea CRLF y la huella no coincidia, aunque la
// pagina publicada (que se arma en Linux, con LF) estaba bien. Ahora se calcula siempre con LF, como en Vercel.
const leer = (ruta: string) => readFileSync(fileURLToPath(new URL(ruta, import.meta.url)), 'utf8').replace(/\r\n/g, '\n');
const vercel = JSON.parse(leer('../../vercel.json')) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
const todos = vercel.headers.find((h) => h.source === '/(.*)')!.headers;
const valor = (clave: string) => todos.find((h) => h.key === clave)?.value ?? '';
const csp = valor('Content-Security-Policy') || valor('Content-Security-Policy-Report-Only');

describe('encabezados de seguridad', () => {
  it('cada código en línea de index.html tiene su huella en la política', () => {
    const html = leer('../index.html');
    const enLinea = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    expect(enLinea.length).toBeGreaterThan(0);
    for (const codigo of enLinea) {
      const huella = createHash('sha256').update(codigo).digest('base64');
      expect(csp).toContain(`'sha256-${huella}'`);
    }
  });
  it('no deja mostrar la página dentro de otra y permite lo que la app usa', () => {
    expect(csp).toContain("frame-ancestors 'none'");
    for (const sitio of ['https://*.supabase.co', 'https://api.open-meteo.com', 'https://gibs.earthdata.nasa.gov', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com']) {
      expect(csp).toContain(sitio);
    }
    expect(valor('X-Content-Type-Options')).toBe('nosniff');
    expect(valor('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(valor('Permissions-Policy')).toContain('geolocation=(self)');
  });
});
