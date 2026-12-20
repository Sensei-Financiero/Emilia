// V10.5 · anillo.js con la salida REAL del motor de predicción (prediccion.js): sin datos inventados a mano.
// Aquí se «vive» un ciclo de verdad (4 reglas de 5 días cada 28) y se mira qué dibuja el anillo cada día:
// el estirado de 1 día cuando hay retraso, la ovulación quieta aunque el motor la corra sola, y qué pasa con las señales (test de ovulación, temperatura).
const E = require('./entorno.js');
const A = require(E.ruta('anillo.js'));
const P = require(E.ruta('prediccion.js'));
const U = P.util;
let n = 0, fallos = 0;
const ok = (c, m, x) => { n++; if (!c) { fallos++; console.log('FALLO  ' + m, x === undefined ? '' : JSON.stringify(x)); } else console.log('OK     ' + m); };
const cerca = (a, b, t = 1e-9) => Math.abs(a - b) < t;

// Un historial: reglas de `dur` días que empiezan cada `largos[i]` días. `ultimo` = día número (formato interno) del inicio de la última regla.
const serie = (largos, dur = 5) => {
  const dias = []; let ini = U.aNum('2026-01-01');
  [0, ...largos].forEach(l => { ini += l; for (let d = 0; d < dur; d++) dias.push({ fecha: U.aFecha(ini + d), regla: true }); });
  return { dias, ultimo: ini };
};
const reg = serie([28, 28, 28]);
const hoyDia = d => U.aFecha(reg.ultimo + d - 1);          // «hoy» = día d del ciclo (el día 1 es el primero de la última regla)
const lib = (dias, d, opc = {}) => { const p = P.calcular(dias, hoyDia(d), { lutea: 14 }); return { p, g: A.geometria(p, { fertil: true, ...opc }) }; };
const dia = d => lib(reg.dias, d);

// ---------- (a) sin señales: ciclo regular de 28 días ----------
const x2 = dia(2), x12 = dia(12), x28 = dia(28);
ok(x2.p.estado === 'enRegla' && x2.g.L === 28 && x2.g.aria === 'Día 2 de un ciclo estimado de 28 días', 'día 2 (en regla): el anillo mide 28 y VoiceOver dice «Día 2 de un ciclo estimado de 28 días»', x2.g.aria);
ok(x12.g.L === 28 && x12.g.diaOv === 15 && cerca(x12.g.xh, 11.5), 'día 12: anillo de 28, ovulación en el día 15 y «hoy» en x = 11,5 (mitad del día 12)', [x12.g.L, x12.g.diaOv, x12.g.xh]);
ok(x28.g.L === 28 && !x28.g.estirado && cerca(x28.g.xh, 27.5), 'día 28 (el último del ciclo previsto): sigue en 28, sin estirar, «hoy» en x = 27,5');
ok(x12.g.diaOv === x12.p.cicloEstimado + 1 - x12.p.lutea && x12.g.diaOv === 28 + 1 - 14, 'sin señales la ovulación del anillo es la de V10: ciclo estimado + 1 − fase lútea (día 15)');
ok(x12.g.margen === 2 && x12.g.medida === false, 'con 4 reglas muy regulares el margen de error de la ovulación es ±2 y no está medida');
ok(x12.g.h === 0.5 && x2.g.h === 0.5, 'la duda del final de la regla sale de explicacion.sdDur del motor: con reglas siempre de 5 días vale el mínimo, 0,5');
const dosReglas = serie([28]);
const p2 = P.calcular(dosReglas.dias, U.aFecha(dosReglas.ultimo + 11), { lutea: 14 });
ok(A.geometria(p2) && A.geometria(p2).h === 1.5, 'con muy pocas reglas (menos de 3) el motor no sabe cuánto duran: la duda sube a 1,5 días');

