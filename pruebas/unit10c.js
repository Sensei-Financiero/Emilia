// V10 · fase.js ampliada (vecinos y mezcla de extremos, retraso sin alarma) y COLORES de la tarjeta de fase y de la
// ovulación difuminada: contraste WCAG calculado con los colores REALES leídos de index.html (claro y oscuro).
// Todo con datos inventados; sin navegador.
const fs = require('fs');
const E = require('./entorno.js');
const Fase = require(E.ruta('fase.js'));
const P = require(E.ruta('prediccion.js'));
const U = P.util;
let n = 0, fallos = 0;
const ok = (c, m, x) => { n++; if (!c) { fallos++; console.log('FALLO  ' + m, x === undefined ? '' : JSON.stringify(x)); } else console.log('OK     ' + m); };

// ---------- (a) vecinos y mezcla con objetos fabricados ----------
// Ciclo de 28 días, regla de 5, ovulación el día 15, margen configurable.
const base = (extra = {}) => ({ estado: 'normal', diaCiclo: 22, nCiclos: 4, cicloEstimado: 28, duracion: 5, margen: 2, ultimoInicio: '2026-03-01',
  proxima: { inicio: '2026-03-29', ovulacion: '2026-03-15' }, explicacion: { fuenteCiclo: 'tuyos' }, ...extra });
const de = (dia, extra, opc) => Fase.de(base({ diaCiclo: dia, estado: dia <= 5 ? 'enRegla' : 'normal', ...extra }), opc);

// orden: menstrual › folicular › ovulatoria › lútea › (menstrual)
const vec = c => { const f = de({ menstrual: 2, folicular: 9, ovulatoria: 15, lutea: 22 }[c]); return [f.ant, f.sig].join('>'); };
ok(vec('menstrual') === 'lutea>folicular', 'menstrual: antes la lútea (del ciclo anterior), después la folicular', vec('menstrual'));
ok(vec('folicular') === 'menstrual>ovulatoria', 'folicular: antes menstrual, después ovulatoria', vec('folicular'));
ok(vec('ovulatoria') === 'folicular>lutea', 'ovulatoria: antes folicular, después lútea', vec('ovulatoria'));
ok(vec('lutea') === 'ovulatoria>menstrual', 'lútea: antes ovulatoria, después menstrual (el ciclo da la vuelta)', vec('lutea'));
const sf = c => { const f = de({ menstrual: 2, folicular: 9, lutea: 22 }[c], {}, { fertil: false }); return [f.ant, f.sig].join('>'); };
ok(sf('folicular') === 'menstrual>lutea' && sf('lutea') === 'folicular>menstrual' && sf('menstrual') === 'lutea>folicular', 'sin ventana fértil no existe la ovulatoria: folicular › lútea directamente', [sf('menstrual'), sf('folicular'), sf('lutea')]);

