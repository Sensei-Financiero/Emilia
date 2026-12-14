// tema.js: se ejecuta ANTES de que se pinte la página (por eso es un archivo aparte y diminuto).
// Hace dos cosas:
//   1. Marca <html class="js"> para que el CSS sepa que JavaScript funciona (mejora progresiva:
//      sin JavaScript la guía se lee igual, solo que sin las partes animadas).
//   2. Si la persona eligió antes "claro" u "oscuro", lo aplica ya, para que no haya parpadeo.
// La única cosa que esta web guarda en tu navegador es esa elección (localStorage), y solo si pulsas el botón del tema.
(function () {
  var h = document.documentElement;
  h.classList.add('js');
  try {
    var t = localStorage.getItem('emilia-guia-tema');
    if (t === 'claro' || t === 'oscuro') h.setAttribute('data-tema', t);
  } catch (e) { /* modo privado o almacenamiento bloqueado: se usa el tema del iPhone y listo */ }
})();
