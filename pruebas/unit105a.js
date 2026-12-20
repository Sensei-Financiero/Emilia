// V10.5 · anillo.js (función pura): opciones, pesos, colores, geometría y dibujo del anillo de Hoy. Sin navegador, datos inventados.
// Lo que dependa del motor de predicción real va en unit105b.js; lo que se vea en pantalla, en browser105a/b.js.
const E = require('./entorno.js');
const A = require(E.ruta('anillo.js'));
let n = 0, fallos = 0;
const ok = (c, m, x) => { n++; if (!c) { fallos++; console.log('FALLO  ' + m, x === undefined ? '' : JSON.stringify(x)); } else console.log('OK     ' + m); };
const cerca = (a, b, t = 1e-9) => Math.abs(a - b) < t;

// ---------- (a) las opciones que se pueden elegir ----------
// V10.8: se quitó el estilo B3 (Plumas) de las opciones; su dibujo se conserva escondido
ok(A.ESTILOS.join() === 'hoy,web,b1,b2', 'hay 4 estilos de anillo: la de hoy, la de la web, B1 y B2 (B3 Plumas ya no se ofrece)', A.ESTILOS);
ok(A.ESTILOS_OCULTOS.join() === 'b3' && !A.ESTILOS.includes('b3'), 'B3 (Plumas) está en la lista de ocultos, no en la de opciones');
ok(A.ESTILO_DEFECTO === 'b1', 'el estilo por defecto es B1 (cápsula fantasma)');
ok(A.MARCADORES.join() === '1,2,3,4,5,6,7,8,9', 'hay 9 versiones del círculo del día actual');
ok(A.MARCADOR_DEFECTO === 7, 'el círculo por defecto es la 7 (rosa + violeta)');
ok(A.ESTILOS.every(k => A.NOMBRE_ESTILO[k] && A.AYUDA_ESTILO[k]), 'cada estilo tiene nombre y frase de ayuda');
ok(A.MARCADORES.every(k => A.NOMBRE_MARCADOR[k]), 'cada círculo tiene nombre');
ok(A.estiloValido('b2') === 'b2' && A.estiloValido('hoy') === 'hoy', 'un estilo de la lista se respeta');
ok(A.estiloValido('b3') === 'b1', 'un B3 guardado (de la V10.5) vuelve al estilo por defecto: ya no es una opción');
ok(A.estiloValido('b3', true) === 'b3' && A.estiloValido('zzz', true) === 'b1', 'pidiéndolo expresamente, el estilo oculto B3 sigue siendo válido (el código se conserva)');
ok(['', 'zzz', null, undefined, 7, '<script>'].every(x => A.estiloValido(x) === 'b1'), 'un estilo raro vuelve al de por defecto');
ok(A.marcadorValido(3) === 3 && A.marcadorValido(9) === 9, 'un círculo de la lista se respeta');
ok([0, 10, -1, '7', 'x', null, undefined, 3.5, NaN].every(x => A.marcadorValido(x) === 7), 'un círculo raro (0, 10, texto, decimales…) vuelve al 7');
ok(A.ESTIRAR_CON_SENALES === true, 'el estirado por señales está activado (se deshace con una constante)');

