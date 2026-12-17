// app.js: el arranque. Conecta la barra de pestañas, carga los datos y pinta.
// Las pantallas viven en hoy.js, calendario.js, analisis.js y ajustes.js; el estado compartido en ui.js.
(() => {
  // Tocar la pestaña en la que ya estás vuelve a su pantalla inicial (en Ajustes: del interior de una página al índice)
  document.querySelectorAll('.tab').forEach(b => {
    b.onclick = () => {
      const v = b.dataset.vista;
      if (E.vista === v && E.vistas[v].raiz) E.vistas[v].raiz(); else E.irA(v);
    };
  });

  // Si la app se queda abierta y cambia el día (o vuelves a ella), se recalcula todo
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !E.registro.abierta()) E.refrescar();
  });

  // V10.5: el anillo de Hoy se pinta con colores que calcula JavaScript (antes los ponía el CSS solo). Si el iPhone cambia
  // entre claro y oscuro con la app abierta (p. ej. al anochecer, con el tema en «Automático»), hay que repintar para que
  // el anillo tome los colores del tema nuevo. Cambiar el tema desde Ajustes ya repinta por su cuenta (guardarAjuste).
  if (window.matchMedia) {
    const oscuro = window.matchMedia('(prefers-color-scheme: dark)');
    const alCambiar = () => E.pintar();
    if (oscuro.addEventListener) oscuro.addEventListener('change', alCambiar); else if (oscuro.addListener) oscuro.addListener(alCambiar);   // addListener = Safari antiguo
  }

  // Service worker (modo sin conexión)
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

  E.irA('hoy');
  E.refrescar();
})();
