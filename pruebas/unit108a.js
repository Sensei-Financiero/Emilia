// V10.8 · pruebas de lógica de las piezas nuevas, sin navegador:
//   (a) probabilidad.js  los cuatro niveles (Baja, Media, Alta, Máxima) de cualquier día, con la salida REAL del motor de predicción
//   (b) fase.js          Fase.deDia: la fase de OTRO día del ciclo (lo que se ve al deslizar el dedo por el anillo)
//   (c) anillo.js        Anillo.diaDePunto: del punto donde está el dedo al día del anillo
const E = require('./entorno.js');
const Pr = require(E.ruta('probabilidad.js'));
const F = require(E.ruta('fase.js'));
const A = require(E.ruta('anillo.js'));
const P = require(E.ruta('prediccion.js'));
const U = P.util;
let n = 0, fallos = 0;
const ok = (c, m, x) => { n++; if (!c) { fallos++; console.log('FALLO  ' + m, x === undefined ? '' : JSON.stringify(x)); } else console.log('OK     ' + m); };

// Cuatro reglas de 5 días cada 28 días: la última empieza el «día 1» del ciclo en curso (ciclo muy regular, lútea 14 → ovulación el día 15)
const serie = (largos, dur = 5) => {
  const dias = []; let ini = U.aNum('2026-01-01');
  [0, ...largos].forEach(l => { ini += l; for (let d = 0; d < dur; d++) dias.push({ fecha: U.aFecha(ini + d), regla: 'Medio' }); });
  return { dias, ultimo: ini };
};
const reg = serie([28, 28, 28]);
const fechaDia = d => U.aFecha(reg.ultimo + d - 1);                                  // fecha del día d del ciclo en curso
const predEn = (d, opc = {}) => P.calcular(reg.dias, fechaDia(d), { lutea: 14, ...opc });  // la predicción tal como la vería la app el día d
const nivelDe = (pred, d, o = { fertil: true }) => { const r = Pr.de(pred, fechaDia(d), o); return r && r.clave; };

