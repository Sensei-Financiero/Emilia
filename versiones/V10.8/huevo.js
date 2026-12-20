// huevo.js (V10.8): el regalo escondido.
//
// Si tocas 9 veces seguidas el ala que hay junto al título de cualquier página (Hoy, Calendario, Análisis, Ajustes y sus subpáginas),
// sale unos segundos una pantalla con un mensaje y la firma de Escipión Apps. A este tipo de sorpresa escondida se le llama
// «huevo de pascua» (easter egg). La app es un regalo, y este es el lazo.
//
// Cómo funciona (pocas líneas):
//   · Un solo oyente de clics en TODO el documento, que mira si lo tocado es un `.ala-cab` (el ala del título). Así vale para
//     cualquier página, incluso las que se repintan enteras cada vez, porque no hay que volver a enganchar nada.
//   · Se cuentan los toques seguidos. Si pasan más de PAUSA_MS entre dos toques, la cuenta vuelve a cero: nueve toques repartidos
//     a lo largo del día no cuentan; hay que tocar «de corrido».
//   · Al llegar a 9 se enseña #regalo (está en index.html, oculto) y se esconde solo a los MS_VISIBLE, o antes si se toca.
// No guarda nada, no lee datos y no usa la red.
(() => {
  const TOQUES = 9, PAUSA_MS = 1800, MS_VISIBLE = 6000;
  const regalo = document.getElementById('regalo');
  if (!regalo) return;
  let cuenta = 0, ultimo = 0, reloj = null;

  const cerrar = () => { clearTimeout(reloj); reloj = null; regalo.hidden = true; };
  const abrir = () => {
    regalo.hidden = false;
    clearTimeout(reloj);
    reloj = setTimeout(cerrar, MS_VISIBLE);
  };

  document.addEventListener('click', ev => {
    if (!regalo.hidden && regalo.contains(ev.target)) { cerrar(); return; }          // tocar el regalo lo cierra
    if (!ev.target.closest || !ev.target.closest('.ala-cab')) { cuenta = 0; return; }   // tocar cualquier otra cosa reinicia la cuenta
    const ahora = Date.now();
    cuenta = ahora - ultimo > PAUSA_MS ? 1 : cuenta + 1;
    ultimo = ahora;
    if (cuenta >= TOQUES) { cuenta = 0; abrir(); }
  });

  // Para las pruebas: poder ver la pantalla sin tocar nueve veces
  window.Huevo = { abrir, cerrar, TOQUES, PAUSA_MS, MS_VISIBLE };
})();
