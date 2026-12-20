// fase.js (V9): en qué fase del ciclo estás, dicho en palabras.   Ejemplo: «Día 22 · fase lútea».
//
// Es una FUNCIÓN PURA: recibe lo que ya calcula prediccion.js (E.pred) y devuelve un texto. No lee la pantalla,
// no toca la base de datos, no pide ningún dato nuevo y no guarda nada. Por eso se puede probar con Node.
//
//   Fase.de(E.pred, { fertil, perimenopausia })  ->  null  (no hay datos suficientes: no se enseña nada)
//                                                 ->  { clave, dia, nombre, titulo, lector, frase, aviso,
//                                                       ant, sig, mezclaIni, mezclaFin }      (los 4 últimos son de la V10)
//   Fase.deDia(E.pred, dia, { fertil, perimenopausia, regla })   (V10.8)  lo mismo, pero para OTRO día del ciclo en curso
//                                                 (el que se toca al deslizar el dedo por el anillo de Hoy). `regla` = true/false si se
//                                                 SABE si ese día hubo regla (lo anotado); si no se pasa, se supone que es regla
//                                                 mientras el día no pase de la duración de la regla. Fase.de es el caso «hoy».
//
// V10: la tarjeta se COLOREA con la paleta de la app y sus extremos se difuminan hacia la fase vecina, igual que los extremos
// de la regla prevista en el calendario. Aquí solo se calculan los números (qué fase va antes y después, y cuánto se mezcla
// cada extremo, de 0 a 1); el color lo pone el CSS de index.html. Cuanto más cerca está el día del cambio de fase, más
// mezcla. Y cuanto mayor es el margen de error de tus ciclos, más ancha es la zona de mezcla (la fase no cambia de golpe).
//
// Las cuatro fases (el día 1 del ciclo es el primer día de la regla):
//   menstrual   mientras dura la regla (E.pred.estado === 'enRegla')
//   folicular   desde que acaba la regla hasta unos días antes de la ovulación estimada
//   ovulatoria  el día de la ovulación estimada y el anterior y el siguiente (solo si «Mostrar ventana fértil» está activado)
//   lútea       desde entonces hasta la próxima regla
// El día de la ovulación sale de pred.proxima.ovulacion: es el MISMO dato que ya usan el anillo y los detalles de Hoy
// (y si hay una señal medida, como un test positivo o la temperatura, ya viene corregido).
//
// Lenguaje: siempre de estimación («suele», «puede»). Nada de diagnósticos ni de afirmaciones médicas.
const Fase = (() => {
  // Con menos ciclos completos que estos no se enseña la fase (no hay base para estimarla).
  // Un ciclo propio puesto a mano en Ajustes › Ciclo también vale como base.
  const MIN_CICLOS = 1;

  // Los textos viven aquí, juntos, para poder revisarlos de un vistazo. Ninguno nombra la fertilidad ni el embarazo.
  const FASES = {
    menstrual: { nombre: 'fase menstrual', frase: 'Durante la regla suele haber menos energía y puede haber molestias. Cada cuerpo es distinto.' },
    folicular: { nombre: 'fase folicular', frase: 'Tras la regla, la energía suele ir subiendo poco a poco. Cada cuerpo es distinto.' },
    ovulatoria: { nombre: 'fase ovulatoria', frase: 'Hacia estos días suele situarse la ovulación. Es solo una estimación y puede adelantarse o retrasarse.' },
    lutea: { nombre: 'fase lútea', frase: 'En esta fase puede haber más cansancio, hinchazón o cambios de ánimo, sobre todo hacia el final. Cada cuerpo es distinto.' }
  };

  // Fecha 'AAAA-MM-DD' -> número de día (en UTC, para que el cambio de hora no desplace nada)
  const aNum = f => { const [a, m, d] = f.split('-').map(Number); return Date.UTC(a, m - 1, d) / 86400000; };
  const esFecha = f => typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f);

  // Fase de HOY: lo de siempre (V9). Es el caso particular de deDia con el día de hoy y con lo que el motor ya sabe de la regla de hoy.
  function de(pred, opc = {}) {
    if (!pred) return null;
    return deDia(pred, pred.diaCiclo, { ...opc, regla: pred.estado === 'enRegla' });
  }

  // V10.8: la fase de un día cualquiera del ciclo en curso (dia = 1 para el primer día de la regla). Es el mismo cálculo que antes
  // hacía `de`, pero con el día como dato en vez de leerlo siempre de pred.diaCiclo.
  function deDia(pred, dia, opc = {}) {
    // 1) Solo hay fase en un día «normal», de regla o con retraso. En embarazo, sin datos o con la regla muy atrasada
    //    («desactualizado») no se dice nada: Hoy ya explica esas situaciones con sus propias palabras.
    //    V10: con RETRASO la tarjeta sale igual que cualquier otro día («Día 32 · fase lútea»), sin ningún aviso ni cuenta de
    //    días de retraso: no somos médicos y un número así puede alarmar. Cuánto duró el ciclo se ve en Análisis.
    if (!pred || (pred.estado !== 'normal' && pred.estado !== 'enRegla' && pred.estado !== 'retraso')) return null;
    if (!Number.isInteger(dia) || dia < 1) return null;

    // 2) ¿Hay datos suficientes? Al menos un ciclo completo anotado, o un ciclo puesto a mano.
    const manual = !!(pred.explicacion && pred.explicacion.fuenteCiclo === 'manual');
    if (!(pred.nCiclos >= MIN_CICLOS) && !manual) return null;

    // 3) Necesito el día del ciclo en que se estima la ovulación; si falta cualquier dato, mejor no decir nada.
    const prox = pred.proxima;
    if (!esFecha(pred.ultimoInicio) || !prox || !esFecha(prox.ovulacion)) return null;
    const diaOv = aNum(prox.ovulacion) - aNum(pred.ultimoInicio) + 1;     // día del ciclo de la ovulación estimada
    if (!Number.isFinite(diaOv)) return null;

    // 4) Elegir la fase. El orden importa: primero la regla, luego la ovulación, luego antes y después de ella.
    const fertil = opc.fertil !== false;                                   // si no se dice nada, se asume activado (como en la app)
    let clave;
    // ¿es un día de regla? Hoy lo dice el motor; otro día lo dice lo anotado (opc.regla) o, si no se sabe, la duración de la regla.
    const esRegla = typeof opc.regla === 'boolean' ? opc.regla : dia <= (Number.isFinite(pred.duracion) ? pred.duracion : 5);
    if (esRegla) clave = 'menstrual';
    else if (fertil && Math.abs(dia - diaOv) <= 1) clave = 'ovulatoria';
    else if (dia < diaOv || (!fertil && dia === diaOv)) clave = 'folicular';
    else clave = 'lutea';
    // Con «Mostrar ventana fértil» desactivado la ovulación no se nombra en ningún sitio, y el día de la
    // ovulación cuenta como folicular (no existe la fase ovulatoria).

    // 5) Un aviso corto y honesto según lo fiable que sea la estimación
    const aviso = opc.perimenopausia ? 'En la perimenopausia los ciclos varían mucho: tómalo solo como orientación.'
      : pred.nCiclos < 3 ? 'Con pocos ciclos anotados es solo orientativo, y no es un diagnóstico.'
        : 'Es una estimación según tus ciclos, no un diagnóstico.';

    // 6) V10: qué fase va antes y cuál después, y cuánto se mezcla cada extremo de la tarjeta con ellas.
    //    ORDEN = las fases en el orden del ciclo (sin la ovulatoria si «Mostrar ventana fértil» está desactivado).
    const ORDEN = fertil ? ['menstrual', 'folicular', 'ovulatoria', 'lutea'] : ['menstrual', 'folicular', 'lutea'];
    const i = ORDEN.indexOf(clave);
    const ant = ORDEN[(i + ORDEN.length - 1) % ORDEN.length], sig = ORDEN[(i + 1) % ORDEN.length];
    // Primer y último día (del ciclo) de cada fase. Los extremos son estimaciones: el día de hoy siempre cabe dentro.
    const L = Number.isFinite(pred.cicloEstimado) ? pred.cicloEstimado : null;
    const dur = Number.isFinite(pred.duracion) ? pred.duracion : 5;
    const lim = {
      menstrual: [1, Math.max(dur, dia)],
      folicular: [dur + 1, fertil ? diaOv - 2 : diaOv],
      ovulatoria: [diaOv - 1, diaOv + 1],
      lutea: [fertil ? diaOv + 2 : diaOv + 1, L === null ? null : Math.max(L, dia)]
    }[clave];
    const primero = Math.min(lim[0], dia), ultimo = lim[1] === null ? null : Math.max(lim[1], dia);
    // Ancho de la zona de mezcla = el margen de error (1 a 4 días). Dentro de ella el peso baja en línea recta, igual que
    // en ovulacion.js: 1 el día del cambio, 0 cuando ya estás a «ancho + 1» días.
    const ancho = Math.min(4, Math.max(1, Math.round(Number.isFinite(pred.margen) ? pred.margen : 2)));
    const mezcla = d => Math.round(Math.max(0, 1 - d / (ancho + 1)) * 100) / 100;
    const mezclaIni = mezcla(dia - primero), mezclaFin = ultimo === null ? 0 : mezcla(ultimo - dia);

    const f = FASES[clave];
    return {
      clave, dia, nombre: f.nombre, frase: f.frase, aviso, ant, sig, mezclaIni, mezclaFin,
      titulo: `Día ${dia} · ${f.nombre}`,       // lo que se ve
      lector: `Día ${dia}, ${f.nombre}`         // lo que lee VoiceOver (sin el punto medio «·»)
    };
  }

  return { de, deDia, FASES, MIN_CICLOS };
})();
if (typeof module !== 'undefined') module.exports = Fase;   // para poder probarlo con Node