// ---------- (b) retraso: el anillo se estira UN día y ya no más ----------
const tabla = [28, 29, 30, 31, 45].map(d => { const { p, g } = dia(d); return [d, p.estado, p.retraso, g.L, g.L0, g.diaOv]; });
ok(tabla.map(f => f[3]).join() === '28,29,29,29,29', 'día 28 → 28 · día 29 → 29 · días 30, 31 y 45 → 29 (se estira un día y se queda ahí)', tabla);
ok(tabla.every(f => f[4] === 28), 'el ciclo previsto (L0) sigue siendo 28 aunque la próxima regla del motor se desplace cada día', tabla);
ok(tabla.every(f => f[5] === 15), 'la ovulación del anillo se queda en el día 15 todos esos días (proxima.ovulacion del motor se corre sola cada día de retraso)', tabla);
ok(tabla[1][1] === 'normal' && tabla[2][1] === 'retraso' && tabla[1][2] === 0 && tabla[2][2] === 1, 'el motor llama «normal» al día previsto (retraso 0) y «retraso» desde el día siguiente (retraso 1)', tabla);
const g29 = dia(29).g, g30 = dia(30).g;
ok(g29.estirado && g30.estirado && cerca(g29.xh, 28.5) && cerca(g30.xh, 28.7), '«hoy» se queda al final: día 29 en x = 28,5 · desde el día 30 en x = 28,7 (L − 0,3)', [g29.xh, g30.xh]);
ok(g29.aria === 'Día 29 del ciclo' && g30.aria === 'Día 30 del ciclo' && dia(45).g.aria === 'Día 45 del ciclo', 'con el anillo estirado VoiceOver no dice «de un ciclo estimado de N días» (el día ya no cabe en el ciclo previsto)');
// el dibujo no se rompe en ningún día del 1 al 59 (límite del motor: a partir de ahí es «desactualizado» y no hay anillo)
let dibujos = true, sinError = true, tamanos = [];
const pal = A.paleta({ acc: '#c2395f', fer: '#6b5ccf', bg: '#fdf2f4', hoja: '#ffffff', pistaW: '14%' });
for (let d = 1; d <= 60; d++) {
  const { p, g } = dia(d);
  if (p.estado === 'desactualizado' || p.estado === 'embarazo' || p.estado === 'sinDatos') { if (g !== null) dibujos = false; continue; }
  if (!g) { dibujos = false; continue; }
  try { for (const e of A.ESTILOS) { const s = A.svg(g, { estilo: e, marcador: 7 }, pal, { aria: g.aria }); if (!s.startsWith('<svg') || !s.endsWith('</svg>') || /NaN|undefined|Infinity/.test(s)) dibujos = false; if (e === 'b1') tamanos.push(s.length); } } catch (err) { sinError = false; console.log(err); }
}
ok(sinError, 'dibujar los 5 estilos todos los días del 1 al 60 no da ningún error');
ok(dibujos, 'ningún dibujo contiene NaN, undefined ni Infinity, y los estados sin anillo (embarazo, sin datos, desactualizado) devuelven null');
ok(Math.max(...tamanos) < 60000, 'incluso el peor día el SVG pesa menos de 60 KB', Math.max(...tamanos));

// ---------- (c) estados sin anillo ----------
ok(A.geometria(P.calcular([], hoyDia(5), { lutea: 14 })) === null, 'sin ningún dato: no hay anillo (null)');
ok(dia(70).p.estado === 'desactualizado' && dia(70).g === null, 'con la regla muy atrasada («desactualizado»): no hay anillo (Hoy lo explica con palabras)');
ok(A.geometria({ estado: 'embarazo' }) === null && A.geometria(null) === null && A.geometria(undefined) === null, 'embarazo, null o undefined: sin anillo y sin error');

