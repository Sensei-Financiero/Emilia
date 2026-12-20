// Service worker: un "portero" entre la app y la red.
// Guarda los archivos de la app la primera vez y luego los sirve desde el móvil,
// por eso funciona sin conexión.

// Cada vez que cambies cualquier archivo de la app, sube este número (v7, v8...)
// para que el iPhone descargue la versión nueva. ("Buscar actualización" en Ajustes lee este número.)
const CACHE = 'emilia-v10.8.1';

// Si un archivo de esta lista no existe, la instalación entera falla: revisa que no falte ni sobre ninguno.
const ARCHIVOS = [
  './',
  './index.html',
  './db.js',
  './campos.js',
  './cripto.js',
  './prediccion.js',
  './fase.js',
  './aviso.js',
  './ovulacion.js',
  './probabilidad.js',
  './anillo.js',
  './deslizar.js',
  './ui.js',
  './huevo.js',
  './registro.js',
  './reglas.js',
  './gestos.js',
  './arrastrar.js',
  './calendario.js',
  './hoy.js',
  './analisis.js',
  './aspecto.js',
  './personalizar.js',
  './calculo.js',
  './recordatorios.js',
  './pdf.js',
  './informe.js',
  './copia.js',
  './exportar.js',
  './ajustes.js',
  './app.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  // V10.8.1: la firma de «Acerca de» (el logo 97 con sus colores, claro y oscuro). Estas SÍ se guardan en la caché (50 KB cada una).
  './firma-color.svg',
  './firma-oscuro.svg',
  // V10.8: imágenes de arranque del iPhone. Van en esta lista para que se publiquen y para que los guardianes comprueben que existen,
  // pero NO se guardan en la caché (ver «install» más abajo): el iPhone las pide él solo al añadir Emilia a la pantalla de inicio.
  './arranque-1320x2868.png',
  './arranque-1290x2796.png',
  './arranque-1284x2778.png',
  './arranque-1260x2736.png',
  './arranque-1242x2688.png',
  './arranque-828x1792.png',
  './arranque-1242x2208.png',
  './arranque-1206x2622.png',
  './arranque-1179x2556.png',
  './arranque-1170x2532.png',
  './arranque-1125x2436.png',
  './arranque-750x1334.png'
];

// Al instalarse: descarga y guarda todos los archivos.
// cache: 'reload' obliga a pedirlos a la red y saltarse la caché del navegador;
// sin esto, GitHub Pages puede devolver copias antiguas (las guarda unos 10 minutos)
// y la "versión nueva" acabaría guardando archivos viejos.
// V10.8: las 12 imágenes de arranque pesan unos 4 MB en total y cada iPhone usa UNA (y la pide el sistema, no la app).
// Guardarlas todas obligaría a descargar 4 MB en cada actualización sin servir para nada, así que se dejan fuera de la caché.
const SIN_GUARDAR = url => url.includes('arranque-');   // (sin comillas con «./» a propósito: así las pruebas no lo confunden con un archivo de la lista)

self.addEventListener('install', e => {
  const peticiones = ARCHIVOS.filter(url => !SIN_GUARDAR(url)).map(url => new Request(url, { cache: 'reload' }));
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(peticiones)));
  self.skipWaiting();
});

// Al activarse: borra las versiones antiguas guardadas
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(claves => Promise.all(claves.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// En cada petición: primero mira en lo guardado; si no está, va a la red
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(guardado => guardado || fetch(e.request)));
});
