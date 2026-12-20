// aviso.js (V10): cuándo avisar de que hagas una copia de seguridad, y cada cuánto insistir.
//
// Es una FUNCIÓN PURA: recibe fechas y números, devuelve decisiones. No dibuja, no lee la base de datos y no guarda nada
// (de eso se encargan ui.js y hoy.js). Por eso se puede probar con Node, día a día, sin abrir un navegador.
//
// Las reglas (decididas por Yan):
//   1. El primer aviso sale cuando llevas 30 días sin copia.
//      · Si alguna vez hiciste una copia, los 30 días se cuentan desde la última (E.ajustes.ultimaCopia).
//      · Si nunca la hiciste, se cuentan desde que la app vio tus primeros datos (avisoCopia.desde): la app no sabe
//        desde cuándo la usas, así que apunta ese día la primera vez que hay algo que perder.
//   2. Tocar el aviso te lleva a Ajustes › Copia de seguridad (eso lo hace hoy.js).
//   3. Cerrar el aviso con la X lo silencia:  la 1.ª vez, 3 días  ·  la 2.ª vez y las siguientes, 3 meses (90 días).
//   4. Hacer una copia lo reinicia todo (cierres a 0, sin silencio): vuelve a empezar la cuenta de 30 días.
//
// Este contador es SOLO de este iPhone: no viaja dentro de las copias de seguridad ni se restaura desde ellas
// (copia.js lo quita al exportar y sanearAjustes no lo deja entrar al importar).
//
// Lo que se guarda, en el ajuste «avisoCopia»:   { desde: 'AAAA-MM-DD' | null, cierres: 0, hasta: 'AAAA-MM-DD' | null }
//   desde    el día en que se empezó a contar (solo se usa si nunca hubo copia)
//   cierres  cuántas veces has cerrado el aviso desde la última copia
//   hasta    el aviso no vuelve a salir antes de este día
const Aviso = (() => {
  const DIAS_PRIMER_AVISO = 30;      // sin copia durante tanto tiempo -> primer aviso
  const DIAS_PRIMER_CIERRE = 3;      // tras la 1.ª X
  const DIAS_SIGUIENTES = 90;        // tras la 2.ª X y las siguientes: «3 meses» = 90 días (más fácil de explicar y de probar)

  const VACIO = Object.freeze({ desde: null, cierres: 0, hasta: null });
  const aNum = f => { const [a, m, d] = f.split('-').map(Number); return Date.UTC(a, m - 1, d) / 86400000; };
  const aFecha = n => new Date(n * 86400000).toISOString().slice(0, 10);
  // Una fecha es válida si tiene forma AAAA-MM-DD Y existe de verdad. Se comprueba convirtiéndola a número y de vuelta:
  // «2026-02-30» no sobrevive (el 30 de febrero se convierte en el 2 de marzo), así que se descarta.
  const esFecha = f => typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f) && aFecha(aNum(f)) === f;

  // Convierte lo que haya guardado (puede venir vacío, roto o manipulado) en un objeto seguro.
  function limpiar(x) {
    const a = x && typeof x === 'object' && !Array.isArray(x) ? x : {};
    return {
      desde: esFecha(a.desde) ? a.desde : null,
      cierres: Number.isInteger(a.cierres) && a.cierres >= 0 ? Math.min(a.cierres, 1000) : 0,
      hasta: esFecha(a.hasta) ? a.hasta : null
    };
  }

  // La fecha de la última copia, o null. (Puede venir con hora, tipo ISO: solo vale el día.)
  const fechaCopia = u => { const f = typeof u === 'string' ? u.slice(0, 10) : null; return esFecha(f) ? f : null; };

  // El día desde el que se cuentan los 30: la última copia si existe; si no, «desde». null = todavía no hay nada que contar.
  const referencia = (ultimaCopia, av) => fechaCopia(ultimaCopia) || av.desde;

  // Si hace falta apuntar «desde» (nunca hubo copia, hay datos y aún no se había apuntado), devuelve el objeto nuevo
  // para guardar. Si no hace falta hacer nada, devuelve null. ui.js lo llama al cargar los datos.
  function iniciar(ultimaCopia, avisoGuardado, hoy, hayDatos) {
    const av = limpiar(avisoGuardado);
    if (!hayDatos || !esFecha(hoy) || fechaCopia(ultimaCopia) || av.desde) return null;
    return { ...av, desde: hoy };
  }

  // ¿Se enseña el aviso hoy?   Devuelve { mostrar, nunca, dias, ... }
  //   nunca  true = jamás se ha hecho una copia (cambia el texto: «Aún no has hecho ninguna copia…»)
  //   dias   días transcurridos desde la referencia (para el texto «Hace 40 días…»)
  //   proxima  qué pasará si cierras ahora: 3 (días) la primera vez, 90 las siguientes (para decirlo en el botón)
  function estado(ultimaCopia, avisoGuardado, hoy, hayDatos) {
    const av = limpiar(avisoGuardado), no = { mostrar: false, nunca: false, dias: 0, proxima: proximoSilencio(av) };
    if (!hayDatos || !esFecha(hoy)) return no;                       // sin datos no hay nada que perder
    const ref = referencia(ultimaCopia, av);
    if (!ref) return no;                                            // todavía no se ha empezado a contar
    const dias = aNum(hoy) - aNum(ref);
    const nunca = !fechaCopia(ultimaCopia);
    if (dias < DIAS_PRIMER_AVISO) return { ...no, nunca, dias };
    // ¿Sigue silenciado? Un silencio válido acaba como mucho a 90 días vista. Si «hasta» queda más lejos de eso, es que el
    // reloj del iPhone se atrasó (o el ajuste está manipulado): se ignora, para no dejar el aviso mudo para siempre.
    const falta = av.hasta ? aNum(av.hasta) - aNum(hoy) : 0;
    if (falta > 0 && falta <= DIAS_SIGUIENTES) return { ...no, nunca, dias };
    return { mostrar: true, nunca, dias, proxima: proximoSilencio(av) };
  }

  const proximoSilencio = av => (av.cierres === 0 ? DIAS_PRIMER_CIERRE : DIAS_SIGUIENTES);

  // La usuaria pulsa la X: devuelve el objeto nuevo para guardar (1.ª X: 3 días · siguientes: 90 días).
  function cerrar(avisoGuardado, hoy) {
    const av = limpiar(avisoGuardado);
    return { ...av, cierres: av.cierres + 1, hasta: aFecha(aNum(hoy) + proximoSilencio(av)) };
  }

  // Se hizo una copia: todo a cero. (La fecha de la copia la guarda quien la hace, en «ultimaCopia».)
  const reiniciar = () => ({ ...VACIO });

  return { estado, cerrar, reiniciar, iniciar, limpiar, referencia, fechaCopia, DIAS_PRIMER_AVISO, DIAS_PRIMER_CIERRE, DIAS_SIGUIENTES };
})();
if (typeof module !== 'undefined') module.exports = Aviso;   // para poder probarlo con Node
