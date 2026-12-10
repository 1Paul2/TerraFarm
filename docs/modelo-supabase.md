# Modelo de la base de datos (Supabase)

Resumen de las tablas y de quién puede leer o cambiar cada una. La definición exacta está en `backend/supabase/migrations/`;
cómo aplicarlas se explica en [migraciones.md](migraciones.md).

## La llave que une todo

`codigo_distrito`, en formato HDX/INEC: `CR30110` es CR + provincia (1 dígito) + cantón (2) + distrito (2). Son 492.

## Datos de las personas

Privados. Cada quien ve solo lo suyo; los administradores pueden leerlo todo.

| Tabla | Qué guarda | Se relaciona con |
|---|---|---|
| `perfiles` | Nombre, correo, rol (`agricultor`, `tecnico` o `admin`) y distrito | Una fila por cuenta, se crea sola al registrarse |
| `fincas` | Nombre, distrito, área, fuentes de agua, riego y suelo | `perfiles` |
| `siembras` | Cultivo, área, fechas, estado y resultado | `fincas` |
| `seguimiento` | Notas de riego, abono o problemas | `siembras` |
| `vuelos_dron` | Medidas de cada vuelo y cuadrícula de índice verde | `fincas` |
| `reportes_plaga` | Síntomas, gravedad y estado | `perfiles` y, si corresponde, `siembras` |

Reglas que aplica la propia base:

- Una cuenta nueva siempre es `agricultor`. Solo un administrador cambia roles, y nunca el suyo.
- Las siembras no se borran: se cierran. Una siembra cerrada ya no se modifica (migración 018).
- Las siembras activas de una finca no pueden sumar más que su área (migración 020).
- Un técnico ve los reportes de plaga de su distrito.
- Los textos tienen un largo máximo (migración 014).

## Datos públicos

Los llenan los extractores; cualquiera los puede leer y nadie los puede cambiar desde la web.

| Tema | Tablas |
|---|---|
| Ubicación | `distritos` |
| Clima | `clima_diario` |
| Agua y suelo | `humedad_suelo`, `agua_zona`, `suelos_zona`, `terreno_zona` |
| Cultivos | `cultivos`, `requisitos_cultivo`, `secuencias` (rotación), `gaez_zona` |
| Mercado | `precios_historico` |
| Riesgos | `amenazas_zona`, `alertas` |
| Cursos | `capacitaciones` |
| Resultado | `aptitud`: el puntaje de cada cultivo en cada distrito |

La base conserva cuatro tablas que ya nadie llena ni lee: `olas_calor`, `lluvia_satelite`, `cobertura_zona` y
`censo_canton`.

`extracciones` registra cada corrida de los extractores y solo la ven los administradores.

## Vistas

| Vista | Qué muestra |
|---|---|
| `clima_mensual`, `clima_normales`, `clima_anomalias`, `clima_records` | Resúmenes de `clima_diario` |
| `siembras_zona`, `resultados_zona` | Totales anónimos por distrito y cultivo, solo si suman al menos 3 personas distintas |

## Convenciones

- Un dato que falta es `NULL`: nunca 0 ni -999.
- La unidad va en el nombre de la columna: `_c`, `_mm`, `_pct`, `_ha`.
- Los extractores guardan con *upsert* sobre la llave primaria, así repetir una corrida no duplica filas.
- Una migración que ya se aplicó no se edita: los cambios van en una nueva.
