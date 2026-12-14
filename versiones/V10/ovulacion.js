// ovulacion.js (V10): la ovulación como una «nube» de días, no como un día exacto.
//
// Hasta la V9 la ovulación era UN día pintado de violeta oscuro. Pero la app no sabe el día exacto: sabe un día
// «más probable» y un margen de error (en Hoy lo ves como «2 ene (±2 días)»). Esta pieza traduce ese margen a algo que
// se ve: el día más probable queda sólido y, cuanto más te alejas de él, más difuminado.
//
// Es la misma idea que ya usa la regla prevista en el calendario (los extremos se difuminan según el margen de error),
// aplicada a la ovulación: cuanto MENOS probable es que la ovulación caiga en ese día, MÁS difuminado se ve.
//
// Es una FUNCIÓN PURA: recibe lo que calcula prediccion.js (E.pred) y devuelve números. No dibuja nada, no toca la base
// de datos y no cambia ningún cálculo de la predicción (ni la ovulación estimada, ni la ventana fértil). Por eso se puede
// probar con Node. Quien dibuja (calendario, anillo, año) solo lee estos números.
//
//   Ovulacion.peso(delta, margen)   ->  0..1   cuánto «pesa» un día situado `delta` días del día central
//   Ovulacion.nube(margen)          ->  [{ delta, w }, ...]   los días de la nube, de izquierda a derecha
//   Ovulacion.mapa(pred, opc)       ->  { 'AAAA-MM-DD': { w, k, centro } }   todos los días que llevan nube
const Ovulacion = (() => {
  // Como mucho ±5 días (11 en total): con un margen mayor la nube sería tan larga que ya no se entendería.
  const RADIO_MAX = 5;
  // Un día con peso menor a esto ya no se pinta (sería casi invisible y solo ensuciaría).
  const SUELO = 0.15;

  const aNum = f => { const [a, m, d] = f.split('-').map(Number); return Date.UTC(a, m - 1, d) / 86400000; };
  const aFecha = n => new Date(n * 86400000).toISOString().slice(0, 10);
  const esFecha = f => typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f);
  const dos = x => Math.round(x * 100) / 100;        // dos decimales: evita que 0,2 salga como 0,19999999999999996

  // El peso baja en LÍNEA RECTA desde 1 (día central) hasta 0 (a margen+1 días del centro).
  //   margen 1:  ... 0,5  1  0,5 ...           margen 2:  0,33  0,67  1  0,67  0,33
  // Se eligió una recta (y no una campana) porque se puede explicar con una frase: «cada día que te alejas del centro
  // pierde la misma parte de intensidad».
  function peso(delta, margen) {
    if (!Number.isFinite(delta) || !Number.isFinite(margen) || margen < 0) return 0;
    if (margen === 0) return delta === 0 ? 1 : 0;      // ovulación ya medida (temperatura): un solo día, sin difuminar
    return Math.max(0, 1 - Math.abs(delta) / (margen + 1));
  }

  // Los días de la nube para un margen dado, con su peso. margen 0 = un solo día (sólido).
  function nube(margen) {
    const m = Number.isFinite(margen) ? Math.min(RADIO_MAX, Math.max(0, Math.round(margen))) : 1;
    const dias = [];
    for (let delta = -m; delta <= m; delta++) {
      const w = dos(peso(delta, m));
      if (w >= SUELO) dias.push({ delta, w });
    }
    return dias;
  }

  // Todos los días con nube, para el calendario (mes, pantalla completa y año).
  //   pred          lo que devuelve Prediccion.calcular() (usa pred.predicciones y pred.ovulacionActual)
  //   opc.hoy       'AAAA-MM-DD': los días pasados no se pintan (como la ventana fértil, solo se predice hacia delante)
  //   opc.fertil    false = «Mostrar ventana fértil» desactivado: no se pinta ninguna ovulación
  // Cada día devuelve { w: peso 0..1, k: nº de predicción (1 = la próxima), centro: true en el día más probable }.
  function mapa(pred, opc = {}) {
    const out = {};
    if (!pred || !Array.isArray(pred.predicciones) || opc.fertil === false || !esFecha(opc.hoy)) return out;
    const hoy = aNum(opc.hoy);
    const medida = pred.ovulacionActual && pred.ovulacionActual.nivel === 'confirmada';
    pred.predicciones.forEach(p => {
      if (!p || !esFecha(p.ovulacion)) return;
      // Con la temperatura la ovulación ya ocurrió y está medida: un solo día, sin difuminar (no hay nada que dudar).
      const margen = p.k === 1 && medida ? 0 : p.ovMargen;
      const centro = aNum(p.ovulacion);
      nube(margen).forEach(({ delta, w }) => {
        const n = centro + delta;
        // Solo hacia delante. Única excepción: el día central de la próxima ovulación si ya hay una señal (test o temperatura).
        if (n < hoy && !(delta === 0 && p.k === 1 && pred.ovulacionActual)) return;
        const f = aFecha(n);
        if (!out[f] || out[f].w < w) out[f] = { w, k: p.k, centro: delta === 0 };
      });
    });
    return out;
  }

  return { peso, nube, mapa, RADIO_MAX, SUELO };
})();
if (typeof module !== 'undefined') module.exports = Ovulacion;   // para poder probarlo con Node
