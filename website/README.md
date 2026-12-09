# Website

La página web de TerraFarm (React + TypeScript + Vite). Es también lo que muestran por dentro las apps de Android y
iPhone, así que un cambio aquí llega a las tres.

Publicada en https://1paul2.github.io/TerraFarm/

| Carpeta | Qué contiene |
|---|---|
| `src/paginas/` | Las pantallas: `publicas/`, `privadas/`, `auth/` (cuenta) y `admin/` |
| `src/componentes/` | Piezas que se repiten: tarjetas, gráficos, mapa, menús |
| `src/servicios/` | De dónde salen los datos: Supabase, pronóstico y modo demo |
| `src/logica/` | Rotación, época de siembra y otras reglas |
| `src/idiomas/` | Todos los textos, en español e inglés |
| `src/temas/` y `src/estilos.css` | Colores y estilos |
| `public/` | Fotos, mapas, íconos y lo necesario para abrir sin señal |
| `test/` | Pruebas |

Desde la raíz del proyecto:

```bash
npm install
npm run dev        # abre la web en http://localhost:5173
npm run test:web   # pruebas
npm run build      # revisa los tipos y deja la versión final en website/dist
```

Sin un archivo `.env` abre en modo demo, con datos de ejemplo.

Al unir un cambio a `main`, `.github/workflows/deploy-pages.yml` la publica sola.