// ---------- (a) probabilidad.js ----------
console.log('--- probabilidad.js');
ok(Pr.MEDIA_ANTES === 2 && Pr.MEDIA_DESPUES === 1, 'Media: 2 días antes de la ventana fértil y 1 después (si cambian, hay que revisar el documento y esta prueba)');
const p3 = predEn(3);
ok(p3.estado === 'enRegla' && p3.proxima.ovulacion === fechaDia(15) && p3.predicciones[0].fertilDesde === fechaDia(10) && p3.predicciones[0].fertilHasta === fechaDia(16), 'preparación: el día 3 (en regla), la ovulación está el día 15 y la ventana fértil es del 10 al 16', [p3.proxima.ovulacion, p3.predicciones[0].fertilDesde]);
const esperado = {};
for (let d = 1; d <= 28; d++) esperado[d] = d >= 13 && d <= 15 ? 'maxima' : (d >= 10 && d <= 16) ? 'alta' : (d === 8 || d === 9 || d === 17) ? 'media' : 'baja';
const real = {};
for (let d = 1; d <= 28; d++) real[d] = nivelDe(p3, d);
ok(Object.keys(esperado).every(d => real[d] === esperado[d]), 'los 28 días del ciclo: Baja 1–7 y 18–28 · Media 8, 9 y 17 · Alta 10–12 y 16 · Máxima 13–15', Object.keys(esperado).filter(d => real[d] !== esperado[d]).map(d => [d, real[d], esperado[d]]));
ok(Pr.de(p3, fechaDia(15), { fertil: true }).ovulacion === true && Pr.de(p3, fechaDia(14), { fertil: true }).ovulacion === false, 'solo el día de ovulación lleva ovulacion: true');
ok(Pr.de(p3, fechaDia(1), { fertil: true }).nivel === 'Baja' && Pr.de(p3, fechaDia(9), { fertil: true }).nivel === 'Media' && Pr.de(p3, fechaDia(11), { fertil: true }).nivel === 'Alta' && Pr.de(p3, fechaDia(14), { fertil: true }).nivel === 'Máxima', 'las etiquetas escritas son «Baja», «Media», «Alta» y «Máxima» (con mayúscula y tilde)');
// Dentro de la ventana manda prediccion.js (la misma respuesta que antes de la V10.8)
let igual = true;
for (let d = 10; d <= 16; d++) { const a = P.probabilidad(p3, fechaDia(d)), b = Pr.de(p3, fechaDia(d), { fertil: true }); if (!a || a.nivel.replace('á', 'a') !== b.clave || a.ovulacion !== b.ovulacion) igual = false; }
ok(igual, 'dentro de la ventana fértil, Probabilidad da exactamente lo que daba Prediccion.probabilidad (Alta/Máxima, sin cambios)');
ok(P.probabilidad(p3, fechaDia(1)) === null && P.probabilidad(p3, fechaDia(18)) === null, 'Prediccion.probabilidad no se tocó: fuera de la ventana sigue devolviendo null');
// El mismo día da el mismo nivel se mire desde donde se mire (hoy = día 3, 12 o 20): sin señales, el motor no se mueve
let estable = true;
for (const hoy of [3, 12, 20, 27]) { const p = predEn(hoy); if (p.estado === 'retraso') continue; for (let d = 1; d <= 28; d++) if (nivelDe(p, d) !== esperado[d]) { estable = false; console.log('   difiere: visto desde el día', hoy, 'el día', d, '=', nivelDe(p, d)); } }
ok(estable, 'el nivel de cada día es el mismo visto desde el día 3, el 12, el 20 o el 27 del ciclo');
// Cuándo NO se dice nada
ok(Pr.de(p3, fechaDia(15), { fertil: false }) === null, '«Mostrar ventana fértil» desactivado: nada (ni Baja)');
const sinDatos = P.calcular([], fechaDia(3), {});
ok(sinDatos.estado === 'sinDatos' && Pr.de(sinDatos, fechaDia(3), { fertil: true }) === null, 'sin ninguna regla anotada: nada');
const tarde = P.calcular(reg.dias, fechaDia(33), { lutea: 14 });
ok(tarde.estado === 'retraso' && Pr.de(tarde, fechaDia(33), { fertil: true }) === null && Pr.de(tarde, fechaDia(5), { fertil: true }) === null, 'con retraso: nada (decir «Baja» con la regla sin llegar sería engañoso)');
const vieja = P.calcular(reg.dias, fechaDia(200), { lutea: 14 });
ok(vieja.estado === 'desactualizado' && Pr.de(vieja, fechaDia(200), { fertil: true }) === null, 'regla muy atrasada («desactualizado»): nada');
ok(Pr.de({ estado: 'embarazo', marcas: {} }, fechaDia(3), { fertil: true }) === null, 'en el modo embarazo: nada');
ok(Pr.de(null, fechaDia(3), { fertil: true }) === null && Pr.de(p3, 'no-es-fecha', { fertil: true }) === null && Pr.de(p3, undefined, { fertil: true }) === null, 'datos raros (sin predicción, fecha mala o ausente): nada, sin romper');
ok(Pr.de(p3, fechaDia(1), { fertil: true, perimenopausia: true }) === null && Pr.de(p3, fechaDia(9), { fertil: true, perimenopausia: true }) === null, 'con la perimenopausia activada, fuera de la ventana no se dice nada (prudencia: ni Baja ni Media)');
ok(Pr.de(p3, fechaDia(14), { fertil: true, perimenopausia: true }).clave === 'maxima' && Pr.de(p3, fechaDia(11), { fertil: true, perimenopausia: true }).clave === 'alta', 'con la perimenopausia, dentro de la ventana todo sigue igual que en la V10.5 (Máxima y Alta)');
// Con una señal medida (temperatura), la ovulación se mueve y los niveles la siguen
const temp = [9, 10, 11, 12, 13, 14].map(d => ({ fecha: fechaDia(d), temperatura: 36.3 })).concat([15, 16, 17].map((d, i) => ({ fecha: fechaDia(d), temperatura: [36.8, 36.9, 36.9][i] })));
const conTemp = P.calcular(reg.dias.concat(temp), fechaDia(18), { lutea: 14 });
ok(conTemp.ovulacionActual && conTemp.ovulacionActual.fuente === 'temperatura' && conTemp.proxima.ovulacion === fechaDia(14), 'preparación: la subida de temperatura confirma la ovulación el día 14', conTemp.proxima.ovulacion);
ok(Pr.de(conTemp, fechaDia(14), { fertil: true }).clave === 'maxima' && Pr.de(conTemp, fechaDia(9), { fertil: true }).clave === 'alta' && Pr.de(conTemp, fechaDia(8), { fertil: true }).clave === 'media' && Pr.de(conTemp, fechaDia(16), { fertil: true }).clave === 'media' && Pr.de(conTemp, fechaDia(25), { fertil: true }).clave === 'baja', 'con la ovulación medida el día 14 (ventana del 9 al 15): Máxima el 14, Alta el 9, Media el 8 y el 16, Baja el 25', [14, 9, 8, 16, 25].map(d => nivelDe(conTemp, d)));

