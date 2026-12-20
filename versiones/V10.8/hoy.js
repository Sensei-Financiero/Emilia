// hoy.js: pestaña "Hoy". Anillo del ciclo (V10.5: lo dibuja anillo.js; V10.8: se puede explorar día a día con el dedo), titular, probabilidad de embarazo (V10.8: todos los días),
// botones rápidos, tira de 7 días, fase del ciclo (V9, coloreada en la V10) y detalles.
// Todo se calcula a partir de E.pred / E.hist / E.emb (ya calculados en ui.js): aquí solo se dibuja.
(() => {
  const { $, esc, nDias, corta, rango } = E;
  const raiz = $('v-hoy');

  // ---------- el anillo ----------
  // V10.5: las cuentas y el dibujo viven en anillo.js (función pura, con sus pruebas). Aquí solo se (1) leen los colores de la página,
  // (2) se le pide el dibujo según lo que elegiste en Ajustes › Personalizar › Aspecto de Hoy y (3) se pone en la pantalla.
  // Un círculo = un ciclo. El día d ocupa de (d-1)/L a d/L de la vuelta, empezando arriba.
  const pt = (f, r) => { const a = f * 2 * Math.PI - Math.PI / 2; return [100 + r * Math.cos(a), 100 + r * Math.sin(a)]; };
  const arco = (f1, f2, r = 84) => {
    f2 = Math.min(f2, 0.9999); f1 = Math.max(0, f1);
    if (f2 <= f1) return '';
    const [x1, y1] = pt(f1, r), [x2, y2] = pt(f2, r);
    return `M${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 ${f2 - f1 > 0.5 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  };
  const trazo = (clase, d) => d ? `<path class="${clase}" d="${d}" fill="none" stroke-width="14"/>` : '';

  // Los colores salen de las variables CSS de la página (--acc, --fer…): así valen en claro y en oscuro. Se leen en cada pintado,
  // porque al cambiar de tema (o si el iPhone cambia de claro a oscuro con la app abierta) tienen otro valor.
  function paletaActual() {
    const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim();
    return Anillo.paleta({ acc: v('--acc'), fer: v('--fer'), bg: v('--bg'), hoja: v('--hoja'), pistaW: v('--pista-w') });
  }
  E.paletaAnillo = paletaActual;                    // la usa también la vista previa de Personalizar (aspecto.js)

  let geoActual = null;                              // V10.8: la geometría del anillo que hay en pantalla (null = no hay anillo con días que explorar)
  function anilloSVG(p) {
    geoActual = null;
    const fondo = '<circle class="arco-fondo" cx="100" cy="100" r="84" fill="none" stroke-width="14"/>';
    if (E.emb && E.emb.valido) {
      return `<svg viewBox="0 0 200 200" role="img" aria-label="Embarazo: ${Math.round(E.emb.progreso * 100)} % del camino">${fondo}${trazo('arco-prog', arco(0, E.emb.progreso))}</svg>`;
    }
    const g = Anillo.geometria(p, { fertil: E.ajustes.fertil, perimenopausia: E.ajustes.perimenopausia });
    if (!g) return `<svg viewBox="0 0 200 200" role="img" aria-label="Anillo del ciclo">${fondo}</svg>`;
    geoActual = g;
    return Anillo.svg(g, { estilo: E.ajustes.estiloAnillo, marcador: E.ajustes.marcaHoy }, paletaActual());
  }

  // ---------- textos del centro del anillo ----------
  function textos() {
    const p = E.pred, peri = E.ajustes.perimenopausia;
    if (p.estado === 'embarazo') {
      const m = E.emb;
      if (!m.valido) return ['Embarazo', 'La fecha de tu última regla no es válida. Revísala en Ajustes.'];
      return [`Semana ${m.semanas} + ${m.diasExtra}`, m.faltan >= 0 ? `Faltan ${nDias(m.faltan)} para la fecha probable` : `Han pasado ${nDias(-m.faltan)} de la fecha probable`];
    }
    if (p.estado === 'sinDatos') return ['Anota tu primera regla', 'Pulsa «Mi regla empezó hoy» o anota una regla pasada desde el calendario.'];
    if (p.estado === 'desactualizado') {
      if (peri) return [`Llevas ${nDias(p.diasSinRegla)} sin regla`, 'En la perimenopausia es habitual. Anótala cuando vuelva.'];
      return ['Hace tiempo que no anotas una regla', 'Anota la última para recuperar las predicciones.'];
    }
    if (p.estado === 'enRegla') return [`Día ${p.diaRegla} de tu regla`, `Próxima regla: ${corta(p.proxima.inicio)} (${E.entre(p.proxima.desde, p.proxima.hasta)})`];
    // V10 (decisión de Yan): con retraso NO se dice «Retraso de N días» ni ninguna cuenta de días. No somos médicos y un número
    // así puede alarmar sin motivo. V10.5: el texto es «Esperando regla» y, debajo, la fase del ciclo (la misma que dice la tarjeta
    // de fase) con la invitación a anotarla. «Fase lútea» solo se dice si la tarjeta de fase también existe: así no se contradicen.
    if (p.estado === 'retraso') {
      if (peri) return ['Esperando regla', 'En la perimenopausia los ciclos pueden alargarse. Si te baja, anótala.'];
      const f = Fase.de(p, { fertil: E.ajustes.fertil, perimenopausia: peri });
      return ['Esperando regla', `${f && f.clave === 'lutea' ? 'Fase lútea. ' : ''}Si ya te ha bajado, anótalo.`];
    }
    if (p.diasHastaRegla === 0) return ['Tu regla debería llegar hoy', `Puede llegar ${E.entre(p.proxima.desde, p.proxima.hasta)}`];
    return [p.diasHastaRegla === 1 ? 'Próxima regla mañana' : `Próxima regla en ${nDias(p.diasHastaRegla)}`, `${corta(p.proxima.inicio)} (${E.entre(p.proxima.desde, p.proxima.hasta)})`];
  }

  // ---------- explorar el anillo con el dedo (V10.8, deslizar.js) ----------
  // Lo que dice el centro del anillo del día n del ciclo en curso (el día 1 es el primer día de la regla): «Día 23», su fase, la fecha y la
  // probabilidad de embarazo. Todo sale de lo que YA calcula la app para hoy (E.pred), aplicado a otro día: no se guarda ni se pide nada.
  const SEMANA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  function infoDia(n) {
    const p = E.pred, fecha = E.suma(p.ultimoInicio, n - 1), hoy = E.hoy();
    const [a, m, d] = E.partes(fecha);
    const opc = { fertil: E.ajustes.fertil, perimenopausia: E.ajustes.perimenopausia };
    // ¿Fue un día de regla? Hasta hoy lo dice lo anotado; en el futuro, la duración prevista de la regla (Fase.deDia lo decide si no se le dice)
    const reglaAnotada = fecha <= hoy ? { regla: !!(E.dias[fecha] && E.dias[fecha].regla) } : {};
    const f = Fase.deDia(p, n, { ...opc, ...reglaAnotada });
    const pr = Probabilidad.de(p, fecha, opc);
    const cuando = `${fecha === hoy ? 'Hoy · ' : ''}${SEMANA[new Date(a, m - 1, d).getDay()]} ${corta(fecha)}`;
    const faseTxt = f ? f.nombre[0].toUpperCase() + f.nombre.slice(1) : '';
    return { titulo: `Día ${n}`, sub: faseTxt, cuando, prob: pr,
      html: `<div class="anillo-titulo">Día ${n}</div>${faseTxt ? `<div class="anillo-sub">${esc(faseTxt)}</div>` : ''}<div class="anillo-fecha">${esc(cuando)}</div>` +
        (pr ? `<div class="anillo-prob">Probabilidad <span class="etq peq-etq" data-nivel="${pr.clave}">${pr.nivel}</span></div>` : ''),
      lector: `Día ${n}${faseTxt ? ', ' + faseTxt.toLowerCase() : ''}, ${cuando}${pr ? ', probabilidad de embarazo ' + pr.nivel.toLowerCase() : ''}` };
  }
  // Engancha deslizar.js al anillo recién dibujado: mantener pulsado y mover el dedo = ir viendo cada día; al soltar, vuelve a hoy.
  function enlazarAnillo() {
    const anillo = raiz.querySelector('.anillo'), g = geoActual;
    if (!anillo || !g) return;
    const centro = anillo.querySelector('.anillo-centro');
    let original = null;
    Deslizar.enlazar(anillo, {
      activo: () => !!geoActual && !(E.emb && E.emb.valido),
      diaEn: (dx, dy) => Anillo.diaDePunto(dx, dy, g.L),
      alCambiar: n => {
        if (original === null) original = centro.innerHTML;
        const marca = anillo.querySelector('.marca');
        if (marca) {                                   // el círculo se desplaza de «hoy» al día tocado (sin repintar el anillo)
          const [x0, y0] = Anillo.pt(g.xh, g.L), [x1, y1] = Anillo.pt(n - 0.5, g.L);
          marca.setAttribute('transform', `translate(${(x1 - x0).toFixed(2)} ${(y1 - y0).toFixed(2)})`);
        }
        const i = infoDia(n);
        centro.innerHTML = i.html;
        centro.setAttribute('aria-live', 'off');       // mientras se desliza no se anuncia cada cambio
        anillo.dataset.dia = String(n);
      },
      alAcabar: () => {
        const marca = anillo.querySelector('.marca');
        if (marca) marca.removeAttribute('transform');
        if (original !== null) centro.innerHTML = original;
        original = null;
        centro.setAttribute('aria-live', 'polite');
        delete anillo.dataset.dia;
      }
    });
  }

  // ---------- tira de 7 días ----------
  function semana() {
    const hoy = E.hoy();
    let h = '';
    for (let i = -3; i <= 3; i++) {
      const f = E.suma(hoy, i), [a, m, d] = E.partes(f);
      const letra = ['L', 'M', 'X', 'J', 'V', 'S', 'D'][(new Date(a, m - 1, d).getDay() + 6) % 7];
      h += `<div class="col"><span class="dsem">${letra}</span>${E.botonDia(f)}</div>`;
    }
    return `<div class="semana">${h}</div>`;
  }

  // ---------- aviso de copia de seguridad (V10) ----------
  // Cuándo sale y cada cuánto insiste lo decide aviso.js (30 días sin copia · X = 3 días · siguientes X = 3 meses).
  // Aquí solo se dibuja: el texto entero es un botón que lleva a Copia de seguridad, y la X aparte silencia el aviso.
  function bannerCopia() {
    const a = Aviso.estado(E.ajustes.ultimaCopia, E.ajustes.avisoCopia, E.hoy(), Object.keys(E.dias).length > 0);
    if (!a.mostrar) return '';
    const texto = a.nunca ? 'Aún no has hecho ninguna copia de seguridad.' : `Hace ${nDias(a.dias)} de tu última copia de seguridad.`;
    const silencio = a.proxima === Aviso.DIAS_PRIMER_CIERRE ? `${Aviso.DIAS_PRIMER_CIERRE} días` : '3 meses';
    return `<div class="banner copia" role="group" aria-label="Aviso de copia de seguridad">
      <button class="banner-txt" data-acc="copia">${texto} <u>Hacer copia</u></button>
      <button class="banner-x" data-acc="copia-x" aria-label="Cerrar el aviso. Volverá a avisarte dentro de ${silencio}"><span aria-hidden="true">✕</span></button></div>`;
  }

  // ¿Falta una regla por anotar? Si entre dos reglas hay un hueco mucho más largo que tu ciclo normal, se pregunta (la última sospecha)
  function bannerHueco() {
    const lista = (E.hist.huecos || []).filter(h => E.dif(h.inicio, E.hoy()) <= 400);
    const h = lista[lista.length - 1];
    if (!h || E.emb) return '';
    const sig = E.suma(h.inicio, h.largoCiclo), faltan = h.faltan || 1;
    const max = E.ajustes.perimenopausia ? 120 : 60;
    return `<div class="banner hueco" role="group" aria-label="Posible regla sin anotar">
      <div>Entre tu regla del <b>${corta(h.inicio)}</b> y la del <b>${corta(sig)}</b> pasaron ${nDias(h.largoCiclo)}. ¿Se te olvidó anotar ${faltan === 1 ? 'una regla' : 'alguna regla'}? Mientras tanto ese ciclo no cuenta para calcular.</div>
      <div class="banner-btns"><button data-acc="hueco-anotar" data-ini="${h.sugerida}">Anotar la que falta</button>
        <button data-acc="hueco-ok" data-ini="${h.inicio}">${h.largoCiclo <= max ? 'Fue un ciclo largo' : 'No, ignorar'}</button></div></div>`;
  }

  // ---------- tarjetas ----------
  function tarjetaSenales() {
    const p = E.pred, s = p.senal;
    if (!s || !E.ajustes.fertil || E.emb) return '';
    const hoy = E.hoy(), l = [];
    if (s.temperatura) l.push(`Tu temperatura subió el ${corta(s.temperatura.subida)}: la ovulación se confirma <b>después</b> de ocurrir, y fue hacia el ${corta(s.temperatura.fecha)}.`);
    if (s.lh) l.push(`Test de ovulación positivo el ${corta(s.lh.positivo)}: la ovulación suele llegar en 24-36 horas, hacia el ${corta(s.lh.fecha)}.`);
    if (s.moco && E.dif(s.moco.ultimo, hoy) <= 3) l.push('Anotaste flujo de «clara de huevo» hace poco: suele coincidir con los días más fértiles.');
    if (!l.length) return '';
    return `<div class="tarjeta"><h3>Señales de este ciclo</h3>${l.map(t => `<p>${t}</p>`).join('')}
      <p class="peq">Estas señales ajustan la ovulación y, con temperatura o test, también la próxima regla.</p></div>`;
  }
  function tarjetaPeri() {
    if (!E.ajustes.perimenopausia) return '';
    const cont = {};
    for (let i = 0; i < 30; i++) {
      const r = E.dias[E.suma(E.hoy(), -i)];
      if (r && r.peri) r.peri.forEach(s => { cont[s] = (cont[s] || 0) + 1; });
    }
    const top = Object.entries(cont).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const cuerpo = top.length
      ? `<p>Últimos 30 días: ${top.map(([s, n]) => `${esc(s.toLowerCase())} (${n})`).join(', ')}.</p>`
      : '<p class="peq">Anota tus síntomas en el registro del día y aquí verás los más frecuentes.</p>';
    const meno = E.pred.estado === 'desactualizado' && E.pred.diasSinRegla >= 365
      ? '<p>Llevas más de 12 meses sin regla. Suele considerarse menopausia: es buen momento para comentarlo con tu médica o médico.</p>' : '';
    return `<div class="tarjeta"><h3>Perimenopausia</h3>${cuerpo}${meno}</div>`;
  }

  // V9: la fase del ciclo en palabras («Día 22 · fase lútea») con una frase prudente. Fase.de() decide si hay datos
  // suficientes: si devuelve null no se pinta nada. El título lleva aria-label sin el «·» para que VoiceOver lo lea bien.
  function tarjetaFase() {
    const f = Fase.de(E.pred, { fertil: E.ajustes.fertil, perimenopausia: E.ajustes.perimenopausia });
    if (!f) return '';
    // V10: el color sale de data-fase (index.html) y los extremos se difuminan hacia la fase de antes (--c-ini) y la de después
    // (--c-fin): --w-ini / --w-fin dicen cuánto (de 0 a 1). Las frases orientativas se pueden quitar en Ajustes › Personalizar.
    const estilo = `--c-ini:var(--c-${f.ant});--c-fin:var(--c-${f.sig});--w-ini:${f.mezclaIni};--w-fin:${f.mezclaFin}`;
    return `<section class="tarjeta tarjeta-fase" data-fase="${f.clave}" style="${estilo}" aria-labelledby="fase-titulo">
      <h3 id="fase-titulo" aria-label="${esc(f.lector)}"><span class="f-punto" aria-hidden="true"></span>${esc(f.titulo)}</h3>
      <p>${esc(f.frase)}</p>
      ${E.ajustes.sinFrases ? '' : `<p class="peq">${esc(f.aviso)}</p>`}</section>`;
  }

  function tarjetaEmbarazo() {
    const m = E.emb;
    if (!m || !m.valido) return '';
    return `<div class="tarjeta"><h3>Embarazo</h3>
      <p>Trimestre ${m.trimestre} · ${m.semanas} semanas y ${nDias(m.diasExtra)}.</p>
      <p>Fecha probable de parto: <b>${E.diaLargo(m.parto)}</b>.</p>
      <p class="peq">Cálculo orientativo con la fecha de tu última regla (regla de Naegele). No sustituye el seguimiento médico.</p></div>`;
  }

  function detalles(p) {
    if (!p.cicloEstimado) return '';
    const hoy = E.hoy(), filas = [['Día del ciclo', p.diaCiclo]];
    filas.push(['Próxima regla', p.estado === 'retraso' ? 'Esperada hoy' : `${corta(p.proxima.inicio)} · ${E.entre(p.proxima.desde, p.proxima.hasta)}`]);
    if (E.ajustes.fertil) {
      const ov = p.ovulacionActual;
      if (ov && ov.nivel === 'confirmada') filas.push(['Ovulación', `${corta(ov.fecha)} · confirmada con tu temperatura`]);
      else if (ov && ov.fuente === 'test de ovulación') filas.push(['Ovulación estimada', `${corta(ov.fecha)} · según tu test de ovulación`]);
      const fer = p.predicciones.find(x => x.fertilHasta >= hoy);
      if (fer) {
        if (!ov || ov.nivel === 'indicio') filas.push(['Ovulación estimada', `${corta(fer.ovulacion)} (±${nDias(fer.ovMargen)})`]);
        filas.push(['Ventana fértil', rango(fer.fertilDesde, fer.fertilHasta)]);
      }
    }
    filas.push(['Duración de la regla', nDias(p.duracion)]);
    return `<dl class="detalles">${filas.map(([k, v]) => `<div class="fila"><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  }

  function pintar() {
    const p = E.pred, hoy = E.hoy();
    const [titulo, sub] = textos();
    const botones = [];
    if (p.estado !== 'embarazo') {
      if (p.estado === 'enRegla') botones.push('<button class="btn prim" data-acc="fin">Hoy fue mi último día de regla</button>');
      else botones.push('<button class="btn prim" data-acc="inicio">Mi regla empezó hoy</button>');
    }
    botones.push('<button class="btn" data-acc="dia">Anotar mi día</button>');

    // V10.8: la probabilidad de embarazo sale TODOS los días (Baja, Media, Alta o Máxima: probabilidad.js), siempre con su aviso. Hasta la V10.5
    // solo salía dentro de la ventana fértil. Se oculta con «Mostrar ventana fértil» desactivado, en el embarazo y con retraso.
    let prob = '';
    if (E.ajustes.fertil && p.estado !== 'embarazo') {
      const pr = Probabilidad.de(p, hoy, { fertil: E.ajustes.fertil, perimenopausia: E.ajustes.perimenopausia });
      if (pr) prob = `<p class="prob-hoy">Probabilidad de embarazo hoy: <span class="etq" data-nivel="${pr.clave}">${pr.nivel}</span><small>Es una estimación, no un anticonceptivo.${pr.clave === 'baja' || pr.clave === 'media' ? ' «' + pr.nivel + '» no quiere decir «imposible».' : ''}</small></p>`;
    }

    const base = p.nCiclos === 0 ? 'los valores típicos (28 días)' : p.nCiclos === 1 ? '1 ciclo anotado' : `${p.nCiclos} ciclos anotados`;
    // V10: con «Quitar frases orientativas» (Ajustes › Personalizar) de esta nota queda solo «Estimación basada en N ciclos».
    const nota = p.estado === 'sinDatos' || p.estado === 'embarazo' ? ''
      : E.ajustes.sinFrases ? `<p class="note">Estimación basada en ${base}.</p>`
        : `<p class="note">Estimación basada en ${base}${p.nCiclos < 3 ? '. Con pocos ciclos es solo orientativa' : ''}. Son estimaciones y no sirven como método anticonceptivo.</p>`;

    raiz.innerHTML = `
      ${E.titulo('Emilia')}
      ${bannerCopia()}${bannerHueco()}
      <p class="fecha-hoy">${E.diaLargo(hoy)}</p>
      <div class="anillo">${anilloSVG(p)}
        <div class="anillo-centro" aria-live="polite"><div class="anillo-titulo">${esc(titulo)}</div><div class="anillo-sub">${esc(sub)}</div></div>
      </div>
      ${prob}
      <div class="btns">${botones.join('')}</div>
      ${semana()}
      ${tarjetaFase()}${tarjetaEmbarazo()}${tarjetaPeri()}${tarjetaSenales()}
      ${detalles(p)}${nota}`;
    enlazarAnillo();
  }

  // ---------- botones ----------
  async function guardarLista(lista) {
    try { if (lista.length) await BD.guardarVarios(lista); } catch (e) { E.avisar(E.FALLO); return; }
    await E.refrescar();
  }
  raiz.addEventListener('click', e => {
    const dia = e.target.closest('.dia');
    if (dia) { E.registro.abrir(dia.dataset.fecha); return; }
    const b = e.target.closest('[data-acc]');
    if (!b) return;
    const acc = b.dataset.acc, hoy = E.hoy();
    if (acc === 'dia') E.registro.abrir(hoy);
    else if (acc === 'copia') { E.irA('ajustes'); E.ajustesAbrir('copia'); }
    // V10: la X del aviso de copia: lo silencia 3 días la 1.ª vez y 3 meses las siguientes (aviso.js decide y E.guardarAjuste repinta)
    else if (acc === 'copia-x') E.guardarAjuste('avisoCopia', Aviso.cerrar(E.ajustes.avisoCopia, hoy));
    else if (acc === 'hueco-anotar') {
      const ini = b.dataset.ini;
      E.registro.abrirRegla(null, { ini, fin: E.suma(ini, Math.max(0, Math.round(E.pred.duracion || 5) - 1)) });
    } else if (acc === 'hueco-ok') {
      E.guardarAjuste('huecosOk', [...new Set([...(E.ajustes.huecosOk || []), b.dataset.ini])].slice(-200));
    }
    else if (acc === 'inicio') {
      const previo = E.dias[hoy];
      const flujo = previo && previo.regla && previo.regla !== 'Manchado' ? previo.regla : 'Medio';
      guardarLista([{ ...(previo || { fecha: hoy }), regla: flujo }]);
    } else if (acc === 'fin') {
      // rellena con flujo "Medio" los días sin anotar desde el primer día de esta regla hasta hoy
      const lista = [];
      for (let f = E.pred.ultimoInicio; f <= hoy; f = E.suma(f, 1)) {
        const previo = E.dias[f];
        if (previo && previo.regla) continue;
        lista.push({ ...(previo || { fecha: f }), regla: 'Medio' });
      }
      guardarLista(lista);
    }
  });

  E.vistas.hoy = { pintar };
})();
