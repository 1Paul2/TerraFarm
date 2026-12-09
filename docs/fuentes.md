# Fuentes de datos

De dónde sale cada dato, qué programa lo trae y cada cuánto. El detalle de cada tema está en los documentos enlazados.

## En uso

| Fuente | Qué aporta | Extractor | Frecuencia |
|---|---|---|---|
| [HDX / INEC](https://data.humdata.org/) | Los 492 distritos, con sus límites | `distritos` | Una vez |
| [Open-Meteo](https://open-meteo.com/) | Clima, humedad del suelo y balance de agua | `clima`, `humedad-open-meteo`, `agua-open-meteo` | Diaria |
| [NASA POWER](https://power.larc.nasa.gov/) | Temperatura y humedad del suelo | `temperatura-power`, `humedad-power` | Semanal, y de respaldo si falla Open-Meteo |
| [NASA GPM IMERG](https://gpm.nasa.gov/data) | Lluvia medida por satélite; por ahora solo se compara con Open-Meteo | `lluvia-imerg` | Diaria |
| [SRTM / OpenTopoData](https://www.opentopodata.org/) | Altitud y pendiente | `terreno` | Una vez |
| [SoilGrids / ISRIC](https://soilgrids.org/) | pH, textura y nutrientes del suelo | `soilgrids` | Una vez |
| [FAO EcoCrop](https://github.com/OpenCLIM/ecocrop) | Temperatura, lluvia y pH que necesita cada cultivo | `ecocrop` | Una vez |
| [FAO GAEZ v4](https://gaez.fao.org/) | Aptitud y calendario de siembra de referencia | `gaez` | Una vez |
| [PIMA-CENADA](https://www.pima.go.cr/boletin/) | Precios al por mayor | `precios-pima` | Diaria |
| [CNP](https://www.cnp.go.cr/sim/Precios_Nac_Semanales.aspx) | Precios por región | `precios-cnp` | Semanal |
| [IMN](https://www.imn.ac.cr/pronostico-subestacional) | Pronóstico de las próximas cuatro semanas | `imn-subestacional` | Diaria |
| [INA](https://www.ina.ac.cr/) | Cursos agropecuarios | `capacitacion-ina-web` | Semanal |
| MAG / INTA | Calendario de siembra y ficha de cada cultivo | `cultivos` (catálogo revisado por el equipo) | Una vez |

## Preparadas, sin datos todavía

| Fuente | Qué falta |
|---|---|
| [ECOSTRESS](https://ecostress.jpl.nasa.gov/data) (`agua-ecostress`) | Que termine una carga completa con la cuenta de Earthdata |
| [MODIS NDVI](https://lpdaac.usgs.gov/products/mod13q1v061/) | El extractor; la tabla `cobertura_zona` ya existe |
| [CNE](https://www.cne.go.cr/) | Cargar los boletines a mano: su sitio bloquea el acceso automático. Mientras tanto, las amenazas son estimadas |
| [INEC, Censo Agropecuario 2014](https://www.inec.cr/) (`censo`) | Bajar el Excel a mano |
| [Protected Planet](https://www.protectedplanet.net/) (`areas-protegidas`) | Un token gratuito |

## Reglas para usar una fuente

- Se revisan el `robots.txt`, la licencia y los límites de uso antes de escribir un extractor.
- **Si un sitio bloquea el acceso automático, no se evade:** el dato se carga a mano o no se usa.
- La pantalla siempre dice de dónde sale el dato y cuándo se actualizó, y marca lo que es estimado.
- Un dato que falta se guarda como vacío, nunca como 0.

## Más detalle

- [Precios, cultivos, amenazas, terreno y puntaje](temas-3-5-8-9.md)
- [Humedad del suelo y compatibilidad del sector](temas-2-y-10.md)
- [Temperatura y olas de calor](temperatura-termica.md)
- [Pronósticos del IMN y avisos de la CNE](fenomenos-naturales.md)
- [Cursos del INA](capacitacion/README.md)
