# API

El contrato de datos de TerraFarm: qué campos tiene cada tabla y qué valores acepta. Está escrito con Zod en
[`src/esquemas/datos.ts`](src/esquemas/datos.ts). Los extractores lo usan para revisar cada dato antes de guardarlo.

TerraFarm **no tiene un servidor de API propio**. Supabase genera la API a partir de las tablas de la base, y las
reglas de acceso de la base deciden qué puede leer o cambiar cada persona.

## Consultar la API

Los datos públicos se leen con la llave pública (`VITE_SUPABASE_ANON_KEY`). Por ejemplo, los tres cultivos con mejor
puntaje en el distrito Oriental de Cartago:

```bash
curl "$VITE_SUPABASE_URL/rest/v1/aptitud?select=cultivo_id,puntaje,nivel&codigo_distrito=eq.CR30101&order=puntaje.desc&limit=3" \
  -H "apikey: $VITE_SUPABASE_ANON_KEY"
```

Las tablas disponibles están en [docs/modelo-supabase.md](../docs/modelo-supabase.md).

## Cambiar un campo

1. Crear una migración nueva en `backend/supabase/migrations/` (ver [docs/migraciones.md](../docs/migraciones.md)).
2. Actualizar el esquema en `src/esquemas/datos.ts`.
3. Ajustar el extractor que llena la tabla y la parte de `website/` que la muestra.
4. Correr `npm run test:extractores` y `npm run test:web`.
