import { defineConfig } from 'vitest/config';

// Pruebas de la lógica de la web, sin navegador ni red: corren en modo demo (sin las llaves del .env).
export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    env: { TZ: 'America/Costa_Rica', VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
  },
});
