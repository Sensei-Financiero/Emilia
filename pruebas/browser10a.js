// V10 · parte visual: (1) la ovulación difuminada en el calendario (mes, pantalla completa, año) y en el anillo,
// (2) la tarjeta de fase coloreada con extremos difuminados, (3) el retraso sin alarma y (4) «Quitar frases orientativas».
// Se comprueba en un navegador con iPhone simulado (390×844 y 320 px), en claro y oscuro. Datos siempre inventados
// (fechas relativas a hoy: las pruebas valen cualquier día del año).
const fs = require('fs');
const H = require('./h8.js');
(async () => {
  const h = await H.iniciar({ dsf: 1 }); const { page, esperar } = h;
  await h.arranque();
  const E_ = expr => page.evaluate(expr);
  const ciclos = off => [...H.reglaDe(off - 84), ...H.reglaDe(off - 56), ...H.reglaDe(off - 28), ...H.reglaDe(off)];   // 4 reglas de 28 días; la última empieza en «off»
  const texto = sel => page.$eval(sel, e => e.innerText.replace(/\s+/g, ' ').trim());

  // Lleva el calendario (pestaña Calendario, nivel Mes) al mes que contiene una fecha
  const irAlMes = async fecha => {
    await h.tab('calendario'); await h.tab('calendario');
    for (let i = 0; i < 3 && !(await page.$(`#cuadricula [data-fecha="${fecha}"]`)); i++) { await page.click('#cal-sig'); await esperar(120); }
  };
  const estilo = (sel, prop, pseudo) => page.$eval(sel, (e, [p, ps]) => getComputedStyle(e, ps || null)[p], [prop, pseudo]);

  // =============== 1) ovulación difuminada en el CALENDARIO ===============
  console.log('\n--- 1) calendario: la ovulación como nube de días');
  await h.siembra(ciclos(-11), { ultimaCopia: H.hoyF });                // hoy = día 12; ovulación estimada el día 17 del ciclo
  const nube = await E_(`Object.entries(E.ovPeso).filter(([f, v]) => v.k === 1).map(([f, v]) => ({ f, w: v.w, centro: v.centro }))`);
  const centro = nube.find(x => x.centro).f;
  H.ok(nube.length === 5 && nube.map(x => x.w).join() === '0.33,0.67,1,0.67,0.33', 'la nube de la próxima ovulación: 5 días con pesos 0,33 · 0,67 · 1 · 0,67 · 0,33', nube);
  await irAlMes(centro);
  const dom = await page.$$eval('#cuadricula .dia', l => l.map(b => ({ f: b.dataset.fecha, clases: b.className, w: (b.getAttribute('style') || '').match(/--w:([\d.]+)/)?.[1] || null, etiqueta: b.getAttribute('aria-label') })));
  const delCentro = dom.find(d => d.f === centro);
  H.ok(/\bovulacion\b/.test(delCentro.clases) && !/ov-dif/.test(delCentro.clases), 'el día más probable sigue siendo el círculo violeta sólido de siempre («ovulacion»)', delCentro);
  const vecinos = nube.filter(x => !x.centro && dom.some(d => d.f === x.f));
  H.ok(vecinos.length >= 2 && vecinos.every(x => { const d = dom.find(y => y.f === x.f); return /ov-dif/.test(d.clases) && Math.abs(+d.w - x.w) < 0.006; }), 'los días de alrededor llevan la clase ov-dif y su peso (--w) exacto', vecinos);
  H.ok(dom.filter(d => /ov-dif/.test(d.clases)).every(d => /ovulación posible/.test(d.etiqueta)), 'cada día de la nube dice «ovulación posible» a VoiceOver (aria-label)', dom.filter(d => /ov-dif/.test(d.clases)).map(d => d.etiqueta));
  // más peso = más opaco y menos borroso
  const peso = f => dom.find(d => d.f === f);
  const dos = nube.filter(x => !x.centro && dom.some(d => d.f === x.f));
  const fuerte = dos.find(x => x.w === 0.67), debil = dos.find(x => x.w === 0.33);
  if (fuerte && debil) {
    const sel = f => `#cuadricula [data-fecha="${f}"]`;
    const oF = +(await estilo(sel(fuerte.f), 'opacity', '::before')), oD = +(await estilo(sel(debil.f), 'opacity', '::before'));
    const bF = parseFloat((await estilo(sel(fuerte.f), 'filter', '::before')).match(/blur\(([\d.]+)px/)?.[1] || 0), bD = parseFloat((await estilo(sel(debil.f), 'filter', '::before')).match(/blur\(([\d.]+)px/)?.[1] || 0);
    H.ok(oF > oD && oD > 0, 'a más probabilidad, más opaco el violeta (0,67 pesa más que 0,33)', [oF, oD]);
    H.ok(bD > bF && bF > 0, 'a menos probabilidad, más borroso (blur mayor en el de 0,33 que en el de 0,67)', [bF, bD]);
  } else H.ok(true, '(el mes no muestra ambos extremos de la nube; se comprueba solo el resto)');
  // el número se lee: va por encima del violeta
  const numero = await page.$eval(`#cuadricula [data-fecha="${vecinos[0].f}"] .n`, e => getComputedStyle(e).position);
  H.ok(numero === 'relative', 'el número del día va por encima del violeta (position: relative)', numero);
  await page.screenshot({ path: H.SHOT + 'v10-cal-ovulacion.png' });

  // pantalla completa y año
  await page.click('#cal-completa'); await esperar(350);
  const completa = await page.$$eval('#cp-grid .celda.ov-dif', l => l.length);
  H.ok(completa === vecinos.length, 'pantalla completa: los mismos días con nube', [completa, vecinos.length]);
  await page.screenshot({ path: H.SHOT + 'v10-cal-completa-ovulacion.png' });
  await page.click('#cp-cerrar'); await esperar(250);
  await page.click('#cal-anio-b'); await esperar(400);
  const mini = await page.$$eval('.mini-g i.ov-dif', l => l.map(i => +(i.getAttribute('style').match(/--w:([\d.]+)/)?.[1] || 0)));
  H.ok(mini.length >= 4 && mini.every(w => w > 0 && w < 1), 'año: los días de la nube salen en los mini-meses con su peso', mini);
  const anioViejo = await page.$$eval('.mini-g i.ovulacion', l => l.length);
  H.ok(anioViejo >= 1, 'año: el día central sigue siendo violeta sólido', anioViejo);
  await page.click('#cp-cerrar'); await esperar(250);

  // =============== 2) ovulación difuminada en el ANILLO ===============
  console.log('\n--- 2) anillo: la ovulación difuminada');
  await h.tab('hoy');
  // V10.5: las piezas de la V10 (un arco por día de la nube, arco fértil, punto de la ovulación) son las del estilo «la de hoy»; los otros 4 estilos se prueban en unit105a y browser105a
  await E_(`E.ajustes.estiloAnillo = 'hoy'; E.pintar();`);
  const arcos = await page.$$eval('#v-hoy .arco-ov', l => l.map(a => +getComputedStyle(a).opacity));
  H.ok(arcos.length === 5 && arcos.map(o => o.toFixed(2)).join() === '0.30,0.60,0.90,0.60,0.30', 'anillo: 5 arcos (uno por día de la nube) con opacidad 0,9 × peso: 0,30 · 0,60 · 0,90 · 0,60 · 0,30', arcos);
  H.ok(await page.$('#v-hoy .punto-ov') !== null && await page.$('#v-hoy .arco-fertil') !== null, 'el anillo conserva el arco fértil y el punto de la ovulación');
  const aviso0 = await page.$eval('#v-hoy .anillo svg', e => e.getAttribute('aria-label'));
  H.ok(/^Día 12 de un ciclo estimado de 28 días$/.test(aviso0), 'etiqueta del anillo (VoiceOver) sin cambios en un ciclo normal', aviso0);
  await page.screenshot({ path: H.SHOT + 'v10-anillo-ovulacion.png' });

  // ciclos irregulares: más margen de error = nube más ancha
  const irreg = [...H.reglaDe(-11 - 24 - 33 - 26 - 35), ...H.reglaDe(-11 - 24 - 33 - 26), ...H.reglaDe(-11 - 24 - 33), ...H.reglaDe(-11 - 24), ...H.reglaDe(-11)];
  await h.siembra(irreg, { ultimaCopia: H.hoyF, estiloAnillo: 'hoy' });
  const nIrr = await E_(`Object.values(E.ovPeso).filter(v => v.k === 1).length`);
  const nArcosIrr = await page.$$eval('#v-hoy .arco-ov', l => l.length);
  H.ok(nIrr > 5 && nArcosIrr >= 5, 'ciclos irregulares: la nube es más ancha (' + nIrr + ' días) que con ciclos regulares (5)', [nIrr, nArcosIrr]);

  // ovulación MEDIDA con la temperatura: un solo día, sin difuminar
  const temp = [...ciclos(-20)];
  const t0 = -20;
  for (let d = 8; d <= 13; d++) temp.push({ fecha: H.mas(t0 + d - 1), temperatura: 36.3 });      // 6 días de referencia
  for (let d = 14; d <= 16; d++) temp.push({ fecha: H.mas(t0 + d - 1), temperatura: 36.7 });      // 3 días seguidos por encima: ovulación = día 13
  await h.siembra(temp, { ultimaCopia: H.hoyF, estiloAnillo: 'hoy' });
  const conf = await E_(`({ nivel: E.pred.ovulacionActual && E.pred.ovulacionActual.nivel, k1: Object.values(E.ovPeso).filter(v => v.k === 1).length })`);
  H.ok(conf.nivel === 'confirmada' && conf.k1 === 1, 'temperatura: ovulación «confirmada» y la nube se reduce a UN día (medida, sin difuminar)', conf);
  H.ok((await page.$$('#v-hoy .arco-ov')).length === 1, 'anillo con la ovulación medida: un solo arco');
  const fConf = await E_(`Object.keys(E.ovPeso).find(f => E.ovPeso[f].k === 1)`);
  await irAlMes(fConf);
  H.ok(/\bovulacion\b/.test(await page.$eval(`#cuadricula [data-fecha="${fConf}"]`, e => e.className)), 'calendario con la ovulación medida: el día es el violeta sólido de siempre');
  const vecinosConf = await page.$$eval('#cuadricula .dia.ov-dif', (l, f) => l.filter(b => Math.abs(new Date(b.dataset.fecha) - new Date(f)) <= 4 * 86400000).length, fConf);
  H.ok(vecinosConf === 0, 'y sin días difuminados a su alrededor', vecinosConf);

  // «Mostrar ventana fértil» desactivado: nada de ovulación
  await h.siembra(ciclos(-11), { ultimaCopia: H.hoyF, fertil: false, estiloAnillo: 'hoy' });
  H.ok((await page.$$('#v-hoy .arco-ov')).length === 0 && (await E_(`Object.keys(E.ovPeso).length`)) === 0, 'sin ventana fértil: ni arcos de ovulación en el anillo ni nube en el calendario');
  await h.tab('calendario');
  H.ok((await page.$$('#v-calendario .ov-dif, #v-calendario .ovulacion')).length === 0, 'sin ventana fértil: el calendario no pinta ninguna ovulación');

  // =============== 3) tarjeta de fase COLOREADA ===============
  console.log('\n--- 3) tarjeta de fase coloreada');
  const rgb = c => { const n = (c.match(/\d*\.?\d+/g) || []).slice(0, 3).map(Number); return (/^color\(/.test(c) ? n.map(v => v * 255) : n).map(Math.round).join(','); };   // «rgb(194, 57, 95)» o «color(srgb 0.76 0.22 0.37)»
  const colores = {};
  for (const esquema of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: esquema }); await esperar(100);
    colores[esquema] = {};
    for (const [fase, off] of [['menstrual', -2], ['folicular', -8], ['ovulatoria', -14], ['lutea', -21]]) {
      await h.siembra(ciclos(off), { ultimaCopia: H.hoyF });
      const r = await page.$eval('#v-hoy .tarjeta-fase', e => ({ fase: e.dataset.fase, punto: getComputedStyle(e.querySelector('.f-punto')).backgroundColor, bg: getComputedStyle(e).backgroundImage, borde: getComputedStyle(e).borderTopColor, titulo: e.querySelector('h3').textContent }));
      colores[esquema][fase] = r;
      if (esquema === 'light') { await page.$eval('#v-hoy .tarjeta-fase', e => e.scrollIntoView({ block: 'center' })); await page.screenshot({ path: H.SHOT + `v10-fase-${fase}.png` }); }
    }
  }
  const claro = colores.light, oscuro = colores.dark;
  H.ok(['menstrual', 'folicular', 'ovulatoria', 'lutea'].every(f => claro[f].fase === f), 'cada día cae en su fase: menstrual, folicular, ovulatoria y lútea', Object.values(claro).map(x => x.fase));
  H.ok(rgb(claro.menstrual.punto) === '194,57,95' && rgb(claro.ovulatoria.punto) === '107,92,207', 'modo claro: menstrual = rosa de la regla (#c2395f) y ovulatoria = violeta de la ovulación (#6b5ccf)', [rgb(claro.menstrual.punto), rgb(claro.ovulatoria.punto)]);
  H.ok(rgb(oscuro.menstrual.punto) === '238,125,159' && rgb(oscuro.ovulatoria.punto) === '157,141,240', 'modo oscuro: los mismos colores de la paleta oscura (#ee7d9f y #9d8df0)', [rgb(oscuro.menstrual.punto), rgb(oscuro.ovulatoria.punto)]);
  H.ok(new Set(Object.values(claro).map(x => rgb(x.punto))).size === 4 && new Set(Object.values(oscuro).map(x => rgb(x.punto))).size === 4, 'las 4 fases tienen 4 colores distintos (claro y oscuro)');
  const [rF, gF, bF] = rgb(claro.folicular.punto).split(',').map(Number), [rL, gL, bL] = rgb(claro.lutea.punto).split(',').map(Number);
  H.ok(rF > rL && bF < bL, 'folicular lleva más rosa que la lútea, y la lútea más violeta (tonos intermedios, en orden)', [claro.folicular.punto, claro.lutea.punto]);
  H.ok(Object.values(claro).every(x => /gradient/.test(x.bg)), 'el fondo de la tarjeta es un degradado (los extremos se difuminan)');
  H.ok(Object.values(claro).every(x => /fase (menstrual|folicular|ovulatoria|lútea)/.test(x.titulo)), 'el color nunca es la única señal: el nombre de la fase va siempre en texto', Object.values(claro).map(x => x.titulo));

  // extremos difuminados: cuánto se mezcla cada extremo según el día
  await page.emulateMedia({ colorScheme: 'light' });
  const mezcla = async off => {
    await h.siembra(ciclos(off), { ultimaCopia: H.hoyF });
    return page.$eval('#v-hoy .tarjeta-fase', e => {
      const sonda = document.createElement('i'); e.appendChild(sonda);
      const c = v => { sonda.style.backgroundColor = `var(${v})`; return getComputedStyle(sonda).backgroundColor; };
      const r = { estilo: e.getAttribute('style'), fondo: c('--fondo'), ini: c('--borde-ini'), fin: c('--borde-fin'), titulo: e.querySelector('h3').textContent };
      sonda.remove(); return r;
    });
  };
  const mitad = await mezcla(-21);                                 // día 22, lútea, lejos de los dos cambios
  H.ok(mitad.fondo === mitad.ini && mitad.fondo === mitad.fin, 'a mitad de fase (día 22) los dos extremos son del mismo color que el centro: sin mezcla', mitad);
  const inicioLutea = await mezcla(-16);                           // día 17: primer día de la lútea
  H.ok(inicioLutea.ini !== inicioLutea.fondo && inicioLutea.fin === inicioLutea.fondo, 'el primer día de la lútea (día 17) el extremo IZQUIERDO se mezcla con la fase anterior', inicioLutea);
  const finLutea = await mezcla(-27);                              // día 28: último día de la lútea
  H.ok(finLutea.fin !== finLutea.fondo && finLutea.ini === finLutea.fondo, 'el último día de la lútea (día 28) el extremo DERECHO se mezcla con la fase siguiente', finLutea);
  const ovul = await mezcla(-14);                                  // día 15: ovulatoria, en medio de dos cambios
  H.ok(ovul.ini !== ovul.fondo && ovul.fin !== ovul.fondo, 'ovulatoria (día 15): los dos extremos se mezclan (viene de la folicular y va a la lútea)', ovul);
  H.ok(/--w-ini:0\.5;--w-fin:0\.5/.test(ovul.estilo), 'y lo hacen a medias (0,5 y 0,5)', ovul.estilo);

  // =============== 4) RETRASO sin alarma ===============
  console.log('\n--- 4) retraso sin alarma');
  for (const [nombre, off, aj] of [['normal', -35, {}], ['perimenopausia', -35, { perimenopausia: true }]]) {
    await h.siembra(ciclos(off), { ultimaCopia: H.hoyF, ...aj });
    const est = await E_(`E.pred.estado`);
    const titulo = await texto('#v-hoy .anillo-titulo'), sub = await texto('#v-hoy .anillo-sub'), todo = await texto('#v-hoy');
    H.ok(est === 'retraso' && titulo === 'Esperando regla', `${nombre}: el anillo dice «Esperando regla» (sin número de retraso)`, [est, titulo]);
    H.ok(!/retraso|llevas \d|\d+ días de/i.test(titulo + ' ' + sub), `${nombre}: ni el título ni la frase del anillo hablan de retraso ni cuentan días`, [titulo, sub]);
    H.ok(/Día 36 · fase lútea/.test(todo), `${nombre}: la tarjeta sale normal: «Día 36 · fase lútea»`, todo.slice(0, 400));
    const etiqueta = await page.$eval('#v-hoy .anillo svg', e => e.getAttribute('aria-label'));
    H.ok(etiqueta === 'Día 36 del ciclo', `${nombre}: la etiqueta del anillo para VoiceOver es solo «Día 36 del ciclo»`, etiqueta);
    H.ok(!/retraso/i.test(todo), `${nombre}: la palabra «retraso» no aparece en ningún sitio de Hoy`, todo.match(/.{20}retraso.{20}/i));
  }
  await h.siembra(ciclos(-35), { ultimaCopia: H.hoyF });
  await page.screenshot({ path: H.SHOT + 'v10-retraso.png', fullPage: true });
  // el ciclo largo SÍ se ve en Análisis una vez anotada la regla
  await h.siembra([...ciclos(-35), ...H.reglaDe(0)], { ultimaCopia: H.hoyF });
  await h.tab('analisis');
  H.ok(/36/.test(await page.$eval('#v-analisis .grafica', e => e.innerHTML)), 'al anotar la regla, el ciclo de 36 días se ve en la gráfica de Análisis');

  // =============== 5) Quitar frases orientativas ===============
  console.log('\n--- 5) «Quitar frases orientativas»');
  await h.siembra(ciclos(-21), { ultimaCopia: H.hoyF });
  const hoyCon = await texto('#v-hoy'), calCon = await (async () => { await h.tab('calendario'); return texto('#v-calendario'); })();
  H.ok(/Es una estimación según tus ciclos, no un diagnóstico/.test(hoyCon) && /Estimación basada en 3 ciclos anotados\. Son estimaciones y no sirven como método anticonceptivo\./.test(hoyCon), 'por defecto, Hoy lleva las frases de siempre', hoyCon.slice(-420));
  H.ok(/Los extremos de la regla prevista se difuminan/.test(calCon) && /Toca un día para anotar/.test(calCon), 'por defecto, el calendario lleva sus dos frases de ayuda');
  await h.tab('analisis'); const analCon = await texto('#v-analisis');
  await h.tab('ajustes'); await h.tab('ajustes');
  const resumenAntes = await page.$eval('[data-ir=personalizar] .res', e => e.textContent);
  await page.click('[data-ir=personalizar]'); await esperar(200);
  const filas = await page.$$eval('#v-ajustes .aj', l => l.map(e => e.innerText.replace(/\s+/g, ' ')));
  H.ok(filas.length === 1 && /Quitar frases orientativas/.test(filas[0]), 'Ajustes › Personalizar: el interruptor «Quitar frases orientativas» sigue ahí (es el único interruptor de la página)', filas);
  // V10.5 (petición de Yan): el interruptor que estaba ARRIBA del todo pasa ABAJO del todo, y el resto de opciones van compactadas (una fila por bloque)
  const ordenPag = await page.$$eval('#v-ajustes > *', l => l.map(e => e.className.split(' ')[0] || e.tagName.toLowerCase()));
  const iAj = ordenPag.indexOf('aj'), iNav = ordenPag.lastIndexOf('lista-nav');
  H.ok(iNav >= 0 && iAj > iNav && iAj === ordenPag.length - 1, 'el interruptor va DESPUÉS de las filas de opciones, abajo del todo', ordenPag);
  const filasNav = await page.$$eval('#v-ajustes .lista-nav .t', l => l.map(e => e.firstChild.textContent.trim()));
  H.ok((await texto('#v-ajustes h1')) === 'Personalizar' && filasNav.join('|') === 'Aspecto de Hoy|Registro del día', 'título «Personalizar» y dos filas compactadas: «Aspecto de Hoy» y «Registro del día»', filasNav);
  const sw = await page.$('#v-ajustes [data-sw=sinFrases]');
  H.ok(await sw.getAttribute('role') === 'switch' && await sw.getAttribute('aria-checked') === 'false' && /Quitar frases orientativas/.test(await sw.getAttribute('aria-label')), 'el interruptor es role=switch, está apagado y tiene nombre para VoiceOver');
  await sw.click(); await esperar(250);
  H.ok(await page.$eval('#v-ajustes [data-sw=sinFrases]', e => e.getAttribute('aria-checked')) === 'true' && (await E_(`E.ajustes.sinFrases`)) === true, 'al pulsarlo se enciende y se guarda');
  H.ok((await E_(`BD.getAjuste('sinFrases')`)) === true, 'queda guardado en la base de datos');
  await page.click('[data-atras]'); await esperar(150);
  H.ok((await page.$eval('[data-ir=personalizar] .res', e => e.textContent)).includes('Sin frases orientativas') && !resumenAntes.includes('Sin frases'), 'en el índice de Ajustes la fila Personalizar lo resume: «Sin frases orientativas»', await page.$eval('[data-ir=personalizar] .res', e => e.textContent));

  await h.tab('hoy');
  const hoySin = await texto('#v-hoy');
  H.ok(!/no un diagnóstico|Con pocos ciclos|no sirven como método anticonceptivo|Es una estimación según/.test(hoySin), 'Hoy: sin «es una estimación…», sin «Con pocos ciclos…» y sin «no sirven como método anticonceptivo»', hoySin.slice(-300));
  H.ok(await texto('#v-hoy .note') === 'Estimación basada en 3 ciclos anotados.', 'Hoy: de la nota queda SOLO «Estimación basada en 3 ciclos anotados.»', await texto('#v-hoy .note'));
  H.ok(await page.$('#v-hoy .tarjeta-fase') !== null && (await page.$('#v-hoy .tarjeta-fase .peq')) === null, 'la tarjeta de fase sigue, sin su línea de aviso');
  H.ok(/Durante la regla|En esta fase puede haber|Tras la regla|Hacia estos días/.test(await texto('#v-hoy .tarjeta-fase')), 'y conserva la frase de la fase («En esta fase puede haber…»): no se quitó nada más');
  await h.tab('calendario');
  H.ok((await page.$$('#v-calendario .note')).length === 0, 'Calendario: sin las dos frases de ayuda');
  H.ok(await page.$('#cal-regla') !== null && await page.$('#cal-varias') !== null && await page.$('.leyenda') !== null, 'pero los botones y la leyenda siguen');
  await h.tab('analisis');
  H.ok((await texto('#v-analisis')) === analCon, 'Análisis: exactamente igual con y sin el interruptor');
  // ningún otro texto se toca: Cómo se calcula, el modo embarazo…
  await h.tab('ajustes'); await h.tab('ajustes'); await page.click('[data-ir=calculo]'); await esperar(150);
  H.ok(/Importante: son estimaciones estadísticas\. No sirven como método anticonceptivo ni como diagnóstico/.test(await texto('#v-ajustes')), 'Ajustes › Cómo se calcula conserva su aviso («No sirven como método anticonceptivo…»)');
  await h.siembra(ciclos(-21), { ultimaCopia: H.hoyF, sinFrases: true, embarazo: { fur: H.mas(-60) } });
  H.ok(/Cálculo orientativo con la fecha de tu última regla/.test(await texto('#v-hoy')), 'en modo embarazo la nota del cálculo (no listada) sigue donde estaba');
  // persiste al recargar y también en la copia de seguridad
  await h.siembra(ciclos(-21), { ultimaCopia: H.hoyF, sinFrases: true });
  H.ok((await texto('#v-hoy .note')) === 'Estimación basada en 3 ciclos anotados.', 'tras recargar la app el ajuste sigue');
  const s1 = await E_(`E.copia.sanearAjustes({ sinFrases: true, avisoCopia: { desde: '2026-01-01', cierres: 5, hasta: '2026-02-01' } })`);
  H.ok(s1.sinFrases === true && !('avisoCopia' in s1), 'la copia de seguridad conserva sinFrases y NO deja entrar el contador del aviso de copia', s1);
  H.ok(!('sinFrases' in (await E_(`E.copia.sanearAjustes({ sinFrases: 'si' })`))), 'una copia con sinFrases mal escrito se ignora');
  // apagarlo vuelve todo
  await h.tab('ajustes'); await h.tab('ajustes'); await page.click('[data-ir=personalizar]'); await esperar(150);
  await page.click('[data-sw=sinFrases]'); await esperar(250);
  await h.tab('hoy');
  H.ok(/Es una estimación según tus ciclos, no un diagnóstico/.test(await texto('#v-hoy')) && /no sirven como método anticonceptivo/.test(await texto('#v-hoy')), 'al apagarlo vuelven todas las frases');

  // =============== 6) oscuro, 320 px, consola ===============
  console.log('\n--- 6) oscuro, 320 px y consola');
  await h.siembra(ciclos(-11), { ultimaCopia: H.hoyF, sinFrases: true });
  await page.emulateMedia({ colorScheme: 'dark' }); await esperar(150);
  await page.screenshot({ path: H.SHOT + 'v10-hoy-oscuro.png', fullPage: true });
  await h.tab('calendario');
  await page.screenshot({ path: H.SHOT + 'v10-cal-oscuro.png', fullPage: true });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 320, height: 640 }); await esperar(200);
  for (const v of ['hoy', 'calendario', 'ajustes']) {
    await h.tab(v); if (v === 'ajustes') { await h.tab('ajustes'); await page.click('[data-ir=personalizar]'); await esperar(150); }
    const r = await page.evaluate(() => ({ sw: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), cw: document.documentElement.clientWidth }));
    H.ok(r.sw <= r.cw, `320 px: ${v === 'ajustes' ? 'Personalizar' : v} no desborda`, r);
  }
  H.ok(h.errores.length === 0, 'sin errores de consola', h.errores);
  console.log(JSON.stringify(H.resumen()));
  await H.cerrar(h);
})().catch(e => { console.error('EXCEPCIÓN', e); process.exit(1); });
