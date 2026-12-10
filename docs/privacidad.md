# Privacidad en TerraFarm

Qué datos personales guarda TerraFarm, para qué, quién los ve y qué falta por resolver. Describe lo que hace el
código hoy (revisado el 9 de diciembre de 2026); si cambia el código, hay que actualizar esta página.

> **Borrador.** No es todavía una política legal: antes de publicarla en una tienda de aplicaciones la debe revisar una
> persona que conozca la Ley 8968 de Costa Rica (Protección de la Persona frente al Tratamiento de sus Datos Personales).

## Sin cuenta

Se puede consultar todo lo público (cultivos, precios, tiempo, avisos y cursos) sin crear una cuenta. En ese caso
TerraFarm no guarda ningún dato personal en su base.

## Con cuenta

| Dato | Para qué se usa | Quién lo ve |
|---|---|---|
| Nombre, correo y distrito | Entrar a la cuenta y mostrar información de la zona | La persona y los administradores |
| Contraseña | Entrar a la cuenta | Nadie: la maneja Supabase Auth y no se guarda en las tablas de TerraFarm |
| Fincas: nombre, distrito, área, agua, riego y suelo | Recomendar cultivos para esa finca | La persona y los administradores |
| Siembras, cosechas y su resultado | Llevar el historial y planear la rotación | La persona y los administradores |
| Notas de seguimiento y vuelos de dron | Dar seguimiento a la siembra | La persona y los administradores |
| Reportes de plaga: tipo, síntomas, gravedad, fecha y distrito | Que un técnico los revise y confirme | La persona, los técnicos de ese distrito y los administradores |

Las reglas de acceso se aplican en la propia base de datos, no solo en la pantalla (`006_seguridad_rls.sql` y
`019_cuentas_demo_y_privacidad.sql`).

## Lo que se publica de forma anónima

La ficha de un distrito muestra cuánto se está sembrando de cada cultivo y cómo han resultado las cosechas. Esos
totales no dicen de quién son, y solo aparecen cuando suman al menos **3 personas distintas**.

## Lo que no sale del teléfono

- **Ubicación del GPS:** el botón "Usar mi ubicación" la usa para buscar el distrito más cercano. No se guarda ni se
  envía; a la base solo llega el distrito elegido.
- **Foto de la plaga:** se ve en la pantalla, pero no se envía con el reporte.
- **Preferencias** (idioma, tema y distrito elegido) y las copias para trabajar sin señal. Las copias de datos
  privados se borran al salir de la cuenta.

TerraFarm no usa herramientas de publicidad ni de seguimiento.

## Servicios externos

| Servicio | Qué recibe |
|---|---|
| Supabase | Los datos de la cuenta descritos arriba: es donde está la base |
| Open-Meteo | Las coordenadas del distrito consultado, para el pronóstico |
| NASA GIBS | El recuadro del mapa que se está viendo, para el relieve |
| Google Fonts | La solicitud de las letras que usa la página |
| Vercel | La solicitud de la página, en https://terrafarm-zeta.vercel.app |
| GitHub | La solicitud de la página, en la copia de GitHub Pages, y, en Android, la revisión de versiones nuevas |

Como cualquier sitio web, estos servicios ven la dirección IP de quien se conecta.

## Pendiente

- [ ] Definir el correo de contacto para consultas y solicitudes sobre datos personales.
- [ ] Permitir borrar la cuenta desde la app. Hoy no se puede, y Apple lo exige para publicar en la App Store.
- [ ] Definir cuánto tiempo se conservan los datos de una cuenta que ya no se usa.
- [ ] Publicar esta información en una dirección de la página, con versión en inglés.
