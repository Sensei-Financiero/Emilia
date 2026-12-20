// V10 · aviso.js: el aviso de copia de seguridad (30 días · X = 3 días · siguientes X = 3 meses · hacer copia reinicia).
// Función pura: se «vive» el calendario día a día con fechas inventadas, sin navegador.
const E = require('./entorno.js');
const A = require(E.ruta('aviso.js'));
let n = 0, fallos = 0;
const ok = (c, m, x) => { n++; if (!c) { fallos++; console.log('FALLO  ' + m, x === undefined ? '' : JSON.stringify(x)); } else console.log('OK     ' + m); };

const num = f => { const [a, m, d] = f.split('-').map(Number); return Date.UTC(a, m - 1, d) / 86400000; };
const dia = (base, k) => new Date((num(base) + k) * 86400000).toISOString().slice(0, 10);
const D0 = '2026-01-10';

// ---------- constantes de Yan ----------
ok(A.DIAS_PRIMER_AVISO === 30 && A.DIAS_PRIMER_CIERRE === 3 && A.DIAS_SIGUIENTES === 90, 'constantes: 30 días · 1.ª X = 3 días · siguientes = 90 días (3 meses)');

// ---------- caso 1: hay copia hace tiempo ----------
const ult = D0;
const sale = (hoy, av, copia = ult, datos = true) => A.estado(copia, av, hoy, datos).mostrar;
ok(!sale(dia(D0, 0)) && !sale(dia(D0, 29)), 'con una copia de hace 0 a 29 días: no avisa');
ok(sale(dia(D0, 30)), 'a los 30 días sin copia: avisa por primera vez');
ok(sale(dia(D0, 31)) && sale(dia(D0, 200)), 'y sigue avisando cada día mientras no hagas nada');
ok(A.estado(ult, null, dia(D0, 40), true).dias === 40 && A.estado(ult, null, dia(D0, 40), true).nunca === false, 'dice cuántos días han pasado (40) y que sí hubo copia alguna vez');
ok(sale(dia(D0, 30), null, D0 + 'T10:30:00.000Z'), 'una última copia con hora (formato ISO) también cuenta: solo importa el día');

// ---------- caso 2: la X ----------
let av = A.cerrar(null, dia(D0, 30));                           // la usuaria cierra el día 30
ok(av.cierres === 1 && av.hasta === dia(D0, 33), '1.ª X: queda silenciado 3 días (hasta el día 33)', av);
ok(!sale(dia(D0, 30), av) && !sale(dia(D0, 31), av) && !sale(dia(D0, 32), av), 'los días 30, 31 y 32: no avisa');
ok(sale(dia(D0, 33), av), 'el día 33 (a los 3 días): vuelve a avisar');
av = A.cerrar(av, dia(D0, 33));                                 // 2.ª X
ok(av.cierres === 2 && av.hasta === dia(D0, 33 + 90), '2.ª X: silenciado 3 meses (90 días)', av);
ok(!sale(dia(D0, 34), av) && !sale(dia(D0, 33 + 89), av), 'durante esos 3 meses no avisa (hasta el día 122)');
ok(sale(dia(D0, 33 + 90), av), 'al cumplirse los 3 meses vuelve a avisar');
av = A.cerrar(av, dia(D0, 33 + 90));                            // 3.ª X
ok(av.cierres === 3 && av.hasta === dia(D0, 33 + 180), '3.ª X: otra vez 3 meses (las siguientes siguen siendo 3 meses)', av);
for (let i = 0; i < 5; i++) av = A.cerrar(av, dia(D0, 400 + i));
ok(av.cierres === 8 && num(av.hasta) - num(dia(D0, 404)) === 90, 'a la 8.ª X sigue siendo +90 días', av);

// ---------- caso 3: hacer una copia reinicia ----------
const r = A.reiniciar();
ok(r.cierres === 0 && r.hasta === null && r.desde === null, 'reiniciar: cierres a 0, sin silencio, sin «desde»', r);
const hoyCopia = dia(D0, 100);                                  // copia nueva el día 100
ok(!sale(dia(D0, 100), r, hoyCopia) && !sale(dia(D0, 129), r, hoyCopia) && sale(dia(D0, 130), r, hoyCopia), 'tras la copia nueva vuelve a empezar la cuenta: avisa a los 30 días de ESA copia (día 130)');
const tras = A.cerrar(r, dia(D0, 130));
ok(tras.cierres === 1 && tras.hasta === dia(D0, 133), 'y la primera X de después de una copia vuelve a valer 3 días (no 3 meses)', tras);

