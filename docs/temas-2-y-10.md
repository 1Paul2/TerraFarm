# Temas 2 (humedad del suelo) y 10 (compatibilidad del sector)

Extractores que llenan las tablas de `009_datos_extraidos.sql` con los esquemas de `datos.ts`.

Cada archivo exporta `TABLA`, `FUENTE` (y `COLUMNAS` si la tabla es compartida) y una función `extraer…()` que devuelve filas con la forma exacta de `datos.ts`. No escriben en Supabase: eso lo hace `ejecutarExtractor()`.

## Qué hay

| Archivo | Tabla | Qué guarda | Cada cuánto | Necesita al correr |
| --- | --- | --- | --- | --- |
| `humedad/open-meteo.ts` | `humedad_suelo` | `humedad_m3_m3` y `temp_suelo_c` en `0-7cm`, `7-28cm`, `28-100cm` (fuente `open-meteo`) | Diario, últimos 7 días | `distritos` |
| `humedad/power.ts` | `humedad_suelo` | GWETTOP/ROOT/PROF → `humedad_relativa` en `superficie`, `raiz`, `perfil` (fuente `nasa-power`) | Semanal, últimos 14 días | `distritos` |
| `cargas-unicas/soilgrids.ts` | `suelos_zona` | pH, arcilla, arena, limo, carbono, nitrógeno, CIC, densidad, textura USDA | Una vez | `distritos` |
| `cargas-unicas/ecocrop-requisitos.ts` | `requisitos_cultivo` | Temperatura, lluvia y pH (óptimo y absoluto), altitud máxima, texturas, drenaje, profundidad | Una vez | `cultivos` (tema 5) |
| `cargas-unicas/gaez.ts` | `gaez_zona` | Aptitud FAO (%), mes de siembra, duración del ciclo | Una vez | `distritos`, `cultivos` |
| `cargas-unicas/areas-protegidas.ts` | `terreno_zona` (solo `area_protegida_pct`) | % del distrito en áreas protegidas | Una vez | `distritos`, `WDPA_API_TOKEN` |
| `humedad/utilidades.ts` | — | Puntos dentro del polígono, consultas con reintento, promedios | — | — |

**Orden de carga:** tema 0 (`distritos`) → tema 5 (`cultivos`) → `soilgrids` → `ecocrop`, `gaez`, `areas-protegidas`. Si algo se corre antes, no se rompe: guarda menos filas.

La librería `xlsx` se instala desde `backend/extractores/vendor/`, no desde npm: la versión de npm está desactualizada y tiene fallas de seguridad.

`areas-protegidas` necesita `WDPA_API_TOKEN` (token gratis en <https://api.protectedplanet.net/request>).

## Reglas y supuestos (para validar con el equipo)

| Código | Regla |
| --- | --- |
| PTS-01 | Puntos por distrito = 5 + 1 por cada 25 km², máximo 20, en una rejilla regular dentro del polígono (siempre los mismos puntos: correr dos veces da lo mismo). Sin polígono: el punto del distrito. |
| POW-01 | POWER da un valor por celda de 0,5° × 0,625°. Se consulta cada celda una vez (≈ 30 en todo el país) y `n_puntos` = celdas distintas promediadas. |
| SG-01 | SoilGrids: en vez de la API REST punto por punto (5 consultas/min ≈ 8 horas), se baja el mapa del país una vez por propiedad (WCS, 7 descargas, ≈ 2 min) y se lee el valor en los puntos de PTS-01. |
| TEX-01 | Textura con el triángulo USDA (arena, limo = 100 − arcilla − arena, arcilla), nombres en español. |
| NUL-01 | Días que la fuente todavía no publica (POWER ≈ 3 días de atraso, `-999`) no se guardan; el upsert los completa en la corrida siguiente. Distrito sin dato de suelo (urbano) → valores `null` y `n_puntos = 0`. |
| ECO-01 | `texturas`, `drenaje` y `profundidad_suelo` usan el rango absoluto de EcoCrop (TEXTR, DRAR, DEPR), porque la tabla filtra lo que se puede sembrar. Unión con `cultivos`: primero `ecocrop_id`, luego el nombre científico completo (así "Zea mays ssp. saccharata" no hereda los datos de "Zea mays") y por último género + especie. |
| GZ-01 | Unión GAEZ ↔ `cultivos` por género + especie (tabla `ESPECIES_GAEZ` en `gaez.ts`). Aptitud = secano, insumos bajos, 1981–2010, índice 0–10000 → %. |
| GZ-02 | Si dos cultivos GAEZ caen en el mismo cultivo (arroz secano y arroz inundado), gana la mayor aptitud. Mes de siembra = el día de inicio más repetido entre los puntos (no se promedian días del año). |
| GZ-03 | Las capas se leen del GeoTIFF global de cada capa (enlace `download_url` del servicio) solo en la ventana de Costa Rica: `exportImage` devolvió archivos cortados. |
| WD-01 | % protegido = área de la unión de las intersecciones distrito ∩ área protegida, entre el área del distrito (las áreas traslapadas no se cuentan dos veces). Un área con geometría vacía o rota se omite y se avisa cuántas fueron, en vez de detener toda la carga. |

## Prueba en vivo con 3 distritos (14 nov 2026)

| Distrito | Open-Meteo 0–7 cm (13 nov) | POWER raíz (11 nov) | Suelo |
| --- | --- | --- | --- |
| CR10101 Carmen | 5 puntos | — | Sin dato (zona urbana), todo `null` |
| CR30110 Llano Grande | 0,477 m³/m³, 16,6 °C, 6 puntos | 0,91 | pH 5,42 · arcilla 28,1 % · franco arcillosa · carbono 80,3 g/kg |
| CR50501 Filadelfia | 10 puntos | — | pH 6,27 · arcilla 35,3 % · franco arcillosa |

GAEZ con 6 cultivos de ejemplo (papa, café, frijol, maíz, arroz, piña): 15 filas. Café: Carmen 43,6 %, Llano Grande 12,4 %, Filadelfia 18,7 %. Papa: Llano Grande 11,6 %. Piña no existe en GAEZ (solo EcoCrop). EcoCrop: los 6 cultivos con pareja; papa 15–25 °C, 500–800 mm, pH 5–6,2, hasta 2800 m.

Todas las filas pasan los esquemas de `datos.ts`. Áreas protegidas está probado solo con datos de ejemplo (sin token WDPA todavía).

## Cómo correrlo en local

Pruebas sin internet, con el runner de Node como el resto de extractores:

```bash
npm run test:extractores
```

Probar el suelo con los 3 distritos de ejemplo, sin Supabase:

```bash
cd backend/extractores && node --input-type=module -e "import { extraerSuelos } from './src/cargas-unicas/soilgrids.ts'; import d from './test/fixtures/distritos-muestra.json' with { type: 'json' }; console.log(await extraerSuelos(d))"
```
