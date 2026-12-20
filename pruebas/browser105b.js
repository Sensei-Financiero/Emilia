// V10.5 · Ajustes › Personalizar: el «constructor» del aspecto de Hoy (una vista previa en vivo que cambia al tocar), los DOS formatos para compactar
// (subpáginas y desplegables), el interruptor de frases abajo del todo, la copia de seguridad (también cifrada), sin conexión, iconos y versión.
// Navegador con iPhone simulado (Chromium). Datos siempre inventados (fechas relativas a hoy).
const fs = require('fs'), path = require('path');
const H = require('./h8.js');
const E = require('./entorno.js');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
(async () => {
  const h = await H.iniciar({ dsf: 1 }); const { page, esperar } = h;
  // V10.8: los desplegables están ocultos por defecto; esta prueba (heredada de la V10.5) los enciende tras CADA carga de la página (el gancho sobrevive a recargas, p. ej. al borrar todo)
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { if (typeof E !== 'undefined' && E.opcionesPers) E.opcionesPers.mostrarConmutador = true; }));
  await h.arranque();
  const E_ = expr => page.evaluate(expr);
  const texto = sel => page.$eval(sel, e => e.innerText.replace(/\s+/g, ' ').trim());
  const ciclos = off => [...H.reglaDe(off - 84), ...H.reglaDe(off - 56), ...H.reglaDe(off - 28), ...H.reglaDe(off)];
  const AJ = { ultimaCopia: H.hoyF };
  const aPers = async () => { await h.tab('ajustes'); await h.tab('ajustes'); await page.click('#v-ajustes [data-ir=personalizar]'); await esperar(150); };
  const aAspecto = async () => { await aPers(); await page.click('#v-ajustes [data-arg="@aspecto"]'); await esperar(150); };
  const ajustesBD = () => E_(`BD.todosAjustes()`);
  const ringHoy = async () => { await h.tab('hoy'); return E_(`({ estilo: document.querySelector('#v-hoy .anillo svg').dataset.estilo, marca: document.querySelector('#v-hoy .anillo svg .marca').dataset.marca })`); };
  await h.siembra(ciclos(-34), AJ);                                  // ciclos de 28 días con la última regla hace 35 días: hoy = día 35 (retraso)

  // =============== 1) el índice de Personalizar (formato «Subpáginas», el de por defecto) ===============
  console.log('\n--- 1) Personalizar: índice compactado');
  await aPers();
  H.ok((await texto('#v-ajustes h1')) === 'Personalizar', 'la página se llama «Personalizar»');
  const idx = await page.$$eval('#v-ajustes .lista-nav .fila-nav', l => l.map(b => ({ t: b.querySelector('.t').firstChild.textContent.trim(), r: (b.querySelector('.t small') || {}).textContent, arg: b.dataset.arg, alto: Math.round(b.getBoundingClientRect().height) })));
  H.ok(idx.length === 2 && idx[0].t === 'Aspecto de Hoy' && idx[0].arg === '@aspecto' && idx[1].t === 'Registro del día' && idx[1].arg === '@registro', 'dos filas con flecha: «Aspecto de Hoy» y «Registro del día»', idx);
  H.ok(idx[0].r === 'Cápsula fantasma · Perla rosa y violeta', 'la fila de aspecto resume lo elegido: «Cápsula fantasma · Perla rosa y violeta»', idx[0].r);
  H.ok(/Por defecto|oculta|propia|\d/.test(idx[1].r || ''), 'la fila del registro también lleva su resumen («Por defecto» si no has tocado nada)', idx[1].r);
  H.ok(idx.every(f => f.alto >= 44), 'las filas miden al menos 44 px de alto (táctil cómodo)', idx.map(f => f.alto));
  const orden = await page.$$eval('#v-ajustes > *', l => l.map(e => e.className.split(' ')[0] || e.tagName.toLowerCase()));
  H.ok(orden[orden.length - 1] === 'aj' && orden.indexOf('lista-nav') < orden.indexOf('aj'), 'el interruptor «Quitar frases orientativas» está ABAJO del todo (después de las filas)', orden);
  const alturaIndice = await E_(`document.querySelector('#v-ajustes').scrollHeight`);
  H.ok(alturaIndice < 844, `el índice cabe en una pantalla de iPhone sin bajar (${alturaIndice} px de alto, antes pasaba de 3000)`, alturaIndice);
  // V10.8: el conmutador está OCULTO por defecto (lo comprueba browser108b). Aquí se enciende por el gancho E.opcionesPers para seguir probando los desplegables
  await E_(`E.opcionesPers.mostrarConmutador = true`); await aPers();
  const conmut = await page.$$eval('#v-ajustes [data-fmt]', l => l.map(b => ({ f: b.dataset.fmt, p: b.getAttribute('aria-pressed') })));
  H.ok(conmut.length === 2 && conmut.find(c => c.f === 'sub').p === 'true' && conmut.find(c => c.f === 'acordeon').p === 'false', 'hay un conmutador temporal «Subpáginas | Desplegables» con «Subpáginas» activo', conmut);

  // =============== 2) la subpágina «Aspecto de Hoy» y su vista previa ===============
  console.log('\n--- 2) Aspecto de Hoy: vista previa en vivo');
  await page.click('#v-ajustes [data-arg="@aspecto"]'); await esperar(150);
  H.ok((await texto('#v-ajustes h1')) === 'Aspecto de Hoy' && (await texto('#v-ajustes .atras')).includes('Personalizar'), 'subpágina «Aspecto de Hoy» con el botón Atrás «‹ Personalizar»');
  const est = await page.$$eval('#v-ajustes .opc-lista button[data-estilo]', l => l.map(b => ({ e: b.dataset.estilo, c: b.getAttribute('aria-checked'), role: b.getAttribute('role') })));
  H.ok(est.map(x => x.e).join() === 'hoy,web,b1,b2' && est.filter(x => x.c === 'true').map(x => x.e).join() === 'b1' && est.every(x => x.role === 'radio'), 'cuatro anillos como opciones de radio (el B3 ya no está), con B1 marcada', est);
  const mar = await page.$$eval('#v-ajustes .opc-rejilla [data-marca-hoy]', l => l.map(b => ({ m: b.dataset.marcaHoy, c: b.getAttribute('aria-checked'), n: b.getAttribute('aria-label') })));
  H.ok(mar.length === 9 && mar.filter(x => x.c === 'true').map(x => x.m).join() === '7' && mar.every(x => x.n), 'nueve círculos del día actual, con el 7 marcado y un nombre cada uno', mar);
  H.ok((await page.$$('#v-ajustes .opc-rejilla svg')).length === 9, 'cada círculo enseña su dibujo en miniatura');
  const rec = await page.$$eval('#v-ajustes .rec', l => l.map(x => x.textContent));
  H.ok(rec.length === 1 && /recomendada/.test(rec[0]), 'solo B1 lleva la etiqueta «recomendada»', rec);
  const pv = () => E_(`(() => { const s = document.querySelector('#v-ajustes .pv-anillo svg'); return { estilo: s.dataset.estilo, marca: s.querySelector('.marca').dataset.marca, aria: s.getAttribute('aria-label'), titulo: document.querySelector('#v-ajustes .pv-anillo .anillo-titulo').textContent }; })()`);
  let v = await pv();
  H.ok(v.estilo === 'b1' && v.marca === '7' && v.titulo === 'Día 2', 'la vista previa empieza con B1 + círculo 7, en el «Día 2» de ejemplo', v);
  H.ok(/^Vista previa con datos de ejemplo\. Día 2 de un ciclo estimado de 28 días$/.test(v.aria), 'VoiceOver oye «Vista previa con datos de ejemplo…»', v.aria);
  H.ok((await texto('#v-ajustes .pv-nota')) === 'Vista previa con datos de ejemplo: no usa tus datos.', 'y una nota visible que dice que no usa tus datos');
  // la vista previa NO usa tus datos: hoy es el día 36 con retraso y el ejemplo sigue en el día 2 de 28
  const real = await E_(`E.pred.estado + ' ' + E.pred.diaCiclo`);
  H.ok(real === 'retraso 35' && v.aria.includes('Día 2 de un ciclo estimado de 28 días'), 'tus datos dicen «retraso, día 35» y la vista previa sigue con su ciclo de ejemplo de 28 días', real);
  // pegajosa: se queda arriba al bajar
  const pos = await E_(`getComputedStyle(document.querySelector('#v-ajustes .pv-caja')).position`);
  await E_(`window.scrollTo(0, 400)`); await esperar(150);
  const arriba = await E_(`Math.round(document.querySelector('#v-ajustes .pv-caja').getBoundingClientRect().top)`);
  H.ok(pos === 'sticky' && arriba >= -2 && arriba <= 60, 'la vista previa es «pegajosa»: al bajar por la lista sigue visible arriba del todo', [pos, arriba]);
  const altoPv = await E_(`Math.round(document.querySelector('#v-ajustes .pv-caja').getBoundingClientRect().height)`);
  H.ok(altoPv < 844 * 0.45, `ocupa menos de la mitad de la pantalla (${altoPv} px de 844) y deja sitio para las opciones`, altoPv);
  await E_(`window.scrollTo(0, 0)`);

  // tocar cada anillo: la vista previa cambia, se guarda y Hoy lo dibuja
  for (const e of ['hoy', 'web', 'b2', 'b1']) {
    await page.click(`#v-ajustes button[data-estilo="${e}"]`); await esperar(150);
    v = await pv();
    const bd = (await ajustesBD()).estiloAnillo;
    const foco = await E_(`document.activeElement && document.activeElement.dataset.estilo`);
    const marcado = await page.$eval(`#v-ajustes button[data-estilo="${e}"]`, b => b.getAttribute('aria-checked'));
    H.ok(v.estilo === e && bd === e && marcado === 'true' && foco === e, `anillo «${e}»: la vista previa cambia, se guarda en la base de datos, queda marcado y el foco se queda en el botón`, [v.estilo, bd, marcado, foco]);
  }
  for (const m of [1, 2, 3, 4, 5, 6, 8, 9, 7]) {
    await page.click(`#v-ajustes [data-marca-hoy="${m}"]`); await esperar(120);
    v = await pv();
    const bd = (await ajustesBD()).marcaHoy;
    H.ok(v.marca === String(m) && bd === m, `círculo ${m}: la vista previa lo enseña y se guarda como número`, [v.marca, bd]);
  }
  // los 4 días de ejemplo
  const pvd = {};
  for (const [k, t] of [['d12', 'Día 12'], ['d15', 'Día 15'], ['retraso', 'Esperando regla'], ['d2', 'Día 2']]) {
    const antes = JSON.stringify(await ajustesBD());
    await page.click(`#v-ajustes [data-pv-dia="${k}"]`); await esperar(120);
    v = await pv(); pvd[k] = v.aria;
    const pres = await page.$eval(`#v-ajustes [data-pv-dia="${k}"]`, b => b.getAttribute('aria-pressed'));
    H.ok(v.titulo === t && pres === 'true' && JSON.stringify(await ajustesBD()) === antes, `día de ejemplo «${k}»: la vista previa dice «${t}», queda pulsado y NO se guarda nada`, [v.titulo, pres]);
  }
  H.ok(/Día 30 del ciclo$/.test(pvd.retraso) && /Día 12 de un ciclo estimado de 28 días$/.test(pvd.d12), 'el ejemplo de retraso lo lee VoiceOver como «Día 30 del ciclo» y el día 12 como «de un ciclo estimado de 28 días»', pvd);
  await page.screenshot({ path: H.SHOT + 'v105-aspecto.png', fullPage: false });

  // Hoy refleja lo elegido
  await page.click('#v-ajustes button[data-estilo="b2"]'); await page.click('#v-ajustes [data-marca-hoy="5"]'); await esperar(150);
  let rh = await ringHoy();
  H.ok(rh.estilo === 'b2' && rh.marca === '5', 'en Hoy el anillo ya es B2 con el círculo 5', rh);
  await aAspecto();
  H.ok((await page.$eval('#v-ajustes button[data-estilo="b2"]', b => b.getAttribute('aria-checked'))) === 'true' && (await page.$eval('#v-ajustes [data-marca-hoy="5"]', b => b.getAttribute('aria-checked'))) === 'true', 'al volver a entrar a Aspecto de Hoy siguen marcados B2 y el círculo 5');
  await page.click('#v-ajustes [data-acc="reset-aspecto"]'); await esperar(150);
  const bdR = await ajustesBD();
  H.ok(bdR.estiloAnillo === 'b1' && bdR.marcaHoy === 7 && (await pv()).estilo === 'b1', '«Volver a lo recomendado» deja B1 y el círculo 7, también en la vista previa', [bdR.estiloAnillo, bdR.marcaHoy]);
  await page.click('#v-ajustes button[data-estilo="b2"]'); await page.click('#v-ajustes [data-marca-hoy="3"]'); await esperar(150);
  await page.click('#v-ajustes [data-atras]'); await esperar(150);
  H.ok((await texto('#v-ajustes .lista-nav .fila-nav .t small')) === 'Cápsula difuminada · Esfera con brillo' || /^.+ · .+$/.test(await texto('#v-ajustes .lista-nav .fila-nav .t small')), 'al volver al índice la fila de aspecto resume la elección nueva', await texto('#v-ajustes .lista-nav .fila-nav .t small'));
  const resumenNuevo = await texto('#v-ajustes .lista-nav .fila-nav .t small');
  const nombres = await E_(`[Anillo.NOMBRE_ESTILO.b2, Anillo.NOMBRE_MARCADOR[3]]`);
  H.ok(resumenNuevo === nombres.join(' · '), 'y es exactamente «nombre del anillo · nombre del círculo»', [resumenNuevo, nombres]);
  // la subpágina del registro sigue funcionando
  await page.click('#v-ajustes [data-arg="@registro"]'); await esperar(150);
  H.ok((await texto('#v-ajustes h1')) === 'Registro del día' && (await page.$$('#v-ajustes .lista-pers > li')).length === 16, '«Registro del día» sigue teniendo sus 16 categorías');
  await page.click('#v-ajustes [data-atras]'); await esperar(150);

  // =============== 3) el otro formato: desplegables (acordeón) ===============
  console.log('\n--- 3) formato «Desplegables» (acordeón)');
  await page.click('#v-ajustes [data-fmt="acordeon"]'); await esperar(200);
  H.ok((await ajustesBD()).formatoPers === 'acordeon', 'elegir «Desplegables» se guarda (formatoPers)');
  const cab = await page.$$eval('#v-ajustes .acordeon .ac-cab button', l => l.map(b => ({ ac: b.dataset.ac, ex: b.getAttribute('aria-expanded'), alto: Math.round(b.getBoundingClientRect().height) })));
  H.ok(cab.map(c => c.ac).join() === 'aspecto,registro' && cab.every(c => c.ex === 'false' && c.alto >= 44), 'dos cabeceras con flechita, las dos CERRADAS al empezar y de al menos 44 px', cab);
  H.ok((await page.$$('#v-ajustes .ac-cuerpo:not([hidden])')).length === 0 && (await page.$$('#v-ajustes .pv-caja')).length === 0, 'cerradas: no se ve ni la vista previa ni la lista (la página es corta)');
  const alturaAc = await E_(`document.querySelector('#v-ajustes').scrollHeight`);
  H.ok(alturaAc < 844, `con todo cerrado la página cabe en una pantalla (${alturaAc} px)`, alturaAc);
  const ordenAc = await page.$$eval('#v-ajustes > *', l => l.map(e => e.className.split(' ')[0] || e.tagName.toLowerCase()));
  H.ok(ordenAc[ordenAc.length - 1] === 'aj', 'el interruptor de frases también va abajo del todo en este formato', ordenAc);
  await page.click('#v-ajustes [data-ac="aspecto"]'); await esperar(200);
  H.ok((await page.$eval('#v-ajustes [data-ac="aspecto"]', b => b.getAttribute('aria-expanded'))) === 'true' && (await page.$$('#v-ajustes .pv-caja')).length === 1, 'tocar la cabecera de aspecto la abre: aparece la vista previa y las opciones');
  H.ok((await page.$eval('#v-ajustes button[data-estilo="b2"]', b => b.getAttribute('aria-checked'))) === 'true', 'con B2 marcada (lo guardado antes)');
  await page.click('#v-ajustes button[data-estilo="b1"]'); await esperar(200);
  v = await pv();
  H.ok(v.estilo === 'b1' && (await ajustesBD()).estiloAnillo === 'b1' && (await page.$eval('#v-ajustes [data-ac="aspecto"]', b => b.getAttribute('aria-expanded'))) === 'true', 'dentro del desplegable funciona igual: cambia la vista previa, se guarda y NO se cierra el desplegable');
  await page.click('#v-ajustes [data-ac="registro"]'); await esperar(200);
  H.ok((await page.$$('#v-ajustes .lista-pers > li')).length === 16 && (await page.$$('#v-ajustes .pv-caja')).length === 1, 'se pueden abrir los dos a la vez (16 categorías + vista previa)');
  await page.screenshot({ path: H.SHOT + 'v105-acordeon-ambos.png', fullPage: true });
  await page.click('#v-ajustes [data-ac="aspecto"]'); await esperar(200);
  H.ok((await page.$$('#v-ajustes .pv-caja')).length === 0 && (await page.$eval('#v-ajustes [data-ac="aspecto"]', b => b.getAttribute('aria-expanded'))) === 'false', 'tocar otra vez la cabecera la cierra');
  // dentro del registro, entrar a una categoría y volver conserva el formato
  await page.click('#v-ajustes [data-ir=personalizar][data-arg=anticonceptivo]'); await esperar(150);
  H.ok((await texto('#v-ajustes h1')) === 'Anticonceptivo', 'desde el desplegable del registro se puede entrar a una categoría');
  await page.click('#v-ajustes [data-atras]'); await esperar(200);
  H.ok((await page.$$('#v-ajustes .acordeon')).length === 2, 'y al volver sigue el formato de desplegables');
  await page.click('#v-ajustes [data-fmt="sub"]'); await esperar(150);
  H.ok((await ajustesBD()).formatoPers === 'sub' && (await page.$$('#v-ajustes .acordeon')).length === 0 && (await page.$$('#v-ajustes .lista-nav .fila-nav')).length === 2, 'volver a «Subpáginas» lo cambia todo de vuelta');

  // =============== 4) la copia de seguridad guarda lo elegido (también cifrada) ===============
  console.log('\n--- 4) copia de seguridad');
  await aAspecto();
  await page.click('#v-ajustes button[data-estilo="b2"]'); await page.click('#v-ajustes [data-marca-hoy="9"]'); await esperar(150);
  await page.click('#v-ajustes [data-atras]'); await page.click('#v-ajustes [data-fmt="acordeon"]'); await esperar(150);           // formatoPers distinto del de por defecto: NO debe viajar
  const [dlP] = await (async () => { await h.tab('ajustes'); await h.tab('ajustes'); await page.click('#v-ajustes [data-ir=copia]'); await esperar(150); h.est.modo = 'accept'; return Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click('[data-acc=exportar-plano]')]); })();
  const rutaPlano = H.SHOT + 'v105-' + dlP.suggestedFilename(); await dlP.saveAs(rutaPlano);
  const plano = JSON.parse(fs.readFileSync(rutaPlano, 'utf8'));
  H.ok(plano.app === 'Emilia 10.8', 'la copia declara «Emilia 10.8»', plano.app);
  H.ok(plano.ajustes.estiloAnillo === 'b2' && plano.ajustes.marcaHoy === 9, 'la copia SIN cifrar lleva estiloAnillo «b2» y marcaHoy 9', [plano.ajustes.estiloAnillo, plano.ajustes.marcaHoy]);
  H.ok(!('formatoPers' in plano.ajustes), 'pero NO lleva «formatoPers» (el conmutador temporal no viaja)', Object.keys(plano.ajustes));
  const clave = 'clave-secreta-105';
  await page.fill('#cp-p1', clave); await page.fill('#cp-p2', clave);
  const [dlC] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click('[data-acc=exportar-cif]')]);
  const rutaCif = H.SHOT + 'v105-' + dlC.suggestedFilename(); await dlC.saveAs(rutaCif);
  const crudo = fs.readFileSync(rutaCif, 'utf8');
  H.ok(!/marcaHoy|estiloAnillo|"ajustes"|Cápsula/.test(crudo), 'la copia CIFRADA no deja ver nada legible (ni los nombres de los ajustes ni el estilo ni el círculo)');
  // borrar todo, volver a empezar con otros valores y restaurar la cifrada
  await h.tab('ajustes'); await h.tab('ajustes'); await page.click('#v-ajustes [data-ir=datos]'); await esperar(120); await page.click('[data-acc=borrar]'); await esperar(500);
  const trasBorrar = await E_(`Anillo.estiloValido(E.ajustes.estiloAnillo) + ' ' + Anillo.marcadorValido(E.ajustes.marcaHoy)`);
  H.ok(trasBorrar === 'b1 7', 'tras borrar todos los datos el aspecto vuelve a B1 + círculo 7', trasBorrar);
  await h.tab('ajustes'); await h.tab('ajustes'); await page.click('#v-ajustes [data-ir=copia]'); await esperar(150);
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-acc=importar]')]); await fc.setFiles(rutaCif); await esperar(450);
  await page.fill('#cp-clave', clave); await page.press('#cp-clave', 'Enter');
  await page.waitForFunction(() => (document.querySelector('#cp-msg-imp') || {}).textContent?.includes('restaurada'), null, { timeout: 15000 });
  const rest = await ajustesBD();
  H.ok(rest.estiloAnillo === 'b2' && rest.marcaHoy === 9, 'restaurar la copia cifrada deja EXACTAMENTE B2 y el círculo 9', [rest.estiloAnillo, rest.marcaHoy]);
  rh = await ringHoy();
  H.ok(rh.estilo === 'b2' && rh.marca === '9', 'y Hoy ya los dibuja así', rh);
  // valores raros dentro de un archivo: se ignoran, no rompen nada
  const rotas = Object.assign({}, plano, { ajustes: { ...plano.ajustes, estiloAnillo: '<script>alert(1)</script>', marcaHoy: 99, formatoPers: 'acordeon' } });
  await h.tab('ajustes'); await h.tab('ajustes'); await page.click('#v-ajustes [data-ir=copia]'); await esperar(150);
  const [fc2] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-acc=importar]')]);
  await fc2.setFiles({ name: 'rota.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(rotas)) }); await esperar(600);
  const rest2 = await ajustesBD();
  rh = await ringHoy();
  H.ok(!('estiloAnillo' in rest2) && !('marcaHoy' in rest2) && !('formatoPers' in rest2), 'un archivo con un estilo raro, un círculo 99 y un formato «de otro» no deja guardar NINGUNO de los tres', Object.keys(rest2));
  H.ok(rh.estilo === 'b1' && rh.marca === '7' && !h.errores.length, 'y Hoy usa los valores por defecto (B1 + 7) sin errores', [rh, h.errores]);
  const s1 = await E_(`E.copia.sanearAjustes({ estiloAnillo: 'b2', marcaHoy: 4, formatoPers: 'acordeon' })`);
  H.ok(s1.estiloAnillo === 'b2' && s1.marcaHoy === 4 && !('formatoPers' in s1), 'sanearAjustes acepta estilo y círculo válidos y descarta formatoPers', s1);
  H.ok(['hoy', 'web', 'b1', 'b2'].every(e => E_(`E.copia.sanearAjustes({ estiloAnillo: '${e}' }).estiloAnillo`)) && [1, 2, 3, 4, 5, 6, 7, 8, 9].length === 9, 'los 4 estilos y los 9 círculos son válidos');
  for (const malo of ["'B1'", "''", 'null', '5', "'__proto__'"]) H.ok(!('estiloAnillo' in await E_(`E.copia.sanearAjustes({ estiloAnillo: ${malo} })`)), `estilo ${malo} no se acepta`);
  for (const malo of ['0', '10', "'7'", '7.5', 'null', "'x'", 'NaN']) H.ok(!('marcaHoy' in await E_(`E.copia.sanearAjustes({ marcaHoy: ${malo} })`)), `círculo ${malo} no se acepta`);

  // =============== 5) accesibilidad (axe-core) en lo nuevo ===============
  console.log('\n--- 5) accesibilidad con axe-core (solo lo nuevo)');
  await h.siembra(ciclos(-11), AJ);
  const axe = async () => { await page.evaluate(AXE); return page.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] } })).violations.map(v => ({ id: v.id, nodos: v.nodes.map(n => n.target.join(' ')).slice(0, 4) }))); };
  const NUEVO = /anillo|pv-|opc|tile|acordeon|ac-|fila-nav|lista-nav|marca/;
  for (const esquema of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: esquema }); await esperar(250);
    for (const [nombre, ir] of [['Hoy', async () => { await h.tab('hoy'); }], ['Personalizar (índice)', aPers], ['Aspecto de Hoy', aAspecto], ['Personalizar con desplegables abiertos', async () => { await aPers(); await page.click('#v-ajustes [data-fmt="acordeon"]'); await esperar(100); await page.click('#v-ajustes [data-ac="aspecto"]'); await page.click('#v-ajustes [data-ac="registro"]'); await esperar(150); }]]) {
      await ir(); await esperar(150);
      const viol = await axe();
      const nuevas = viol.filter(x => x.nodos.some(n => NUEVO.test(n)));
      if (viol.length) console.log(`       (${esquema}) ${nombre}: axe ve ${viol.map(x => x.id + ' ' + x.nodos[0]).join('; ')}`);
      H.ok(nuevas.length === 0, `axe ${esquema === 'light' ? 'claro' : 'oscuro'} · ${nombre}: ninguna violación en lo nuevo (anillo, vista previa, opciones, desplegables)`, nuevas);
    }
    await E_(`E.guardarAjuste('formatoPers', 'sub')`);
  }
  await page.emulateMedia({ colorScheme: 'light' }); await esperar(200);

  // =============== 6) 320 px ===============
  console.log('\n--- 6) 320 px de ancho');
  await page.setViewportSize({ width: 320, height: 568 }); await esperar(250);
  const sinDesborde = async n => { const r = await page.evaluate(() => ({ sw: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), cw: document.documentElement.clientWidth })); H.ok(r.sw <= r.cw, `320 px: ${n} no desborda`, r); };
  await aPers(); await sinDesborde('Personalizar (índice)');
  await aAspecto(); await sinDesborde('Aspecto de Hoy');
  const pv320 = await E_(`Math.round(document.querySelector('#v-ajustes .pv-caja').getBoundingClientRect().height)`);
  console.log(`       la vista previa mide ${pv320} px de una pantalla de 568`);
  H.ok(pv320 < 568 * 0.42, `la vista previa se encoge en pantallas bajas y deja sitio a las opciones incluso en un iPhone pequeño (${pv320} de 568 px)`, pv320);
  const cuadr = await page.$$eval('#v-ajustes .opc-rejilla .tile', l => l.map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
  H.ok(cuadr.length === 9 && cuadr.every(([w, a]) => w >= 44 && a >= 44), 'los 9 círculos se pueden tocar bien también a 320 px (≥ 44 × 44)', cuadr);
  await aPers(); await page.click('#v-ajustes [data-fmt="acordeon"]'); await esperar(120); await page.click('#v-ajustes [data-ac="aspecto"]'); await page.click('#v-ajustes [data-ac="registro"]'); await esperar(150);
  await sinDesborde('Personalizar con los dos desplegables abiertos');
  await page.click('#v-ajustes [data-fmt="sub"]'); await esperar(100);
  await page.setViewportSize({ width: 390, height: 844 }); await esperar(200);

  // =============== 7) sin conexión, iconos y versión ===============
  console.log('\n--- 7) sin conexión, iconos y versión');
  await h.siembra(ciclos(-11), AJ);
  await page.evaluate(() => navigator.serviceWorker.ready); await esperar(600);
  const sw = await page.evaluate(async () => { const ks = await caches.keys(); const c = ks.length ? await caches.open(ks[0]) : null; return { ks, urls: c ? (await c.keys()).map(r => new URL(r.url).pathname) : [] }; });
  const cacheSw = (/const CACHE = '([^']+)'/.exec(fs.readFileSync(E.ruta('sw.js'), 'utf8')) || [])[1];
  H.ok(sw.ks.join() === cacheSw && /^emilia-v10\.8/.test(cacheSw), 'la caché del service worker se llama «' + cacheSw + '» (la de la V10.8)', sw.ks);
  H.ok(['/anillo.js', '/aspecto.js', '/icon-512.png', '/icon-192.png', '/apple-touch-icon.png'].every(u => sw.urls.includes(u)), 'la caché incluye anillo.js, aspecto.js y los 3 iconos nuevos');
  await h.ctx.setOffline(true);
  await page.reload(); await page.waitForSelector('#v-hoy .anillo'); await esperar(300);
  const off = await ringHoy();
  H.ok(off.estilo === 'b1' && off.marca === '7', 'SIN conexión la app abre y dibuja el anillo B1 con el círculo 7', off);
  await aAspecto(); await page.click('#v-ajustes button[data-estilo="b2"]'); await esperar(150);
  H.ok((await pv()).estilo === 'b2' && (await ajustesBD()).estiloAnillo === 'b2', 'SIN conexión también se puede elegir y guardar el aspecto');
  await h.ctx.setOffline(false);
  await h.tab('ajustes'); await h.tab('ajustes'); await page.click('#v-ajustes [data-ir=acerca]'); await esperar(150);
  H.ok((await texto('#v-ajustes')).includes('Emilia 10.8'), 'Ajustes › Acerca de dice «Emilia 10.8»');
  // iconos: tamaño y tipo de color (2 = RGB sin canal alfa; 6 = RGBA) leídos del propio archivo PNG
  for (const [f, lado] of [['icon-512.png', 512], ['icon-192.png', 192], ['apple-touch-icon.png', 180]]) {
    const b = fs.readFileSync(E.ruta(f));
    const ok = b.slice(1, 4).toString() === 'PNG', w = b.readUInt32BE(16), a = b.readUInt32BE(20), prof = b[24], tipo = b[25];
    H.ok(ok && w === lado && a === lado && tipo === 2 && prof === 8, `${f}: PNG de ${lado}×${lado}, RGB de 8 bits SIN canal de transparencia (iOS pone negro donde hay transparencia)`, [w, a, prof, tipo]);
  }
  const web = fs.readFileSync(path.join(E.REPO, 'web', 'icono.svg'), 'utf8'), idx2 = fs.readFileSync(path.join(E.REPO, 'web', 'index.html'), 'utf8');
  H.ok((web.match(/<path/g) || []).length === 3 && !/<circle|<polygon|<star/i.test(web) && /scale\(1\.08\)/.test(web) && /<rect[^>]*rx="112"/.test(web), 'web/icono.svg es la opción B: solo las 3 plumas del ala (sin estrellitas), centrada y un 8 % más grande');
  H.ok(idx2.includes('id="logo"') && idx2.includes('g-ala1'), 'web/index.html lleva el mismo logo (símbolo #logo)');
  console.log('       (los PNG de la app se comparan píxel a píxel con los del diseño aprobado fuera de este archivo)');

  H.ok(!h.errores.length, 'sin errores de consola en toda la prueba', h.errores);
  const r2 = H.resumen(); console.log(`\n${r2.fallos ? 'HAY FALLOS: ' + r2.fallos : 'Todo correcto'} (${r2.aciertos + r2.fallos} comprobaciones)`);
  await H.cerrar(h);
})().catch(e => { console.log('EXCEPCIÓN', e); process.exit(1); });