// ---------- (b) fase.js: Fase.deDia ----------
console.log('--- fase.js · deDia');
const f12 = F.de(predEn(12), { fertil: true });
ok(f12 && f12.dia === 12 && F.deDia(predEn(12), 12, { fertil: true, regla: false }).clave === f12.clave && F.deDia(predEn(12), 12, { fertil: true, regla: false }).titulo === f12.titulo, 'Fase.de (hoy) y Fase.deDia con el día de hoy dan lo mismo');
let todasIguales = true, detalle = [];
for (const hoy of [3, 12, 20]) {
  const p = predEn(hoy);
  for (let d = 1; d <= 28; d++) {
    if (d === 6) continue;     // (el día 6 es especial: se explica justo debajo)
    // «de verdad» el día d: la fase que la app dice cuando ES el día d (con la regla de lo anotado: días 1 a 5)
    const dicho = F.de(predEn(d), { fertil: true });
    const visto = F.deDia(p, d, { fertil: true, regla: d <= 5 });
    if (!dicho || !visto || dicho.clave !== visto.clave || dicho.titulo !== visto.titulo) { todasIguales = false; detalle.push([hoy, d, dicho && dicho.clave, visto && visto.clave]); }
  }
}
ok(todasIguales, 'la fase del día d vista desde el día 3, el 12 o el 20 es la misma que la que dice la app cuando llega el día d (27 días × 3, salvo el 6)', detalle.slice(0, 6));
// El día 6 (el siguiente al último de regla) el motor todavía dice «en regla» porque la regla podría seguir (tolerancia de 1 día). Mirado después,
// con lo anotado (ese día NO hubo regla), la fase correcta es folicular: deslizar por el anillo cuenta lo que pasó, no lo que se temía.
ok(predEn(6).estado === 'enRegla' && F.de(predEn(6), { fertil: true }).clave === 'menstrual' && F.deDia(predEn(12), 6, { fertil: true, regla: false }).clave === 'folicular', 'el día 6: ese mismo día la app dice menstrual (el motor espera 1 día por si sigue); mirado desde otro día con lo anotado, folicular');
ok(F.deDia(predEn(12), 3, { fertil: true }).clave === 'menstrual' && F.deDia(predEn(12), 6, { fertil: true }).clave === 'folicular', 'sin saber qué días hubo regla, es regla hasta la duración prevista (5 días) y después folicular');
ok(F.deDia(predEn(12), 3, { fertil: true, regla: false }).clave === 'folicular' && F.deDia(predEn(12), 8, { fertil: true, regla: true }).clave === 'menstrual', 'si se SABE que un día fue (o no fue) de regla, eso manda sobre la duración prevista');
const fOv = F.deDia(predEn(3), 15, { fertil: true }), fLu = F.deDia(predEn(3), 23, { fertil: true });
ok(fOv.clave === 'ovulatoria' && fLu.clave === 'lutea' && fLu.titulo === 'Día 23 · fase lútea', 'ejemplos: el día 15 es ovulatoria y el 23 «Día 23 · fase lútea»', [fOv.clave, fLu.titulo]);
ok(F.deDia(predEn(3), 0, {}) === null && F.deDia(predEn(3), 2.5, {}) === null && F.deDia(predEn(3), 'x', {}) === null && F.deDia(null, 5, {}) === null, 'un día que no es un entero ≥ 1, o sin predicción: null');
ok(F.deDia({ estado: 'embarazo' }, 5, {}) === null && F.deDia(sinDatos, 5, {}) === null, 'embarazo o sin datos: null (como Fase.de)');
ok(F.de(null, {}) === null && F.de(predEn(3), { fertil: false }).clave !== 'ovulatoria', 'Fase.de sigue igual: sin predicción null; con la ventana fértil desactivada no hay fase ovulatoria');

// ---------- (c) anillo.js: del dedo al día ----------
console.log('--- anillo.js · diaDePunto');
const D = (dx, dy, L) => A.diaDePunto(dx, dy, L);
ok(D(0, -50, 28) === 1 && D(50, 0, 28) === 8 && D(0, 50, 28) === 15 && D(-50, 0, 28) === 22, 'arriba = día 1 · derecha = día 8 · abajo = día 15 · izquierda = día 22 (ciclo de 28)', [D(0, -50, 28), D(50, 0, 28), D(0, 50, 28), D(-50, 0, 28)]);
ok(D(-0.001, -50, 28) === 28 && D(0.001, -50, 28) === 1, 'justo a la izquierda de las 12 es el último día (28) y justo a la derecha el primero: el anillo da la vuelta');
ok(D(0, 0, 28) === null && D(NaN, 5, 28) === null && D(5, 5, 0) === null && D(5, 5, NaN) === null, 'justo en el centro, números raros o ciclo sin días: null');
let ida = true, falla = [];
for (const L of [21, 24, 28, 29, 30, 35, 45]) {
  for (let d = 1; d <= L; d++) {
    const [x, y] = A.pt(d - 0.5, L);                                   // el punto del anillo donde se dibuja la mitad del día d (coordenadas 0..200, centro en 100)
    if (D(x - 100, y - 100, L) !== d) { ida = false; falla.push([L, d]); }
  }
}
ok(ida, 'ida y vuelta: el punto donde se dibuja el día d, mirado con diaDePunto, devuelve d (ciclos de 21, 24, 28, 29, 30, 35 y 45 días)', falla.slice(0, 5));
ok(D(3, -90, 28) === D(30, -300, 28) && D(-60, 80, 29) === D(-6, 8, 29), 'solo importa el ÁNGULO: acercarse o alejarse del centro no cambia el día');

console.log(`\nTodo correcto (${n} comprobaciones)`.replace('Todo correcto', fallos ? `${fallos} FALLOS` : 'Todo correcto'));
process.exitCode = fallos ? 1 : 0;