// ---------- caso 4: nunca hubo copia ----------
ok(A.iniciar(null, null, D0, true) && A.iniciar(null, null, D0, true).desde === D0, 'nunca hubo copia y hay datos: se apunta «desde» = hoy');
ok(A.iniciar(null, null, D0, false) === null, 'sin datos no se apunta nada (no hay nada que perder)');
ok(A.iniciar(ult, null, D0, true) === null, 'si ya hay una copia, no se apunta «desde»');
ok(A.iniciar(null, { desde: '2026-01-01', cierres: 0, hasta: null }, D0, true) === null, 'si «desde» ya estaba apuntado, no se pisa (la cuenta no se reinicia cada día)');
const av0 = A.iniciar(null, { cierres: 2, hasta: dia(D0, 50) }, D0, true);
ok(av0.desde === D0 && av0.cierres === 2 && av0.hasta === dia(D0, 50), 'al apuntar «desde» se conservan los cierres y el silencio que hubiera');
const nunca = { desde: D0, cierres: 0, hasta: null };
const estN = (hoy, a = nunca) => A.estado(null, a, hoy, true);
ok(!estN(dia(D0, 0)).mostrar && !estN(dia(D0, 29)).mostrar && estN(dia(D0, 30)).mostrar, 'sin copia nunca: el primer aviso sale a los 30 días de «desde»');
ok(estN(dia(D0, 30)).nunca === true, 'y el texto es el de «Aún no has hecho ninguna copia» (nunca = true)');
ok(!A.estado(null, null, dia(D0, 500), true).mostrar, 'si por lo que sea no hay «desde» ni copia, no se puede contar: no avisa (se apuntará en la próxima carga)');
ok(!A.estado(ult, null, dia(D0, 500), false).mostrar, 'sin datos nunca avisa, pase el tiempo que pase');

// ---------- caso 5: lo que dice el botón X ----------
ok(A.estado(ult, null, dia(D0, 40), true).proxima === 3, 'antes de la 1.ª X, el aviso sabe que cerrarlo silencia 3 días');
ok(A.estado(ult, { desde: null, cierres: 1, hasta: dia(D0, 33) }, dia(D0, 40), true).proxima === 90, 'después de la 1.ª X sabe que cerrarlo silencia 90 días');

// ---------- datos manipulados o relojes raros ----------
ok(JSON.stringify(A.limpiar(null)) === JSON.stringify({ desde: null, cierres: 0, hasta: null }), 'limpiar(null): contador vacío');
ok(JSON.stringify(A.limpiar('hola')) === JSON.stringify({ desde: null, cierres: 0, hasta: null }) && JSON.stringify(A.limpiar([1, 2])) === JSON.stringify({ desde: null, cierres: 0, hasta: null }), 'limpiar(texto o lista): contador vacío');
const sucio = A.limpiar({ desde: '12/03/2026', cierres: -4, hasta: 'mañana', extra: 'x' });
ok(sucio.desde === null && sucio.cierres === 0 && sucio.hasta === null && !('extra' in sucio), 'limpiar: fechas mal escritas, cierres negativos y campos desconocidos se descartan', sucio);
ok(A.limpiar({ cierres: 1.5 }).cierres === 0 && A.limpiar({ cierres: '2' }).cierres === 0 && A.limpiar({ cierres: 99999 }).cierres === 1000, 'limpiar: cierres decimales o texto = 0; tope de 1000');
ok(A.limpiar({ desde: '2026-02-30' }).desde === null, 'limpiar: una fecha que no existe (30 de febrero) se descarta');
// reloj atrasado: «hasta» a más de 90 días vista no puede ser legítimo -> se ignora y el aviso vuelve
ok(sale(dia(D0, 40), { desde: null, cierres: 2, hasta: dia(D0, 40 + 400) }), 'si «hasta» queda a más de 90 días vista (reloj atrasado), el silencio se ignora y avisa');
ok(!sale(dia(D0, 40), { desde: null, cierres: 2, hasta: dia(D0, 40 + 90) }), 'pero justo a 90 días sí vale');
ok(A.estado(ult, { cierres: 'x', hasta: 7 }, dia(D0, 40), true).mostrar, 'un contador roto no deja el aviso mudo ni lo rompe');
ok(!A.estado(ult, null, 'hoy', true).mostrar && !A.estado(ult, null, undefined, true).mostrar, 'un «hoy» inválido: no avisa y no falla');

// ---------- simulación de 400 días: nunca avisa más de lo prometido ----------
// La usuaria no hace NUNCA copia y cierra el aviso cada vez que sale. Se cuentan los días con aviso visible.
let a2 = { desde: D0, cierres: 0, hasta: null }, visibles = [];
for (let k = 0; k <= 400; k++) {
  const hoy = dia(D0, k);
  if (A.estado(null, a2, hoy, true).mostrar) { visibles.push(k); a2 = A.cerrar(a2, hoy); }   // lo ve y lo cierra enseguida
}
ok(visibles.join() === '30,33,123,213,303,393', 'sin hacer copia y cerrándolo siempre: avisa los días 30, 33, 123, 213, 303 y 393', visibles);

// pureza
const entrada = { desde: D0, cierres: 1, hasta: dia(D0, 33) }, copia = JSON.stringify(entrada);
A.estado(ult, entrada, dia(D0, 60), true); A.cerrar(entrada, dia(D0, 60)); A.iniciar(null, entrada, D0, true);
ok(JSON.stringify(entrada) === copia, 'ninguna función modifica el objeto que recibe');
const congelado = Object.freeze({ desde: D0, cierres: 1, hasta: dia(D0, 33) });
let sinError = true; try { A.estado(ult, congelado, dia(D0, 60), true); A.cerrar(congelado, dia(D0, 60)); A.iniciar(null, congelado, D0, true); } catch (e) { sinError = false; }
ok(sinError, 'funciona con un objeto congelado (no intenta escribir en él)');
ok(Object.isFrozen(A.reiniciar()) === false, 'reiniciar() devuelve un objeto nuevo cada vez (no el compartido)');

console.log(fallos ? `\n${fallos} FALLOS` : `\nTodo correcto (${n} comprobaciones)`);
