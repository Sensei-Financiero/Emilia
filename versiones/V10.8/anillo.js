// anillo.js (V10.5; V10.8: sin el estilo «Plumas» en las opciones y con diaDePunto para deslizar el dedo): el anillo de «Hoy» como FUNCIÓN PURA.
//
// Hasta la V10 el anillo se dibujaba dentro de hoy.js con muchas cuentas mezcladas con el dibujo. Ahora está separado en dos partes,
// y esta es la «cuentas + dibujo en texto» (no toca la pantalla, ni la base de datos, ni ningún color de la página):
//
//   Anillo.geometria(pred, opc)   ->  null  (no hay nada que dibujar)  |  { L, L0, d, dur, h, margen, diaOv, xh, aria, ... }
//        lo que mide el anillo, dónde cae la ovulación, dónde está «hoy»… a partir de lo que ya calcula prediccion.js (E.pred).
//   Anillo.svg(geo, { estilo, marcador }, paleta)  ->  '<svg …>…</svg>'   el dibujo, como texto, para meterlo en la página.
//   Anillo.paleta(vars)           ->  { acc, fer, pista, mix }   los colores YA CALCULADOS (ver más abajo: por qué en JavaScript).
//   Anillo.diaDePunto(dx, dy, L)  ->  1..L   (V10.8) qué día del anillo hay bajo un dedo que está a (dx, dy) del centro. Lo usa deslizar.js.
//   Anillo.ejemplo(clave)         ->  geometría con DATOS DE EJEMPLO (para la vista previa de Personalizar; nunca datos reales).
//
// IDEAS CLAVE (explicadas con calma en el documento didáctico):
//  1. Una sola medida: x = «días desde arriba». El día 1 ocupa de x = 0 a x = 1, el día d de d-1 a d. Un anillo de L días da una
//     vuelta en x = L, y cada día mide 1/L de vuelta (por eso el anillo se re-escala si L cambia).
//  2. Un trazo de SVG solo puede tener UN color y no existe «degradado que siga una curva». Para difuminar se corta el arco en
//     TROCITOS de 1/8 de día y cada trocito lleva un color casi igual al de su vecino: a simple vista, un degradado continuo.
//  3. El color de cada trocito es una MEZCLA entre el color de la regla (o de la ovulación) y lo que hay debajo, en la proporción
//     de su «peso» (0 = invisible, 1 = color pleno). La mezcla se hace AQUÍ, en JavaScript, y no con `color-mix` de CSS:
//     así no dependemos de cómo trate Safari esa función dentro de un trazo SVG (no se ha podido comprobar en un iPhone).
const Anillo = (() => {
  const R = 84, SW = 14;                 // radio del anillo y grosor del trazo (el dibujo mide 200 × 200)
  const TROCITOS = 8;                    // trocitos por día
  const SOLAPE = 0.03;                   // cada trocito invade 3 centésimas de día al siguiente: así no queda ni un hilo de fondo
  const TAU = 2 * Math.PI;
  const RADIO_MAX = 5;                   // como mucho ±5 días de «nube» de ovulación (igual que ovulacion.js)
  const SUELO_PESO = 0.02;               // un trocito con menos peso que esto no se pinta

  // ESTIRAR_CON_SENALES: si es true, el anillo mide lo que dice la próxima regla PREVISTA (con test de ovulación o temperatura el
  // ciclo previsto cambia, y el texto «Próxima regla en N días» ya lo usaba; así anillo y texto dicen lo mismo). Poniéndolo en
  // false, el anillo vuelve a medir siempre el ciclo estimado «a secas», como en la V10. El tope de 1 día de retraso no depende de esto.
  const ESTIRAR_CON_SENALES = true;

  // ---------- las opciones que se pueden elegir (Ajustes › Personalizar › Aspecto de Hoy) ----------
  // V10.8: «Plumas» (b3) se quitó de las opciones (Yan: no le gustaba). Su dibujo SIGUE en svg() más abajo, escondido: estiloValido solo lo
  // acepta si se pide expresamente (estiloValido(e, true)); si no, un 'b3' guardado en una copia vieja vuelve al estilo por defecto.
  const ESTILOS = ['hoy', 'web', 'b1', 'b2'];
  const ESTILOS_OCULTOS = ['b3'];
  const ESTILO_DEFECTO = 'b1';
  const MARCADORES = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const MARCADOR_DEFECTO = 7;
  const NOMBRE_ESTILO = {
    hoy: 'La de hoy', web: 'La de la web', b1: 'Cápsula fantasma', b2: 'Todo se disuelve', b3: 'Plumas'
  };
  const AYUDA_ESTILO = {
    hoy: 'Clásica: la regla y la ovulación en bloques rectos, como hasta ahora.',
    web: 'Clásica: bordes redondeados y colores planos, como el anillo de la guía de instalación.',
    b1: 'Bordes redondeados; el arranque y el final de la regla se difuminan hasta un rosa pálido.',
    b2: 'La regla se funde del todo con el aro; solo lo seguro (ovulación medida) es redondo.',
    b3: 'Las puntas se afinan y se difuminan, como plumas.'
  };
  const NOMBRE_MARCADOR = {
    1: 'Clásico (centro blanco)', 2: 'Perla rosa', 3: 'Perla violeta', 4: 'Perla oscura', 5: 'Diana (aro rosa, centro violeta)',
    6: 'Aro rosa, centro pastel', 7: 'Perla rosa y violeta', 8: 'Perla adaptativa', 9: 'Perla con sombra'
  };
  const estiloValido = (e, conOcultos = false) => (ESTILOS.includes(e) || (conOcultos && ESTILOS_OCULTOS.includes(e)) ? e : ESTILO_DEFECTO);
  const marcadorValido = m => (MARCADORES.includes(m) ? m : MARCADOR_DEFECTO);

  // ---------- utilidades ----------
  const f2 = n => (Math.round(n * 100) / 100).toString();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lin = t => clamp(t, 0, 1);
  const suave = t => { t = lin(t); return t * t * (3 - 2 * t); };
  const esFecha = f => typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f);
  const aNum = f => { const [a, m, d] = f.split('-').map(Number); return Date.UTC(a, m - 1, d) / 86400000; };
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nube = (margen) => {                                          // la de ovulacion.js (solo la usa el estilo «La de hoy»)
    const Ov = typeof Ovulacion !== 'undefined' ? Ovulacion : require('./ovulacion.js');
    return Ov.nube(margen);
  };

  // ---------- geometría del círculo ----------
  // x = «días desde arriba» -> punto del círculo (el día 1 empieza a las 12 del reloj y se gira como las agujas)
  const pt = (x, L, r = R) => { const a = (x / L) * TAU - Math.PI / 2; return [100 + r * Math.cos(a), 100 + r * Math.sin(a)]; };
  function arcD(x0, x1, L, r = R) {
    x0 = Math.max(0, x0); x1 = Math.min(x1, L - 0.001);
    if (x1 <= x0) return '';
    const [ax, ay] = pt(x0, L, r), [bx, by] = pt(x1, L, r);
    return `M${f2(ax)} ${f2(ay)} A${r} ${r} 0 ${(x1 - x0) / L > 0.5 ? 1 : 0} 1 ${f2(bx)} ${f2(by)}`;
  }
  // Un extremo REDONDO sobresale medio grosor por cada lado: en días son (SW/2 / R) / 2π · L (0,37 días si L = 28).
  // Por eso a los trazos redondos se les acorta esa medida antes de dibujarlos: la punta redondeada acaba justo donde toca.
  const capDias = L => (SW / 2 / R) / TAU * L;

  // V10.8 · deslizar el dedo por el anillo: ¿qué día hay debajo del dedo? (dx, dy) = posición del dedo respecto al CENTRO del anillo, en
  // píxeles de pantalla (dy hacia abajo, como siempre en pantalla). El día 1 empieza arriba (las 12) y se avanza como las agujas del reloj,
  // así que es la misma cuenta de `pt` al revés: del ángulo al día. Devuelve 1..L, o null si el dedo está justo en el centro (sin ángulo).
  //   ángulo (0 = arriba, creciendo hacia la derecha) = atan2(dx, −dy);  vuelta completa = L días;  día = parte entera + 1.
  function diaDePunto(dx, dy, L) {
    if (!Number.isFinite(dx) || !Number.isFinite(dy) || !(L >= 1)) return null;
    if (Math.hypot(dx, dy) < 1e-6) return null;
    let ang = Math.atan2(dx, -dy);                 // −π … π
    if (ang < 0) ang += TAU;                       // 0 … 2π
    return Math.min(L, Math.floor((ang / TAU) * L) + 1);
  }

  // ---------- pesos (0..1): cuánto «cuenta» cada punto del anillo ----------
  // Regla: sube de 0 a 1 en `a` días desde el inicio, se queda en 1 (meseta) y baja de 1 a 0 alrededor del final medio (dur ± h).
  // En x = dur vale justo 0,5: si tus reglas duran de media 5 días, a esa hora hay un 50 % de que siga y otro 50 % de que ya acabara.
  function paramRegla(dur, sdDur) {
    // «duda» del final, de 0,5 a 1,5 días (según lo irregulares que sean tus reglas) y nunca más de la mitad de la regla:
    // así una regla corta (1 o 2 días, solo posible si la pones a mano) todavía llega al color pleno.
    const h = Math.min(clamp(Number.isFinite(sdDur) ? sdDur : 1, 0.5, 1.5), Math.max(0.5, dur / 2));
    const a = Math.min(2, Math.max(0.5, dur - h));                  // días que tarda en llegar al color pleno (2 si cabe)
    return { dur, h, a };
  }
  const pesoRegla = (P, x) => Math.min(lin(x / P.a), lin((P.dur + P.h - x) / (2 * P.h)));
  // Ovulación: una recta que baja desde 1 (día más probable) hasta 0 a «margen + 1» días: la misma de la V10, pero en cualquier punto.
  const pesoOv = (x, xc, margen) => Math.max(0, 1 - Math.abs(x - xc) / (margen + 1));

  // ---------- la geometría del día de hoy ----------
  // pred = lo que devuelve Prediccion.calcular() (E.pred). opc = { fertil, perimenopausia }.
  function geometria(pred, opc = {}) {
    if (!pred || !Number.isFinite(pred.cicloEstimado) || !Number.isInteger(pred.diaCiclo) || pred.diaCiclo < 1) return null;
    const d = pred.diaCiclo, dur = Number.isFinite(pred.duracion) ? pred.duracion : 5;
    const max = opc.perimenopausia ? 120 : 60;

    // L0 = el ciclo PREVISTO, antes de cualquier retraso. Sale de la próxima regla prevista (que ya tiene en cuenta test o
    // temperatura) menos los días de retraso. Si el resultado es raro (menor que la regla + 2 o mayor que el máximo), se usa el estimado.
    let L0 = pred.cicloEstimado;
    if (ESTIRAR_CON_SENALES && pred.proxima && esFecha(pred.proxima.inicio) && esFecha(pred.ultimoInicio)) {
      const l = aNum(pred.proxima.inicio) - aNum(pred.ultimoInicio) - (pred.retraso || 0);
      if (Number.isInteger(l) && l >= dur + 2 && l <= max) L0 = l;
    }
    // Lo que MIDE el anillo: el ciclo previsto y, si ya hemos llegado al día en que debería bajar la regla (o más allá), UN día más
    // como mucho. Día 28 de 28 -> 28; día 29 -> 29 (el día previsto); día 30, 31, 40… -> sigue en 29 (el marcador se queda al final).
    const L = Math.min(Math.max(L0, d), L0 + 1);

    const P = paramRegla(dur, pred.explicacion && pred.explicacion.sdDur);
    const medida = !!(pred.ovulacionActual && pred.ovulacionActual.nivel === 'confirmada');
    const lutea = Number.isFinite(pred.lutea) ? pred.lutea : 14;
    const prox = pred.proxima || {};
    // Día del ciclo de la ovulación estimada. Con retraso y sin señal medida, `proxima.ovulacion` se corre sola un día cada día
    // (el motor la calcula como «hoy − fase lútea»): ahí se usa el ciclo PREVISTO (L0 + 1 − lútea) para que la ovulación no se mueva.
    let diaOv;
    if ((pred.retraso || 0) > 0 && !pred.ovulacionActual) diaOv = L0 + 1 - lutea;
    else if (esFecha(prox.ovulacion) && esFecha(pred.ultimoInicio)) diaOv = aNum(prox.ovulacion) - aNum(pred.ultimoInicio) + 1;
    else diaOv = L0 + 1 - lutea;
    const margen = medida ? 0 : clamp(Math.round(Number.isFinite(prox.ovMargen) ? prox.ovMargen : 1), 0, RADIO_MAX);

    const cabe = d <= L0;                                           // ¿el día de hoy cabe en el ciclo previsto?
    // VoiceOver: «de un ciclo estimado de N días» solo si es verdad (el día cabe); con retraso o el día previsto, solo «Día N del ciclo».
    const aria = cabe ? `Día ${d} de un ciclo estimado de ${L0} días` : `Día ${d} del ciclo`;
    return {
      L, L0, d, dur, h: P.h, a: P.a, P, margen, medida, diaOv, xc: diaOv - 0.5,
      xh: Math.min(d - 0.5, L - 0.3),                               // posición de «hoy»; en retraso se queda al final
      fertil: opc.fertil !== false, estirado: L > L0, cabe, aria
    };
  }

  // ---------- los colores ----------
  // Lee un color escrito como #rgb, #rrggbb o rgb(r, g, b). Devuelve [r, g, b] (0..255) o null si no lo entiende.
  function leerColor(t) {
    t = String(t || '').trim().toLowerCase();
    let m = /^#([0-9a-f]{3})$/.exec(t);
    if (m) return m[1].split('').map(c => parseInt(c + c, 16));
    m = /^#([0-9a-f]{6})$/.exec(t);
    if (m) return [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16));
    m = /^rgba?\(\s*(\d+(?:\.\d+)?)[ ,]+(\d+(?:\.\d+)?)[ ,]+(\d+(?:\.\d+)?)/.exec(t);
    if (m) return [m[1], m[2], m[3]].map(x => clamp(Math.round(Number(x)), 0, 255));
    return null;
  }
  const hex = rgb => '#' + rgb.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  // Mezcla en sRGB, igual que `color-mix(in srgb, A p%, B)` de CSS: p·A + (1 − p)·B en cada canal.
  const mezclar = (a, pct, b) => { const p = clamp(pct, 0, 100) / 100; return a.map((v, i) => v * p + b[i] * (1 - p)); };

  // vars = { acc, fer, bg, hoja, pistaW } con los valores de las variables CSS de la app (--acc, --fer, --bg, --hoja y --pista-w, p. ej. «14%»).
  // Devuelve los colores ya listos y una función `mix(colorA, pct, colorB)` que trabaja con colores en texto («#c2395f»).
  function paleta(vars) {
    const acc = leerColor(vars.acc) || [194, 57, 95], fer = leerColor(vars.fer) || [107, 92, 207];
    const bg = leerColor(vars.bg) || [253, 242, 244], hoja = leerColor(vars.hoja) || [255, 255, 255];
    const w = parseFloat(vars.pistaW);
    const pista = mezclar(acc, Number.isFinite(w) ? w : 14, bg);            // el aro vacío de los estilos redondos: un rosa muy pálido
    return {
      acc: hex(acc), fer: hex(fer), pista: hex(pista),
      pastel: hex(mezclar(acc, 22, hoja)),                                   // centro «pastel» del marcador 6: un 22 % de rosa sobre el color de las tarjetas
      mix: (a, pct, b) => hex(mezclar(leerColor(a) || acc, pct, leerColor(b) || pista))
    };
  }

  // ---------- el dibujo ----------
  let contador = 0;                                                         // para que cada gradiente/sombra tenga un id único en la página

  // Cápsula de extremos redondos entre x0 y x1 (en días), con el cabo ya descontado. Si no cabe (el día es más corto que el grosor), es un punto.
  function pildora(x0, x1, L, color) {
    const cap = capDias(L);
    if (x1 - x0 - 2 * cap > 0.02) return `<path d="${arcD(x0 + cap, x1 - cap, L)}" fill="none" stroke-width="${SW}" stroke-linecap="round" style="stroke:${color}"/>`;
    const [cx, cy] = pt((x0 + x1) / 2, L);
    return `<circle cx="${f2(cx)}" cy="${f2(cy)}" r="${SW / 2}" style="fill:${color}"/>`;
  }

  // Un tramo [x0, x1] cortado en trocitos de 1/8 de día. pesoDe(x) -> 0..1 · colorDe(w, x) -> color · opc.grosor(w) -> grosor (solo «Plumas»).
  // Los trocitos seguidos de peso 1 (la meseta) se juntan en UNO solo: así el anillo lleva unos 85 trazos y no 300.
  function trocitos(L, x0, x1, pesoDe, colorDe, opc = {}) {
    const paso = 1 / TROCITOS, n = Math.round((x1 - x0) / paso);
    let out = '', meseta = null;
    const cerrar = () => { if (meseta) { out += `<path d="${arcD(meseta[0], meseta[1] + SOLAPE, L)}" fill="none" stroke-width="${SW}" style="stroke:${meseta[2]}"/>`; meseta = null; } };
    for (let i = 0; i < n; i++) {
      const a = x0 + i * paso, b = a + paso, c = (a + b) / 2, w = pesoDe(c);
      if (w < SUELO_PESO) { cerrar(); continue; }
      const col = colorDe(w, c);
      if (w > 0.999 && !opc.grosor) { if (meseta) meseta[1] = b; else meseta = [a, b, col]; continue; }
      cerrar();
      out += `<path d="${arcD(a, b + (i < n - 1 ? SOLAPE : 0), L)}" fill="none" stroke-width="${f2(opc.grosor ? opc.grosor(w) : SW)}" style="stroke:${col}"/>`;
    }
    cerrar();
    return out;
  }

  // ---------- el círculo del día de hoy: 9 versiones ----------
  // (cx, cy) = centro del marcador; debajo = qué hay debajo ('regla' | otra cosa) solo lo mira la 8. Todo con `style` (CSS), no con
  // atributos de presentación: así var(--acc) funciona igual en todos los navegadores. Cada gradiente/sombra lleva un id único.
  function marcador(v, cx, cy, debajo, pal) {
    const X = f2(cx), Y = f2(cy);
    const id = 'anm' + (++contador);
    const perla = (r, relleno) => `<circle cx="${X}" cy="${Y}" r="${f2(r + 2)}" style="fill:${relleno};stroke:var(--bg);stroke-width:4"/>`;
    let g;
    switch (v) {
      case 1: g = `<circle class="marca-hoy" cx="${X}" cy="${Y}" r="9"/>`; break;                                           // la de la V10 (CSS en index.html)
      case 2: g = perla(7, 'var(--acc)'); break;                                                                             // perla rosa con borde claro
      case 3: g = perla(7, 'var(--fer)'); break;                                                                             // perla violeta
      case 4: g = perla(7, 'var(--ink)'); break;                                                                             // perla oscura (de tinta)
      case 5: g = `<circle cx="${X}" cy="${Y}" r="13.2" style="fill:var(--bg)"/><circle cx="${X}" cy="${Y}" r="9.6" style="fill:var(--hoja);stroke:var(--acc);stroke-width:3"/><circle cx="${X}" cy="${Y}" r="5" style="fill:var(--fer)"/>`; break; // diana
      case 6: g = `<circle cx="${X}" cy="${Y}" r="13.2" style="fill:var(--bg)"/><circle cx="${X}" cy="${Y}" r="9.6" style="fill:${(pal && pal.pastel) || 'var(--hoja)'};stroke:var(--acc);stroke-width:3"/>`; break; // aro rosa, centro pastel
      case 7: g = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--acc)"/><stop offset="1" style="stop-color:var(--fer)"/></linearGradient></defs>`
        + `<circle cx="${X}" cy="${Y}" r="9" style="fill:url(#${id});stroke:var(--bg);stroke-width:4"/>`; break;                // degradado rosa → violeta
      case 8: g = perla(7, debajo === 'regla' ? 'var(--fer)' : 'var(--acc)'); break;                                         // del color contrario al de debajo
      case 9: g = `<defs><filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="1.6" stdDeviation="1.8" flood-color="#000" flood-opacity=".38"/></filter></defs>`
        + `<g style="filter:url(#${id})">${perla(7, 'var(--acc)')}</g>`; break;                                               // perla con sombra
      default: return marcador(MARCADOR_DEFECTO, cx, cy, debajo, pal);
    }
    return `<g class="marca" data-marca="${v}">${g}</g>`;
  }
  // ---------- el anillo entero ----------
  // op = { estilo, marcador }. paleta: ver Anillo.paleta(). Devuelve el <svg> completo, con su etiqueta para VoiceOver.
  function svg(g, op, pal, extra = {}) {
    const estilo = estiloValido(op && op.estilo, !!(op && op.oculto)), L = g.L;     // op.oculto: solo para dibujar un estilo escondido (b3)
    const redondo = estilo !== 'hoy';
    const { dur, h, P, diaOv, xc, margen, medida } = g;
    const cap = capDias(L);
    let s = '';
    const pista = pal.pista;
    // 1) el aro vacío
    s += redondo
      ? `<circle cx="100" cy="100" r="${R}" fill="none" stroke-width="${SW}" style="stroke:${pista}"/>`
      : `<circle class="arco-fondo" cx="100" cy="100" r="${R}" fill="none" stroke-width="${SW}"/>`;

    // 2) la regla
    if (estilo === 'hoy') {
      s += `<path class="arco-regla" d="${arcD(0, dur, L)}" fill="none" stroke-width="${SW}"/>`;
    } else if (estilo === 'web') {
      s += `<path d="${arcD(cap, dur - cap, L)}" fill="none" stroke-width="${SW}" stroke-linecap="round" style="stroke:${pal.acc}"/>`;
    } else if (estilo === 'b2') {
      s += trocitos(L, 0, dur + h, x => pesoRegla(P, x), w => pal.mix(pal.acc, w * 100, pista));
    } else {                                                           // b1 (cápsula fantasma) y b3 (plumas)
      const suelo = estilo === 'b1' ? 0.26 : 0.14;                     // cuánto rosa queda en las puntas
      const fin = dur + h;
      const tmin = estilo === 'b3' ? 0.5 : 1;                          // b3: grosor mínimo de la punta (fracción del grosor normal)
      const rt = (tmin * SW / 2) / R / TAU * L;                        // radio de la punta, en días
      const a0 = estilo === 'b1' ? cap : rt, a1 = estilo === 'b1' ? fin - cap : fin - rt;
      const suelaCol = pal.mix(pal.acc, suelo * 100, pista);
      if (estilo === 'b1') s += `<path d="${arcD(a0, a1, L)}" fill="none" stroke-width="${SW}" stroke-linecap="round" style="stroke:${suelaCol}"/>`;
      s += trocitos(L, a0, a1, x => Math.max(suelo + 0.001, suelo + (1 - suelo) * pesoRegla(P, x)), w => pal.mix(pal.acc, w * 100, pista),
        estilo === 'b3' ? { grosor: w => SW * (tmin + (1 - tmin) * suave((w - suelo) / (1 - suelo))) } : {});
      if (estilo === 'b3') for (const xx of [a0, a1]) { const [tx, ty] = pt(xx, L); s += `<circle cx="${f2(tx)}" cy="${f2(ty)}" r="${f2(tmin * SW / 2)}" style="fill:${suelaCol}"/>`; }
    }

    // 3) ventana fértil + ovulación
    if (g.fertil) {
      const vx0 = diaOv - 6, vx1 = diaOv + 1;
      const ventana = redondo ? pal.mix(pal.fer, 42, pista) : null;
      if (estilo === 'hoy') {
        s += `<path class="arco-fertil" d="${arcD(vx0, vx1, L)}" fill="none" stroke-width="${SW}"/>`;
        // Como en la V10: un arco por cada día de la «nube» (ovulacion.js), con la opacidad del peso de ese día (escalones)
        nube(medida ? 0 : margen).forEach(({ delta, w }) => {
          const dd = arcD(diaOv + delta - 1, diaOv + delta, L);
          if (dd) s += `<path class="arco-ov" d="${dd}" fill="none" stroke-width="${SW}" style="opacity:${(0.9 * w).toFixed(2)}"/>`;
        });
        const [ox, oy] = pt(xc, L);
        s += `<circle class="punto-ov" cx="${f2(ox)}" cy="${f2(oy)}" r="6"/>`;
      } else {
        s += `<path d="${arcD(vx0 + cap, vx1 - cap, L)}" fill="none" stroke-width="${SW}" stroke-linecap="round" style="stroke:${ventana}"/>`;
        const base = x => ((x >= vx0 && x <= vx1) ? ventana : pista);
        if (estilo === 'web') {
          s += pildora(diaOv - 1, diaOv, L, pal.fer);
        } else if (medida) {
          s += pildora(diaOv - 1, diaOv, L, pal.mix(pal.fer, 90, base(xc)));          // ovulación medida con la temperatura: un solo día, sólido
        } else {
          // la nube en degradado continuo: cada trocito se mezcla con SU base (ventana fértil o aro vacío)
          const paso = 1 / TROCITOS, n = Math.round(2 * (margen + 1) / paso);
          for (let i = 0; i < n; i++) {
            const a = xc - (margen + 1) + i * paso, b = a + paso, c = (a + b) / 2, w = pesoOv(c, xc, margen);
            if (w < 0.03) continue;
            const grosor = estilo === 'b3' ? SW * (0.45 + 0.55 * suave(w * 1.6)) : SW;
            s += `<path d="${arcD(a, b + (i < n - 1 ? SOLAPE : 0), L)}" fill="none" stroke-width="${f2(grosor)}" style="stroke:${pal.mix(pal.fer, 90 * w, base(c))}"/>`;
          }
        }
      }
    }

    // 4) hoy (lo último, para que quede encima de todo)
    const [hx, hy] = pt(g.xh, L);
    const debajo = g.xh <= dur ? 'regla' : 'otro';
    s += marcador(marcadorValido(op && op.marcador), hx, hy, debajo, pal);
    return `<svg viewBox="0 0 200 200" role="img" aria-label="${esc(extra.aria || g.aria)}" data-estilo="${estilo}">${s}</svg>`;
  }


  // Un dibujito del marcador (sobre un trozo de regla a la izquierda y de aro vacío a la derecha) para el botón de cada opción en Personalizar.
  // Es solo una ayuda para reconocerla: lo que cuenta es la vista previa grande.
  function marcadorMini(v, pal) {
    const banda = `<rect x="56" y="93" width="44" height="14" style="fill:${pal.acc}"/><rect x="100" y="93" width="44" height="14" style="fill:${pal.pista}"/>`;
    return `<svg viewBox="72 72 56 56" aria-hidden="true" focusable="false">${banda}${marcador(marcadorValido(v), 100, 100, 'regla', pal)}</svg>`;
  }

  // ---------- datos de EJEMPLO para la vista previa de Personalizar (nunca datos reales) ----------
  // Ciclo de 28 días, regla de 5, ovulación el día 15 con ±2 días de margen. «retraso» = un día después del día previsto.
  const EJEMPLOS = {
    d2: { d: 2, titulo: 'Día 2' }, d12: { d: 12, titulo: 'Día 12' }, d15: { d: 15, titulo: 'Día 15' },
    retraso: { d: 30, titulo: 'Esperando regla', retraso: 1 }
  };
  function ejemplo(clave = 'd2') {
    const e = EJEMPLOS[clave] || EJEMPLOS.d2;
    const pred = {
      estado: e.retraso ? 'retraso' : 'normal', diaCiclo: e.d, cicloEstimado: 28, duracion: 5, lutea: 14, retraso: e.retraso || 0,
      ultimoInicio: '2026-03-01', proxima: { inicio: e.retraso ? '2026-03-30' : '2026-03-29', ovulacion: e.retraso ? '2026-03-16' : '2026-03-15', ovMargen: 2 },
      ovulacionActual: null, explicacion: { sdDur: 1 }, nCiclos: 6
    };
    return { geo: geometria(pred, { fertil: true }), titulo: e.titulo };
  }

  return {
    ESTILOS, ESTILOS_OCULTOS, ESTILO_DEFECTO, MARCADORES, MARCADOR_DEFECTO, NOMBRE_ESTILO, AYUDA_ESTILO, NOMBRE_MARCADOR, EJEMPLOS, RADIO_MAX, ESTIRAR_CON_SENALES,
    estiloValido, marcadorValido, geometria, svg, paleta, ejemplo, marcadorMini, diaDePunto,
    // para las pruebas
    pesoRegla, pesoOv, paramRegla, capDias, arcD, pt, leerColor, mezclar, hex, TROCITOS, R
  };
})();
if (typeof module !== 'undefined') module.exports = Anillo;   // para poder probarlo con Node
