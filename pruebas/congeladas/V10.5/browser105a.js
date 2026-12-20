// V10.5 · el anillo de Hoy en pantalla: 5 estilos × 9 círculos del día, claro y oscuro, el difuminado de verdad (se mide el color píxel a píxel),
// los colores calculados en JavaScript frente a los del CSS (color-mix), el retraso («Esperando regla», el anillo se estira 1 día) y el cambio de tema.
// Navegador con iPhone simulado (Chromium: aquí no hay WebKit). Datos siempre inventados (fechas relativas a hoy).
const H = require('./h8.js');
(async () => {
  const h = await H.iniciar({ dsf: 1 }); const { page, esperar } = h;
  await h.arranque();
  const E_ = expr => page.evaluate(expr);
  const texto = sel => page.$eval(sel, e => e.innerText.replace(/\s+/g, ' ').trim());
  // 4 reglas de 5 días cada 28; la última empieza en `off` (negativo = hace |off| días): off = -11 es el día 12 del ciclo
  const ciclos = off => [...H.reglaDe(off - 84), ...H.reglaDe(off - 56), ...H.reglaDe(off - 28), ...H.reglaDe(off)];
  const dia = d => ciclos(-(d - 1));
  const AJ = { ultimaCopia: H.hoyF };                       // con copia hecha: sin aviso de copia

  // =============== 1) por defecto: B1 y círculo 7 ===============
  console.log('\n--- 1) lo que sale por defecto');
  await h.siembra(dia(12), AJ);
  const d0 = await E_(`({ estilo: E.ajustes.estiloAnillo, marca: E.ajustes.marcaHoy, atr: document.querySelector('#v-hoy .anillo svg').dataset.estilo, m: document.querySelector('#v-hoy .anillo svg .marca').dataset.marca })`);
  H.ok(d0.estilo === 'b1' && d0.marca === 7 && d0.atr === 'b1' && d0.m === '7', 'sin tocar nada: anillo B1 (cápsula fantasma) y círculo 7 (rosa + violeta)', d0);
  const sinAjuste = await E_(`(async () => { const t = await BD.todosAjustes(); return { e: 'estiloAnillo' in t, m: 'marcaHoy' in t }; })()`);
  H.ok(!sinAjuste.e && !sinAjuste.m, 'y no hay nada guardado: los valores por defecto no ensucian la base de datos hasta que eliges algo', sinAjuste);

  // =============== 2) la matriz: 5 estilos × 9 círculos, en 5 momentos del ciclo ===============
  console.log('\n--- 2) 5 anillos × 9 círculos × (día 2, 12, 15, día previsto y retraso)');
  // Todo dentro de la página: se cambia el ajuste en memoria, se repinta y se miran las propiedades del SVG de cada combinación.
  const matriz = `(() => {
    const fallos = [], detalle = {};
    for (const e of Anillo.ESTILOS) for (const m of Anillo.MARCADORES) {
      E.ajustes.estiloAnillo = e; E.ajustes.marcaHoy = m; E.pintar();
      const svg = document.querySelector('#v-hoy .anillo svg');
      const r = svg.getBoundingClientRect();
      const ids = [...svg.querySelectorAll('[id]')].map(x => x.id);
      const todos = [...document.querySelectorAll('[id]')].map(x => x.id);
      const dup = todos.filter((x, i) => todos.indexOf(x) !== i);
      const html = svg.outerHTML;
      const marcas = svg.querySelectorAll('.marca');
      const caso = e + '/' + m;
      if (svg.dataset.estilo !== e) fallos.push(caso + ' estilo');
      if (marcas.length !== 1 || marcas[0].dataset.marca !== String(m)) fallos.push(caso + ' círculo');
      if (r.width < 150 || r.height < 150) fallos.push(caso + ' tamaño ' + r.width);
      if (dup.length) fallos.push(caso + ' ids repetidos ' + dup.join());
      if (/color-mix|NaN|undefined|Infinity/.test(html)) fallos.push(caso + ' contiene texto raro');
      if (svg.querySelectorAll('path').length < 1) fallos.push(caso + ' sin trazos');
      if (document.querySelector('#v-hoy .anillo-titulo').textContent.trim() === '') fallos.push(caso + ' sin titular');
      if (m === 7) detalle[e] = svg.querySelectorAll('path, circle').length;
    }
    return { fallos, detalle };
  })()`;
  const momentos = [['día 2 (en regla)', 2], ['día 12', 12], ['día 15 (ovulación)', 15], ['día previsto (29)', 29], ['retraso (día 31)', 31]];
  for (const [nombre, d] of momentos) {
    await h.siembra(dia(d), AJ);
    const r = await E_(matriz);
    H.ok(r.fallos.length === 0, `${nombre}: las 45 combinaciones se dibujan bien (estilo y círculo en el SVG, tamaño, sin ids repetidos ni NaN)`, r.fallos.slice(0, 6));
    if (d === 12) {
      const t = r.detalle;
      console.log('       trazos por estilo con el círculo 7 (día 12): ' + JSON.stringify(t));
      H.ok(t.hoy < 20 && t.web < 20 && t.b1 > 40 && t.b2 > 40 && t.b3 > 40 && Math.max(t.b1, t.b2, t.b3) < 220, 'la de hoy y la de la web son sencillas (<20 trazos) y B1, B2 y B3 llevan entre 40 y 220 trozos de color', t);
    }
  }
  H.ok(!h.errores.length, 'sin errores de consola en toda la matriz', h.errores);

  // oscuro: lo mismo (el listener de matchMedia repinta solo; no hace falta recargar)
  console.log('\n--- 3) modo oscuro');
  await h.siembra(dia(12), AJ);
  await page.emulateMedia({ colorScheme: 'dark' }); await esperar(250);
  const oscuro = await E_(`getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()`);
  H.ok(oscuro === '#1c1217', 'el navegador está en oscuro (--bg #1c1217)', oscuro);
  const rd = await E_(matriz);
  H.ok(rd.fallos.length === 0, 'modo oscuro: las 45 combinaciones se dibujan bien', rd.fallos.slice(0, 6));
  await page.emulateMedia({ colorScheme: 'light' }); await esperar(150);

  // =============== 4) cambio de tema con la app abierta: el anillo toma los colores nuevos sin recargar ===============
  console.log('\n--- 4) cambiar de tema con la app abierta');
  await h.siembra(dia(12), { ...AJ, estiloAnillo: 'b2' });
  const aro = () => E_(`(() => { const p = document.querySelector('#v-hoy .anillo svg path, #v-hoy .anillo svg circle'); return p.style.stroke || p.getAttribute('stroke') || p.style.fill; })()`);
  const aroClaro = await aro();
  await page.emulateMedia({ colorScheme: 'dark' }); await esperar(300);
  const aroOscuro = await aro();
  H.ok(aroClaro !== aroOscuro && /^#|^rgb/.test(aroOscuro), 'el iPhone pasa a oscuro con la app abierta (tema Automático): el aro vacío del anillo cambia de color SIN recargar', [aroClaro, aroOscuro]);
  await page.emulateMedia({ colorScheme: 'light' }); await esperar(300);
  H.ok((await aro()) === aroClaro, 'y al volver a claro recupera el color de antes', [await aro(), aroClaro]);
  await h.tab('ajustes');
  await E_(`E.guardarAjuste('tema', 'oscuro')`); await esperar(250);
  await h.tab('hoy');
  H.ok((await aro()) === aroOscuro, 'forzar «Oscuro» en Ajustes también repinta el anillo con los colores oscuros', [await aro(), aroOscuro]);
  await E_(`E.guardarAjuste('tema', 'auto')`); await esperar(200);

  // =============== 5) los colores de JavaScript = los de CSS (color-mix) ===============
  console.log('\n--- 5) la mezcla de colores hecha en JavaScript sale igual que la de CSS');
  const compara = esquema => page.evaluate(async esq => {
    const pal = E.paletaAnillo();
    const sonda = document.createElement('div'); document.body.appendChild(sonda);
    const rgb = css => { sonda.style.color = ''; sonda.style.color = css; const c = getComputedStyle(sonda).color; const m = c.match(/[\d.]+/g).map(Number); return c.startsWith('color(') ? m.slice(-3).map(v => Math.round(v * 255)) : m.slice(0, 3); };
    const hex = x => { const v = x.replace('#', ''); return [0, 2, 4].map(i => parseInt(v.slice(i, i + 2), 16)); };
    const w = getComputedStyle(document.documentElement).getPropertyValue('--pista-w').trim();
    const pares = [
      ['pista', pal.pista, `color-mix(in srgb, var(--acc) ${w}, var(--bg))`],
      ['pastel', pal.pastel, 'color-mix(in srgb, var(--acc) 22%, var(--hoja))'],
      ['mezcla 50 %', pal.mix(pal.acc, 50, pal.pista), `color-mix(in srgb, ${pal.acc} 50%, ${pal.pista})`],
      ['mezcla 26 %', pal.mix(pal.acc, 26, pal.pista), `color-mix(in srgb, ${pal.acc} 26%, ${pal.pista})`],
      ['mezcla 85 %', pal.mix(pal.fer, 85, pal.pista), `color-mix(in srgb, ${pal.fer} 85%, ${pal.pista})`]
    ];
    const salida = pares.map(([n, js, css]) => { const a = hex(js), b = rgb(css); return { n, js: a, css: b, dif: Math.max(...a.map((v, i) => Math.abs(v - b[i]))) }; });
    sonda.remove();
    return salida;
  }, esquema);
  for (const esq of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: esq }); await esperar(250);
    const r = await compara(esq);
    H.ok(r.every(x => x.dif <= 1), `${esq === 'light' ? 'claro' : 'oscuro'}: pista, pastel y 3 mezclas coinciden con color-mix de CSS (diferencia máxima ${Math.max(...r.map(x => x.dif))} de 255)`, r.filter(x => x.dif > 1));
  }
  await page.emulateMedia({ colorScheme: 'light' }); await esperar(200);

  // =============== 6) el difuminado de verdad: se mide el color a lo largo del anillo ===============
  console.log('\n--- 6) el difuminado se mide píxel a píxel (sin rayas ni saltos)');
  // Se dibuja el SVG (sin el círculo del día) en un canvas y se lee el color en una circunferencia de radio 84, cada 0,05 días.
  // t = cuánto del camino «aro vacío → color de la regla» lleva ese píxel: 0 = aro vacío, 1 = regla a pleno color.
  const perfil = estilo => page.evaluate(async est => {
    E.ajustes.estiloAnillo = est; E.pintar();
    const svg = document.querySelector('#v-hoy .anillo svg').cloneNode(true);
    svg.querySelectorAll('.marca').forEach(n => n.remove());
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', '800'); svg.setAttribute('height', '800');
    const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    await img.decode();
    const pal = E.paletaAnillo(), hex = x => [0, 2, 4].map(i => parseInt(x.slice(1 + i, 3 + i), 16));
    const c = document.createElement('canvas'); c.width = c.height = 800; const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(); ctx.fillRect(0, 0, 800, 800); ctx.drawImage(img, 0, 0, 800, 800);
    const g = Anillo.geometria(E.pred, { fertil: true });
    const A = hex(pal.acc), P = hex(pal.pista), V = A.map((v, i) => v - P[i]), n2 = V.reduce((s, v) => s + v * v, 0);
    const datos = ctx.getImageData(0, 0, 800, 800).data, t = [];
    for (let x = 0.05; x < 9; x += 0.05) {
      const a = (x / g.L) * 2 * Math.PI - Math.PI / 2, px = Math.round(400 + 336 * Math.cos(a)), py = Math.round(400 + 336 * Math.sin(a)), i = (py * 800 + px) * 4;
      t.push(+(([0, 1, 2].reduce((s, k) => s + (datos[i + k] - P[k]) * V[k], 0)) / n2).toFixed(3));
    }
    E.ajustes.estiloAnillo = 'b1'; E.pintar();
    return { t, L: g.L, dur: g.dur, h: g.h, a: g.a };
  }, estilo);
  const maxSalto = t => Math.max(...t.slice(1).map((v, i) => Math.abs(v - t[i])));
  const sube = (t, de, hasta, tol) => { for (let i = Math.round(de / 0.05); i < Math.round(hasta / 0.05); i++) if (t[i + 1] < t[i] - tol) return false; return true; };
  const baja = (t, de, hasta, tol) => { for (let i = Math.round(de / 0.05); i < Math.round(hasta / 0.05); i++) if (t[i + 1] > t[i] + tol) return false; return true; };
  await h.siembra(dia(12), AJ);
  const perf = {};
  for (const e of ['b1', 'b2', 'b3']) perf[e] = await perfil(e);
  console.log(`       regla de ${perf.b2.dur} días, sube en ${perf.b2.a} y duda ±${perf.b2.h}; t cada medio día (B2): ` + perf.b2.t.filter((_, i) => i % 10 === 9).join(' '));
  for (const e of ['b1', 'b2', 'b3']) {
    const { t, a, dur, h: dh } = perf[e];
    const x = v => t[Math.round(v / 0.05) - 1];
    H.ok(sube(t, 0.05, a, 0.04), `${e.toUpperCase()}: durante los primeros ${a} días el color SUBE sin dientes de sierra ni rayas`);
    H.ok(Math.min(...t.slice(Math.round((a + 0.1) / 0.05) - 1, Math.round((dur - dh - 0.1) / 0.05))) >= 0.93, `${e.toUpperCase()}: en la meseta (días ${a} a ${dur - dh}) la regla está a pleno color (≥ 93 %)`, t.slice(Math.round(a / 0.05), Math.round((dur - dh) / 0.05)).filter(v => v < 0.93));
    H.ok(baja(t, dur - dh - 0.1, dur + dh + 0.3, 0.04), `${e.toUpperCase()}: al final de la regla el color BAJA sin rebotes`);
    H.ok(x(dur) > 0.35 && x(dur) < 0.65, `${e.toUpperCase()}: en el final medio de la regla (día ${dur}) lleva más o menos la mitad del color (${Math.round(x(dur) * 100)} %)`, x(dur));
    H.ok(x(dur + dh + 0.5) < 0.45, `${e.toUpperCase()}: pasado el final de la regla casi no queda color rosa (${Math.round(x(dur + dh + 0.5) * 100)} %)`, x(dur + dh + 0.5));
  }
  H.ok(maxSalto(perf.b2.t.slice(0, 140)) <= 0.16, `B2 (todo se disuelve): ningún salto de color entre muestras vecinas mayor de 16 % (máx. ${Math.round(maxSalto(perf.b2.t.slice(0, 140)) * 100)} %)`);
  H.ok(perf.b2.t[0] < 0.2, 'B2 empieza casi vacía (nace del aro): ' + Math.round(perf.b2.t[0] * 100) + ' %', perf.b2.t[0]);
  H.ok(perf.b1.t[0] > 0.18 && perf.b1.t[0] < 0.5, 'B1 empieza con el rosa pálido de la cápsula fantasma (~26 %): ' + Math.round(perf.b1.t[0] * 100) + ' %', perf.b1.t[0]);
  H.ok(perf.b3.t[0] > 0.05 && perf.b3.t[0] < 0.3, 'B3 (plumas) empieza con un rastro suave (~14 %): ' + Math.round(perf.b3.t[0] * 100) + ' %', perf.b3.t[0]);

  // =============== 7) retraso en pantalla ===============
  console.log('\n--- 7) retraso: el anillo se estira un día y el texto dice «Esperando regla»');
  const hoyInfo = () => page.evaluate(() => {
    const g = Anillo.geometria(E.pred, { fertil: E.ajustes.fertil });
    return { titulo: document.querySelector('#v-hoy .anillo-titulo').innerText.trim(), sub: document.querySelector('#v-hoy .anillo-sub').innerText.trim(),
      aria: document.querySelector('#v-hoy .anillo svg').getAttribute('aria-label'), L: g && g.L, L0: g && g.L0, estado: E.pred.estado, retraso: E.pred.retraso, pagina: document.querySelector('#v-hoy').innerText };
  });
  await h.siembra(dia(28), AJ);
  let r = await hoyInfo();
  H.ok(r.titulo === 'Próxima regla mañana' && r.L === 28 && r.aria === 'Día 28 de un ciclo estimado de 28 días', 'día 28: «Próxima regla mañana», anillo de 28', [r.titulo, r.L, r.aria]);
  await h.siembra(dia(29), AJ);
  r = await hoyInfo();
  H.ok(r.titulo === 'Tu regla debería llegar hoy' && r.L === 29 && r.retraso === 0, 'día 29 (el previsto): «Tu regla debería llegar hoy» y el anillo ya mide 29', [r.titulo, r.L]);
  H.ok(r.aria === 'Día 29 del ciclo', 'VoiceOver dice «Día 29 del ciclo» (ya no «de un ciclo estimado de 28 días», que sería falso)', r.aria);
  await h.siembra(dia(30), AJ);
  r = await hoyInfo();
  H.ok(r.estado === 'retraso' && r.retraso === 1, 'día 30: el motor dice «retraso» de 1 día', [r.estado, r.retraso]);
  H.ok(r.titulo === 'Esperando regla', 'el titular dice «Esperando regla» (ya no «Esperando tu próxima regla»)', r.titulo);
  H.ok(r.sub === 'Fase lútea. Si ya te ha bajado, anótalo.', 'debajo: «Fase lútea. Si ya te ha bajado, anótalo.»', r.sub);
  H.ok(r.L === 29 && r.L0 === 28, 'el anillo mide 29 (28 + 1 día) y el ciclo previsto sigue siendo 28', [r.L, r.L0]);
  const fase = await page.$$eval('#v-hoy .fase-carta, #v-hoy [class*=fase]', l => l.map(x => x.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | '));
  H.ok(/fase lútea/i.test(fase), 'la tarjeta de fase también dice «fase lútea»: no se contradicen', fase.slice(0, 160));
  H.ok(/Esperada hoy/.test(r.pagina), 'Detalles: «Próxima regla — Esperada hoy»', r.pagina.slice(-300));
  H.ok(!/retraso de|días de retraso|llevas \d+ días/i.test(r.pagina), 'en toda la pantalla no aparece «retraso de N días» ni ninguna cuenta alarmante (decisión de Yan en la V10)');
  await h.siembra(dia(45), AJ);
  r = await hoyInfo();
  H.ok(r.titulo === 'Esperando regla' && r.L === 29 && r.aria === 'Día 45 del ciclo', 'día 45 (16 de retraso): sigue en «Esperando regla» y el anillo NO sigue creciendo (29)', [r.titulo, r.L, r.aria]);
  await h.siembra(dia(30), { ...AJ, perimenopausia: true });
  r = await hoyInfo();
  H.ok(r.titulo === 'Esperando regla' && r.sub === 'En la perimenopausia los ciclos pueden alargarse. Si te baja, anótala.', 'con perimenopausia: «Esperando regla» + «En la perimenopausia los ciclos pueden alargarse…»', [r.titulo, r.sub]);
  await h.siembra(dia(70), AJ);
  r = await hoyInfo();
  H.ok(r.estado === 'desactualizado' && r.L === null && await page.$('#v-hoy .anillo svg') !== null, 'con la regla muy atrasada (día 70) no hay anillo de ciclo pero la página no se rompe', [r.estado, r.L]);
  await h.siembra([], AJ);
  r = await hoyInfo();
  H.ok(r.titulo === 'Anota tu primera regla' && r.L === null, 'sin datos: «Anota tu primera regla» y un aro vacío', r.titulo);
  H.ok(!h.errores.length, 'sin errores de consola en el retraso ni en los casos raros', h.errores);

  // =============== 8) lo que no cambia: calendario y 320 px ===============
  console.log('\n--- 8) el calendario no cambia y el anillo cabe en 320 px');
  await h.siembra(dia(12), AJ);
  await h.tab('calendario');
  const cal = await page.evaluate(() => ({ anillos: document.querySelectorAll('#v-calendario .arco-regla, #v-calendario svg[data-estilo]').length, celdas: document.querySelectorAll('#v-calendario .dia, #v-calendario [data-fecha]').length }));
  H.ok(cal.anillos === 0 && cal.celdas > 25, 'el calendario no usa el anillo (sigue como en la V10)', cal);
  await h.tab('hoy');
  await page.setViewportSize({ width: 320, height: 640 }); await esperar(300);
  for (const e of ['hoy', 'web', 'b1', 'b2', 'b3']) {
    await E_(`E.ajustes.estiloAnillo = '${e}'; E.pintar();`);
    const m = await page.evaluate(() => { const r = document.querySelector('#v-hoy .anillo svg').getBoundingClientRect(); return { w: Math.round(r.width), x1: Math.round(r.right), scroll: document.documentElement.scrollWidth }; });
    H.ok(m.x1 <= 320 && m.scroll <= 320, `320 px, estilo ${e}: el anillo (${m.w} px) cabe y no hay desplazamiento lateral`, m);
  }
  await page.setViewportSize({ width: 390, height: 844 }); await esperar(200);

  // =============== 9) rapidez ===============
  console.log('\n--- 9) cuánto tarda en pintarse');
  await h.siembra(dia(15), AJ);
  const t = await E_(`(() => { const r = {}; for (const e of Anillo.ESTILOS) { E.ajustes.estiloAnillo = e; const t0 = performance.now(); for (let i = 0; i < 20; i++) E.pintar(); r[e] = +((performance.now() - t0) / 20).toFixed(1); } E.ajustes.estiloAnillo = 'b1'; E.pintar(); return r; })()`);
  console.log('       milisegundos por repintado de TODA la app (este ordenador, sin iPhone): ' + JSON.stringify(t));
  H.ok(Object.values(t).every(v => v < 150), 'repintar toda la app tarda menos de 150 ms con cualquier estilo (en este ordenador; en el iPhone puede ser distinto)', t);
  H.ok(!h.errores.length, 'sin errores de consola en toda la prueba', h.errores);

  const r2 = H.resumen(); console.log(`\n${r2.fallos ? 'HAY FALLOS: ' + r2.fallos : 'Todo correcto'} (${r2.aciertos + r2.fallos} comprobaciones)`);
  await H.cerrar(h);
})().catch(e => { console.log('EXCEPCIÓN', e); process.exit(1); });
