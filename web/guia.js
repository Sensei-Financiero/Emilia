// guia.js · lo que hace "con vida" la guía. Sin librerías. No hace ninguna petición de red (el candado CSP de index.html lo impediría).
//   1. Botón de tema (automático / claro / oscuro)
//   2. Detectar si estás en iPhone/iPad/ordenador y en Safari u otro navegador (solo para mostrar el mensaje adecuado)
//   3. El instalador de 5 pasos: texto + iPhone dibujado que cambia de pantalla
//   4. Copiar el enlace y compartir la guía
//   5. Animaciones suaves al hacer scroll y un leve movimiento 3D del iPhone de la portada
// Si algo de esto fallara, la guía se sigue leyendo entera: es solo mejora progresiva.
(function () {
  'use strict';
  var h = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reducir = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. TEMA ---------- */
  var CLAVE = 'emilia-guia-tema';
  var btnTema = $('#btn-tema');
  var NOMBRES = { auto: 'automático (el de tu dispositivo)', claro: 'claro', oscuro: 'oscuro' };
  function temaActual() { var t = h.getAttribute('data-tema'); return t === 'claro' || t === 'oscuro' ? t : 'auto'; }
  function pintarBotonTema() {
    if (!btnTema) return;
    var t = temaActual(), sig = t === 'auto' ? 'claro' : t === 'claro' ? 'oscuro' : 'automático';
    btnTema.setAttribute('aria-label', 'Tema de color: ' + NOMBRES[t] + '. Toca para cambiar a ' + sig);
  }
  if (btnTema) {
    btnTema.addEventListener('click', function () {
      var t = temaActual(), nuevo = t === 'auto' ? 'claro' : t === 'claro' ? 'oscuro' : 'auto';
      if (nuevo === 'auto') h.removeAttribute('data-tema'); else h.setAttribute('data-tema', nuevo);
      try { if (nuevo === 'auto') localStorage.removeItem(CLAVE); else localStorage.setItem(CLAVE, nuevo); } catch (e) { /* sin almacenamiento: no pasa nada */ }
      pintarBotonTema();
    });
    pintarBotonTema();
  }

  /* ---------- 2. DISPOSITIVO ---------- */
  var ua = navigator.userAgent || '';
  var esIPhone = /iPhone|iPod/.test(ua);
  var esIPad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  h.setAttribute('data-dispositivo', esIPhone ? 'iphone' : esIPad ? 'ipad' : 'otro');
  if (esIPhone || esIPad) {
    var otroNav = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo|FBAN|FBAV|Instagram|Line\/|MicroMessenger|Snapchat/.test(ua);
    h.setAttribute('data-navegador', otroNav ? 'otro-ios' : 'safari');
  }

  /* ---------- 3. INSTALADOR ---------- */
  var inst = $('#instalador');
  if (inst) {
    var pasos = $$('.paso', inst), total = pasos.length, actual = 0;
    var pasosEl = $('#pasos'), riel = $('#riel'), ant = $('#ant'), sig = $('#sig'), anuncio = $('#anuncio');
    var pantalla = $('#pantalla-pasos'), pants = $$('.pant', pantalla);
    inst.setAttribute('data-ios', '26');

    // Los botones numerados del riel
    var botonesRiel = pasos.map(function (p, i) {
      var li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.textContent = String(i + 1);
      b.setAttribute('aria-label', 'Paso ' + (i + 1) + ': ' + p.getAttribute('data-titulo'));
      b.addEventListener('click', function () { ir(i, true); });
      li.appendChild(b); riel.appendChild(li); return b;
    });

    // La altura de la lista de pasos se ajusta al paso visible (sin huecos y con animación suave).
    function ajustarAlto() { pasosEl.style.height = pasos[actual].offsetHeight + 'px'; }
    if ('ResizeObserver' in window) {
      var ro = new ResizeObserver(function (es) { es.forEach(function (e) { if (e.target === pasos[actual]) ajustarAlto(); }); });
      pasos.forEach(function (p) { ro.observe(p); });
    }
    window.addEventListener('resize', ajustarAlto);

    function pantallaPara(i) { return i === 1 ? (inst.getAttribute('data-ios') === '26' ? '2a' : '2b') : String(i + 1); }

    function ir(i, anunciar) {
      actual = Math.max(0, Math.min(total - 1, i));
      pasos.forEach(function (p, k) {
        var on = k === actual;
        p.classList.toggle('activo', on);
        if (on) { p.removeAttribute('aria-hidden'); p.removeAttribute('inert'); } else { p.setAttribute('aria-hidden', 'true'); p.setAttribute('inert', ''); }
      });
      botonesRiel.forEach(function (b, k) {
        if (k === actual) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
        b.classList.toggle('hecho', k < actual);
      });
      var quiero = pantallaPara(actual);
      pants.forEach(function (p) { p.classList.toggle('activa', p.getAttribute('data-pant') === quiero); });
      pantalla.classList.toggle('en-inicio', actual === total - 1);
      ajustarAlto();
      ant.disabled = actual === 0;
      sig.firstChild.nodeValue = actual === total - 1 ? '¿Y ahora qué? ' : 'Siguiente ';
      if (anunciar) anuncio.textContent = 'Paso ' + (actual + 1) + ' de ' + total + ': ' + pasos[actual].getAttribute('data-titulo');
    }
    ant.addEventListener('click', function () { ir(actual - 1, true); });
    sig.addEventListener('click', function () {
      if (actual < total - 1) ir(actual + 1, true);
      else { var d = document.getElementById('despues'); if (d) d.scrollIntoView({ behavior: reducir ? 'auto' : 'smooth' }); }
    });
    inst.addEventListener('keydown', function (e) {
      if (e.target.tagName !== 'BUTTON' || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); ir(actual + 1, true); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); ir(actual - 1, true); }
    });

    // Selector iOS 26 / iOS 18
    $$('.seg button', inst).forEach(function (b) {
      b.addEventListener('click', function () {
        inst.setAttribute('data-ios', b.getAttribute('data-ios'));
        $$('.seg button', inst).forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
        ir(actual, false);
      });
    });
    ir(0, false);
  }

  /* ---------- 4. COPIAR Y COMPARTIR ---------- */
  function copiarAntiguo(texto) {
    var t = document.createElement('textarea');
    t.value = texto; t.setAttribute('readonly', ''); t.className = 'solo-lector';
    document.body.appendChild(t); t.select(); t.setSelectionRange(0, texto.length);
    var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(t); return ok;
  }
  $$('[data-copiar]').forEach(function (b) {
    b.addEventListener('click', function () {
      var url = b.getAttribute('data-copiar'), estado = $('[data-estado-copia]');
      var fin = function (ok) { if (estado) estado.textContent = ok ? 'Enlace copiado. Pégalo en Safari.' : 'No se ha podido copiar. Mantén pulsado el botón «Abrir Emilia» y elige «Copiar enlace».'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { fin(true); }, function () { fin(copiarAntiguo(url)); });
      else fin(copiarAntiguo(url));
    });
  });
  var btnCompartir = $('#btn-compartir');
  if (btnCompartir && navigator.share && /^https?:$/.test(location.protocol)) {
    btnCompartir.hidden = false;
    btnCompartir.addEventListener('click', function () {
      navigator.share({ title: document.title, text: 'Guía para instalar Emilia en el iPhone', url: location.href }).catch(function () { /* cancelado */ });
    });
  }

  /* ---------- 5. ANIMACIONES ---------- */
  if ('IntersectionObserver' in window && !reducir) {
    h.classList.add('rev-ok');
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visto'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    $$('.revela').forEach(function (el) {
      var pos = Array.prototype.indexOf.call(el.parentElement.children, el);
      el.style.setProperty('--retraso', (Math.min(pos, 5) * 0.08).toFixed(2) + 's');
      io.observe(el);
    });
  }
  var vis = $('#visual-portada'), mov = $('#movil-portada');
  if (vis && mov && !reducir && window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    vis.addEventListener('pointermove', function (e) {
      var r = vis.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      mov.style.transform = 'rotateY(' + (x * 12).toFixed(2) + 'deg) rotateX(' + (-y * 9).toFixed(2) + 'deg)';
    });
    vis.addEventListener('pointerleave', function () { mov.style.transform = ''; });
  }
})();
