// aspecto.js (V10.5): «Aspecto de Hoy» dentro de Ajustes › Personalizar. Aquí eliges cómo se dibuja el anillo de Hoy y qué círculo
// marca el día actual, como un CONSTRUCTOR: arriba hay UNA vista previa en vivo (con datos de EJEMPLO, nunca los tuyos) y, al tocar
// una opción, la vista previa cambia y la elección queda guardada (y se nota en Hoy). No se muestran todas las versiones a la vez.
//
// Todo se guarda en dos ajustes sueltos (viajan dentro de la copia de seguridad, también cifrada, así que restaurar la deja igual):
//   estiloAnillo   'hoy' | 'web' | 'b1' (por defecto) | 'b2'            cómo se dibuja el anillo (V10.8: se quitó el 'b3', Plumas)
//   marcaHoy       1 … 9 (por defecto 7)                                  qué círculo marca el día actual
// El dibujo en sí no está aquí: lo hace anillo.js; este archivo solo pinta los botones y la vista previa y guarda lo que tocas.
//
// Se usa desde personalizar.js: Aspecto.html() da el trozo de página, Aspecto.click(e) atiende los toques (devuelve una promesa si
// era suyo, o null si no), Aspecto.resumen() da el texto corto de la fila.
const Aspecto = (() => {
  const { esc } = E;
  let dia = 'd2';                                    // día de ejemplo de la vista previa (solo en memoria: no se guarda)
  const DIAS = [['d2', 'Día 2'], ['d12', 'Día 12'], ['d15', 'Día 15'], ['retraso', 'Retraso']];

  const estilo = () => Anillo.estiloValido(E.ajustes.estiloAnillo);
  const marca = () => Anillo.marcadorValido(E.ajustes.marcaHoy);

  // La vista previa: el MISMO dibujo que Hoy (anillo.js) pero con un ciclo inventado de 28 días
  function vistaPrevia() {
    const ej = Anillo.ejemplo(dia);
    const svg = Anillo.svg(ej.geo, { estilo: estilo(), marcador: marca() }, E.paletaAnillo(), { aria: `Vista previa con datos de ejemplo. ${ej.geo.aria}` });
    const segmentos = DIAS.map(([k, t]) => `<button data-pv-dia="${k}" aria-pressed="${dia === k}">${t}</button>`).join('');
    return `<div class="pv-caja">
      <div class="pv-anillo">${svg}<div class="anillo-centro" aria-hidden="true"><div class="anillo-titulo">${esc(ej.titulo)}</div></div></div>
      <div class="seg cuatro" role="group" aria-label="Día de ejemplo de la vista previa">${segmentos}</div>
      <p class="peq pv-nota">Vista previa con datos de ejemplo: no usa tus datos.</p></div>`;
  }

  function html() {
    const e = estilo(), m = marca(), pal = E.paletaAnillo();
    const anillos = Anillo.ESTILOS.map(k => `<button class="opc" role="radio" aria-checked="${e === k}" data-estilo="${k}">
        <span class="rb" aria-hidden="true"></span><span class="tx"><span class="nm">${esc(Anillo.NOMBRE_ESTILO[k])}${k === Anillo.ESTILO_DEFECTO ? ' <small class="rec">recomendada</small>' : ''}</span><small>${esc(Anillo.AYUDA_ESTILO[k])}</small></span></button>`).join('');
    const marcas = Anillo.MARCADORES.map(k => `<button class="tile" role="radio" aria-checked="${m === k}" data-marca-hoy="${k}" aria-label="${esc(Anillo.NOMBRE_MARCADOR[k])}">
        ${Anillo.marcadorMini(k, pal)}<span>${esc(Anillo.NOMBRE_MARCADOR[k])}</span></button>`).join('');
    return `${vistaPrevia()}
      <h2 class="sec">Anillo</h2>
      <p class="peq">Cómo se dibuja la regla y la ovulación en el anillo de Hoy. El calendario no cambia.</p>
      <div class="opc-lista" role="radiogroup" aria-label="Estilo del anillo">${anillos}</div>
      <h2 class="sec">Círculo del día actual</h2>
      <p class="peq">El círculo que marca dónde estás hoy sobre el anillo.</p>
      <div class="opc-rejilla" role="radiogroup" aria-label="Círculo del día actual">${marcas}</div>
      <button class="btn" data-acc="reset-aspecto" style="width:100%">Volver a lo recomendado</button>`;
  }

  // Devuelve el foco al botón que se tocó (la página se repinta entera al guardar) para quien usa teclado o VoiceOver
  const enfocar = sel => { const b = document.querySelector('#v-ajustes ' + sel); if (b) b.focus(); };

  function click(e) {
    const t = e.target;
    let b;
    if ((b = t.closest('button[data-estilo]'))) {          // «button»: el dibujo de la vista previa también lleva data-estilo y no debe contar como botón
      const v = b.dataset.estilo;
      return E.guardarAjuste('estiloAnillo', Anillo.estiloValido(v)).then(() => enfocar(`button[data-estilo="${v}"]`));
    }
    if ((b = t.closest('[data-marca-hoy]'))) {
      const v = Number(b.dataset.marcaHoy);
      return E.guardarAjuste('marcaHoy', Anillo.marcadorValido(v)).then(() => enfocar(`[data-marca-hoy="${v}"]`));
    }
    if ((b = t.closest('[data-pv-dia]'))) {            // cambiar el día de ejemplo no guarda nada: solo repinta la página
      dia = DIAS.some(([k]) => k === b.dataset.pvDia) ? b.dataset.pvDia : 'd2';
      E.ajustesRepintar();
      enfocar(`[data-pv-dia="${dia}"]`);
      return Promise.resolve();
    }
    if (t.closest('[data-acc="reset-aspecto"]')) {
      return E.guardarAjuste('estiloAnillo', Anillo.ESTILO_DEFECTO)
        .then(() => E.guardarAjuste('marcaHoy', Anillo.MARCADOR_DEFECTO))
        .then(() => enfocar('[data-acc="reset-aspecto"]'));
    }
    return null;
  }

  // Texto corto para la fila: «Cápsula fantasma · Perla rosa y violeta»
  const resumen = () => `${Anillo.NOMBRE_ESTILO[estilo()]} · ${Anillo.NOMBRE_MARCADOR[marca()]}`;

  return { html, click, resumen };
})();