// ---------- (b) pesos de la regla (el difuminado) ----------
const P5 = A.paramRegla(5, 1);
ok(P5.dur === 5 && P5.h === 1 && P5.a === 2, 'regla de 5 días con duda de 1 día: sube en 2 días y baja de 4 a 6', P5);
const w = (P, x) => A.pesoRegla(P, x);
ok(w(P5, 0) === 0 && cerca(w(P5, 1), 0.5) && w(P5, 2) === 1 && w(P5, 3) === 1 && w(P5, 4) === 1, 'sube de 0 a 1 en los 2 primeros días y se queda en 1 (meseta)');
ok(cerca(w(P5, 5), 0.5), 'en el final MEDIO de la regla (x = 5) vale justo 0,5: la mitad de probabilidad de que siga');
ok(w(P5, 6) === 0 && w(P5, 7) === 0, 'pasado dur + h no queda nada de regla');
let mono = true;
for (let x = 0; x < 1.99; x += 0.05) if (w(P5, x + 0.05) < w(P5, x) - 1e-12) mono = false;
for (let x = 4; x < 5.99; x += 0.05) if (w(P5, x + 0.05) > w(P5, x) + 1e-12) mono = false;
ok(mono, 'el peso solo sube al principio y solo baja al final (sin dientes)');
ok(A.paramRegla(5, 0.1).h === 0.5 && A.paramRegla(5, 9).h === 1.5 && A.paramRegla(5, NaN).h === 1 && A.paramRegla(5, undefined).h === 1, 'la duda del final se limita a entre 0,5 y 1,5 días (y sin dato, 1)');
let todasLlegan = true, mitad = true;
for (let dur = 1; dur <= 10; dur++) for (const sd of [0.5, 1, 1.5]) {
  const P = A.paramRegla(dur, sd);
  let max = 0; for (let x = 0; x <= dur + P.h; x += 0.02) max = Math.max(max, w(P, x));
  if (max < 0.999) todasLlegan = false;
  if (dur >= 3 && !cerca(w(P, dur), 0.5, 1e-9)) mitad = false;
}
ok(todasLlegan, 'con cualquier duración (1 a 10 días) y duda, la regla llega al 100 % de color (también las cortas)');
ok(mitad, 'con cualquier duración de 3 días o más, el 50 % cae justo en el final medio');
ok(A.paramRegla(2, 1).a === 1 && A.paramRegla(1, 1).a === 0.5 && A.paramRegla(1, 1).h === 0.5 && A.paramRegla(9, 0.5).a === 2, 'si la regla es corta, el arranque se acorta (2 días si cabe; una regla de 2 días sube en 1; la de 1 día, en medio día) y la duda del final nunca pasa de la mitad de la regla');

// ---------- (c) pesos de la ovulación ----------
ok(A.pesoOv(14.5, 14.5, 2) === 1, 'ovulación: el centro pesa 1');
ok(cerca(A.pesoOv(15.5, 14.5, 2), 2 / 3) && cerca(A.pesoOv(16.5, 14.5, 2), 1 / 3), 'ovulación: baja en recta (2/3 a un día, 1/3 a dos)');
ok(A.pesoOv(17.5, 14.5, 2) === 0 && A.pesoOv(11, 14.5, 2) === 0, 'ovulación: a margen + 1 días del centro ya no pesa nada');
ok(cerca(A.pesoOv(14.0, 14.5, 2), A.pesoOv(15.0, 14.5, 2)), 'ovulación: simétrica, y vale en cualquier punto (no solo en días enteros)');

// ---------- (d) medidas ----------
ok(cerca(A.capDias(28), 0.37, 1e-2) && cerca(A.capDias(35), 0.46, 1e-2) && cerca(A.capDias(45), 0.6, 1e-2), 'el cabo redondo sobresale 0,37 días (L=28), 0,47 (L=35) y 0,6 (L=45): hay que acortar el trazo');

