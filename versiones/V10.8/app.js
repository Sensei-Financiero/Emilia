// app.js: el arranque. Conecta la barra de pestañas, carga los datos y pinta.
// Las pantallas viven en hoy.js, calendario.js, analisis.js y ajustes.js; el estado compartido en ui.js.
(() => {
  const { $ } = E;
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

  // V10.8: la pantalla de carga y de firma (#carga, en index.html) se ve desde el primer pintado y se quita aquí, con un fundido, cuando la app
  // ya está pintada Y han pasado al menos MIN_CARGA_MS desde que empezó a cargarse la página (para que la firma se llegue a ver: Yan quería
  // «un segundo o así»). performance.now() cuenta desde que empezó la carga, así que el tiempo que ya tardó en abrirse cuenta como visto.
  // Si algo fallara y esto no llegara a ejecutarse, el CSS de #carga la quita sola a los 8 s (red de seguridad).
  const MIN_CARGA_MS = 1400, FUNDIDO_MS = 500;
  function quitarCarga() {
    const capa = $('carga');
    if (!capa) return;
    setTimeout(() => {
      capa.classList.add('saliendo');
      setTimeout(() => capa.remove(), FUNDIDO_MS + 100);
    }, Math.max(0, MIN_CARGA_MS - performance.now()));
  }

  E.irA('hoy');
  E.refrescar().then(quitarCarga, quitarCarga);      // con error o sin él, la capa se quita: nunca puede dejar la app tapada
})();
