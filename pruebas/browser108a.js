// V10.8 · pantalla de carga y de firma, imágenes de arranque del iPhone, ala junto a los títulos y regalo escondido.
// Navegador con iPhone simulado (Chromium). Datos siempre inventados. Lo que NO se puede comprobar aquí: cómo lo pinta el iPhone de verdad.
const fs = require('fs'), path = require('path');
const H = require('./h8.js');
const E = require('./entorno.js');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
(async () => {
  // =============== 1) la pantalla de carga ===============
  console.log('\n--- 1) pantalla de carga y de firma');
  const h = await H.iniciar({ conCarga: true, dsf: 2 }); const { page, esperar } = h;
  await page.goto(H.URL, { waitUntil: 'commit' });
  await page.waitForSelector('#carga', { state: 'attached' });
  const c0 = await page.evaluate(() => {
    const c = document.getElementById('carga'), cs = getComputedStyle(c), r = c.getBoundingClientRect(), nombre = c.querySelector('.pm-nombre'), ns = getComputedStyle(nombre);
    const centro = document.elementFromPoint(195, 400);
    return { pos: cs.position, z: +cs.zIndex, w: r.width, h: r.height, x: r.x, y: r.y, fondo: cs.backgroundImage, aria: c.getAttribute('aria-hidden'), nombre: nombre.textContent, fam: ns.fontFamily, peso: ns.fontWeight,
      tapa: !!(centro && centro.closest('#carga')), ala: !!c.querySelector('svg.pm-ala path'), usa: (c.querySelector('.pm-firma use') || {}).getAttribute && c.querySelector('.pm-firma use').getAttribute('href') };
  });
  H.ok(c0.pos === 'fixed' && c0.x === 0 && c0.y === 0 && c0.w === 390 && c0.h === 844, 'en el primer pintado la capa #carga cubre TODA la pantalla (390×844)', c0);
  H.ok(/linear-gradient/.test(c0.fondo) && /rgb\(255, 122, 133\)/.test(c0.fondo) && /rgb\(232, 62, 156\)/.test(c0.fondo) && /rgb\(178, 85, 242\)/.test(c0.fondo), 'fondo: degradado rosa → fucsia → violeta (#ff7a85, #e83e9c, #b255f2) del icono', c0.fondo);
  H.ok(c0.nombre === 'Emilia' && c0.ala && c0.usa === '#i-firma', 'lleva el ala, la palabra «Emilia» y la firma (símbolo #i-firma)', c0);
  H.ok(c0.tapa && c0.aria === 'true', 'tapa la app mientras está (lo que hay en el centro es la capa) y VoiceOver la ignora (aria-hidden)');
  const letraApp = await page.evaluate(() => { document.getElementById('carga').style.display = 'none'; const t = getComputedStyle(document.querySelector('#v-hoy h1')); document.getElementById('carga').style.display = ''; return [t.fontFamily, t.fontWeight, t.letterSpacing]; });
  const letraCarga = await page.evaluate(() => { const t = getComputedStyle(document.querySelector('#carga .pm-nombre')); return [t.fontFamily, t.fontWeight]; });
  H.ok(letraApp[0] === letraCarga[0] && letraApp[1] === letraCarga[1], '«Emilia» de la pantalla de carga usa la MISMA letra que el título dentro de la app (ui-rounded, 700)', [letraApp, letraCarga]);
  const bb = await page.evaluate(() => { const b = document.querySelector('#carga .pm-firma use').getBBox(); return [Math.round(b.width), Math.round(b.height)]; });
  H.ok(bb[0] > 300 && bb[1] > 100, 'la firma (el 97) se dibuja con tamaño real (no queda vacía)', bb);
  await page.screenshot({ path: path.join(H.SHOT, '108-carga.png') });
  await page.waitForFunction(() => { const c = document.getElementById('carga'); return !c || c.classList.contains('saliendo'); }, null, { timeout: 8000, polling: 20 });
  const tSale = await page.evaluate(() => performance.now());
  H.ok(tSale >= 1390 && tSale < 3500, `empieza a desvanecerse al cabo de ~1,4 s desde que empezó la carga, no antes (a los ${Math.round(tSale)} ms)`, tSale);
  await page.waitForFunction(() => !document.getElementById('carga'), null, { timeout: 5000, polling: 20 });
  H.ok((await page.$('#carga')) === null, 'después se quita del todo (ya no está en la página)');
  H.ok((await page.$eval('#v-hoy h1', e => e.innerText)) === 'Emilia', 'y debajo está la app lista: el título de Hoy es «Emilia»');
  // red de seguridad: si app.js no llega a ejecutarse, el CSS la quita solo a los 8 s
  const p2 = await h.ctx.newPage();
  await p2.route('**/app.js', r => r.abort());
  p2.on('console', () => {});
  await p2.goto(H.URL);
  await p2.waitForTimeout(8900);
  const seguro = await p2.evaluate(() => { const c = document.getElementById('carga'); return c ? getComputedStyle(c).visibility : 'quitada'; });
  H.ok(seguro === 'hidden' || seguro === 'quitada', 'RED DE SEGURIDAD: aunque app.js no se ejecute, la capa se oculta sola a los ~8 s y no deja la app tapada', seguro);
  await p2.close();

  // =============== 2) imágenes de arranque del iPhone ===============
  console.log('\n--- 2) imágenes de arranque (apple-touch-startup-image)');
  const html = fs.readFileSync(E.ruta('index.html'), 'utf8'), sw = fs.readFileSync(E.ruta('sw.js'), 'utf8');
  const links = [...html.matchAll(/<link rel="apple-touch-startup-image" href="([^"]+)" media="\(device-width: (\d+)px\) and \(device-height: (\d+)px\) and \(-webkit-device-pixel-ratio: (\d+)\) and \(orientation: portrait\)"/g)].map(m => ({ f: m[1], w: +m[2], h: +m[3], r: +m[4] }));
  H.ok(links.length === 12, 'hay 12 imágenes de arranque enlazadas, una por tamaño de pantalla de iPhone', links.length);
  H.ok(new Set(links.map(l => `${l.w}x${l.h}@${l.r}`)).size === 12 && new Set(links.map(l => l.f)).size === 12, 'cada pantalla (ancho × alto × densidad) y cada archivo aparece una sola vez');
  const mal = [];
  for (const l of links) {
    const ruta = E.ruta(l.f), existe = fs.existsSync(ruta);
    if (!existe) { mal.push(l.f + ' no existe'); continue; }
    const b = fs.readFileSync(ruta), w = b.readUInt32BE(16), a = b.readUInt32BE(20), prof = b[24], tipo = b[25];
    if (b.slice(1, 4).toString() !== 'PNG' || w !== l.w * l.r || a !== l.h * l.r) mal.push(`${l.f}: mide ${w}×${a} y debería ${l.w * l.r}×${l.h * l.r}`);
    if (tipo !== 2 || prof !== 8) mal.push(`${l.f}: no es RGB de 8 bits sin transparencia (tipo ${tipo}, prof ${prof})`);
    if (l.f !== `arranque-${l.w * l.r}x${l.h * l.r}.png`) mal.push(`${l.f}: el nombre no dice su tamaño`);
    if (!sw.includes(`'./${l.f}'`)) mal.push(`${l.f}: no está en la lista de sw.js`);
  }
  H.ok(!mal.length, 'cada archivo existe, es un PNG RGB de 8 bits del tamaño exacto que dice su media (puntos × densidad), se llama como su tamaño y está en la lista de sw.js', mal);
  const tam = links.reduce((s, l) => s + fs.statSync(E.ruta(l.f)).size, 0);
  console.log(`       (las 12 imágenes pesan ${(tam / 1048576).toFixed(1)} MB en total; el iPhone usa una sola)`);
  H.ok(/const SIN_GUARDAR = url => url\.includes\('arranque-'\)/.test(sw) && /ARCHIVOS\.filter\(url => !SIN_GUARDAR\(url\)\)/.test(sw), 'sw.js NO guarda las imágenes de arranque en la caché (4 MB que no sirven sin conexión)');
  // colores de las esquinas y del centro, leídos píxel a píxel con un <canvas>
  const px = await page.evaluate(async f => {
    const img = new Image(); img.src = '/' + f; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const p = (x, y) => [...g.getImageData(x, y, 1, 1).data].slice(0, 3);
    const w = img.width, hh = img.height;
    // un pedazo del centro del ala (clara) y de la zona de la firma (blanca sobre el degradado)
    let claros = 0; const d = g.getImageData(Math.round(w * 0.3), Math.round(hh * 0.3), Math.round(w * 0.4), Math.round(hh * 0.3)).data;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 235 && d[i + 1] > 200 && d[i + 2] > 220) claros++;
    return { sup: p(2, 2), inf: p(w - 3, hh - 3), claros, w, hh };
  }, 'arranque-1170x2532.png');
  const cerca = (a, b, t = 8) => a.every((v, i) => Math.abs(v - b[i]) <= t);
  H.ok(cerca(px.sup, [255, 122, 133]) && cerca(px.inf, [178, 85, 242]), 'la imagen de 1170×2532: esquina de arriba rosa salmón (#ff7a85) y de abajo violeta (#b255f2), como el degradado de la capa', px);
  H.ok(px.claros > 5000, 'y en el centro hay un ala clara dibujada (píxeles casi blancos)', px.claros);

  // =============== 3) el ala junto al título de cada página ===============
  console.log('\n--- 3) ala junto al título');
  const ciclos = off => [...H.reglaDe(off - 84), ...H.reglaDe(off - 56), ...H.reglaDe(off - 28), ...H.reglaDe(off)];
  await h.siembra(ciclos(-13), { ultimaCopia: H.hoyF });
  const medir = async sel => page.evaluate(s => {
    const h1 = document.querySelector(s), a = h1 && h1.querySelector('.ala-cab');
    if (!a) return { h1: h1 ? h1.innerText : null, ala: false };
    const rh = h1.getBoundingClientRect(), ra = a.getBoundingClientRect();
    const rango = document.createRange(); rango.selectNodeContents(h1.firstChild); const rt = rango.getBoundingClientRect();
    return { h1: h1.innerText, ala: true, aria: a.getAttribute('aria-hidden'), derecha: Math.round(rh.right - ra.right), centroY: Math.round((ra.top + ra.bottom) / 2 - (rt.top + rt.bottom) / 2), izqDelAla: Math.round(ra.left - rt.right),
      color: getComputedStyle(a).color === getComputedStyle(h1).color, ancho: Math.round(ra.width), usa: a.querySelector('use').getAttribute('href') };
  }, sel);
  const titulos = {};
  for (const [v, t] of [['hoy', 'Emilia'], ['calendario', 'Calendario'], ['analisis', 'Análisis'], ['ajustes', 'Ajustes']]) {
    await h.tab(v); await h.tab(v);
    titulos[v] = await medir(`#v-${v} h1`);
    const m = titulos[v];
    H.ok(m.h1 === t && m.ala && m.aria === 'true' && m.usa === '#i-ala', `${t}: el título dice «${t}» (el ala no añade texto) y lleva el ala, escondida para VoiceOver`, m);
    H.ok(m.derecha <= 1 && m.izqDelAla > 8 && Math.abs(m.centroY) <= 6 && m.color && m.ancho >= 30, `${t}: el ala está a la DERECHA del todo, a la altura del título y del mismo color que él`, m);
  }
  await h.tab('hoy');
  await page.screenshot({ path: path.join(H.SHOT, '108-hoy-ala.png') });
  // todas las subpáginas de Ajustes
  await h.tab('ajustes'); await h.tab('ajustes');
  const filas = await page.$$eval('#v-ajustes .lista-nav [data-ir]', l => l.map(b => b.dataset.ir));
  H.ok(filas.length === 9, 'Ajustes tiene sus 9 páginas', filas);
  const sinAla = [];
  for (const f of filas) {
    await h.tab('ajustes'); await h.tab('ajustes');
    await page.click(`#v-ajustes [data-ir=${f}]`); await esperar(120);
    const m = await medir('#v-ajustes h1');
    if (!m.ala || m.derecha > 1 || Math.abs(m.centroY) > 6) sinAla.push([f, m]);
  }
  H.ok(!sinAla.length, 'el ala está en el título de las 9 páginas de Ajustes (Ciclo, Modos, Personalizar, Recordatorios, Informe, Cómo se calcula, Copia, Datos y Acerca de)', sinAla);
  await h.tab('ajustes'); await h.tab('ajustes');
  await page.click('#v-ajustes [data-ir=personalizar]'); await esperar(100);
  const sub = [];
  for (const arg of ['@aspecto', '@registro']) {
    await page.click(`#v-ajustes [data-arg="${arg}"]`); await esperar(120);
    const m = await medir('#v-ajustes h1'); if (!m.ala) sub.push(arg);
    await page.click('#v-ajustes .atras'); await esperar(100);
  }
  await page.click('#v-ajustes [data-arg="@registro"]'); await esperar(100);
  await page.click('#v-ajustes [data-ir=personalizar]'); await esperar(120);
  const mCat = await medir('#v-ajustes h1'); if (!mCat.ala) sub.push('categoría');
  H.ok(!sub.length, 'también en las subpáginas de Personalizar (Aspecto de Hoy, Registro del día y una categoría)', sub);
  const gestosAla = await page.evaluate(() => ({ botones: document.querySelectorAll('h1 button').length, foc: [...document.querySelectorAll('.ala-cab')].every(a => a.getAttribute('focusable') === 'false' && !a.closest('button, a')) }));
  H.ok(gestosAla.botones === 0 && gestosAla.foc, 'el ala no es un botón ni se puede enfocar con teclado o VoiceOver (es adorno)');

  // =============== 4) el regalo escondido ===============
  console.log('\n--- 4) regalo escondido (9 toques en el ala)');
  await h.tab('hoy'); await h.tab('hoy');
  const alaXY = async () => page.$eval('#v-hoy .ala-cab', e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  const tocarAla = async n => { const [x, y] = await alaXY(); for (let i = 0; i < n; i++) await page.touchscreen.tap(x, y); };
  const abierto = () => page.$eval('#regalo', e => !e.hidden && getComputedStyle(e).display !== 'none');
  H.ok(!(await abierto()), 'al principio el regalo está escondido');
  await tocarAla(8);
  H.ok(!(await abierto()), 'con 8 toques todavía no sale');
  await tocarAla(1); await esperar(150);
  H.ok(await abierto(), 'con el 9.º toque seguido sale el regalo');
  const reg = await page.evaluate(() => { const r = document.getElementById('regalo'), cs = getComputedStyle(r), rect = r.getBoundingClientRect(); return { txt: r.querySelector('.pm-mensaje').textContent, fondo: cs.backgroundImage, z: +cs.zIndex, w: rect.width, h: rect.height, rol: r.getAttribute('role'), live: r.getAttribute('aria-live'), usa: r.querySelector('use').getAttribute('href'), fam: getComputedStyle(r.querySelector('.pm-mensaje')).fontFamily, peso: getComputedStyle(r.querySelector('.pm-mensaje')).fontWeight, ala: !!r.querySelector('.pm-ala path') }; });
  H.ok(reg.txt === 'Te quiero guapa, espero te guste tu regalo.', 'el mensaje es exactamente «Te quiero guapa, espero te guste tu regalo.»', reg.txt);
  H.ok(/linear-gradient/.test(reg.fondo) && reg.fondo === c0.fondo && reg.w === 390 && reg.h === 844 && reg.z > 1000, 'misma pantalla que la de carga: mismo degradado, a pantalla completa y por encima de todo', [reg.w, reg.h, reg.z]);
  H.ok(reg.usa === '#i-firma' && reg.ala && reg.fam === letraApp[0] && reg.peso === '700', 'lleva el logo de Escipión Apps (#i-firma), el ala y la misma letra de la app (ui-rounded 700)', reg);
  H.ok(reg.rol === 'status' && reg.live === 'polite', 'se anuncia a VoiceOver como aviso educado (role=status, aria-live=polite)');
  await page.screenshot({ path: path.join(H.SHOT, '108-regalo.png') });
  await page.touchscreen.tap(195, 420); await esperar(120);
  H.ok(!(await abierto()), 'tocando la pantalla del regalo se cierra');
  // se cierra solo
  await tocarAla(9); await esperar(150);
  H.ok(await abierto(), 'otra vez 9 toques: sale de nuevo');
  await page.waitForTimeout(6300);
  H.ok(!(await abierto()), 'si no se toca, se esconde solo a los ~6 s');
  // la cuenta se reinicia
  await tocarAla(8); await page.waitForTimeout(2100); await tocarAla(1); await esperar(120);
  H.ok(!(await abierto()), '8 toques, una pausa de 2 s y 1 toque más: NO sale (los toques tienen que ser seguidos)');
  await tocarAla(8); await page.touchscreen.tap(60, 160); await tocarAla(1); await esperar(120);
  H.ok(!(await abierto()), '8 toques, un toque en otro sitio y otro en el ala: NO sale (tocar otra cosa reinicia la cuenta)');
  await page.waitForTimeout(2000);
  await h.tab('calendario'); await h.tab('calendario');
  const [cx, cy] = await page.$eval('#v-calendario .ala-cab', e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  for (let i = 0; i < 9; i++) await page.touchscreen.tap(cx, cy);
  await esperar(150);
  H.ok(await abierto(), 'funciona igual desde otra página (Calendario)');
  await page.touchscreen.tap(195, 420); await esperar(100);
  // axe sobre el regalo abierto y sobre Hoy con el ala
  await page.addScriptTag({ content: AXE });
  await h.tab('hoy'); await esperar(100);
  const axe = await page.evaluate(async () => { const r = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] }); return r.violations.map(v => ({ id: v.id, n: v.nodes.length, ej: v.nodes.map(n => n.target.join(' ')).slice(0, 3) })); });
  const nuevas = axe.filter(v => v.ej.some(t => /ala-cab|carga|regalo|pm-/.test(t)));
  H.ok(!nuevas.length, 'accesibilidad (axe): ninguna falta en el ala, la capa de carga ni el regalo', nuevas);
  console.log('       (otros avisos de axe heredados de la V10, sin tocar aquí: ' + (axe.map(v => v.id).join(', ') || 'ninguno') + ')');

  H.ok(!h.errores.length, 'sin errores de consola en toda la prueba', h.errores);
  const r2 = H.resumen(); console.log(`\n${r2.fallos ? 'HAY FALLOS: ' + r2.fallos : 'Todo correcto'} (${r2.aciertos + r2.fallos} comprobaciones)`);
  await H.cerrar(h);
})().catch(e => { console.log('EXCEPCIÓN', e); process.exit(1); });