// ---------- (e) colores: la mezcla se hace en JavaScript ----------
ok(JSON.stringify(A.leerColor('#c2395f')) === '[194,57,95]' && JSON.stringify(A.leerColor('#FFF')) === '[255,255,255]' && JSON.stringify(A.leerColor(' rgb(238, 125, 159) ')) === '[238,125,159]', 'lee colores #rrggbb, #rgb y rgb()');
ok(A.leerColor('azul') === null && A.leerColor('') === null && A.leerColor(undefined) === null && A.leerColor('color-mix(in srgb, red, blue)') === null, 'un color que no entiende da null (sin error)');
const claro = A.paleta({ acc: '#c2395f', fer: '#6b5ccf', bg: '#fdf2f4', hoja: '#ffffff', pistaW: '14%' });
ok(claro.acc === '#c2395f' && claro.fer === '#6b5ccf', 'la paleta devuelve el rosa y el violeta tal cual');
ok(claro.pista === '#f5d8df', 'tema claro: el aro vacío = 14 % de rosa sobre el fondo = #f5d8df (igual que color-mix de CSS)', claro.pista);
const oscuro = A.paleta({ acc: '#ee7d9f', fer: '#9d8df0', bg: '#1c1217', hoja: '#291c23', pistaW: '20%' });
ok(oscuro.pista === '#462732', 'tema oscuro: el aro vacío = 20 % de rosa sobre el fondo = #462732', oscuro.pista);
ok(claro.mix(claro.acc, 100, claro.pista) === claro.acc && claro.mix(claro.acc, 0, claro.pista) === claro.pista, 'mezclar al 100 % da el color y al 0 % da la base');
ok(claro.mix('#000000', 50, '#ffffff') === '#808080', 'mezclar a partes iguales negro y blanco da gris medio (#808080)', claro.mix('#000000', 50, '#ffffff'));
ok(claro.pastel === '#f2d3dc', 'el centro «pastel» del círculo 6 = 22 % de rosa sobre el color de las tarjetas', claro.pastel);
const rara = A.paleta({});
ok(/^#[0-9a-f]{6}$/.test(rara.acc) && /^#[0-9a-f]{6}$/.test(rara.pista) && /^#[0-9a-f]{6}$/.test(rara.mix('x', 50, 'y')), 'sin datos o con colores ilegibles usa unos de reserva y no falla');

// ---------- (f) geometría con un «pred» inventado ----------
const pred = (extra = {}) => ({
  estado: 'normal', diaCiclo: 12, cicloEstimado: 28, duracion: 5, lutea: 14, retraso: 0, nCiclos: 4,
  ultimoInicio: '2026-03-01', proxima: { inicio: '2026-03-29', ovulacion: '2026-03-15', ovMargen: 2 }, ovulacionActual: null, explicacion: { sdDur: 1 }, ...extra
});
const g0 = A.geometria(pred());
ok(g0 && g0.L === 28 && g0.L0 === 28 && g0.d === 12 && g0.dur === 5 && g0.diaOv === 15 && g0.margen === 2 && g0.xh === 11.5 && g0.estirado === false && g0.cabe === true, 'ciclo normal de 28 días, día 12: anillo de 28, ovulación el día 15, hoy en x = 11,5', g0);
ok(g0.aria === 'Día 12 de un ciclo estimado de 28 días', 'VoiceOver, día normal: «Día 12 de un ciclo estimado de 28 días»', g0.aria);
ok(A.geometria(null) === null && A.geometria({}) === null && A.geometria(pred({ cicloEstimado: NaN })) === null && A.geometria(pred({ diaCiclo: 0 })) === null && A.geometria(pred({ diaCiclo: 'x' })) === null, 'sin datos de ciclo (null, {}, NaN, día 0…) no hay anillo que dibujar');
ok(A.geometria(pred({ proxima: { inicio: '2026-03-05', ovulacion: '2026-03-15', ovMargen: 2 } })).L0 === 28, 'si la próxima regla sale rarísima (ciclo de 4 días) se vuelve al ciclo estimado');
ok(A.geometria(pred({ proxima: { inicio: '2026-05-10', ovulacion: '2026-03-15', ovMargen: 2 } })).L0 === 28, 'ciclo de 70 días: demasiado largo, se vuelve al estimado');
ok(A.geometria(pred({ proxima: { inicio: '2026-05-10', ovulacion: '2026-03-15', ovMargen: 2 } }), { perimenopausia: true }).L0 === 70, 'con perimenopausia se admiten ciclos de hasta 120 días');
ok(A.geometria(pred({ proxima: { inicio: '2026-04-02', ovulacion: '2026-03-15', ovMargen: 2 } })).L0 === 32, 'con una próxima regla prevista a 32 días, el anillo mide 32');
// retraso: tope de 1 día extra. Se reconstruye lo que haría el motor: el día previsto es el 29 (inicio 1 mar + 28 días) y desde el 30 la «próxima regla» es hoy.
const fechaMas = (f, k) => new Date(Date.parse(f + 'T00:00:00Z') + k * 86400000).toISOString().slice(0, 10);
const predDia = d => {
  const r = Math.max(0, d - 29);
  return pred({ diaCiclo: d, retraso: r, estado: r > 0 ? 'retraso' : 'normal', proxima: { inicio: r > 0 ? fechaMas('2026-03-01', d - 1) : '2026-03-29', ovulacion: fechaMas('2026-03-01', r > 0 ? d - 1 - 14 : 14), ovMargen: 2 } });
};
const lr = [[28, 28], [29, 29], [30, 29], [31, 29], [45, 29]].map(([d, esperado]) => [d, A.geometria(predDia(d)).L, esperado]);
ok(lr.every(([d, L, e]) => L === e), 'día 28 → 28 · día 29 (el previsto) → 29 · día 30, 31 y 45 → sigue en 29 (tope de 1 día)', lr);
const gr = A.geometria(predDia(31));
ok(gr.L === 29 && gr.L0 === 28 && gr.estirado && !gr.cabe && gr.aria === 'Día 31 del ciclo', 'retraso: el anillo mide 29, el ciclo previsto sigue siendo 28 y VoiceOver solo dice «Día 31 del ciclo»', gr);
ok(gr.diaOv === 15 && gr.xc === 14.5, 'retraso: la ovulación NO se mueve (sigue en el día 15: ciclo previsto 28 + 1 − 14), aunque proxima.ovulacion se corra sola', gr.diaOv);
ok(cerca(gr.xh, 28.7), 'retraso: «hoy» se queda al final del anillo (x = L − 0,3)', gr.xh);
const gp = A.geometria(predDia(29));
ok(gp.L === 29 && gp.estirado && gp.aria === 'Día 29 del ciclo' && cerca(gp.xh, 28.5), 'el día previsto (29): el anillo se estira a 29, hoy en x = 28,5 y VoiceOver dice «Día 29 del ciclo»', gp);
// ovulación medida
const gm = A.geometria(pred({ ovulacionActual: { nivel: 'confirmada', fuente: 'temperatura' } }));
ok(gm.medida === true && gm.margen === 0, 'con la ovulación confirmada por temperatura el margen es 0 (un solo día, sólido)');
ok(A.geometria(pred({ proxima: { inicio: '2026-03-29', ovulacion: '2026-03-15', ovMargen: 40 } })).margen === 5, 'el margen de la nube se recorta a ±5 días');
ok(A.geometria(pred({ explicacion: { sdDur: 0 } })).h === 0.5 && A.geometria(pred({ explicacion: undefined })).h === 1, 'la duda del final sale de explicacion.sdDur (acotada) y, sin dato, vale 1');
ok(A.geometria(pred(), { fertil: false }).fertil === false && A.geometria(pred()).fertil === true, 'fertil: false se respeta (sin ventana ni ovulación)');
ok(A.RADIO_MAX === require(E.ruta('ovulacion.js')).RADIO_MAX, 'el tope de ±5 días coincide con el de ovulacion.js');

// ---------- (g) el dibujo (con una paleta de mentira que deja ver cómo se mezcla cada color) ----------
const falsa = { acc: 'ACC', fer: 'FER', pista: 'PISTA', pastel: 'PASTEL', mix: (a, p, b) => `${a}@${Math.round(p)}/${b}` };
const g = A.geometria(pred({ diaCiclo: 2 }));
const trazos = s => (s.match(/<path/g) || []).length;
// ¿están bien cerradas las etiquetas? (una pila sencilla; vale para este SVG, que no lleva comentarios ni CDATA)
function bienFormado(s) {
  const pila = [];
  for (const m of s.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g)) {
    if (m[4] === '/') continue;
    if (m[1] === '/') { if (pila.pop() !== m[2]) return false; } else pila.push(m[2]);
  }
  return pila.length === 0 && s.startsWith('<svg') && s.endsWith('</svg>');
}
const svgs = {};
for (const e of A.ESTILOS) for (const m of A.MARCADORES) {
  const s = A.svg(g, { estilo: e, marcador: m }, falsa);
  svgs[e + m] = s;
}
// El estilo oculto B3 se dibuja pidiéndolo con oculto: true (así se comprueba que su código sigue vivo)
const svgB3 = {};
for (const m of A.MARCADORES) svgB3[m] = A.svg(g, { estilo: 'b3', oculto: true, marcador: m }, falsa);
ok(Object.values(svgB3).every(s => bienFormado(s) && s.includes('data-estilo="b3"')), 'el estilo oculto B3 (Plumas) todavía se dibuja bien con oculto: true (9 círculos)');
ok(A.svg(g, { estilo: 'b3', marcador: 7 }, falsa).includes('data-estilo="b1"'), 'sin oculto: true, pedir B3 dibuja B1 (el de por defecto)');
ok(Object.values(svgs).every(bienFormado), 'las 36 combinaciones (4 anillos × 9 círculos) son SVG bien cerrado', Object.keys(svgs).filter(k => !bienFormado(svgs[k])));
ok(Object.values(svgs).every(s => !/color-mix/.test(s) && !/https?:/.test(s) && !/<script|onload|onclick/i.test(s)), 'ningún dibujo usa color-mix de CSS (la mezcla es en JS), ni direcciones web, ni scripts');
ok(A.ESTILOS.every(e => A.MARCADORES.every(m => (svgs[e + m].match(/class="marca" data-marca="/g) || []).length === 1 && svgs[e + m].includes(`data-marca="${m}"`))), 'cada dibujo lleva exactamente un círculo de hoy, el elegido');
ok(A.ESTILOS.every(e => svgs[e + 7].includes(`data-estilo="${e}"`)), 'el dibujo lleva anotado su estilo (data-estilo)');
ok(svgs.hoy1.includes('role="img"') && svgs.hoy1.includes('aria-label="Día 2 de un ciclo estimado de 28 días"'), 'el dibujo es una imagen con su etiqueta para VoiceOver');
const cuenta = e => trazos(svgs[e + 7]);
ok(cuenta('hoy') <= 12 && cuenta('web') <= 8, 'los estilos clásicos llevan pocos trazos (hoy ' + cuenta('hoy') + ', web ' + cuenta('web') + ')');
ok(['b1', 'b2'].every(e => cuenta(e) >= 40 && cuenta(e) <= 160), 'los estilos difuminados llevan entre 40 y 160 trazos (' + ['b1', 'b2'].map(e => e + ' ' + cuenta(e)).join(', ') + ')');
ok(/class="arco-fondo"/.test(svgs.hoy7) && /class="arco-regla"/.test(svgs.hoy7) && /class="arco-fertil"/.test(svgs.hoy7) && (svgs.hoy7.match(/class="arco-ov"/g) || []).length === 5 && /class="punto-ov"/.test(svgs.hoy7), 'la de hoy es la de la V10: aro, regla, ventana, 5 días de nube con su opacidad y el puntito de la ovulación');
const redondos = e => (svgs[e + 7].match(/stroke-linecap="round"/g) || []).length;
ok(redondos('hoy') === 0 && redondos('web') === 3 && redondos('b1') === 2 && redondos('b2') === 1, 'bordes redondos: la de hoy ninguno · la web (regla + ventana + píldora de ovulación) tres, B1 (cápsula pálida + ventana) dos · B2 solo la ventana fértil', ['hoy', 'web', 'b1', 'b2'].map(redondos));
ok(!/punto-ov/.test(svgs.web7 + svgs.b17 + svgs.b27 + svgB3[7]), 'los estilos redondos no llevan el puntito de la ovulación (el pico de la nube ya lo marca)');
ok(svgs.b17.includes('stroke:ACC@26/PISTA') && !svgs.b27.includes('stroke:ACC@26/PISTA'), 'B1 deja un rosa pálido (26 %) en los extremos; B2 se disuelve del todo');
const sinFer = A.svg(A.geometria(pred({ diaCiclo: 2 }), { fertil: false }), { estilo: 'b1', marcador: 2 }, falsa);
ok(!/FER/.test(sinFer) && !/FER/.test(A.svg(A.geometria(pred({ diaCiclo: 2 }), { fertil: false }), { estilo: 'web', marcador: 2 }, falsa)) && !/arco-fertil|arco-ov|punto-ov/.test(A.svg(A.geometria(pred({ diaCiclo: 2 }), { fertil: false }), { estilo: 'hoy', marcador: 2 }, falsa)), 'con «Mostrar ventana fértil» apagado no se dibuja nada violeta ni de ovulación');
const medida = A.geometria(pred({ diaCiclo: 12, ovulacionActual: { nivel: 'confirmada', fuente: 'temperatura' } }));
const sm = A.svg(medida, { estilo: 'b2', marcador: 2 }, falsa);
ok((sm.match(/FER@90/g) || []).length === 1, 'ovulación confirmada: UN solo día sólido (90 %) en lugar de la nube', (sm.match(/FER@\d+/g) || []));
const sinmedir = A.svg(A.geometria(pred({ diaCiclo: 12 })), { estilo: 'b2', marcador: 2 }, falsa);
const picos = (sinmedir.match(/FER@(\d+)\//g) || []).map(x => +x.match(/\d+/)[0]);
ok(picos.length >= 30 && Math.max(...picos.filter(p => p !== 42)) <= 90 && picos.filter(p => p !== 42).length >= 25, 'ovulación estimada (margen 2): una nube de unos 40 trocitos que no pasa del 90 %', picos.length);
// ids únicos (varias copias del dibujo en la página no pueden pisarse los degradados ni las sombras)
const ids = s => [...s.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
const a7 = ids(A.svg(g, { estilo: 'b1', marcador: 7 }, falsa)), b7 = ids(A.svg(g, { estilo: 'b1', marcador: 7 }, falsa));
ok(a7.length === 1 && b7.length === 1 && a7[0] !== b7[0], 'cada vez que se dibuja el círculo 7 su degradado lleva un id nuevo', [a7, b7]);
const a9 = ids(A.svg(g, { estilo: 'b1', marcador: 9 }, falsa)), b9 = ids(A.svg(g, { estilo: 'b1', marcador: 9 }, falsa));
ok(a9.length === 1 && a9[0] !== b9[0], 'y la sombra del 9 también');
ok(svgs.b17.includes('var(--acc)') && svgs.b17.includes('var(--fer)') && !/fill="var\(|stroke="var\(/.test(Object.values(svgs).join('')), 'los círculos usan var(--acc) en style="" (CSS), nunca en atributos de presentación');
ok(svgs.b18.includes('var(--fer)') && svgs.b28.includes('var(--fer)') && /data-marca="8"/.test(svgs.b18), 'círculo 8 (adaptativo): sobre la regla (día 2) va violeta');
const g12 = A.svg(A.geometria(pred({ diaCiclo: 12 })), { estilo: 'b1', marcador: 8 }, falsa);
ok(g12.match(/<g class="marca"[\s\S]*<\/g>/)[0].includes('fill:var(--acc)'), 'círculo 8 (adaptativo): fuera de la regla (día 12) va rosa');
ok(A.svg(g, { estilo: 'zzz', marcador: 99 }, falsa).includes('data-estilo="b1"') && A.svg(g, { estilo: 'zzz', marcador: 99 }, falsa).includes('data-marca="7"'), 'un estilo o un círculo desconocido vuelve a B1 y al 7');
ok(A.marcadorMini(5, falsa).startsWith('<svg') && A.marcadorMini(5, falsa).includes('data-marca="5"') && bienFormado(A.marcadorMini(1, falsa)), 'el dibujito de cada opción de Personalizar es un SVG bien formado');

// ---------- (h) los trocitos cubren el arco sin huecos ----------
// Se lee cada <path d="M x y A r r 0 f 1 x y"> de la regla de B2 y se pasa el punto de cada extremo a «días desde arriba».
const aX = (x, y, L) => { let a = Math.atan2(y - 100, x - 100) + Math.PI / 2; if (a < -1e-6) a += 2 * Math.PI; return a / (2 * Math.PI) * L; };
function segmentos(s, L, color) {
  const out = [];
  for (const m of s.matchAll(/<path d="M([\d.-]+) ([\d.-]+) A84 84 0 [01] 1 ([\d.-]+) ([\d.-]+)"[^>]*style="stroke:([^"]+)"/g)) if (m[5].startsWith(color)) out.push([aX(+m[1], +m[2], L), aX(+m[3], +m[4], L), m[5]]);
  return out;
}
for (const [dur, sd, L] of [[5, 1, 28], [3, 0.5, 21], [7, 1.5, 35], [2, 1, 28], [9, 1, 45]]) {
  const gg = A.geometria(pred({ diaCiclo: 2, duracion: dur, cicloEstimado: L, proxima: { inicio: new Date(Date.UTC(2026, 2, 1) + L * 86400000).toISOString().slice(0, 10), ovulacion: '2026-03-15', ovMargen: 2 }, explicacion: { sdDur: sd } }));
  const s = A.svg(gg, { estilo: 'b2', marcador: 2 }, falsa);
  const seg = segmentos(s.split('class="marca"')[0], gg.L, 'ACC@').filter(x => x[1] > x[0]);
  const fin = dur + gg.h;
  let huecos = 0;
  for (let i = 1; i < seg.length; i++) if (seg[i][0] > seg[i - 1][1] + 0.005) huecos++;
  ok(seg.length > 5 && seg[0][0] < 0.01 && Math.abs(seg[seg.length - 1][1] - fin) < 0.2 && huecos === 0, `B2, regla de ${dur} días (ciclo ${L}): los trocitos van de 0 a ${fin} sin ningún hueco`, { n: seg.length, ini: seg[0] && seg[0][0], fin: seg.length && seg[seg.length - 1][1], huecos });
}

// ---------- (i) datos de ejemplo de la vista previa ----------
ok(Object.keys(A.EJEMPLOS).join() === 'd2,d12,d15,retraso', 'la vista previa tiene 4 días de ejemplo: día 2, 12, 15 y retraso');
const ej = k => A.ejemplo(k);
ok(ej('d2').geo.d === 2 && ej('d12').geo.d === 12 && ej('d15').geo.d === 15 && ej('d2').titulo === 'Día 2', 'los ejemplos de día 2, 12 y 15');
ok(ej('retraso').geo.L === 29 && ej('retraso').geo.d === 30 && ej('retraso').geo.diaOv === 15 && ej('retraso').titulo === 'Esperando regla', 'el ejemplo de retraso: anillo de 29, día 30, ovulación quieta en el 15');
ok(ej('zzz').geo.d === 2, 'un día de ejemplo desconocido usa el día 2');
ok(A.EJEMPLOS && Object.keys(A.EJEMPLOS).every(k => ej(k).geo && ej(k).geo.margen === 2), 'los ejemplos son inventados (ciclo de 28, margen ±2): nunca usan datos reales');

console.log(fallos ? `\nHAY FALLOS: ${fallos} de ${n}` : `\nTodo correcto (${n} comprobaciones)`);
process.exitCode = fallos ? 1 : 0;
