// probabilidad.js (V10.8): la probabilidad de embarazo de CUALQUIER día, en cuatro niveles: Baja, Media, Alta y Máxima.
//
// Hasta la V10.5 solo salía dentro de la ventana fértil (Alta o Máxima) y el resto de los días no se decía nada. Yan pidió que
// aparezca todos los días. Esta pieza añade los dos niveles de fuera de la ventana y NO toca los de dentro: para los días de la
// ventana fértil le pregunta a Prediccion.probabilidad (prediccion.js), que sigue siendo la única que decide Alta o Máxima.
//
// Es una FUNCIÓN PURA: recibe lo que ya calcula prediccion.js (E.pred) y un día, y devuelve texto. No dibuja, no toca la base de
// datos ni cambia ninguna predicción. Por eso se puede probar con Node.
//
//   Probabilidad.de(pred, 'AAAA-MM-DD', { fertil, perimenopausia })
//        ->  null                                   no se dice nada (ver «cuándo no» abajo)
//        ->  { nivel: 'Baja'|'Media'|'Alta'|'Máxima', clave: 'baja'|'media'|'alta'|'maxima', ovulacion: true|false }
//
// Los cuatro niveles, contando desde el día de ovulación estimado (0) en el ciclo en curso. La ventana fértil del motor dura
// desde 5 días antes hasta 1 día después:
//   Máxima   el día de ovulación y los 2 anteriores         (los decide prediccion.js, sin cambios)
//   Alta     el resto de la ventana fértil                  (los decide prediccion.js, sin cambios)
//   Media    hasta 2 días ANTES de la ventana y 1 DESPUÉS   (nuevo: la ovulación se estima, puede adelantarse o retrasarse)
//   Baja     todo lo demás
// «Antes» pesa más que «después» a propósito: el esperma puede sobrevivir varios días, pero el óvulo dura solo unas horas.
//
// CUÁNDO NO SE DICE NADA (null):
//   · «Mostrar ventana fértil» desactivado (Ajustes › Ciclo): la probabilidad se oculta junto con la ovulación.
//   · Modo embarazo, sin datos o regla muy atrasada («desactualizado»): no hay predicción que usar.
//   · Con RETRASO (la regla debería haber llegado y no): decir «Baja» aquí sería engañoso, así que no se dice nada. Ya existía así.
//   · Con la perimenopausia activada solo se dan Alta y Máxima dentro de la ventana, como hasta la V10.5. Con ciclos tan variables
//     un «Baja» se leería como «seguro» y no se puede asegurar. (Es una decisión de prudencia que Yan puede cambiar.)
// Y ojo: «Baja» NUNCA significa «imposible». Quien dibuja esto lo acompaña siempre de «es una estimación, no un anticonceptivo».
const Probabilidad = (() => {
  // Días de «Media» fuera de la ventana fértil (se pueden cambiar aquí, y las pruebas lo avisarán).
  const MEDIA_ANTES = 2, MEDIA_DESPUES = 1;

  const NIVELES = {
    baja: 'Baja', media: 'Media', alta: 'Alta', maxima: 'Máxima'
  };
  const aNum = f => { const [a, m, d] = f.split('-').map(Number); return Date.UTC(a, m - 1, d) / 86400000; };
  const esFecha = f => typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f);
  // prediccion.js: en el navegador es una variable global (se carga antes en index.html); en Node se pide con require
  const motor = () => (typeof Prediccion !== 'undefined' ? Prediccion : require('./prediccion.js'));

  function de(pred, fecha, opc = {}) {
    if (!pred || !esFecha(fecha) || opc.fertil === false) return null;
    if (pred.estado !== 'normal' && pred.estado !== 'enRegla') return null;       // retraso, embarazo, sin datos, desactualizado
    if (!Array.isArray(pred.predicciones) || !pred.predicciones.length) return null;

    // 1) Dentro de la ventana fértil: manda prediccion.js (Máxima o Alta). Se traduce a la forma de esta pieza.
    const dentro = motor().probabilidad(pred, fecha);
    if (dentro) {
      const clave = dentro.nivel === 'máxima' ? 'maxima' : 'alta';
      return { nivel: NIVELES[clave], clave, ovulacion: !!dentro.ovulacion };
    }
    if (opc.perimenopausia) return null;                                           // prudencia: ver arriba

    // 2) Fuera de la ventana: ¿a cuántos días está de la ventana más cercana? (de la de este ciclo o de la siguiente)
    const n = aNum(fecha);
    let antes = Infinity, despues = Infinity;                                      // días que faltan para entrar / días desde que salió
    for (const p of pred.predicciones) {
      if (!p || !esFecha(p.fertilDesde) || !esFecha(p.fertilHasta)) continue;
      if (n < aNum(p.fertilDesde)) antes = Math.min(antes, aNum(p.fertilDesde) - n);
      else if (n > aNum(p.fertilHasta)) despues = Math.min(despues, n - aNum(p.fertilHasta));
    }
    const media = antes <= MEDIA_ANTES || despues <= MEDIA_DESPUES;
    const clave = media ? 'media' : 'baja';
    return { nivel: NIVELES[clave], clave, ovulacion: false };
  }

  return { de, NIVELES, MEDIA_ANTES, MEDIA_DESPUES };
})();
if (typeof module !== 'undefined') module.exports = Probabilidad;   // para poder probarlo con Node