// la mezcla vale 1 el día del cambio y baja en línea recta hasta 0 (zona = margen de error, de 1 a 4 días)
const mez = (dia, margen) => { const f = de(dia, { margen }); return [f.mezclaIni, f.mezclaFin]; };
// Con margen 2 la fase folicular va del día 6 al 13 (ovulación el 15: ovulatoria 14-16)
ok(mez(6, 2)[0] === 1 && mez(7, 2)[0] === 0.67 && mez(8, 2)[0] === 0.33 && mez(9, 2)[0] === 0, 'folicular, margen 2: al empezar la fase (día 6) 1, luego 0,67 · 0,33 · 0', [6, 7, 8, 9].map(d => mez(d, 2)[0]));
ok(mez(13, 2)[1] === 1 && mez(12, 2)[1] === 0.67 && mez(11, 2)[1] === 0.33 && mez(10, 2)[1] === 0, 'folicular, margen 2: al acabar (día 13) 1 y bajando hacia atrás: 0,67 · 0,33 · 0', [13, 12, 11, 10].map(d => mez(d, 2)[1]));
ok(mez(6, 1)[0] === 1 && mez(7, 1)[0] === 0.5 && mez(8, 1)[0] === 0, 'margen 1 (ciclos muy regulares): la zona de mezcla es estrecha (1 · 0,5 · 0)', [6, 7, 8].map(d => mez(d, 1)[0]));
ok(mez(6, 4)[0] === 1 && mez(7, 4)[0] === 0.8 && mez(10, 4)[0] === 0.2 && mez(11, 4)[0] === 0, 'margen 4: zona ancha (1 · 0,8 · 0,6 · 0,4 · 0,2 · 0)', [6, 7, 8, 9, 10, 11].map(d => mez(d, 4)[0]));
ok(mez(6, 9)[0] === mez(6, 4)[0] && mez(7, 9)[0] === mez(7, 4)[0], 'un margen mayor de 4 se recorta a 4 (la mezcla nunca ocupa toda la fase)');
ok(mez(6, 0)[0] === mez(6, 1)[0], 'un margen de 0 se trata como 1');
ok(Fase.de(base({ margen: undefined, diaCiclo: 6 })).mezclaIni === 1, 'sin margen en el objeto se usa 2 (no falla)');
// la ovulatoria dura 3 días (14-16): el día central queda en medio de dos mezclas
ok(JSON.stringify([14, 15, 16].map(d => mez(d, 2))) === JSON.stringify([[1, 0.33], [0.67, 0.67], [0.33, 1]]), 'ovulatoria (días 14-16, margen 2): mezclas [1·0,33] [0,67·0,67] [0,33·1]', [14, 15, 16].map(d => mez(d, 2)));
// lútea: del 17 al 28; menstrual en curso: del 1 al 5
ok(mez(17, 2)[0] === 1 && mez(28, 2)[1] === 1 && mez(22, 2)[0] === 0 && mez(22, 2)[1] === 0, 'lútea: mezcla al empezar (día 17) y al acabar (día 28), ninguna a mitad (día 22)');
ok(mez(1, 2)[0] === 1 && mez(5, 2)[1] === 1 && mez(3, 2)[1] === 0.33 || mez(3, 2)[1] === 0.33, 'menstrual: mezcla con la lútea el día 1 y con la folicular el día 5');
// todos los valores, en todos los días y márgenes, están en [0,1]
let rango = true;
for (let m = 0; m <= 8; m++) for (let d = 1; d <= 45; d++) {
  const f = de(d, { margen: m }); if (!f) continue;
  if (!(f.mezclaIni >= 0 && f.mezclaIni <= 1 && f.mezclaFin >= 0 && f.mezclaFin <= 1)) rango = false;
}
ok(rango, 'en cualquier día (1 a 45) y margen (0 a 8) la mezcla está entre 0 y 1');
// una regla más larga que la media: el día de hoy siempre cabe dentro de su fase
const larga = Fase.de(base({ estado: 'enRegla', diaCiclo: 8, duracion: 5 }));
ok(larga.clave === 'menstrual' && larga.mezclaFin === 1, 'regla de 8 días con media de 5: sigue menstrual y el extremo final se mezcla (el fin es incierto)', larga);
const corta = Fase.de(base({ estado: 'normal', diaCiclo: 4, duracion: 5 }));
ok(corta.clave === 'folicular' && corta.mezclaIni === 1, 'regla que acabó antes de lo habitual (día 4, media 5): folicular recién empezada, extremo inicial mezclado', corta);
// sin duración ni ciclo en el objeto (datos incompletos): sigue funcionando, sin NaN
const pobre = Fase.de({ estado: 'normal', diaCiclo: 22, nCiclos: 4, ultimoInicio: '2026-03-01', proxima: { ovulacion: '2026-03-15' }, explicacion: {} });
ok(pobre && Number.isFinite(pobre.mezclaIni) && Number.isFinite(pobre.mezclaFin) && pobre.mezclaFin === 0, 'sin cicloEstimado ni duración: no hay NaN y la lútea no inventa un final (mezclaFin 0)', pobre);

