// Genera las imágenes de arranque del iPhone (apple-touch-startup-image) de una versión de Emilia.
//   node herramientas/generar-arranque.js [Vn]        (por defecto, la de VERSION_ACTIVA)
//
// IDEA: la pantalla de carga que ve la usuaria al abrir la app tiene DOS capas:
//   1) la imagen de arranque que el iPhone enseña él solito mientras abre la app (antes se veía una pantalla en negro);
//   2) la capa HTML #carga del propio index.html, que coge el relevo y se va con un fundido.
// Para que las dos sean IGUALES, las imágenes no se dibujan a mano: este script abre ESA MISMA capa (su CSS y su HTML salen del
// index.html de la versión) en un Chromium con el tamaño exacto de cada iPhone y le hace una captura.
// Cada <link rel="apple-touch-startup-image"> de index.html dice, en su `media`, para qué pantalla es (ancho × alto en puntos y
// densidad de píxeles): de ahí salen el tamaño de la captura y, del `href`, el nombre del archivo.
//
// Única diferencia con la capa de la app: la palabra «Emilia» se dibuja con Nunito Bold (herramientas/arranque/) y no con la letra
// del iPhone (SF Pro Rounded), que es de Apple y no está disponible fuera de sus aparatos. Ver herramientas/arranque/LEEME.md.
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const C = require('./comun.js');
const { chromium } = require(path.join(C.REPO, 'pruebas', 'node_modules', 'playwright'));

(async () => {
  const version = process.argv[2] || C.activa();
  const carpeta = C.carpetaVersion(version);
  const html = fs.readFileSync(path.join(carpeta, 'index.html'), 'utf8');

  // 1) las pantallas: una por cada <link rel="apple-touch-startup-image">
  const pantallas = [...html.matchAll(/<link rel="apple-touch-startup-image" href="([^"]+)" media="\(device-width: (\d+)px\) and \(device-height: (\d+)px\) and \(-webkit-device-pixel-ratio: (\d+)\)/g)]
    .map(m => ({ archivo: m[1], w: +m[2], h: +m[3], r: +m[4] }));
  if (!pantallas.length) throw new Error('index.html de ' + version + ' no tiene ningún <link rel="apple-touch-startup-image">');

  // 2) las piezas que se copian de index.html: el CSS, el dibujo de los símbolos y la capa #carga
  const css = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n');
  const sprite = (html.match(/<svg width="0" height="0"[\s\S]*?<\/svg>\s*(?=<main>)/) || [])[0];
  const carga = (html.match(/<div class="pantalla-marca" id="carga"[\s\S]*?<\/div>\s*<\/div>/) || [])[0];
  if (!sprite || !carga) throw new Error('no encuentro el sprite o la capa #carga en index.html');
  const fuente = fs.readFileSync(path.join(__dirname, 'arranque', 'Nunito-700.woff2')).toString('base64');
  const pagina = `<!doctype html><html lang="es"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>${css}</style>
    <style>@font-face { font-family: "Nunito Arranque"; font-weight: 700; src: url(data:font/woff2;base64,${fuente}) format("woff2"); }
      .pm-nombre { font-family: "Nunito Arranque", sans-serif; }
      #carga { animation: none; }</style></head><body>${sprite}${carga}</body></html>`;

  const nav = await chromium.launch();
  for (const p of pantallas) {
    const ctx = await nav.newContext({ viewport: { width: p.w, height: p.h }, deviceScaleFactor: p.r });
    const pg = await ctx.newPage();
    await pg.setContent(pagina);
    await pg.evaluate(() => document.fonts.ready);
    const destino = path.join(carpeta, p.archivo);
    await pg.screenshot({ path: destino, type: 'png' });
    console.log(`✅ ${p.archivo}  (${p.w}×${p.h} puntos × ${p.r} = ${p.w * p.r}×${p.h * p.r} píxeles)`);
    await ctx.close();
  }
  await nav.close();
  // Las capturas de Chromium pesan ~1 MB (los degradados comprimen mal). Se recomprimen SIN pérdida (el mismo dibujo, píxel a píxel).
  const r = spawnSync('python3', ['-I', path.join(__dirname, 'arranque', 'optimizar-png.py'), ...pantallas.map(p => path.join(carpeta, p.archivo))], { encoding: 'utf8' });
  console.log((r.stdout || '') + (r.stderr || ''));
})().catch(e => { console.error('❌ ' + e.message); process.exit(1); });
