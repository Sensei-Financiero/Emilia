// V10 · ovulacion.js: la ovulación como «nube» de días (más probable = más sólido, más lejos = más difuminado).
// Función pura: se prueba con objetos «pred» inventados y también con la salida REAL de prediccion.js.
const E = require('./entorno.js');
const Ov = require(E.ruta('ovulacion.js'));
const P = require(E.ruta('prediccion.js'));
const U = P.util;
let n = 0, fallos = 0;
const ok = (c, m, x) => { n++; if (!c) { fallos++; console.log('FALLO  ' + m, x === undefined ? '' : JSON.stringify(x)); } else console.log('OK     ' + m); };

// ---------- el peso de un día ----------
ok(Ov.peso(0, 2) === 1 && Ov.peso(0, 1) === 1 && Ov.peso(0, 5) === 1, 'el día central siempre pesa 1');
ok(Math.abs(Ov.peso(1, 2) - 2 / 3) < 1e-9 && Math.abs(Ov.peso(2, 2) - 1 / 3) < 1e-9, 'margen 2: a 1 día pesa 2/3 y a 2 días 1/3 (baja en línea recta)');
ok(Ov.peso(-2, 2) === Ov.peso(2, 2), 'es simétrico: a la izquierda pesa lo mismo que a la derecha');
ok(Ov.peso(3, 2) === 0 && Ov.peso(10, 2) === 0, 'más allá de margen+1 días del centro pesa 0');
ok(Ov.peso(0, 0) === 1 && Ov.peso(1, 0) === 0, 'margen 0 (ovulación medida): solo el día central');
ok(Ov.peso(NaN, 2) === 0 && Ov.peso(1, NaN) === 0 && Ov.peso(1, -1) === 0 && Ov.peso(undefined, 2) === 0, 'entradas raras (NaN, negativo, undefined): 0, sin error');

// cuanto más lejos del centro, menos pesa (monótono)
let mono = true;
for (let m = 1; m <= 7; m++) for (let d = 0; d < 9; d++) if (Ov.peso(d + 1, m) > Ov.peso(d, m) + 1e-12) mono = false;
ok(mono, 'para cualquier margen, el peso nunca sube al alejarse del centro');
// cuanto MÁS margen de error, más ancha (y más plana) la nube: el vecino inmediato pesa más
ok(Ov.peso(1, 1) < Ov.peso(1, 2) && Ov.peso(1, 2) < Ov.peso(1, 4), 'con más margen de error el día de al lado pesa más (la nube es más ancha y suave)');

// ---------- la nube ----------
const pesos = m => Ov.nube(m).map(x => x.w);
ok(JSON.stringify(pesos(1)) === '[0.5,1,0.5]', 'margen 1: 3 días con pesos 0,5 · 1 · 0,5', pesos(1));
ok(JSON.stringify(pesos(2)) === '[0.33,0.67,1,0.67,0.33]', 'margen 2: 5 días, de 0,33 a 1 y vuelta', pesos(2));
ok(JSON.stringify(Ov.nube(0)) === '[{"delta":0,"w":1}]', 'margen 0: un solo día sólido');
ok(Ov.nube(2).map(x => x.delta).join() === '-2,-1,0,1,2', 'los días van de izquierda a derecha, con delta negativo antes del centro');
ok(Ov.nube(50).length === 2 * Ov.RADIO_MAX + 1, 'un margen enorme se recorta a ±' + Ov.RADIO_MAX + ' días (11 días como máximo)', Ov.nube(50).length);
ok(Ov.nube(7).every(x => x.w >= Ov.SUELO), 'ningún día de la nube pesa menos que el suelo (' + Ov.SUELO + '): sería casi invisible');
ok(Ov.nube(NaN).length === 3 && Ov.nube(undefined).length === 3, 'sin margen válido se usa ±1');
ok(Ov.nube(2.4).length === 5 && Ov.nube(2.6).length === 7, 'un margen con decimales se redondea');
ok(Ov.nube(4).every(x => String(x.w).length <= 4), 'los pesos van redondeados a 2 decimales (nada de 0,19999999999999996)', pesos(4));

