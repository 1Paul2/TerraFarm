// Service worker mínimo: guarda lo consultado para que la app abra con mala señal.
//
// - Archivos de la app con nombre único (assets/…-a1b2c3.js): primero la copia guardada, porque nunca cambian.
// - Todo lo demás: primero la red. Si la red no contesta en ESPERA_MS y hay copia, se responde con la copia y la
//   red sigue por detrás para dejarla al día. Sin red, la copia.
// - Solo se guardan respuestas correctas (200 del mismo sitio): antes se guardaban también las de error.
// - Al cambiar CACHE, las copias de versiones anteriores se borran al activarse.
const CACHE = 'terrafarm-v2';
const ESPERA_MS = 3000;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((c) => c.startsWith('terrafarm-') && c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  ),
);

/** Pide a la red y guarda la respuesta solo si salió bien. */
function deLaRed(req) {
  return fetch(req).then((res) => {
    if (res.ok && res.type === 'basic') {
      const copia = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copia));
    }
    return res;
  });
}

// Correccion - Poll: sin copia de un archivo (por ejemplo el codigo de la pantalla del dron), se respondia con la
// pagina principal, y la app quedaba en blanco. Ahora la pagina principal solo reemplaza a otra pagina; para un
// archivo que falta se responde con un error, y la app muestra "No se pudo abrir esta pantalla".
const sinCopia = (req) => (req.mode === 'navigate' ? caches.match('./').then((r) => r || Response.error()) : Response.error());

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  if (url.pathname.includes('/assets/')) {
    e.respondWith(caches.match(req).then((r) => r || deLaRed(req)).catch(() => sinCopia(req)));
    return;
  }

  e.respondWith(
    caches.match(req).then((copia) => {
      const red = deLaRed(req);
      if (!copia) return red.catch(() => sinCopia(req));
      e.waitUntil(red.catch(() => {})); // aunque gane la copia, la respuesta nueva se guarda
      const espera = new Promise((listo) => setTimeout(() => listo(copia), ESPERA_MS));
      return Promise.race([red.then((r) => (r.ok ? r : copia)).catch(() => copia), espera]); // un error del servidor tampoco tapa la copia
    }),
  );
});
