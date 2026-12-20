// V10.8 · probabilidad de embarazo TODOS los días, «mantén pulsado y desliza» por el anillo, Personalizar sin desplegables visibles y «Acerca de».
// Navegador con iPhone simulado (Chromium: aquí no hay WebKit ni dedo real). Datos siempre inventados (fechas relativas a hoy).
// Los toques se mandan con el protocolo del navegador (CDP), que genera eventos táctiles de verdad (touchstart / touchmove / touchend).
const fs = require('fs');
const H = require('./h8.js');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
(async () => {
  const h = await H.iniciar({ dsf: 1 }); const { page, esperar, toque } = h;
  // Espías (se instalan ANTES de cargar la app y en cada recarga): cuántas veces se pide vibrar y si el anillo cancela el scroll (defaultPrevented)
  await page.addInitScript(() => {
    window.__vib = [];
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: n => { window.__vib.push(n); return true; } });
    window.__pm = [];
    document.addEventListener('DOMContentLoaded', () => document.addEventListener('touchmove', e => window.__pm.push(e.defaultPrevented), { passive: true }));
  });
  await h.arranque();
  const E_ = expr => page.evaluate(expr);
  const texto = sel => page.$eval(sel, e => e.innerText.replace(/\s+/g, ' ').trim());
  const ciclos = off => [...H.reglaDe(off - 84), ...H.reglaDe(off - 56), ...H.reglaDe(off - 28), ...H.reglaDe(off)];
  const dia = d => ciclos(-(d - 1));                                  // hoy = día d del ciclo (ciclos de 28 días, reglas de 5)
  const AJ = { ultimaCopia: H.hoyF };                                  // con copia hecha: sin aviso de copia

  // =============== 1) la probabilidad sale TODOS los días ===============
  console.log('\n--- 1) probabilidad de embarazo cada día (Baja, Media, Alta, Máxima)');
  const prob = () => page.evaluate(() => {
    const p = document.querySelector('#v-hoy .prob-hoy'); if (!p) return null;
    const e = p.querySelector('.etq'); return { txt: e.textContent, nivel: e.dataset.nivel, aviso: p.querySelector('small').textContent };
  });
  const casos = [[1, 'Baja'], [9, 'Media'], [12, 'Alta'], [15, 'Máxima'], [17, 'Media'], [22, 'Baja']];
  for (const [d, nivel] of casos) {
    await h.siembra(dia(d), AJ);
    const p = await prob();
    H.ok(p && p.txt === nivel && p.nivel === nivel.toLowerCase().replace('á', 'a'), `día ${d} del ciclo: «Probabilidad de embarazo hoy: ${nivel}»`, p);
    H.ok(p && /Es una estimación, no un anticonceptivo\./.test(p.aviso), `día ${d}: lleva SIEMPRE el aviso «Es una estimación, no un anticonceptivo»`, p && p.aviso);
    const imposible = p && /no quiere decir «imposible»/.test(p.aviso);
    H.ok(imposible === (nivel === 'Baja' || nivel === 'Media'), `día ${d}: «Baja» y «Media» avisan de que no quieren decir «imposible» (y Alta / Máxima no lo necesitan)`, p && p.aviso);
  }
  // cuándo NO sale
  await h.siembra(dia(12), { ...AJ, fertil: false });
  H.ok((await prob()) === null, 'con «Mostrar ventana fértil» desactivado no sale probabilidad (el usuario no quiere hablar de fertilidad)');
  await h.siembra(ciclos(-34), AJ);
  H.ok((await texto('#v-hoy .anillo-titulo')) === 'Esperando regla' && (await prob()) === null, 'con retraso («Esperando regla») no sale: sería adivinar con la regla ya pasada');
  await h.siembra([], AJ);
  H.ok((await prob()) === null, 'sin ninguna regla anotada no sale (no hay ciclo del que calcular)');
  await h.siembra(ciclos(-59), { ...AJ, embarazo: { fur: H.mas(-60) } });
  H.ok((await prob()) === null, 'en modo embarazo no sale');
  // «Quitar frases orientativas»: se acorta la nota de abajo pero el aviso de la probabilidad se QUEDA
  await h.siembra(dia(12), { ...AJ, sinFrases: true });
  const pf = await prob();
  H.ok(pf && /Es una estimación, no un anticonceptivo\./.test(pf.aviso) && /Estimación basada en 3 ciclos anotados\.$/.test(await texto('#v-hoy .note')), 'con «Quitar frases orientativas» la nota se acorta, pero el aviso de la probabilidad se mantiene', [pf, await texto('#v-hoy .note')]);
  await h.siembra(dia(12), AJ);
  await page.screenshot({ path: H.SHOT + '108-prob-hoy.png' });

  // =============== 2) mantén pulsado y desliza por el anillo ===============
  console.log('\n--- 2) deslizar por el anillo (mantener pulsado)');
  const L = await E_(`Anillo.geometria(E.pred, { fertil: true }).L`);
  H.ok(L === 28, 'el anillo de prueba tiene 28 días', L);
  // el centro del dibujo y el radio del aro (84 de 200 en el dibujo) en coordenadas de pantalla; el punto medio del día n
  const geoPantalla = () => page.$eval('#v-hoy .anillo svg', s => { const r = s.getBoundingClientRect(); return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, R: r.width * 84 / 200 }; });
  const punto = async (n, L = 28, k = 1) => { const g = await geoPantalla(); const a = (n - 0.5) / L * 2 * Math.PI; return [g.cx + g.R * k * Math.sin(a), g.cy - g.R * k * Math.cos(a)]; };
  const centro = () => page.evaluate(() => { const c = document.querySelector('#v-hoy .anillo-centro'); return { t: c.innerText.replace(/\s+/g, ' ').trim(), live: c.getAttribute('aria-live'), titulo: (c.querySelector('.anillo-titulo') || {}).textContent, sub: (c.querySelector('.anillo-sub') || {}).textContent, fecha: (c.querySelector('.anillo-fecha') || {}).textContent, prob: (c.querySelector('.anillo-prob .etq') || {}).textContent }; });
  const explorando = () => E_(`document.querySelector('#v-hoy .anillo').classList.contains('explorando')`);
  const vibraciones = () => E_(`window.__vib.length`);
  await page.evaluate(() => window.scrollTo(0, 0));
  const inicial = await centro();
  console.log('       centro del anillo antes de tocar:', inicial.t);

  // 2a) pulsación larga: se activa pasado ~0,35 s
  const v0 = await vibraciones();
  const [x12, y12] = await punto(12);
  await toque.inicio([[x12, y12]]);
  await esperar(150);
  H.ok(!(await explorando()), 'a los 150 ms todavía NO está activo (hay que mantener el dedo un poquito)');
  await esperar(330);
  H.ok(await explorando(), 'pasados ~0,5 s con el dedo quieto: el anillo entra en modo «explorar» (clase .explorando)');
  let c = await centro();
  H.ok(c.titulo === 'Día 12' && /^Hoy · /.test(c.fecha) && c.sub === 'Fase folicular' && c.prob === 'Alta', 'bajo el dedo (día 12 = hoy): «Día 12», «Hoy · …», fase folicular y probabilidad Alta', c);
  H.ok(c.live === 'off', 'mientras se explora, el centro NO anuncia cada cambio a VoiceOver (aria-live off)', c.live);
  H.ok((await vibraciones()) === v0 + 1, 'al activarse pide UNA vibración (día 12)', [v0, await vibraciones()]);
  // 2b) mover el dedo: cada día cambia el centro; vibra una vez por cambio de día
  const resultados = {};
  for (const d of [15, 23, 3, 9, 17]) {
    const antes = await vibraciones();
    const [x, y] = await punto(d);
    await toque.mover([[x, y]]); await esperar(80);
    c = await centro(); resultados[d] = c;
    H.ok(c.titulo === 'Día ' + d, `dedo sobre el día ${d}: el centro dice «Día ${d}»`, c.titulo);
    H.ok((await vibraciones()) === antes + 1, `…y vibra una vez al cambiar a ese día`, [antes, await vibraciones()]);
    // el círculo del día se pega al dedo (se mueve con transform; el anillo no se repinta)
    const m = await page.$eval('#v-hoy .anillo .marca', e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, tr: e.getAttribute('transform') }; });
    const dist = Math.hypot(m.x - x, m.y - y);
    H.ok(dist < 14 && m.tr, `…y el círculo del día se coloca bajo el dedo (a ${Math.round(dist)} px; transform ${m.tr})`, [dist, m.tr]);
  }
  H.ok(resultados[15].prob === 'Máxima' && resultados[23].prob === 'Baja' && resultados[9].prob === 'Media' && resultados[17].prob === 'Media', 'las probabilidades por día son las de la tabla (15: Máxima, 23: Baja, 9: Media, 17: Media)', Object.fromEntries(Object.entries(resultados).map(([d, r]) => [d, r.prob])));
  H.ok(resultados[23].sub === 'Fase lútea' && resultados[3].sub === 'Fase menstrual' && resultados[15].sub === 'Fase ovulatoria' && resultados[9].sub === 'Fase folicular', 'y las fases también (23 lútea, 3 menstrual, 15 ovulatoria, 9 folicular)', Object.fromEntries(Object.entries(resultados).map(([d, r]) => [d, r.sub])));
  H.ok(/^(dom|lun|mar|mié|jue|vie|sáb) \d{1,2} (ene|feb|mar|abr|may|jun|jul|ago|sep|sept|oct|nov|dic)/.test(resultados[23].fecha), 'la fecha de cada día lleva día de la semana y fecha («jue 12 dic»)', resultados[23].fecha);
  // mover dentro del mismo día: no vuelve a vibrar
  const antesIgual = await vibraciones();
  const [xa, ya] = await punto(17, 28, 1.0);
  await toque.mover([[xa + 1, ya + 1]]); await esperar(60); await toque.mover([[xa - 1, ya]]); await esperar(60);
  H.ok((await vibraciones()) === antesIgual, 'moverse dentro del mismo día NO vuelve a vibrar', [antesIgual, await vibraciones()]);
  // el dedo en el hueco central (no hay día): no cambia nada
  const g = await geoPantalla();
  await toque.mover([[g.cx, g.cy]]); await esperar(60);
  H.ok((await centro()).titulo === 'Día 17', 'con el dedo justo en el centro (no hay día ahí) se queda en el último día (17)');
  // el dedo lejos del aro (en la fila de botones, p. ej.): sigue valiendo el ÁNGULO, el anillo no deja de responder
  const [xf, yf] = await punto(2, 28, 1.6);
  await toque.mover([[xf, yf]]); await esperar(60);
  H.ok((await centro()).titulo === 'Día 2', 'el dedo puede salirse del aro: solo importa el ángulo (día 2 aunque estés fuera)', (await centro()).titulo);
  await page.screenshot({ path: H.SHOT + '108-deslizando.png' });
  const pm = await E_(`window.__pm`);
  H.ok(pm.length > 5 && pm.every(x => x === true), 'durante la exploración TODOS los touchmove se cancelan (la página no se desplaza bajo el dedo)', pm);
  // 2c) soltar: todo vuelve a hoy
  await toque.fin(); await esperar(120);
  H.ok(!(await explorando()), 'al soltar sale del modo explorar');
  c = await centro();
  H.ok(c.t === inicial.t && c.live === 'polite', 'el centro vuelve EXACTAMENTE a lo de antes («' + inicial.t + '») y VoiceOver vuelve a oír los cambios (aria-live polite)', [c.t, c.live]);
  H.ok((await page.$eval('#v-hoy .anillo .marca', e => e.getAttribute('transform'))) === null && (await E_(`document.querySelector('#v-hoy .anillo').dataset.dia`)) === undefined, 'el círculo del día vuelve a su sitio (sin transform) y no queda el dato del día explorado');
  H.ok(await page.$('#v-hoy .prob-hoy') !== null && (await texto('#v-hoy .prob-hoy .etq')) === 'Alta', 'y la línea de probabilidad de hoy sigue donde estaba (Alta)');

  // 2d) un movimiento rápido (scroll) NO activa nada
  await E_(`window.__pm.length = 0`);
  const v1 = await vibraciones();
  await toque.deslizar(x12, y12, x12, y12 - 60, 6, 15);
  await esperar(500);
  await E_(`window.scrollTo(0, 0)`); await esperar(100);                     // el scroll de verdad movió la página: se vuelve arriba para que las coordenadas sigan valiendo
  H.ok(!(await explorando()) && (await vibraciones()) === v1, 'si mueves el dedo enseguida (es un scroll) no se activa ni vibra', [await explorando(), v1, await vibraciones()]);
  const pm2 = await E_(`window.__pm`);
  H.ok(pm2.length > 0 && pm2.every(x => x === false), 'y el anillo NO cancela el scroll (la página se mueve con normalidad)', pm2);
  // 2e) un toque corto (tap) tampoco
  await toque.inicio([[x12, y12]]); await esperar(80); await toque.fin(); await esperar(500);
  H.ok(!(await explorando()), 'un toque corto no activa nada (y el reloj de la pulsación larga se cancela: no se activa después)');
  // 2f) dos dedos (pellizco) no activan
  const [px, py] = await punto(12);
  await toque.inicio([[px - 20, py], [px + 20, py]]); await esperar(600);
  H.ok(!(await explorando()), 'dos dedos no activan el modo explorar');
  await toque.fin(); await esperar(100);
  // 2g) cancelar el toque (touchcancel) también deja todo como estaba
  await toque.inicio([[x12, y12]]); await esperar(500);
  H.ok(await explorando(), 'se vuelve a activar con otra pulsación larga');
  await h.cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); await esperar(100);
  H.ok(!(await explorando()) && (await centro()).t === inicial.t, 'si el sistema cancela el toque (llamada, gesto del sistema…) también vuelve todo a hoy');
  // 2h) con el ratón (para probar en el ordenador): pulsar y arrastrar sin esperar
  await page.mouse.move(x12, y12); await page.mouse.down(); await esperar(60);
  const [xr, yr] = await punto(20);
  await page.mouse.move(xr, yr, { steps: 4 }); await esperar(60);
  H.ok((await explorando()) && (await centro()).titulo === 'Día 20', 'con el ratón también: pulsar y arrastrar enseña el día 20', await centro());
  await page.mouse.up(); await esperar(100);
  H.ok(!(await explorando()) && (await centro()).t === inicial.t, 'y al soltar el ratón vuelve a hoy');
  // 2i) se puede explorar dos veces seguidas y los números no se acumulan
  await toque.inicio([[xr, yr]]); await esperar(500);
  H.ok((await centro()).titulo === 'Día 20', 'segunda pulsación larga: funciona igual (día 20)');
  await toque.fin(); await esperar(100);
  H.ok((await centro()).t === inicial.t, 'y vuelve otra vez a hoy');
  // 2j) la página sigue viva: el repintado (cambiar de pestaña y volver) deja el anillo con su gesto
  await h.tab('calendario'); await h.tab('hoy');
  const [xq, yq] = await punto(6);
  await toque.inicio([[xq, yq]]); await esperar(500);
  H.ok((await explorando()) && (await centro()).titulo === 'Día 6', 'tras ir al calendario y volver, el anillo repintado sigue pudiéndose explorar (día 6)', await centro());
  await toque.fin(); await esperar(100);
  H.ok(!h.errores.length, 'sin errores de consola en toda la exploración', h.errores);

  // 2k) casos donde NO debe explorarse o debe hacerlo con menos datos
  await h.siembra([], AJ);
  const antesNada = await E_(`document.querySelector('#v-hoy .anillo').outerHTML.length`);
  const gb = await geoPantalla();
  await toque.inicio([[gb.cx + gb.R, gb.cy]]); await esperar(500);
  H.ok(!(await explorando()), 'sin datos (sin ninguna regla) el anillo no se explora');
  await toque.fin();
  await h.siembra(ciclos(-59), { ...AJ, embarazo: { fur: H.mas(-60) } });
  const ge = await geoPantalla();
  await toque.inicio([[ge.cx + ge.R, ge.cy]]); await esperar(500);
  H.ok(!(await explorando()), 'en modo embarazo (anillo de progreso) tampoco');
  await toque.fin();
  await h.siembra(ciclos(-34), AJ);                                    // retraso: hoy = día 35, el anillo mide 29
  const Lr = await E_(`Anillo.geometria(E.pred, { fertil: true }).L`);
  const [xr5, yr5] = await punto(5, Lr);
  await toque.inicio([[xr5, yr5]]); await esperar(500);
  c = await centro();
  H.ok((await explorando()) && c.titulo === 'Día 5' && c.sub === 'Fase menstrual' && c.prob === undefined, 'con retraso se puede explorar (día 5, fase menstrual) y no se inventa una probabilidad', c);
  await toque.fin(); await esperar(100);
  H.ok((await texto('#v-hoy .anillo-titulo')) === 'Esperando regla', 'y al soltar vuelve a «Esperando regla»');
  await h.siembra(dia(12), { ...AJ, fertil: false });
  const [xn, yn] = await punto(23);
  await toque.inicio([[xn, yn]]); await esperar(500);
  c = await centro();
  H.ok((await explorando()) && c.titulo === 'Día 23' && c.prob === undefined, 'con la ventana fértil desactivada se explora igual pero sin probabilidad', c);
  await toque.fin(); await esperar(100);

  // =============== 3) Personalizar: subpáginas, sin plumas, desplegables ocultos pero vivos ===============
  console.log('\n--- 3) Personalizar');
  await h.siembra(dia(12), AJ);
  const aPers = async () => { await h.tab('ajustes'); await h.tab('ajustes'); await page.click('#v-ajustes [data-ir=personalizar]'); await esperar(150); };
  await aPers();
  const filas = await page.$$eval('#v-ajustes .lista-nav .fila-nav', l => l.map(b => b.dataset.arg));
  H.ok(filas.join() === '@aspecto,@registro' && (await page.$$('#v-ajustes [data-fmt]')).length === 0 && (await page.$$('#v-ajustes .acordeon')).length === 0, 'Personalizar: dos filas con flecha (Aspecto de Hoy, Registro del día) y NINGÚN conmutador ni desplegable a la vista', filas);
  // aunque en la V10.5 hubieras guardado «desplegables», sigue saliendo en subpáginas
  await E_(`E.guardarAjuste('formatoPers', 'acordeon')`); await aPers();
  H.ok((await page.$$('#v-ajustes .acordeon')).length === 0 && (await page.$$('#v-ajustes .lista-nav .fila-nav')).length === 2, 'con «formatoPers = acordeon» guardado (de la V10.5) sigue saliendo en subpáginas: nadie se queda atrapada');
  // …pero el código de los desplegables se conserva: con el gancho encendido vuelven (solo para quien lo pida a propósito)
  await E_(`E.opcionesPers.mostrarConmutador = true`); await aPers();
  H.ok((await page.$$('#v-ajustes .acordeon')).length === 2 && (await page.$$('#v-ajustes [data-fmt]')).length === 2, 'el código de los desplegables se conserva: con E.opcionesPers.mostrarConmutador = true vuelven (y el conmutador también)');
  await E_(`E.opcionesPers.mostrarConmutador = false; E.guardarAjuste('formatoPers', 'sub')`); await aPers();
  // aspecto: 4 anillos, sin plumas
  await page.click('#v-ajustes [data-arg="@aspecto"]'); await esperar(150);
  const est = await page.$$eval('#v-ajustes .opc-lista button[data-estilo]', l => l.map(b => b.dataset.estilo));
  H.ok(est.join() === 'hoy,web,b1,b2', 'Aspecto de Hoy ofrece 4 anillos (la de hoy, la de la web, B1, B2): las plumas (B3) ya no están', est);
  H.ok(!/plumas|B3/i.test(await texto('#v-ajustes')), 'y no queda ninguna mención a «plumas» ni a B3 en la página');
  // un «b3» guardado de la V10.5 se dibuja como B1 y la copia/restauración lo descarta
  await E_(`E.guardarAjuste('estiloAnillo', 'b3')`); await h.tab('hoy');
  const e3 = await E_(`document.querySelector('#v-hoy .anillo svg').dataset.estilo`);
  H.ok(e3 === 'b1', 'si en tu móvil quedó guardado «b3» (V10.5), Hoy dibuja B1 en su lugar (sin errores ni anillo vacío)', e3);
  H.ok(!('estiloAnillo' in await E_(`E.copia.sanearAjustes({ estiloAnillo: 'b3' })`)), 'y una copia de seguridad que traiga «b3» no lo guarda (se queda B1 por defecto)');
  await E_(`E.guardarAjuste('estiloAnillo', 'b1')`);

  // =============== 4) Acerca de ===============
  console.log('\n--- 4) Acerca de');
  await h.tab('ajustes'); await h.tab('ajustes'); await page.click('#v-ajustes [data-ir=acerca]'); await esperar(300);
  const ac = await texto('#v-ajustes');
  H.ok(ac.includes('Emilia 10.8'), 'dice «Emilia 10.8»');
  const bloques = await page.$$eval('#v-ajustes h2.sec', l => l.map(h => h.textContent));
  H.ok(bloques.slice(0, 3).join('|') === 'Gracias|¿Por qué Emilia?|Si quieres apoyarme', 'el texto de Yan va en tres bloques con título: Gracias, ¿Por qué Emilia? y Si quieres apoyarme', bloques);
  const parrafos = await page.$$eval('#v-ajustes .acerca-texto p', l => l.map(p => p.textContent));
  H.ok(parrafos.length === 5 && parrafos.every(p => p.length > 30), 'en 5 párrafos (1 + 2 + 2), no en un bloque de texto seguido', parrafos.map(p => p.length));
  H.ok(parrafos[0].startsWith('Gracias por usar Emilia. Este proyecto nació como un regalo para mi novia') && /haré todo lo que pueda\.$/.test(parrafos[0]), 'primer párrafo: «Gracias por usar Emilia. Este proyecto nació como un regalo para mi novia…» (con tildes)', parrafos[0]);
  H.ok(/«Para ti»/.test(parrafos[1]) && /más delicados/.test(parrafos[1]) && /críticas/.test(parrafos[1]) && /propósito/.test(parrafos[2]) && /dedicación/.test(parrafos[2]) && /pipas o a una cena/.test(parrafos[3]) && /excelente día/.test(parrafos[4]), 'ortografía corregida: «Para ti», más, críticas, propósito, dedicación, día…', parrafos);
  const faltas = [/\baqui\b/, /\bhare\b/, /\bescribeme\b/, /dedicacion/, /proposito/, /\bmas\b/, /\bdia\b/, /Por Que/, /\bsalian\b/, /\bvendian\b/, /\bagradeceria\b/, /\bcriticas\b/];
  H.ok(!faltas.some(r => r.test(parrafos.join(' '))), 'no queda ninguna de las faltas del texto original (aqui, hare, escribeme, dedicacion, proposito, mas, dia…)', faltas.filter(r => r.test(parrafos.join(' '))).map(String));
  H.ok(!/Si se te ocurre cualquier mejora, cuéntamela/.test(ac), 'la frase provisional de la V10.8 ya no está');
  H.ok((await page.$$('#v-ajustes a[href]')).length === 0, 'sin enlaces mientras el correo de contacto esté vacío (no hay ningún enlace roto ni a ningún sitio de internet)');
  H.ok(/Powered by Claude/.test(ac) && (await texto('#v-ajustes .powered')) === 'Powered by Claude', 'lleva «Powered by Claude» (último elemento de la página)');
  H.ok(/Tu privacidad/.test(ac) && /no envía nada a ningún sitio/.test(ac), 'lleva el bloque «Tu privacidad»');
  H.ok(/Novedades de la 10\.8/.test(ac) && (await page.$$('#v-ajustes .novedades li')).length === 4, 'lleva «Novedades de la 10.8» con 4 puntos');
  // la firma: el logo 97 con sus colores (sin placa), una imagen para el modo claro y otra para el oscuro
  const firma = () => page.evaluate(() => {
    const f = document.querySelector('#v-ajustes .firma-acerca'), c = f.querySelector('img.firma-claro'), o = f.querySelector('img.firma-oscuro');
    const vis = i => { const r = i.getBoundingClientRect(); return getComputedStyle(i).display !== 'none' && r.width > 0; };
    return { aria: f.getAttribute('aria-label'), role: f.getAttribute('role'), alts: [c.alt, o.alt], claro: vis(c), oscuro: vis(o), cw: c.naturalWidth, ow: o.naturalWidth, ancho: Math.round((vis(c) ? c : o).getBoundingClientRect().width), fondo: getComputedStyle(f).backgroundImage };
  });
  let fm = await firma();
  H.ok(fm.claro && !fm.oscuro && fm.cw === 860 && fm.ow === 860 && fm.ancho > 250 && fm.aria === 'Escipión Apps, by Sensei-Financiero' && fm.role === 'img' && fm.alts.join('') === '' && fm.fondo === 'none', 'firma en modo claro: se ve el logo 97 de colores (firma-color.svg, sin placa de fondo), carga entero (860 px) y VoiceOver lee «Escipión Apps, by Sensei-Financiero» una sola vez', fm);
  await page.emulateMedia({ colorScheme: 'dark' }); await esperar(150);
  fm = await firma();
  H.ok(!fm.claro && fm.oscuro, 'en modo oscuro (del iPhone) se cambia a firma-oscuro.svg (las letras claras)', fm);
  await page.emulateMedia({ colorScheme: 'light' }); await E_(`document.documentElement.dataset.tema = 'oscuro'`); await esperar(100);
  fm = await firma();
  H.ok(!fm.claro && fm.oscuro, 'con el tema «oscuro» forzado en Ajustes (aunque el iPhone esté en claro) también sale la oscura', fm);
  await page.emulateMedia({ colorScheme: 'dark' }); await E_(`document.documentElement.dataset.tema = 'claro'`); await esperar(100);
  fm = await firma();
  H.ok(fm.claro && !fm.oscuro, 'con el tema «claro» forzado (aunque el iPhone esté en oscuro) sale la de colores', fm);
  await page.emulateMedia({ colorScheme: 'light' }); await E_(`document.documentElement.removeAttribute('data-tema')`); await esperar(100);
  H.ok((await page.$$('#v-ajustes [data-acc=buscar]')).length === 1, 'sigue el botón «Buscar actualización»');
  await page.screenshot({ path: H.SHOT + '108-acerca.png' });
  // —— accesibilidad
  const axe = async () => { await page.evaluate(AXE); return page.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] } })).violations.map(v => ({ id: v.id, nodos: v.nodes.map(n => n.target.join(' ')).slice(0, 4) }))); };
  const NUEVO = /prob-hoy|anillo-prob|anillo-fecha|peq-etq|etq|firma|powered|novedades|acerca-texto|ala-cab|regalo|#carga|pm-/;
  console.log('\n--- 5) accesibilidad con axe-core (solo lo nuevo)');
  for (const esquema of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: esquema }); await esperar(250);
    for (const [nombre, ir] of [
      ['Hoy con probabilidad', async () => { await h.tab('hoy'); }],
      ['Hoy explorando el anillo', async () => { await h.tab('hoy'); const [x, y] = await punto(16); await toque.inicio([[x, y]]); await esperar(500); }],
      ['Acerca de', async () => { await toque.fin().catch(() => {}); await h.tab('ajustes'); await h.tab('ajustes'); await page.click('#v-ajustes [data-ir=acerca]'); }]]) {
      await ir(); await esperar(200);
      const viol = await axe();
      const nuevas = viol.filter(x => x.nodos.some(n => NUEVO.test(n)));
      if (viol.length) console.log(`       (${esquema}) ${nombre}: axe ve ${viol.map(x => x.id + ' ' + x.nodos[0]).join('; ')}`);
      H.ok(nuevas.length === 0, `axe ${esquema === 'light' ? 'claro' : 'oscuro'} · ${nombre}: ninguna violación en lo nuevo`, nuevas);
      await toque.fin().catch(() => {}); await esperar(80);
    }
  }
  await page.emulateMedia({ colorScheme: 'light' }); await esperar(150);
  await h.tab('hoy');

  // 320 px: lo nuevo no desborda
  console.log('\n--- 6) 320 px');
  await page.setViewportSize({ width: 320, height: 568 }); await esperar(250);
  await h.siembra(dia(15), AJ);
  const sinDesborde = async n => { const r = await page.evaluate(() => ({ sw: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), cw: document.documentElement.clientWidth })); H.ok(r.sw <= r.cw, `320 px: ${n} no desborda`, r); };
  await sinDesborde('Hoy con probabilidad');
  const [x320, y320] = await punto(23);
  await toque.inicio([[x320, y320]]); await esperar(500);
  c = await centro();
  H.ok((await explorando()) && c.titulo === 'Día 23', '320 px: se puede explorar (día 23)', c);
  const caja = await page.evaluate(() => { const c = document.querySelector('#v-hoy .anillo-centro').getBoundingClientRect(), s = document.querySelector('#v-hoy .anillo svg').getBoundingClientRect(); return { cw: c.width, ch: c.height, sw: s.width, ox: document.querySelector('#v-hoy .anillo-centro').scrollWidth, cl: document.querySelector('#v-hoy .anillo-centro').clientWidth }; });
  H.ok(caja.ox <= caja.cl + 1 && caja.cw <= caja.sw, 'y el texto del centro (4 líneas) cabe dentro del anillo sin desbordar', caja);
  await page.screenshot({ path: H.SHOT + '108-deslizando-320.png' });
  await toque.fin(); await esperar(100);
  await h.tab('ajustes'); await h.tab('ajustes'); await page.click('#v-ajustes [data-ir=acerca]'); await esperar(150);
  await sinDesborde('Acerca de');
  await page.setViewportSize({ width: 390, height: 844 }); await esperar(200);

  H.ok(!h.errores.length, 'sin errores de consola en toda la prueba', h.errores);
  const r2 = H.resumen(); console.log(`\n${r2.fallos ? 'HAY FALLOS: ' + r2.fallos : 'Todo correcto'} (${r2.aciertos + r2.fallos} comprobaciones)`);
  await H.cerrar(h);
})().catch(e => { console.log('EXCEPCIÓN', e); process.exit(1); });
