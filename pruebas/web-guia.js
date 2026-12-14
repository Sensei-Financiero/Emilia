// Pruebas de la WEB DE LA GUÍA (carpeta web/). No tocan la app: abren web/index.html en un navegador de verdad (Chromium) y comprueban
//   · accesibilidad (axe-core, en claro y oscuro, escritorio y móvil, con todos los pasos del instalador)
//   · privacidad: ninguna petición de red, ninguna cookie, ninguna violación del candado CSP
//   · que no se sale de la pantalla en 11 anchos (de 320 a 1920 px) ni siquiera con una letra más ancha de lo normal
//   · que todo funciona: tema, pasos, selector iOS 26/18, teclado, copiar enlace, dudas y la guía sin JavaScript
// Datos: no hay ninguno. Es una página estática.
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium, devices } = require('playwright');
const WEB = path.resolve(__dirname, '..', 'web');
const URL_EMILIA = 'https://sensei-rpg.github.io/Emilia/';
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

let ok = 0, fallos = 0;
const prueba = (cond, msg) => { if (cond) { ok++; console.log('OK ' + msg); } else { fallos++; console.log('FALLO ' + msg); } };

// Servidor mínimo (solo para esta prueba): sirve web/ en http://127.0.0.1:PUERTO, como lo haría un servidor de verdad
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
const servidor = http.createServer((req, res) => {
  const f = path.join(WEB, req.url.split('?')[0] === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(WEB) || !fs.existsSync(f)) { res.writeHead(404); return res.end('no existe'); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
});

(async () => {
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const URL = `http://127.0.0.1:${servidor.address().port}/`;
  const b = await chromium.launch();
  const vigilar = async (p, peticiones) => {
    await p.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
    p.on('request', r => { if (!r.url().startsWith(URL) && !/^(data|blob):/.test(r.url())) peticiones.push(r.url()); });
  };

  // ---------- 1. ACCESIBILIDAD (axe-core) ----------
  const contextos = [
    ['escritorio claro', { viewport: { width: 1280, height: 900 }, colorScheme: 'light' }],
    ['escritorio oscuro', { viewport: { width: 1280, height: 900 }, colorScheme: 'dark' }],
    ['iPhone claro', { ...devices['iPhone 14'], colorScheme: 'light' }],
    ['iPhone oscuro', { ...devices['iPhone 14'], colorScheme: 'dark' }],
  ];
  for (const [nombre, o] of contextos) {
    const ctx = await b.newContext({ ...o, reducedMotion: 'reduce' }); const p = await ctx.newPage();
    await p.goto(URL); await p.waitForTimeout(500);
    const estados = [[null, null], ['26', 1], ['26', 2], ['26', 4], ['26', 5], ['18', 2], ['18', 4]];
    const vistas = new Set();
    for (const [ios, i] of estados) {
      if (ios) { await p.click(`.seg button[data-ios="${ios}"]`); await p.click(`#riel li:nth-child(${i}) button`); await p.waitForTimeout(200); }
      await p.evaluate(AXE);
      const r = await p.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] } })).violations.map(v => v.id + ' (' + v.impact + ') en ' + v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(' / ')));
      r.forEach(x => vistas.add(x));
    }
    prueba(vistas.size === 0, `accesibilidad (axe-core) ${nombre}: ${vistas.size ? [...vistas].join('; ') : 'sin ninguna violación en portada y 6 estados del instalador'}`);
    await ctx.close();
  }

  // ---------- 2. SIN DESBORDAR a 11 anchos, también con una letra más ancha (la de otros sistemas) ----------
  for (const letra of [null, 'DejaVu Sans']) {
    let malos = [];
    for (const w of [320, 360, 390, 430, 600, 768, 820, 1024, 1280, 1536, 1920]) {
      const ctx = await b.newContext({ viewport: { width: w, height: 800 } }); const p = await ctx.newPage();
      // (el candado CSP no deja inyectar estilos a la fuerza, así que se "reescribe" el archivo de estilos al descargarlo)
      if (letra) await ctx.route('**/estilos.css', async ruta => { const r = await ruta.fetch(); await ruta.fulfill({ response: r, body: (await r.text()) + `\n*{font-family:"${letra}",sans-serif !important}` }); });
      await p.goto(URL); await p.waitForTimeout(250);
      const r = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth,
        fuera: [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('.aurora, .movil, .chip-flota, .sprite, .paso:not(.activo)'); }).slice(0, 3).map(e => String(e.className || e.tagName)) }));
      if (r.sw > r.iw || r.fuera.length) malos.push(`${w}px (${r.sw}>${r.iw}) ${r.fuera.join(',')}`);
      await ctx.close();
    }
    prueba(!malos.length, `sin desbordes en 11 anchos de 320 a 1920 px${letra ? ' con la letra ' + letra : ''}${malos.length ? ': ' + malos.join('; ') : ''}`);
  }

  // ---------- 3. FUNCIONAMIENTO, PRIVACIDAD Y TECLADO ----------
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] }); const p = await ctx.newPage();
    const peticiones = []; await vigilar(p, peticiones);
    const respuestas = []; p.on('response', r => respuestas.push(r.status()));
    await p.goto(URL);
    const est = () => p.evaluate(() => document.querySelector('.paso.activo').id);
    const pant = () => p.evaluate(() => document.querySelector('.pant.activa').dataset.pant);
    const tema = () => p.evaluate(() => document.documentElement.getAttribute('data-tema'));

    prueba((await tema()) === null, 'tema: empieza en automático (el del iPhone)');
    await p.click('#btn-tema'); prueba((await tema()) === 'claro', 'tema: primer toque -> claro');
    await p.click('#btn-tema'); prueba((await tema()) === 'oscuro', 'tema: segundo toque -> oscuro');
    await p.reload(); prueba((await tema()) === 'oscuro', 'tema: se recuerda al recargar (sin parpadeo: lo pone tema.js antes de pintar)');
    await p.click('#btn-tema'); prueba((await tema()) === null && await p.evaluate(() => localStorage.getItem('emilia-guia-tema') === null), 'tema: tercer toque -> vuelve a automático y borra lo guardado');
    prueba((await p.evaluate(() => Object.keys(localStorage).join())) === '', 'almacenamiento: tras volver a automático no queda nada guardado en el navegador');
    prueba((await ctx.cookies()).length === 0, 'cookies: ninguna');

    prueba(await p.evaluate(() => document.querySelectorAll('.paso.activo').length) === 1, 'instalador: solo hay un paso activo a la vez');
    await p.click('#sig'); await p.click('#sig');
    prueba((await est()) === 'paso-3' && (await pant()) === '3', 'instalador: Siguiente dos veces -> paso 3 y el iPhone dibujado enseña la hoja de compartir');
    await p.click('.seg button[data-ios="18"]'); await p.click('#riel li:nth-child(2) button');
    prueba((await pant()) === '2b', 'iOS 18: el paso 2 enseña la barra de abajo con el botón Compartir');
    await p.click('.seg button[data-ios="26"]');
    prueba((await pant()) === '2a', 'iOS 26: el paso 2 enseña el menú de los tres puntos');
    await p.click('#riel li:nth-child(5) button');
    prueba((await pant()) === '5' && (await p.textContent('#sig')).includes('ahora'), 'instalador: el paso 5 enseña la pantalla de inicio y el botón final cambia a «¿Y ahora qué?»');
    await p.click('#riel li:nth-child(2) button'); await p.keyboard.press('ArrowRight');
    prueba((await est()) === 'paso-3', 'teclado: flecha derecha avanza de paso');
    await p.keyboard.press('ArrowLeft'); prueba((await est()) === 'paso-2', 'teclado: flecha izquierda retrocede');
    prueba(await p.evaluate(() => document.querySelectorAll('.paso[inert]').length) === 4, 'accesibilidad: los 4 pasos no activos están ocultos a los lectores de pantalla');
    prueba(await p.evaluate(() => document.getElementById('anuncio').textContent.startsWith('Paso 2 de 5')), 'accesibilidad: se anuncia «Paso 2 de 5» a los lectores de pantalla');

    await p.click('#riel li:nth-child(1) button'); await p.click('[data-copiar]'); await p.waitForTimeout(250);
    prueba((await p.evaluate(() => navigator.clipboard.readText())) === URL_EMILIA, 'copiar enlace: el portapapeles recibe la dirección de Emilia');
    prueba((await p.textContent('[data-estado-copia]')).includes('copiado'), 'copiar enlace: aparece el aviso «Enlace copiado»');

    const ext = await p.evaluate(() => [...document.querySelectorAll('a[href^="http"]')].map(a => ({ h: a.href, rel: a.rel, t: a.target })));
    prueba(ext.length > 0 && ext.every(a => /noopener/.test(a.rel) && /noreferrer/.test(a.rel) && a.t === '_blank'), `enlaces externos (${ext.length}): todos con noopener, noreferrer y pestaña nueva`);
    prueba(ext.every(a => a.h === URL_EMILIA || a.h === 'https://github.com/Sensei-RPG/Emilia'), 'enlaces externos: solo van a la app de Emilia y a su repositorio');
    const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
    prueba(readme.includes(URL_EMILIA), 'la dirección de Emilia de la guía es la misma que la del README');
    await p.click('.duda summary'); prueba(await p.evaluate(() => document.querySelector('.duda').open), 'dudas: la primera se abre al tocarla');

    const csp = await p.evaluate(() => window.__csp);
    prueba(csp.length === 0, 'candado CSP: ninguna violación durante todo el uso ' + csp.join(', '));
    prueba(peticiones.length === 0, 'red: ninguna petición a otro sitio durante todo el uso ' + peticiones.join(', '));
    prueba(respuestas.every(s => s < 400), 'todos los archivos de la guía se cargan sin error (ninguno 404)');
    // los pasos siguientes comprueban el candado de verdad: un script en línea TIENE que bloquearse
    const bloqueado = await p.evaluate(() => { try { const s = document.createElement('script'); s.textContent = 'window.__intruso = 1'; document.head.appendChild(s); } catch (e) {} return window.__intruso !== 1; });
    prueba(bloqueado, 'candado CSP: un script en línea metido a la fuerza NO se ejecuta');
    const red = await p.evaluate(async () => { try { await fetch('https://example.com/', { mode: 'no-cors' }); return 'salió'; } catch (e) { return 'bloqueado'; } });
    prueba(red === 'bloqueado', 'candado CSP: un intento de conectar con otro servidor desde la página se bloquea');
    await ctx.close();
  }

  // ---------- 4. SIN JAVASCRIPT y ABIERTA DESDE UN ARCHIVO ----------
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, javaScriptEnabled: false }); const p = await ctx.newPage();
    await p.goto(URL);
    const vis = await p.evaluate(() => [...document.querySelectorAll('.paso')].filter(e => getComputedStyle(e).visibility !== 'hidden').length);
    prueba(vis === 5, 'sin JavaScript: se leen los 5 pasos seguidos');
    await ctx.close();
    const ctx2 = await b.newContext({ viewport: { width: 1280, height: 900 } }); const q = await ctx2.newPage(); const errs = [];
    q.on('pageerror', e => errs.push(e.message)); q.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await q.goto('file://' + path.join(WEB, 'index.html')); await q.waitForTimeout(400);
    await q.click('#sig');
    prueba(!errs.length && (await q.evaluate(() => document.querySelector('.paso.activo').id)) === 'paso-2', 'abierta desde un archivo (doble clic en index.html): funciona sin errores ' + errs.join('; '));
    await ctx2.close();
  }

  await b.close(); servidor.close();
  console.log(`\nResultado de la guía web: ${ok} OK, ${fallos} FALLOS`);
  process.exit(fallos ? 1 : 0);
})().catch(e => { console.log('FALLO excepción: ' + (e && e.stack || e)); process.exit(1); });