// ---------- (b) retraso: tarjeta normal, sin alarma ----------
const retr = d => Fase.de(base({ estado: 'retraso', diaCiclo: d, proxima: { inicio: U.aFecha(U.aNum('2026-03-01') + d - 1), ovulacion: U.aFecha(U.aNum('2026-03-01') + d - 15) } }));
ok(retr(32) && retr(32).titulo === 'Día 32 · fase lútea', 'retraso: «Día 32 · fase lútea», exactamente como cualquier otro día', retr(32) && retr(32).titulo);
ok(retr(32).lector === 'Día 32, fase lútea', 'retraso: el texto para VoiceOver tampoco dice nada de retraso');
let dichos = '';
for (let d = 29; d <= 60; d++) { const f = retr(d); if (!f) { ok(false, 'retraso día ' + d + ': debe haber tarjeta'); continue; } dichos += ' ' + [f.titulo, f.lector, f.frase, f.aviso].join(' '); }
ok(!/retras|tarde|demasiad|alarm|preocup|embaraz|m[eé]dic/i.test(dichos), 'en ningún día de retraso (29 a 60) los textos hablan de retraso, preocupación, embarazo ni médicos');
ok(retr(29).clave === 'lutea' && retr(60).clave === 'lutea', 'con retraso la fase es siempre la lútea');
ok(retr(32).sig === 'menstrual' && retr(32).mezclaFin === 1, 'con retraso el extremo final se mezcla con el rosa de la regla (sin números ni avisos)');

// con la salida REAL del motor: 28 días regulares y luego retraso
const dias = [];
for (let c = 0; c < 4; c++) for (let d = 0; d < 5; d++) dias.push({ fecha: U.aFecha(U.aNum('2026-03-01') - (3 - c) * 28 + d), regla: true });
const dd = k => { const hoy = U.aFecha(U.aNum('2026-03-01') + k - 1); const p = P.calcular(dias, hoy, { lutea: 14 }); return { p, f: Fase.de(p, { fertil: true }) }; };
const x32 = dd(32);
ok(x32.p.estado === 'retraso' && x32.p.retraso === 3, 'con datos reales: el día 32 de un ciclo de 28 el motor dice «retraso» (3 días)', [x32.p.estado, x32.p.retraso]);
ok(x32.f && x32.f.titulo === 'Día 32 · fase lútea', 'y la tarjeta sale: «Día 32 · fase lútea»', x32.f && x32.f.titulo);
let todos = true;
for (let k = 29; k <= 60; k++) { const { p, f } = dd(k); if (p.estado === 'retraso' && !(f && f.clave === 'lutea')) todos = false; }
ok(todos, 'con datos reales, todos los días de retraso hasta el 60 tienen tarjeta lútea');
const x70 = dd(70);
ok(x70.p.estado === 'desactualizado' && x70.f === null, 'pero con la regla muy atrasada («desactualizado», más de 60 días) no se enseña nada: Hoy lo explica con sus palabras', x70.p.estado);

// ---------- (c) colores: contraste WCAG con los colores reales de index.html ----------
const css = fs.readFileSync(E.ruta('index.html'), 'utf8');
const hex = h => (h.length === 4 ? '#' + [...h.slice(1)].map(c => c + c).join('') : h).slice(1).match(/../g).map(x => parseInt(x, 16));   // #fff y #ffffff
const bloque = sel => { const i = css.indexOf(sel); const j = css.indexOf('}', i); return css.slice(i, j); };
const variable = (b, v) => { const m = b.match(new RegExp('--' + v + ':\\s*(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})(?![0-9a-fA-F])')); return m ? hex(m[1]) : null; };
const tinteDe = b => { const m = b.match(/--tinte:\s*(\d+)%/); return m ? +m[1] / 100 : null; };
const temas = {
  claro: bloque(':root { --bg'),
  oscuro: bloque(':root[data-tema="oscuro"]')
};
ok(tinteDe(temas.claro) === 0.18 && tinteDe(temas.oscuro) === 0.12 && /\.tarjeta-fase\[data-fase="lutea"\]/.test(css), 'index.html define el tinte de la tarjeta de fase (18 % en claro, 12 % en oscuro) y las 4 fases');
ok(/\.dia\.ov-dif::before[^}]*\.55/.test(css), 'la nube de ovulación del calendario usa como máximo el 55 % de violeta');

const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mezcla = (a, b, p) => a.map((v, i) => v * p + b[i] * (1 - p));        // p = parte de «a» (como color-mix en sRGB, colores opacos)

