// deslizar.js (V10.8): «mantén pulsado y desliza el dedo» sobre un elemento, para explorar sus días uno a uno (como el anillo de Clue).
//
// Qué se ve: tocas el anillo de Hoy y MANTIENES el dedo quieto un poquito (unos 0,35 s); entonces el círculo del día se pega a tu dedo
// y, mientras lo mueves alrededor del anillo, el centro va diciendo «Día 23 · fase lútea…» del día que tienes debajo. Al soltar,
// todo vuelve a hoy. Si, en cambio, mueves el dedo enseguida (más de 10 px antes de que pase ese rato), es que querías hacer scroll
// con la página y NO se activa nada: la página se desplaza como siempre.
//
// Este archivo solo entiende de DEDOS; no sabe nada de ciclos. Quien lo usa (hoy.js) le dice dos cosas:
//   diaEn(dx, dy)   -> qué día hay bajo el dedo (o null), dado cuánto se aleja del centro del elemento
//   alCambiar(n)    -> «ahora estás sobre el día n» (se llama una vez por cada día distinto)
//   alAcabar()      -> «soltaste»: hay que volver a hoy
//
// Por qué «touch» y no solo «pointer»: la página tiene que poder desplazarse con normalidad si NO es una pulsación larga, pero tiene que
// QUEDARSE QUIETA cuando sí lo es. Eso solo se consigue pudiendo decir «no hagas scroll» (preventDefault) en el movimiento del dedo, y para
// que Safari lo permita el oyente tiene que declararse { passive: false }. Los eventos «pointer» no permiten cancelar el scroll.
// Con ratón (para probar en un ordenador) no hace falta esperar: pulsas y arrastras.
const Deslizar = (() => {
  const ESPERA_MS = 350;           // cuánto hay que mantener el dedo quieto para que se active
  const TOLERANCIA_PX = 10;        // cuánto puede moverse el dedo en ese rato sin que cuente como «estoy haciendo scroll»

  // ---------- la vibración al cambiar de día (lo mejor que puede hacer una web) ----------
  // · Android / Chrome: navigator.vibrate(8) da una vibración muy corta. Safari del iPhone NO tiene esa función.
  // · iPhone con iOS 17.4 o más: tocar por código un interruptor invisible <input type="checkbox" switch> hace que el iPhone dé un «tic».
  //   Es un truco, no una función oficial: Safari solo lo permite dentro de un gesto de la persona, y puede que no sirva mientras el dedo
  //   se desliza. Se intenta sin hacer ruido y, si no funciona, no pasa nada.
  function vibrar() {
    try {
      if (typeof navigator.vibrate === 'function') { navigator.vibrate(8); return; }
      const et = document.createElement('label');
      et.setAttribute('aria-hidden', 'true');
      et.style.display = 'none';
      const caja = document.createElement('input');
      caja.type = 'checkbox'; caja.setAttribute('switch', ''); caja.tabIndex = -1;
      et.appendChild(caja);
      document.head.appendChild(et);
      et.click();
      document.head.removeChild(et);
    } catch (err) { /* sin vibración: no es grave */ }
  }

  function enlazar(el, op) {
    let t = null;                                   // el toque en curso: { id, x0, y0, x, y, activo, dia, reloj }

    const centro = () => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const mirar = () => {                           // ¿qué día hay bajo el dedo? Si cambió, se avisa (y se vibra)
      const [cx, cy] = centro();
      const n = op.diaEn(t.x - cx, t.y - cy);
      if (n && n !== t.dia) { t.dia = n; vibrar(); op.alCambiar(n); }
    };
    const activar = () => {
      if (!t || t.activo || (op.activo && !op.activo())) return;
      t.activo = true;
      el.classList.add('explorando');
      mirar();
    };
    const acabar = () => {
      if (!t) return;
      clearTimeout(t.reloj);
      const eraActivo = t.activo;
      t = null;
      el.classList.remove('explorando');
      if (eraActivo) op.alAcabar();
    };

    // ---------- dedo (iPhone, iPad, Android) ----------
    const dedo = (e, id) => [...e.touches].find(x => x.identifier === id);
    el.addEventListener('touchstart', e => {
      acabar();
      if (e.touches.length !== 1 || (op.activo && !op.activo())) return;       // dos dedos (pellizco) o anillo sin datos: nada
      const d = e.touches[0];
      t = { id: d.identifier, x0: d.clientX, y0: d.clientY, x: d.clientX, y: d.clientY, activo: false, dia: null };
      t.reloj = setTimeout(activar, ESPERA_MS);
    }, { passive: true });
    el.addEventListener('touchmove', e => {
      if (!t) return;
      const d = dedo(e, t.id);
      if (!d) return;
      t.x = d.clientX; t.y = d.clientY;
      if (!t.activo) {
        // Se movió antes de que pasara la espera: era un scroll (o un arrastre cualquiera). No se activa y se deja a la página en paz.
        if (Math.hypot(t.x - t.x0, t.y - t.y0) > TOLERANCIA_PX) { clearTimeout(t.reloj); t = null; }
        return;
      }
      e.preventDefault();                           // activo: el dedo manda, la página no se desplaza
      mirar();
    }, { passive: false });
    el.addEventListener('touchend', e => { if (t && t.activo) e.preventDefault(); acabar(); });   // preventDefault evita el «clic» fantasma al soltar
    el.addEventListener('touchcancel', acabar);

    // ---------- ratón (solo para probar en un ordenador: no hay que esperar) ----------
    el.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || (op.activo && !op.activo())) return;
      acabar();
      t = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, activo: false, dia: null };
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* no pasa nada */ }
      activar();
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || !t || !t.activo) return;
      t.x = e.clientX; t.y = e.clientY; mirar();
    });
    ['pointerup', 'pointercancel'].forEach(n => el.addEventListener(n, e => { if (e.pointerType === 'mouse') acabar(); }));

    // Mantener pulsado puede abrir el menú del sistema: mientras se explora, no
    el.addEventListener('contextmenu', e => { if (t && t.activo) e.preventDefault(); });
  }

  return { enlazar, vibrar, ESPERA_MS, TOLERANCIA_PX };
})();