// ---------- el mapa para el calendario ----------
const pred = (extra = {}) => ({
  ovulacionActual: null,
  predicciones: [
    { k: 1, ovulacion: '2026-06-15', ovMargen: 2 },
    { k: 2, ovulacion: '2026-07-13', ovMargen: 3 }
  ], ...extra
});
const m1 = Ov.mapa(pred(), { hoy: '2026-06-01', fertil: true });
ok(m1['2026-06-15'].centro === true && m1['2026-06-15'].w === 1 && m1['2026-06-15'].k === 1, 'el día de la ovulación estimada es el centro, peso 1');
ok(m1['2026-06-13'].w === 0.33 && m1['2026-06-14'].w === 0.67 && m1['2026-06-16'].w === 0.67 && m1['2026-06-17'].w === 0.33, 'junio: ±2 días, 0,33 · 0,67 · 1 · 0,67 · 0,33');
ok(!m1['2026-06-12'] && !m1['2026-06-18'], 'fuera de la nube no hay peso');
ok(m1['2026-07-13'].k === 2 && m1['2026-07-10'].w === 0.25 && m1['2026-07-16'].w === 0.25, 'la 2.ª predicción (más lejana, margen 3) tiene su propia nube, más ancha');
ok(Object.keys(m1).length === 5 + 7, 'en total 5 + 7 días con nube', Object.keys(m1).length);

// solo hacia delante
const m2 = Ov.mapa(pred(), { hoy: '2026-06-15', fertil: true });
ok(!m2['2026-06-13'] && !m2['2026-06-14'] && m2['2026-06-15'] && m2['2026-06-16'], 'los días anteriores a hoy no se pintan (como la ventana fértil)');
const m3 = Ov.mapa(pred(), { hoy: '2026-06-20', fertil: true });
ok(!m3['2026-06-15'] && !m3['2026-06-17'], 'si hoy ya pasó la ovulación estimada y no hay señal, no queda nada de esa nube');
const m4 = Ov.mapa(pred({ ovulacionActual: { nivel: 'señal', fuente: 'test de ovulación' } }), { hoy: '2026-06-20', fertil: true });
ok(m4['2026-06-15'] && m4['2026-06-15'].centro && !m4['2026-06-14'] && !m4['2026-06-17'], 'con una señal (test) el día central se conserva aunque ya haya pasado, pero no sus vecinos pasados');

// temperatura = ovulación medida: sin difuminar
const m5 = Ov.mapa(pred({ ovulacionActual: { nivel: 'confirmada', fuente: 'temperatura' } }), { hoy: '2026-06-01', fertil: true });
ok(Object.keys(m5).filter(f => f.startsWith('2026-06')).join() === '2026-06-15' && m5['2026-06-15'].w === 1, 'con la temperatura la ovulación está medida: un solo día sólido, sin nube');
ok(m5['2026-07-13'] && m5['2026-07-10'], 'pero la ovulación del mes siguiente (estimada) sí lleva nube');

// desactivada / datos raros
ok(Object.keys(Ov.mapa(pred(), { hoy: '2026-06-01', fertil: false })).length === 0, '«Mostrar ventana fértil» desactivado: ninguna nube');
ok(Object.keys(Ov.mapa(null, { hoy: '2026-06-01' })).length === 0 && Object.keys(Ov.mapa({}, { hoy: '2026-06-01' })).length === 0 && Object.keys(Ov.mapa({ estado: 'embarazo', marcas: {} }, { hoy: '2026-06-01' })).length === 0, 'sin predicciones (null, vacío, embarazo): ningún día, sin error');
ok(Object.keys(Ov.mapa(pred(), {})).length === 0 && Object.keys(Ov.mapa(pred(), { hoy: 'ayer' })).length === 0, 'sin «hoy» válido: ningún día, sin error');
ok(Object.keys(Ov.mapa({ predicciones: [{ k: 1, ovulacion: 'pronto', ovMargen: 2 }, null] }, { hoy: '2026-06-01' })).length === 0, 'una predicción con fecha rara se ignora');