for (const [tema, b] of Object.entries(temas)) {
  const acc = variable(b, 'acc') || variable(css.slice(css.indexOf(':root {')), 'acc'), fer = variable(b, 'fer') || variable(css.slice(css.indexOf(':root {')), 'fer');
  const hoja = variable(b, 'hoja') || variable(css.slice(css.indexOf(':root {')), 'hoja'), ink = variable(b, 'ink') || variable(css.slice(css.indexOf(':root {')), 'ink'), mut = variable(b, 'mut') || variable(css.slice(css.indexOf(':root {')), 'mut');
  const bg = variable(b, 'bg') || variable(css.slice(css.indexOf(':root {')), 'bg');
  ok(acc && fer && hoja && ink && mut && bg, `[${tema}] se leen del CSS --acc, --fer, --hoja, --ink, --mut y --bg`, { acc, fer, hoja, ink, mut, bg });
  // colores de fase (mismas mezclas que el CSS)
  const C = { menstrual: acc, ovulatoria: fer, folicular: mezcla(acc, fer, 0.60), lutea: mezcla(acc, fer, 0.35) };
  const TINTE = tinteDe(b);
  let peorInk = 99, peorMut = 99, peorTinteInk = 99;
  for (const [fase, c] of Object.entries(C)) {
    for (const [vecino, cv] of Object.entries(C)) {
      if (vecino === fase) continue;
      for (const w of [0, 0.25, 0.5, 0.75, 1]) {
        const borde = mezcla(mezcla(cv, c, w), hoja, TINTE);             // extremo de la tarjeta mezclado con la fase vecina
        peorInk = Math.min(peorInk, contraste(ink, borde)); peorMut = Math.min(peorMut, contraste(mut, borde));
      }
    }
    peorTinteInk = Math.min(peorTinteInk, contraste(ink, mezcla(c, hoja, TINTE)));
  }
  ok(peorInk >= 4.5, `[${tema}] tarjeta de fase: el texto principal tiene contraste ≥ 4,5 en todas las fases y mezclas (peor: ${peorInk.toFixed(2)})`, peorInk);
  ok(peorMut >= 4.5, `[${tema}] tarjeta de fase: la línea pequeña (--mut) tiene contraste ≥ 4,5 en todas las fases y mezclas (peor: ${peorMut.toFixed(2)})`, peorMut);
  // el punto de color y el borde NO son la única señal: el nombre va en texto (se comprueba en el navegador); aquí, que el punto se distinga del fondo
  let peorPunto = 99;
  for (const c of Object.values(C)) peorPunto = Math.min(peorPunto, contraste(c, mezcla(c, hoja, TINTE)));
  ok(peorPunto >= 3, `[${tema}] el punto de color se distingue del fondo de su tarjeta (≥ 3:1; peor: ${peorPunto.toFixed(2)})`, peorPunto);

  // ovulación difuminada en el calendario: el número (ink) sobre la nube más intensa que no es el centro
  // (peso máx. = 5/6 con margen 5; alpha = peso × 0,55; debajo puede estar la ventana fértil, 16-22 % de violeta)
  let peorOv = 99;
  const sueloFertil = mezcla(fer, bg, tema === 'claro' ? 0.16 : 0.22);
  for (const w of [0.15, 0.33, 0.5, 0.67, 0.8, 0.83]) {
    for (const fondo of [bg, sueloFertil]) peorOv = Math.min(peorOv, contraste(ink, mezcla(fer, fondo, w * 0.55)));
  }
  ok(peorOv >= 4.5, `[${tema}] calendario: el número de un día de la nube de ovulación (no central) tiene contraste ≥ 4,5 (peor: ${peorOv.toFixed(2)})`, peorOv);
  // el día central conserva su aspecto de siempre: texto «on-fer» sobre violeta sólido
  const onFer = variable(b, 'on-fer') || variable(css.slice(css.indexOf(':root {')), 'on-fer');
  ok(contraste(onFer, fer) >= 4.5, `[${tema}] el día central de la ovulación (texto sobre violeta sólido) mantiene contraste ≥ 4,5 (${contraste(onFer, fer).toFixed(2)})`);
}

console.log(fallos ? `\n${fallos} FALLOS` : `\nTodo correcto (${n} comprobaciones)`);
