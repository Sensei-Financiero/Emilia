// personalizar.js: página "Personalizar" dentro de Ajustes.
// V10.5: la página era ya muy larga, así que cada bloque va COMPACTADO. Hubo DOS formas de hacerlo, para comparar:
//   «Subpáginas»   cada bloque es una fila con una flecha › que abre su propia página (como el resto de Ajustes)   <- LA ELEGIDA (V10.8)
//   «Desplegables» cada bloque es una cabecera con una flechita que al tocarla muestra u oculta su contenido (acordeón)
// V10.8: Yan eligió las subpáginas. El conmutador de arriba YA NO SE VE y la página siempre sale en subpáginas, pero el código de los
// desplegables se CONSERVA (Yan lo pidió, por si algún día se quiere recuperar): para volver a verlo basta con poner
// E.opcionesPers.mostrarConmutador = true (más abajo). Mientras sea false, formato() devuelve 'sub' aunque el ajuste guardado diga 'acordeon'
// (por ejemplo, si lo probaste en la V10.5): así nadie se queda atrapada en un formato sin forma de volver.
// Los bloques son tres:
//   1. Aspecto de Hoy   (aspecto.js: anillo y círculo del día, con vista previa en vivo)       — NUEVO en la V10.5
//   2. Registro del día (lo de siempre: qué categorías y opciones ves al anotar un día y en qué orden)
//   3. «Quitar frases orientativas» (interruptor, ahora ABAJO del todo y sin compactar; antes estaba arriba)
//
// El registro: aquí eliges QUÉ categorías y opciones ves al anotar un día, en qué ORDEN, y puedes AÑADIR opciones propias.
// Todo se guarda en UN ajuste llamado "personal" (el modelo y su limpieza están en campos.js):
//   { ordenCats, catsOcultas, opcOrden: {cat: [...]}, opcOcultas: {cat: [...]}, opcPropias: {cat: [...]} }
// Ocultar no borra nada: si un día ya tenía anotada una opción oculta, la sigue viendo (registro.js).
// Niveles, usando el router de ajustes.js (el «arg» de la página dice cuál):
//   personalizar              -> el índice (los tres bloques)
//   personalizar + '@aspecto' -> Aspecto de Hoy
//   personalizar + '@registro'-> lista de categorías (con los desplegables ocultos viven siempre aquí, no dentro del índice)
//   personalizar + arg=id     -> opciones de esa categoría (ojo, asa, borrar las propias, añadir una nueva)
//   Lista de categorías: ojo = mostrar/ocultar · flecha = aparece abierta o cerrada al anotar el día ·
//                        asa ≡ = arrastrar para ordenar (o mantener pulsada la fila) · tocar el nombre = entrar
// Las flechas ↑↓ de la V7 siguen en el documento pero ocultas a la vista ("solo-lector"): las usa VoiceOver y no ocupan sitio.
(() => {
  const { $, esc } = E;
  const raiz = $('v-ajustes');
  const unidad = id => Campos.unidadPorId[id];

  const prefs = () => JSON.parse(JSON.stringify(E.ajustes.personal || {}));   // copia: se cambia la copia y luego se guarda
  // Guarda (pasando por la limpieza de campos.js) y devuelve el foco al botón que se tocó, para quien usa el teclado o lector
  async function guardar(p, enfocar) {
    await E.guardarAjuste('personal', Campos.sanearPrefs(p));
    // 'enfocar' es una lista de selectores por orden de preferencia (la flecha tocada puede quedar desactivada al llegar al extremo)
    (enfocar || []).some(s => { const b = raiz.querySelector(s); if (b) { b.focus(); return true; } return false; });
  }
  const mover = (lista, v, d) => {
    const i = lista.indexOf(v), j = i + d;
    if (i < 0 || j < 0 || j >= lista.length) return lista;
    const c = lista.slice(); [c[i], c[j]] = [c[j], c[i]]; return c;
  };
  const conmutar = (lista, v) => { const s = new Set(lista || []); if (s.has(v)) s.delete(v); else s.add(v); return [...s]; };
  const sel = (a, v) => `[${a}="${CSS.escape(v)}"]`;

  const boton = (icono, etiqueta, attrs, extra = '') =>
    `<button class="ic-btn" aria-label="${esc(etiqueta)}" ${attrs} ${extra}><svg aria-hidden="true"><use href="#i-${icono}"/></svg></button>`;
  const asa = (id, titulo) =>
    `<button class="asa" data-asa="${esc(id)}" aria-label="Mover ${esc(titulo)}. Arrastra, o usa las flechas arriba y abajo"><svg aria-hidden="true"><use href="#i-asa"/></svg></button>`;
  const flechasLector = (attr, id, titulo, primera, ultima) =>
    `<span class="solo-lector">${boton('arriba', `Subir ${titulo}`, `${attr}="${esc(id)}" data-d="-1"`, primera ? 'disabled' : '')}${boton('abajo', `Bajar ${titulo}`, `${attr}="${esc(id)}" data-d="1"`, ultima ? 'disabled' : '')}</span>`;

  // ---------- lista de categorías ----------
  function lista() {
    const p = E.ajustes.personal || {}, cats = Campos.unidadesEfectivas(p);
    const filas = cats.map(({ u, oculta }, i) => {
      const ops = Campos.tieneOpciones(u) ? Campos.opcionesEfectivas(u, p) : [];
      const nOc = ops.filter(o => o.oculta).length, nPr = ops.filter(o => o.propia).length;
      const abierta = Campos.estaAbierta(u, p);
      const notas = [];
      if (u.fija) notas.push('Siempre visible: la app la usa para calcular tu ciclo');
      if (u.solo === 'peri') notas.push('Solo con la perimenopausia activada');
      if (nOc) notas.push(`${nOc} ${nOc === 1 ? 'oculta' : 'ocultas'}`);
      if (nPr) notas.push(`${nPr} ${nPr === 1 ? 'propia' : 'propias'}`);
      notas.push(abierta ? 'Se abre al anotar' : 'Cerrada al anotar');
      const sub = `<small>${esc(notas.join(' · '))}</small>`;
      const entra = Campos.tieneOpciones(u);
      const nombre = entra
        ? `<button class="nombre" data-ir="personalizar" data-arg="${u.id}"><span>${esc(u.titulo)} ›</span>${sub}</button>`
        : `<div class="nombre fijo"><span>${esc(u.titulo)}</span>${sub}</div>`;
      return `<li data-id="${u.id}" class="${oculta ? 'oculta' : ''}">${nombre}
        ${boton(oculta ? 'ojo-no' : 'ojo', `Mostrar ${u.titulo}`, `data-pv="${u.id}" aria-pressed="${!oculta}"`, u.fija ? 'disabled' : '')}
        ${boton('chev', `${u.titulo}: aparece abierta al anotar el día`, `data-pa="${u.id}" aria-pressed="${abierta}"`)}
        ${asa(u.id, u.titulo)}${flechasLector('data-pm', u.id, u.titulo, i === 0, i === cats.length - 1)}</li>`;
    }).join('');
    return `<p class="peq">Elige qué ves al anotar un día y cómo. El <b>ojo</b> muestra u oculta la categoría. La <b>flecha</b> decide si aparece <b>abierta</b> (↓) o <b>cerrada</b> (›): una cerrada se abre sola si ese día ya tiene algo anotado en ella. Para <b>ordenar</b>, arrastra el asa <b>≡</b> o mantén pulsada una fila y muévela. Toca el <b>nombre</b> para ajustar sus opciones o añadir las tuyas. Ocultar no borra nada.</p>
      <div class="btns dos"><button class="btn" data-acc="abrir-todas">Abrir todas</button><button class="btn" data-acc="cerrar-todas">Cerrar todas</button></div>
      <ul class="lista-pers" data-lista="cats">${filas}</ul>
      <button class="btn" data-acc="reset-todo" style="width:100%">Restablecer todo</button>`;
  }

  // ---------- opciones de una categoría ----------
  function categoria(id) {
    const u = unidad(id);
    if (!u || !Campos.tieneOpciones(u)) return '<p class="peq">Esta categoría no tiene opciones que ajustar.</p>';
    const p = E.ajustes.personal || {}, ops = Campos.opcionesEfectivas(u, p);
    const hayPropias = ops.some(o => o.propia);       // si las hay, las demás filas dejan un hueco para que los botones queden alineados
    const filas = ops.map((o, i) =>
      `<li data-id="${esc(o.v)}" class="${o.oculta ? 'oculta' : ''}"><div class="nombre fijo"><span>${o.icono ? Campos.icono(o.icono) + ' ' : ''}${esc(o.t)}</span>${o.propia ? '<small>Propia</small>' : ''}</div>
        ${boton(o.oculta ? 'ojo-no' : 'ojo', `Mostrar ${o.t}`, `data-ov="${esc(o.v)}" aria-pressed="${!o.oculta}"`)}
        ${asa(o.v, o.t)}${flechasLector('data-om', o.v, o.t, i === 0, i === ops.length - 1)}
        ${o.propia ? boton('x', `Borrar la opción ${o.t}`, `data-oe="${esc(o.v)}"`) : (hayPropias ? '<span class="ic-hueco" aria-hidden="true"></span>' : '')}</li>`).join('');
    const anadir = Campos.puedeAnadir(u)
      ? `<h2 class="sec">Añadir una opción propia</h2>
         <div class="fila-anadir"><input type="text" id="pz-nueva" maxlength="30" placeholder="Ej.: Dolor de ovarios" aria-label="Nombre de la opción nueva" autocomplete="off" autocapitalize="sentences" enterkeyhint="done">
           <button class="btn prim" data-oa="${u.id}">Añadir</button></div>
         <p class="err" id="pz-err" role="alert" hidden></p>
         <p class="peq">Las opciones propias son tuyas: aparecen al anotar un día y se guardan en tu copia de seguridad.</p>`
      : '';
    const aviso = u.tipo === 'medidas' ? '<p class="peq">Aquí solo puedes mostrar, ocultar y ordenar estas medidas.</p>' : '';
    return `${aviso}<p class="peq">Arrastra el asa <b>≡</b> (o mantén pulsada una fila) para cambiar el orden.</p>
      <ul class="lista-pers" data-lista="opc">${filas}</ul>${anadir}
      <button class="btn" data-acc="reset-cat" data-id="${u.id}" style="width:100%;margin-top:16px">Restablecer esta categoría</button>`;
  }

  // ---------- acciones ----------
  async function click(e, arg) {
    const t = e.target;
    let b;
    if ((b = t.closest('[data-pv]'))) {                    // ojo de una categoría
      const id = b.dataset.pv, p = prefs();
      p.catsOcultas = conmutar(p.catsOcultas, id);
      return guardar(p, [sel('data-pv', id)]);
    }
    if ((b = t.closest('[data-pa]'))) {                    // flecha: la categoría aparece abierta o cerrada al anotar el día
      const id = b.dataset.pa, p = prefs();
      p.abiertas = p.abiertas || {};
      p.abiertas[id] = !Campos.estaAbierta(unidad(id), p);
      return guardar(p, [sel('data-pa', id)]);
    }
    if ((b = t.closest('[data-pm]'))) {                    // flechas (ocultas, para VoiceOver) de una categoría
      const id = b.dataset.pm, d = Number(b.dataset.d);
      return moverCat(id, d, [`[data-pm="${CSS.escape(id)}"][data-d="${d}"]:not(:disabled)`, `[data-pm="${CSS.escape(id)}"][data-d="${-d}"]`]);
    }
    if ((b = t.closest('[data-ov]'))) {                    // ojo de una opción
      const v = b.dataset.ov, id = arg, p = prefs();
      p.opcOcultas = p.opcOcultas || {};
      p.opcOcultas[id] = conmutar(p.opcOcultas[id], v);
      return guardar(p, [sel('data-ov', v)]);
    }
    if ((b = t.closest('[data-om]'))) {                    // flechas (ocultas, para VoiceOver) de una opción
      const v = b.dataset.om, d = Number(b.dataset.d);
      return moverOpc(arg, v, d, [`[data-om="${CSS.escape(v)}"][data-d="${d}"]:not(:disabled)`, `[data-om="${CSS.escape(v)}"][data-d="${-d}"]`]);
    }
    if ((b = t.closest('[data-oe]'))) {                    // borrar una opción propia
      const v = b.dataset.oe, id = arg, p = prefs();
      if (!confirm(`¿Borrar la opción «${v}»? Los días donde ya la anotaste la conservan.`)) return;
      ['opcPropias', 'opcOrden', 'opcOcultas'].forEach(k => { if (p[k] && p[k][id]) p[k][id] = p[k][id].filter(x => x !== v); });
      return guardar(p);
    }
    if ((b = t.closest('[data-oa]'))) return anadir(b.dataset.oa);
    if ((b = t.closest('[data-acc]'))) {
      if (b.dataset.acc === 'abrir-todas' || b.dataset.acc === 'cerrar-todas') {
        const p = prefs(), v = b.dataset.acc === 'abrir-todas';
        p.abiertas = {}; Campos.UNIDADES.forEach(u => { p.abiertas[u.id] = v; });
        return guardar(p, [sel('data-acc', b.dataset.acc)]);
      }
      if (b.dataset.acc === 'reset-todo') {
        if (!confirm('¿Restablecer el registro como venía de fábrica? Se vuelven a mostrar todas las categorías y opciones, en su orden original, y se quitan tus opciones propias. No se borra ningún dato de tus días.')) return;
        return guardar({});
      }
      if (b.dataset.acc === 'reset-cat') {
        const id = b.dataset.id;
        if (!confirm('¿Restablecer esta categoría? Se vuelven a mostrar todas sus opciones en su orden original y se quitan tus opciones propias.')) return;
        const p = prefs();
        ['opcPropias', 'opcOrden', 'opcOcultas'].forEach(k => { if (p[k]) delete p[k][id]; });
        return guardar(p);
      }
    }
  }

  // Mover con teclado/VoiceOver (flechas) y soltar tras arrastrar comparten el mismo guardado
  function moverCat(id, d, enfocar) {
    const p = prefs();
    p.ordenCats = mover(Campos.unidadesEfectivas(p).map(x => x.u.id), id, d);
    return guardar(p, enfocar || [`[data-asa="${CSS.escape(id)}"]`]);
  }
  function moverOpc(idCat, v, d, enfocar) {
    const p = prefs();
    p.opcOrden = p.opcOrden || {};
    p.opcOrden[idCat] = mover(Campos.opcionesEfectivas(unidad(idCat), p).map(o => o.v), v, d);
    return guardar(p, enfocar || [`[data-asa="${CSS.escape(v)}"]`]);
  }
  // Se llama tras cada pintado de la página: engancha el arrastre a la lista nueva
  function despues(arg) {
    const ul = raiz.querySelector('.lista-pers');
    if (!ul || typeof Arrastrar === 'undefined') return;
    // La lista de CATEGORÍAS está en la página «@registro» o dentro del índice (formato «Desplegables»); la de OPCIONES, en la página de una categoría
    const deCategorias = !arg || arg[0] === '@';
    Arrastrar.activar(ul, {
      onSoltar: ids => {
        const p = prefs();
        if (deCategorias) p.ordenCats = ids; else { p.opcOrden = p.opcOrden || {}; p.opcOrden[arg] = ids; }
        return guardar(p);
      },
      onMover: (id, d) => (deCategorias ? moverCat(id, d) : moverOpc(arg, id, d))
    });
  }

  async function anadir(id) {
    const u = unidad(id), campo = $('pz-nueva'), err = $('pz-err'), p = prefs();
    const texto = campo.value.trim();
    const problema = Campos.validarPropia(texto, u, p);
    err.textContent = problema; err.hidden = !problema;
    campo.setAttribute('aria-invalid', String(!!problema));
    if (problema) return;
    campo.blur();                                          // si el campo sigue con el foco, ajustes.js no repintaría la página
    p.opcPropias = p.opcPropias || {};
    p.opcPropias[id] = [...(p.opcPropias[id] || []), texto];
    await guardar(p);
    const nuevo = $('pz-nueva'); if (nuevo) nuevo.value = '';
  }

  // Enter en el campo de texto = pulsar "Añadir"
  async function tecla(e, arg) {
    if (e.key === 'Enter' && e.target.id === 'pz-nueva') { e.preventDefault(); await anadir(arg); }
  }

  function resumen() {
    const p = E.ajustes.personal || {};
    const cats = Campos.unidadesEfectivas(p);
    const nOc = cats.filter(c => c.oculta).length;
    let nPr = 0, nOpc = 0;
    cats.forEach(({ u }) => { if (Campos.tieneOpciones(u)) { const o = Campos.opcionesEfectivas(u, p); nPr += o.filter(x => x.propia).length; nOpc += o.filter(x => x.oculta).length; } });
    const partes = [];
    if (nOc) partes.push(`${nOc} ${nOc === 1 ? 'oculta' : 'ocultas'}`);
    if (nPr) partes.push(`${nPr} ${nPr === 1 ? 'propia' : 'propias'}`);
    if (!partes.length) partes.push(Object.keys(p).length ? 'Personalizado' : 'Por defecto');
    if (E.ajustes.sinFrases) partes.push('Sin frases orientativas');
    return partes.join(' · ');
  }
  // Resumen solo del registro (sin lo de las frases, que tiene su propio interruptor abajo)
  const resumenRegistro = () => resumen().replace(/ · Sin frases orientativas$/, '').replace(/^Sin frases orientativas$/, 'Por defecto');

  // V10: el interruptor de las frases orientativas. El clic lo atiende ajustes.js (todos los data-sw guardan su ajuste y repintan).
  // V10.5: ahora va ABAJO del todo, sin compactar.
  function bloqueFrases() {
    return E.ajustesUI.interruptor('sinFrases', 'Quitar frases orientativas',
      'Oculta, solo en Hoy y en Calendario, frases como «es una estimación según tus ciclos, no un diagnóstico». No cambia ningún cálculo. En Análisis y en el resto de Ajustes todo sigue igual.', E.ajustes.sinFrases);
  }

  // ---------- los bloques compactados ----------
  const ARG_ASPECTO = '@aspecto', ARG_REGISTRO = '@registro';
  const BLOQUES = [
    { id: 'aspecto', arg: ARG_ASPECTO, titulo: 'Aspecto de Hoy', resumen: () => Aspecto.resumen(), cuerpo: () => Aspecto.html() },
    { id: 'registro', arg: ARG_REGISTRO, titulo: 'Registro del día', resumen: resumenRegistro, cuerpo: () => lista() }
  ];
  // V10.8: false = subpáginas siempre y sin el conmutador (desplegables ocultos). Está en «E.opcionesPers» (y no como constante suelta)
  // para poder recuperarlo SIN tocar el código: en la consola del navegador, «E.opcionesPers.mostrarConmutador = true» y volver a entrar
  // a Personalizar. Las pruebas lo usan así para seguir comprobando que los desplegables funcionan, aunque estén ocultos.
  E.opcionesPers = E.opcionesPers || { mostrarConmutador: false };
  const formato = () => (E.opcionesPers.mostrarConmutador && E.ajustes.formatoPers === 'acordeon' ? 'acordeon' : 'sub');
  const abiertos = new Set();                                       // bloques desplegados en el formato «Desplegables» (solo mientras la app está abierta)

  // El conmutador para comparar los dos formatos (oculto desde la V10.8: ver E.opcionesPers)
  function conmutador() {
    if (!E.opcionesPers.mostrarConmutador) return '';
    const f = formato();
    return `<div class="bloque"><div class="t">Formato de esta página</div>
      <div class="seg" role="group" aria-label="Formato de la página Personalizar">
        <button data-fmt="sub" aria-pressed="${f === 'sub'}">Subpáginas</button><button data-fmt="acordeon" aria-pressed="${f === 'acordeon'}">Desplegables</button></div>
      <p class="peq" style="margin:8px 0 0">Es solo para comparar: cuando elijas uno, el otro se quita.</p></div>`;
  }

  function indiceSub() {
    const filas = BLOQUES.map(b => `<li><button class="fila-nav" data-ir="personalizar" data-arg="${b.arg}"><span class="t">${esc(b.titulo)}<small>${esc(b.resumen())}</small></span><span class="chev">›</span></button></li>`).join('');
    return `<ul class="lista-nav">${filas}</ul>`;
  }
  function indiceAcordeon() {
    return BLOQUES.map(b => {
      const abierto = abiertos.has(b.id);
      return `<section class="acordeon"><h2 class="ac-cab"><button class="fila-nav" data-ac="${b.id}" aria-expanded="${abierto}" aria-controls="ac-${b.id}">
          <span class="t">${esc(b.titulo)}<small>${esc(b.resumen())}</small></span><span class="chev" aria-hidden="true">›</span></button></h2>
        <div class="ac-cuerpo" id="ac-${b.id}" role="region" aria-label="${esc(b.titulo)}" ${abierto ? '' : 'hidden'}>${abierto ? b.cuerpo() : ''}</div></section>`;
    }).join('');
  }
  function indice() {
    return `${conmutador()}${formato() === 'sub' ? indiceSub() : indiceAcordeon()}${bloqueFrases()}`;
  }

  const bloquePorArg = arg => BLOQUES.find(b => b.arg === arg);
  E.paginas.personalizar = {
    titulo: arg => (bloquePorArg(arg) ? bloquePorArg(arg).titulo : arg && unidad(arg) ? unidad(arg).titulo : 'Personalizar'),
    resumen,
    html: arg => (!arg ? indice() : bloquePorArg(arg) ? bloquePorArg(arg).cuerpo() : categoria(arg)),
    click: async (e, arg) => {
      const t = e.target;
      let b;
      if ((b = t.closest('[data-fmt]'))) { await E.guardarAjuste('formatoPers', b.dataset.fmt === 'acordeon' ? 'acordeon' : 'sub'); return; }
      if ((b = t.closest('[data-ac]'))) {                           // abrir o cerrar un bloque del formato «Desplegables»
        const id = b.dataset.ac;
        if (abiertos.has(id)) abiertos.delete(id); else abiertos.add(id);
        E.ajustesRepintar();
        const n = raiz.querySelector(sel('data-ac', id)); if (n) n.focus();
        return;
      }
      if (arg === ARG_ASPECTO || (!arg && abiertos.has('aspecto'))) { const r = Aspecto.click(e); if (r) { await r; return; } }
      return click(e, arg);
    },
    tecla,
    despues
  };
})();