// pureza
const original = JSON.stringify(pred());
const objeto = pred();
const a = Ov.mapa(objeto, { hoy: '2026-06-01', fertil: true }), b = Ov.mapa(objeto, { hoy: '2026-06-01', fertil: true });
ok(JSON.stringify(objeto) === original, 'no modifica lo que recibe');
ok(JSON.stringify(a) === JSON.stringify(b), 'misma entrada, misma salida');
const congelar = o => { Object.values(o).forEach(v => { if (v && typeof v === 'object') congelar(v); }); return Object.freeze(o); };
let sinError = true; try { Ov.mapa(congelar(pred()), { hoy: '2026-06-01', fertil: true }); } catch (e) { sinError = false; }
ok(sinError, 'funciona con un objeto totalmente congelado');

// ---------- con la salida REAL de prediccion.js ----------
// 4 reglas cada 28 días (muy regulares: margen mínimo) y otra serie con ciclos irregulares (margen mayor)
const serie = largos => {
  const dias = []; let ini = U.aNum('2026-01-01');
  [0, ...largos].forEach(l => { ini += l; for (let d = 0; d < 5; d++) dias.push({ fecha: U.aFecha(ini + d), regla: true }); });
  return { dias, ultimo: ini };
};
const reg = serie([28, 28, 28]), irr = serie([24, 33, 26, 35, 25]);
const hoyReg = U.aFecha(reg.ultimo + 3), hoyIrr = U.aFecha(irr.ultimo + 3);
const pr = P.calcular(reg.dias, hoyReg, { lutea: 14 }), pi = P.calcular(irr.dias, hoyIrr, { lutea: 14 });
const mr = Ov.mapa(pr, { hoy: hoyReg, fertil: true }), mi = Ov.mapa(pi, { hoy: hoyIrr, fertil: true });
const k1 = m => Object.entries(m).filter(([, v]) => v.k === 1);
ok(pr.proxima.ovMargen < pi.proxima.ovMargen, 'ciclos irregulares tienen más margen de error en la ovulación que los regulares', [pr.proxima.ovMargen, pi.proxima.ovMargen]);
ok(k1(mr).length < k1(mi).length, 'y por eso su nube es más ancha (más días difuminados)', [k1(mr).length, k1(mi).length]);
ok(mr[pr.proxima.ovulacion] && mr[pr.proxima.ovulacion].centro, 'el centro de la nube es exactamente la ovulación estimada de prediccion.js');
ok(Object.keys(mr).every(f => f >= hoyReg), 'ningún día de la nube cae antes de hoy');
// la ovulación del motor NO cambia por usar la nube (no toca la predicción)
const antes = JSON.stringify(P.calcular(reg.dias, hoyReg, { lutea: 14 }));
Ov.mapa(P.calcular(reg.dias, hoyReg, { lutea: 14 }), { hoy: hoyReg, fertil: true });
ok(JSON.stringify(P.calcular(reg.dias, hoyReg, { lutea: 14 })) === antes, 'calcular la nube no altera ningún resultado del motor de predicción');
// los días del centro de cada predicción, en orden, aparecen todos
const centros = Object.entries(mr).filter(([, v]) => v.centro).map(([f]) => f);
ok(centros.length === pr.predicciones.filter(p => p.ovulacion >= hoyReg).length, 'hay un centro por cada ovulación futura predicha', [centros.length, pr.predicciones.length]);

console.log(fallos ? `\n${fallos} FALLOS` : `\nTodo correcto (${n} comprobaciones)`);
