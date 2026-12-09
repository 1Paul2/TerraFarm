# Backend

Lo que trabaja detrás de la página: los programas que traen los datos y la base donde se guardan.

| Carpeta | Qué contiene |
|---|---|
| [`extractores/`](extractores/README.md) | Programas que traen datos de la NASA, el IMN, PIMA-CENADA y otras fuentes, los revisan y los guardan |
| `supabase/migrations/` | La estructura de la base y las reglas de quién ve cada dato, en orden |
| `supabase/aplicar-migraciones.sh` | Aplica las migraciones que falten |
| `supabase/demo/` | Carga las cuentas y fincas de demostración |

No hay un servidor encendido: los extractores corren por horario en GitHub Actions (`.github/workflows/diario.yml` y
`semanal.yml`) y la base está en Supabase.

```bash
npm run extraer -- clima --simulacion   # prueba un extractor sin guardar nada
npm run test:extractores                # pruebas, sin red
```

Las llaves privadas van en el `.env` de la raíz o en los secretos de GitHub, nunca en el código ni en `website/`.

Más detalle: [fuentes de datos](../docs/fuentes.md) · [modelo de la base](../docs/modelo-supabase.md) ·
[migraciones](../docs/migraciones.md)