// ---------- (d) con señales: el anillo mide lo que el motor ya dice con palabras ----------
// Test de ovulación positivo el día 18 → ovulación el 19 y la regla se espera el día 33 (antes el anillo seguía en 28 y contradecía al texto)
const lh = (dp, d) => lib(reg.dias.concat([{ fecha: hoyDia(dp), test_ovulacion: 'Positivo' }]), d);
const a20 = lh(18, 20);
ok(a20.p.ovulacionActual && a20.p.ovulacionActual.fuente === 'test de ovulación', 'el motor reconoce el test de ovulación del día 18', a20.p.ovulacionActual);
ok(a20.g.L === 32 && a20.g.diaOv === 19 && a20.g.margen === 1 && !a20.g.medida, 'test + el día 18: anillo de 32 días, ovulación en el día 19, margen ±1', [a20.g.L, a20.g.diaOv, a20.g.margen]);
const a27 = lh(25, 27);
ok(a27.g.L === 39 && a27.g.diaOv === 26, 'test + el día 25: anillo de 39 días y ovulación en el 26 (un ciclo largo de verdad)', [a27.g.L, a27.g.diaOv]);
// El día previsto del ciclo largo (40) también estira +1; y con retraso sigue en L0 + 1
ok(lh(25, 40).g.L === 40 && lh(25, 40).g.L0 === 39, 'test + el día 25, hoy día 40 (día previsto): 40 = 39 + 1');
const r34 = lh(18, 34), r36 = lh(18, 36);
ok(r34.p.estado === 'retraso' && r34.g.L === 33 && r36.g.L === 33 && r34.g.diaOv === 19 && r36.g.diaOv === 19, 'señal + retraso: el anillo se estira un día (33 = 32 + 1) y la ovulación se queda en el 19 (el motor ya la fija con la señal)', [r34.g.L, r36.g.L, r34.g.diaOv, r36.g.diaOv]);
// temperatura: medida (margen 0)
const temp = [9, 10, 11, 12, 13, 14].map(d => ({ fecha: hoyDia(d), temperatura: 36.3 })).concat([15, 16, 17].map((d, i) => ({ fecha: hoyDia(d), temperatura: [36.8, 36.9, 36.9][i] })));
const t18 = lib(reg.dias.concat(temp), 18);
ok(t18.p.ovulacionActual && t18.p.ovulacionActual.fuente === 'temperatura' && t18.g.medida === true && t18.g.margen === 0, 'con el salto de temperatura la ovulación está MEDIDA: margen 0 (un solo día sólido)');
ok(t18.g.L === 27 && t18.g.diaOv === 14, 'temperatura: anillo de 27 días y ovulación en el día 14', [t18.g.L, t18.g.diaOv]);
ok(lib(reg.dias.concat(temp), 30).g.L === 28 && lib(reg.dias.concat(temp), 33).g.L === 28, 'temperatura + retraso: 27 + 1 = 28 y ya no se estira más');

// ESTIRAR_CON_SENALES es la «palanca» para deshacer el estirado por señales con una sola línea.
// Aquí se prueba que existe y vale true; el comportamiento con false se comprueba leyendo el código (la constante la usa geometria()).
ok(A.ESTIRAR_CON_SENALES === true, 'la constante ESTIRAR_CON_SENALES existe y está activada');

// ---------- (e) perimenopausia y ventana fértil desactivada ----------
const per = lib(reg.dias, 12, { perimenopausia: true });
ok(per.g && per.g.L >= 28, 'con perimenopausia activada el anillo también se dibuja (y admite ciclos más largos)', per.g && per.g.L);
const sinFertil = lib(reg.dias, 12, { fertil: false });
ok(sinFertil.g.fertil === false, 'con «Mostrar ventana fértil» desactivado la geometría lo recoge (fertil: false)');
const dibujoSinFertil = A.svg(sinFertil.g, { estilo: 'b1', marcador: 7 }, pal, { aria: 'x' });
const dibujoConFertil = A.svg(dia(12).g, { estilo: 'b1', marcador: 7 }, pal, { aria: 'x' });
ok(dibujoSinFertil.length < dibujoConFertil.length, 'sin ventana fértil el dibujo es más sencillo (no hay ventana ni nube de ovulación)', [dibujoSinFertil.length, dibujoConFertil.length]);

// ---------- (f) el motor no cambia ----------
const antes = JSON.stringify(P.calcular(reg.dias, hoyDia(30), { lutea: 14 }));
A.geometria(P.calcular(reg.dias, hoyDia(30), { lutea: 14 }));
ok(JSON.stringify(P.calcular(reg.dias, hoyDia(30), { lutea: 14 })) === antes, 'calcular la geometría del anillo no altera ningún resultado del motor de predicción');
const congelar = o => { Object.values(o).forEach(v => { if (v && typeof v === 'object') congelar(v); }); return Object.freeze(o); };
let puro = true; try { A.geometria(congelar(P.calcular(reg.dias, hoyDia(30), { lutea: 14 }))); } catch (e) { puro = false; }
ok(puro, 'geometria() funciona con una predicción totalmente congelada (no modifica lo que recibe)');

console.log(fallos ? `HAY FALLOS: ${fallos} de ${n}` : `Todo correcto (${n} comprobaciones)`);
process.exit(fallos ? 1 : 0);
