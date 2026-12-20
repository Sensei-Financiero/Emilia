// V10 · aviso de copia de seguridad (30 días · tocar lleva a copia · X = 3 días · siguientes X = 3 meses · hacer copia reinicia ·
// el contador es local y no viaja en la copia) y botón de Análisis hacia el Historial de reglas.
// Navegador con iPhone simulado. Datos siempre inventados (fechas relativas a hoy).
const fs = require('fs');
const H = require('./h8.js');
(async () => {
  const h = await H.iniciar({ dsf: 1 }); const { page, esperar } = h;
  await h.arranque();
  const E_ = expr => page.evaluate(expr);
  const texto = sel => page.$eval(sel, e => e.innerText.replace(/\s+/g, ' ').trim());
  const hayBanner = () => page.$('#v-hoy .banner.copia').then(x => x !== null);
  const recarga = async () => { await page.reload(); await page.waitForSelector('#v-hoy .anillo'); await esperar(200); };
  const av = () => E_(`E.ajustes.avisoCopia`);
  const guardarAv = async v => { await page.evaluate(async x => { await BD.setAjuste('avisoCopia', x); }, v); await recarga(); };
  const datos = H.cuatroCiclos();

  // =============== 1) cuándo sale ===============
  console.log('\n--- 1) cuándo sale el aviso');
  await h.siembra([]);
  H.ok(!(await hayBanner()) && (await av()) === null, 'sin datos: no hay aviso y no se apunta nada (no hay nada que perder)');
  await h.siembra(datos);
  const a1 = await av();
  H.ok(a1 && a1.desde === H.hoyF && a1.cierres === 0 && a1.hasta === null, 'con datos y ninguna copia: la app apunta HOY como inicio de la cuenta (contador local)', a1);
  H.ok(!(await hayBanner()), 'y el primer día todavía no avisa');
  await recarga();
  H.ok((await av()).desde === H.hoyF, 'al recargar no se vuelve a pisar la fecha de inicio');
  await guardarAv({ desde: H.mas(-29), cierres: 0, hasta: null });
  H.ok(!(await hayBanner()), 'a los 29 días sin copia: no avisa');
  await guardarAv({ desde: H.mas(-30), cierres: 0, hasta: null });
  H.ok(await hayBanner(), 'a los 30 días sin copia: avisa por primera vez');
  H.ok((await texto('#v-hoy .banner.copia')).startsWith('Aún no has hecho ninguna copia de seguridad.'), 'texto cuando nunca hubo copia: «Aún no has hecho ninguna copia de seguridad.»', await texto('#v-hoy .banner.copia'));
  // con una copia antigua: se cuenta desde la última copia
  await h.siembra(datos, { ultimaCopia: H.mas(-29) });
  H.ok(!(await hayBanner()), 'copia de hace 29 días: no avisa');
  await h.siembra(datos, { ultimaCopia: H.mas(-30) });
  H.ok(await hayBanner() && (await texto('#v-hoy .banner.copia')).startsWith('Hace 30 días de tu última copia de seguridad.'), 'copia de hace 30 días: avisa «Hace 30 días de tu última copia de seguridad.»', await texto('#v-hoy .banner.copia'));
  H.ok((await av()) === null, 'con una copia hecha no se apunta ningún «desde»');

  // =============== 2) tocar el aviso ===============
  console.log('\n--- 2) tocar el aviso');
  const b = await page.$$eval('#v-hoy .banner.copia button', l => l.map(x => ({ clase: x.className, acc: x.dataset.acc, alto: x.getBoundingClientRect().height, ancho: x.getBoundingClientRect().width, etiqueta: x.getAttribute('aria-label') })));
  H.ok(b.length === 2 && b[0].clase === 'banner-txt' && b[0].acc === 'copia' && b[1].clase === 'banner-x' && b[1].acc === 'copia-x', 'el aviso tiene 2 botones: el texto (lleva a copia) y la X', b);
  H.ok(b[0].alto >= 44 && b[1].alto >= 44 && b[1].ancho >= 44, 'ambos botones son de al menos 44 px (táctil cómodo)', b.map(x => [x.alto, x.ancho]));
  H.ok(/Cerrar el aviso\. Volverá a avisarte dentro de 3 días/.test(b[1].etiqueta), 'la X dice a VoiceOver qué hace: volverá a avisar dentro de 3 días', b[1].etiqueta);
  await page.click('#v-hoy .banner-txt'); await esperar(200);
  H.ok(await page.isVisible('#v-ajustes') && (await texto('#v-ajustes h1')) === 'Copia de seguridad', 'tocar el texto del aviso lleva DIRECTAMENTE a Ajustes › Copia de seguridad');
  H.ok((await E_(`E.ajustes.avisoCopia`)) === null, 'tocar el aviso no lo silencia ni cuenta como cierre');
  await h.tab('hoy');
  H.ok(await hayBanner(), 'al volver a Hoy el aviso sigue ahí (solo la X o hacer la copia lo quitan)');
  await page.screenshot({ path: H.SHOT + 'v10-aviso-copia.png' });

  // =============== 3) la X: 3 días, luego 3 meses ===============
  console.log('\n--- 3) la X');
  await h.siembra(datos, { ultimaCopia: H.mas(-40) });
  await page.click('#v-hoy .banner-x'); await esperar(250);
  let a = await av();
  H.ok(!(await hayBanner()) && a.cierres === 1 && a.hasta === H.mas(3), '1.ª X: el aviso desaparece, cierres = 1 y vuelve dentro de 3 días', a);
  await recarga();
  H.ok(!(await hayBanner()), 'tras recargar la app sigue sin aparecer (silenciado)');
  await h.tab('calendario'); await h.tab('hoy');
  H.ok(!(await hayBanner()), 'y cambiando de pestaña tampoco');
  // pasan 3 días (se adelanta el «hasta» a hoy)
  await guardarAv({ ...a, hasta: H.hoyF });
  H.ok(await hayBanner(), 'a los 3 días vuelve a avisar');
  const x2 = await page.$eval('#v-hoy .banner-x', e => e.getAttribute('aria-label'));
  H.ok(/dentro de 3 meses/.test(x2), 'y ahora la X dice «volverá a avisarte dentro de 3 meses»', x2);
  await page.click('#v-hoy .banner-x'); await esperar(250);
  a = await av();
  H.ok(!(await hayBanner()) && a.cierres === 2 && a.hasta === H.mas(90), '2.ª X: desaparece, cierres = 2 y vuelve dentro de 3 meses (90 días)', a);
  await guardarAv({ ...a, hasta: H.mas(1) });
  H.ok(!(await hayBanner()), 'quedando 1 día de silencio: sigue sin aparecer');
  await guardarAv({ ...a, hasta: H.hoyF });
  await page.click('#v-hoy .banner-x'); await esperar(250);
  a = await av();
  H.ok(a.cierres === 3 && a.hasta === H.mas(90), '3.ª X: otra vez 3 meses (las siguientes siguen siendo 3 meses)', a);
  // silencio imposible (reloj atrasado): se ignora
  await guardarAv({ desde: null, cierres: 2, hasta: H.mas(500) });
  H.ok(await hayBanner(), 'un silencio de más de 90 días vista (reloj del móvil atrasado) se ignora: el aviso no se queda mudo para siempre');
  await guardarAv('basura');
  H.ok(await hayBanner() && !h.errores.length, 'un contador roto no rompe la app ni deja el aviso sin salir', h.errores);

  // =============== 4) hacer una copia reinicia todo ===============
  console.log('\n--- 4) hacer una copia reinicia');
  await h.siembra(datos, { ultimaCopia: H.mas(-40), avisoCopia: { desde: null, cierres: 2, hasta: H.hoyF } });
  H.ok(await hayBanner(), 'punto de partida: aviso visible con 2 cierres anotados');
  await page.click('#v-hoy .banner-txt'); await esperar(200);
  await page.evaluate(() => { navigator.canShare = undefined; });
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click('[data-acc=exportar-plano]')]);
  const ruta = H.SHOT + dl.suggestedFilename(); await dl.saveAs(ruta); await esperar(400);
  const copia = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  H.ok(!('avisoCopia' in copia.ajustes) && !('ultimaCopia' in copia.ajustes), 'el archivo de la copia NO lleva el contador del aviso ni la fecha de última copia (son solo de este iPhone)', Object.keys(copia.ajustes));
  H.ok(copia.app === 'Emilia 10.8', 'el archivo declara «Emilia 10.8» (la V10.5 decía «Emilia 10.5»; la V10, «Emilia 10»)', copia.app);
  a = await av();
  H.ok((await E_(`E.ajustes.ultimaCopia`)) === H.hoyF && a.cierres === 0 && a.hasta === null && a.desde === null, 'tras la copia: ultimaCopia = hoy y el contador vuelve a cero (cierres 0, sin silencio)', a);
  await h.tab('hoy');
  H.ok(!(await hayBanner()), 'y el aviso desaparece');
  // la X de después de una copia vuelve a valer 3 días
  await guardarAv({ desde: null, cierres: 0, hasta: null });
  await E_(`BD.setAjuste('ultimaCopia', '${H.mas(-30)}')`); await recarga();
  await page.click('#v-hoy .banner-x'); await esperar(250);
  H.ok((await av()).hasta === H.mas(3), 'a los 30 días de esa copia, la primera X vuelve a valer 3 días (no 3 meses)', await av());

  // =============== 5) el contador no viaja en la copia ===============
  console.log('\n--- 5) el contador no viaja en la copia');
  const sucio = JSON.parse(JSON.stringify(copia));
  sucio.ajustes.avisoCopia = { desde: '2020-01-01', cierres: 7, hasta: '2099-01-01' };     // alguien «cuela» un contador en el archivo
  sucio.ajustes.sinFrases = true;
  const rutaSucia = H.SHOT + 'copia-con-contador.json'; fs.writeFileSync(rutaSucia, JSON.stringify(sucio));
  await h.siembra(datos, { ultimaCopia: H.mas(-5), avisoCopia: { desde: null, cierres: 1, hasta: H.mas(2) } });
  await h.tab('ajustes'); await h.tab('ajustes'); await page.click('[data-ir=copia]'); await esperar(150);
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-acc=importar]')]);
  await fc.setFiles(rutaSucia); await esperar(600);
  const tras = await E_(`({ av: E.ajustes.avisoCopia, ult: E.ajustes.ultimaCopia, sf: E.ajustes.sinFrases })`);
  H.ok(tras.av === null || (tras.av.cierres === 0 && tras.av.hasta === null), 'al RESTAURAR, el contador del archivo se ignora y el del iPhone se reinicia (no se hereda)', tras);
  H.ok(tras.ult === H.hoyF && tras.sf === true, 'restaurar sí trae las preferencias (sinFrases) y anota la restauración como copia reciente', tras);
  await h.tab('hoy');
  H.ok(!(await hayBanner()), 'tras restaurar no sale el aviso');

  // =============== 6) borrar todo ===============
  console.log('\n--- 6) borrar todos los datos');
  await h.siembra(datos, { avisoCopia: { desde: H.mas(-40), cierres: 2, hasta: H.mas(20) } });
  await h.tab('ajustes'); await h.tab('ajustes'); await page.click('[data-ir=datos]'); await esperar(150);
  await page.click('[data-acc=borrar]'); await esperar(500);
  H.ok((await av()) === null && !(await hayBanner()), 'borrar todo borra también el contador del aviso');
  await h.siembra(datos);
  H.ok((await av()).desde === H.hoyF && (await av()).cierres === 0, 'y con datos nuevos la cuenta empieza de cero');

  // =============== 7) aspecto: claro, oscuro, 320 px ===============
  console.log('\n--- 7) aspecto del aviso');
  await h.siembra(datos, { ultimaCopia: H.mas(-45) });
  for (const esquema of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: esquema }); await esperar(100);
    const c = await page.$eval('#v-hoy .banner.copia', e => {
      const lum = col => { const m = (col.match(/\d*\.?\d+/g) || []).slice(0, 3).map(Number).map(v => /^color\(/.test(col) ? v * 255 : v).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
      const cs = getComputedStyle(e), t = getComputedStyle(e.querySelector('.banner-txt')), x = getComputedStyle(e.querySelector('.banner-x'));
      const con = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
      return { texto: con(t.color, cs.backgroundColor), x: con(x.color, cs.backgroundColor), subr: t.textDecorationLine, subrX: x.textDecorationLine };
    });
    H.ok(c.texto >= 4.5 && c.x >= 4.5, `modo ${esquema === 'dark' ? 'oscuro' : 'claro'}: el texto y la X del aviso tienen contraste ≥ 4,5`, c);
    if (esquema === 'light') H.ok(!/underline/.test(c.subrX) && !/underline/.test(c.subr), 'el texto y la X no van subrayados (solo «Hacer copia» dentro del texto)', c);
    await page.screenshot({ path: H.SHOT + `v10-aviso-${esquema}.png` });
  }
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 320, height: 640 }); await esperar(200);
  const r320 = await page.evaluate(() => { const e = document.querySelector('#v-hoy .banner.copia').getBoundingClientRect(); return { sw: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), cw: document.documentElement.clientWidth, dcha: Math.round(e.right) }; });
  H.ok(r320.sw <= r320.cw && r320.dcha <= r320.cw, '320 px: el aviso cabe y no hay desborde horizontal', r320);
  await page.screenshot({ path: H.SHOT + 'v10-aviso-320.png' });
  await page.setViewportSize({ width: 390, height: 844 });

  // =============== 8) Análisis: botón al Historial ===============
  console.log('\n--- 8) Análisis › Ver el historial de reglas');
  await h.siembra([]);
  await h.tab('analisis');
  H.ok((await page.$('#v-analisis [data-acc=historial]')) === null, 'sin ninguna regla anotada no hay botón de historial (no habría nada que ver)');
  await h.siembra(datos, { ultimaCopia: H.hoyF });
  await h.tab('analisis');
  const secs = await page.$$eval('#v-analisis h2.sec', l => l.map(x => x.textContent));
  H.ok(secs.join('|') === 'Duración de tus ciclos|Precisión de las predicciones|Temperatura basal|Lo más frecuente · últimos 90 días', 'Análisis conserva sus 4 secciones (V9)', secs);
  const btn = await page.$('#v-analisis [data-acc=historial]');
  H.ok(btn && (await btn.textContent()) === 'Ver el historial de reglas', 'con reglas anotadas hay un botón «Ver el historial de reglas»');
  H.ok(await page.$eval('#v-analisis [data-acc=historial]', e => !!e.closest('.tarjeta') && e.closest('.tarjeta').previousElementSibling.textContent === 'Duración de tus ciclos'), 'está dentro de la tarjeta de «Duración de tus ciclos», debajo de la gráfica');
  H.ok(await page.$eval('#v-analisis [data-acc=historial]', e => e.getBoundingClientRect().height >= 44), 'tiene tamaño táctil (≥ 44 px)');
  await page.screenshot({ path: H.SHOT + 'v10-analisis-boton.png', fullPage: true });
  await btn.click(); await esperar(300);
  H.ok(await page.isVisible('#v-ajustes') && (await texto('#v-ajustes h1')) === 'Cómo se calcula', 'al tocarlo abre Ajustes › Cómo se calcula');
  // Si la página no da más de sí (el historial está casi al final), el título no llega a
  // pegarse al borde de arriba: basta con que quede dentro de la pantalla y se haya bajado.
  const pos = await page.$eval('#hist-reglas', e => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), alto: innerHeight, texto: e.textContent, scroll: scrollY }; });
  H.ok(pos.texto === 'Historial de reglas' && pos.top >= -2 && pos.bottom <= pos.alto && pos.scroll > 0, 'y baja hasta el título «Historial de reglas» (queda a la vista)', pos);
  H.ok((await page.$$('#v-ajustes .hist-b')).length === 4 && await page.$eval('#hist-reglas ~ ul.hist-r .hist-b', e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 'las filas del historial están a la vista');
  await page.click('#v-ajustes .hist-b'); await page.waitForSelector('#hoja-regla:not([hidden])'); await page.click('#rp-cancelar'); await esperar(150);
  H.ok((await texto('#v-ajustes h1')) === 'Cómo se calcula', 'tocar una regla abre su edición y al cancelar se vuelve ahí (igual que en la V9)');
  // el botón de la tarjeta de precisión sigue llevando a «Cómo se calcula» (sin bajar)
  await h.tab('analisis');
  await page.click('#v-analisis [data-acc=calculo]'); await esperar(250);
  H.ok((await texto('#v-ajustes h1')) === 'Cómo se calcula' && (await E_('scrollY')) === 0, 'el otro botón («Cómo se calcula tu predicción») sigue yendo arriba del todo, como antes');
  // sigue siendo accesible desde Ajustes sin pasar por Análisis
  await h.tab('ajustes'); await h.tab('ajustes'); await page.click('[data-ir=calculo]'); await esperar(150);
  H.ok((await page.$('#hist-reglas')) !== null, 'el historial sigue estando también en Ajustes › Cómo se calcula (la V9 no se pierde)');
  // modo embarazo: el historial sigue ahí
  await h.siembra(datos, { embarazo: { fur: H.mas(-60) } });
  await h.tab('analisis'); await page.click('#v-analisis [data-acc=historial]'); await esperar(250);
  H.ok((await page.$$('#v-ajustes .hist-b')).length === 4, 'en modo embarazo el botón también lleva al historial (4 reglas)');
  // 320 px y oscuro
  await page.setViewportSize({ width: 320, height: 640 }); await page.emulateMedia({ colorScheme: 'dark' }); await esperar(150);
  await h.siembra(datos, { ultimaCopia: H.hoyF }); await h.tab('analisis');
  const r2 = await page.evaluate(() => ({ sw: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), cw: document.documentElement.clientWidth }));
  H.ok(r2.sw <= r2.cw, '320 px y modo oscuro: Análisis con el botón no desborda', r2);

  H.ok(h.errores.length === 0, 'sin errores de consola', h.errores);
  console.log(JSON.stringify(H.resumen()));
  await H.cerrar(h);
})().catch(e => { console.error('EXCEPCIÓN', e); process.exit(1); });
