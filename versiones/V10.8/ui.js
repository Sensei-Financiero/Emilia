// ui.js: estado compartido y utilidades. Todas las pantallas leen de E y se repintan con E.refrescar().
// Flujo de datos (igual que en la v4, ahora con varias pantallas):
//   base de datos --E.cargar()--> E.dias / E.ajustes --E.calcular()--> E.pred / E.hist / E.emb --> cada pantalla pinta
// Ninguna pantalla guarda datos "por su cuenta": escribe en BD y llama a E.refrescar().
const E = (() => {
  const U = Prediccion.util;
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const MES_CORTO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const FALLO = 'No se pudo acceder al almacenamiento del iPhone. Cierra la app del todo y vuelve a abrirla.';
  // Ajustes por defecto (lo que no esté guardado usa estos valores)
  const DEFECTO = {
    fertil: true,            // mostrar ventana fértil y ovulación
    embVisible: true,        // mostrar la opción de modo embarazo
    periVisible: true,       // mostrar la opción de modo perimenopausia
    cicloManual: null,       // duración fija del ciclo (null = automática)
    reglaManual: null,       // duración fija de la regla (null = automática)
    lutea: 14,               // días entre ovulación y regla
    embarazo: null,          // { fur: 'AAAA-MM-DD' } mientras dura el modo embarazo
    embarazos: [],           // historial de embarazos terminados
    perimenopausia: false,
    ultimaCopia: null,       // fecha de la última copia de seguridad
    avisoCopia: null,        // V10: contador LOCAL del aviso de copia { desde, cierres, hasta } (ver aviso.js). No viaja en las copias.
    sinFrases: false,        // V10: quitar las frases orientativas de Hoy y Calendario (Ajustes › Personalizar)
    estiloAnillo: 'b1',      // V10.5: cómo se dibuja el anillo de Hoy: 'hoy' | 'web' | 'b1' | 'b2' (anillo.js; el 'b3' Plumas se quitó en la V10.8). VIAJA en la copia.
    marcaHoy: 7,             // V10.5: qué círculo marca el día actual en el anillo, del 1 al 9 (anillo.js). VIAJA en la copia.
    formatoPers: 'sub',      // V10.5: cómo se compacta Personalizar: 'sub' (subpáginas) | 'acordeon'. V10.8: Yan eligió las subpáginas; los desplegables siguen en el código pero ocultos (personalizar.js). NO viaja en la copia.
    tema: 'auto',            // 'auto' (el del iPhone), 'claro' u 'oscuro'
    personal: {},            // qué categorías/opciones del registro se ven, en qué orden y cuáles abren desplegadas (ver campos.js)
    huecosOk: [],            // huecos entre reglas que la usuaria ya revisó (fecha de inicio del ciclo): no se vuelven a preguntar
    recordatorios: { regla: true, ovulacion: true, hora: '09:00', titulos: 'neutro' }   // avisos del archivo de calendario (.ics)
  };

  // vistas: las 4 pestañas.  paginas: las "ventanas" dentro de Ajustes (cada archivo registra la suya).
  const e = { MESES, MES_CORTO, DEFECTO, FALLO, dias: {}, ajustes: { ...DEFECTO }, pred: null, hist: null, emb: null, vista: 'hoy', vistas: {}, paginas: {} };
  const pad = n => String(n).padStart(2, '0');

  e.$ = id => document.getElementById(id);
  e.esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Las fechas son texto "AAAA-MM-DD", sin hora ni zona horaria (así no se desplazan nunca). El mes va de 0 a 11.
  e.clave = (a, m, d) => `${a}-${pad(m + 1)}-${pad(d)}`;
  e.hoy = () => { const h = new Date(); return e.clave(h.getFullYear(), h.getMonth(), h.getDate()); };
  e.suma = (f, n) => U.aFecha(U.aNum(f) + n);
  e.dif = (f1, f2) => U.aNum(f2) - U.aNum(f1);
  e.partes = f => f.split('-').map(Number);
  e.corta = f => { const [, m, d] = e.partes(f); return `${d} ${MES_CORTO[m - 1]}`; };
  e.rango = (f1, f2) => {
    const [, m1, d1] = e.partes(f1), [, m2, d2] = e.partes(f2);
    return m1 === m2 ? `${d1}–${d2} ${MES_CORTO[m1 - 1]}` : `${e.corta(f1)} – ${e.corta(f2)}`;
  };
  // "entre el 2 y el 6 dic": un rango de fechas escrito en lenguaje normal (las predicciones son rangos, no un día exacto)
  e.entre = (f1, f2) => {
    const [, m1, d1] = e.partes(f1), [, m2, d2] = e.partes(f2);
    return m1 === m2 ? `entre el ${d1} y el ${d2} ${MES_CORTO[m1 - 1]}` : `entre el ${e.corta(f1)} y el ${e.corta(f2)}`;
  };
  e.nDias = n => `${n} ${n === 1 ? 'día' : 'días'}`;
  e.num = (x, dec = 1) => (Math.round(x * 10 ** dec) / 10 ** dec).toString().replace('.', ',');
  e.diaLargo = f => {
    const [a, m, d] = e.partes(f);
    const t = new Date(a, m - 1, d).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
    return t[0].toUpperCase() + t.slice(1);
  };
  // Tema: 'auto' no pone nada (manda el iPhone); 'claro'/'oscuro' fuerzan los colores con <html data-tema="...">.
  // Además se copia en localStorage para que el script de index.html lo aplique ANTES de pintar y no haya parpadeo.
  e.aplicarTema = tema => {
    const t = tema === 'claro' || tema === 'oscuro' ? tema : 'auto';
    if (t === 'auto') document.documentElement.removeAttribute('data-tema'); else document.documentElement.dataset.tema = t;
    try { localStorage.setItem('emilia-tema', t); } catch (err) { /* sin almacenamiento: solo se pierde el anti-parpadeo */ }
  };
  // V10.8: el título de cada página lleva a su derecha el ala de Emilia (del color del título). Tocarla 9 veces abre el regalo (huevo.js).
  // Es solo adorno: aria-hidden hace que VoiceOver no la lea, y por eso el título sigue diciendo solo «Calendario», «Ajustes»…
  e.ala = () => '<svg class="ala-cab" aria-hidden="true" focusable="false"><use href="#i-ala"/></svg>';
  e.titulo = texto => `<h1>${e.esc(texto)}${e.ala()}</h1>`;
  e.avisar = texto => { const el = e.$('aviso'); el.textContent = texto; el.hidden = !texto; };

  // ---------- leer todo de la base de datos ----------
  e.cargar = async () => {
    let todos = [], aj = {};
    try { todos = await BD.listarTodos(); aj = await BD.todosAjustes(); e.avisar(''); } catch (err) { e.avisar(FALLO); }
    const migrar = [];
    e.dias = {};
    todos.forEach(r => {
      const n = Campos.normalizarDia(r);          // datos de versiones anteriores -> formato actual
      e.dias[r.fecha] = n.reg;
      if (n.cambio) migrar.push(n.reg);
    });
    e.ajustes = { ...DEFECTO, ...aj };
    e.aplicarTema(e.ajustes.tema);
    // V10: si nunca hubo copia y ya hay datos, apunta HOY como el día en que empieza a contar el aviso de copia (aviso.js)
    const aviso = Aviso.iniciar(e.ajustes.ultimaCopia, e.ajustes.avisoCopia, e.hoy(), Object.keys(e.dias).length > 0);
    if (aviso) { try { await BD.setAjuste('avisoCopia', aviso); e.ajustes.avisoCopia = aviso; } catch (err) { /* se reintentará en la próxima carga */ } }
    if (migrar.length) { try { await BD.guardarVarios(migrar); } catch (err) { /* se reintentará en la próxima carga */ } }
    e.calcular();
  };

  // ---------- calcular predicciones con lo que hay en memoria ----------
  let precisionCache = null;
  // La prueba de precisión es la parte más "pesada" (recalcula el pasado): se hace una vez por cambio de datos y solo si alguien la pide
  e.precision = () => precisionCache || (precisionCache = Prediccion.precision(Object.values(e.dias), e.hoy(), e.opc));
  e.calcular = () => {
    const aj = e.ajustes, hoy = e.hoy(), lista = Object.values(e.dias);
    const opc = { ciclo: aj.cicloManual || undefined, regla: aj.reglaManual || undefined, lutea: aj.lutea || 14, perimenopausia: !!aj.perimenopausia, huecosOk: aj.huecosOk || [] };
    e.opc = opc;
    precisionCache = null;
    e.hist = Prediccion.historial(lista, hoy, opc);
    e.emb = aj.embarazo ? Prediccion.embarazo(aj.embarazo.fur, hoy) : null;
    if (e.emb) {
      e.pred = { estado: 'embarazo', nCiclos: 0, marcas: {} };      // durante el embarazo no se predice la regla
    } else {
      const p = Prediccion.calcular(lista, hoy, opc);
      if (!aj.fertil && p.marcas) Object.keys(p.marcas).forEach(f => { if (p.marcas[f] !== 'prevista') delete p.marcas[f]; });
      e.pred = p;
    }
    // V10: la ovulación como «nube» de días (ovulacion.js). Se calcula una vez por cambio de datos y se consulta día a día.
    e.ovPeso = Ovulacion.mapa(e.pred, { hoy, fertil: !!aj.fertil });
  };

  // Todo lo que hay que saber de un día para dibujarlo (lo usan el calendario en sus 3 tamaños y la tira semanal)
  e.estadoDia = f => {
    const r = e.dias[f], regla = !!(r && r.regla);
    const m = e.pred && e.pred.marcas && e.pred.marcas[f], det = e.pred && e.pred.detalle && e.pred.detalle[f];
    return {
      fecha: f, hoy: f === e.hoy(), regla, anotado: !!(r && Object.keys(r).some(k => k !== 'fecha' && k !== 'regla')),
      marca: m && !regla ? m : null,                        // predicción: fértil, ovulación o regla prevista (nunca sobre una regla anotada)
      // V10: peso (0..1) de este día en la nube de la ovulación. Solo en los días que NO son el centro (ese ya es 'ovulacion'),
      // y nunca sobre una regla anotada ni prevista.
      ov: (() => { const o = e.ovPeso && e.ovPeso[f]; return o && !o.centro && !regla && m !== 'prevista' && m !== 'ovulacion' ? o.w : 0; })(),
      k: det ? det.k : 0, ini: det && det.ini, fin: det && det.fin, nivel: det && det.nivel,
      iconos: r ? Campos.iconosDia(r) : []
    };
  };
  // Tamaño del "hueco" de un extremo de la regla prevista: más margen de error = más hueco (de 0,22 a 0,62 de la celda)
  e.hueco = m => Math.min(0.62, 0.14 + 0.08 * m);
  // Cuanto más lejos está la predicción, más tenue (1 = el próximo ciclo; mínimo 0,55)
  e.lejos = k => Math.max(0.55, 1 - 0.09 * (k - 1));
  e.estiloPrevista = st => {
    // V10: un día de la nube de ovulación puede no tener marca (queda fuera de la ventana fértil): también lleva su estilo
    const ovK = st.ov ? (e.ovPeso[st.fecha] || {}).k : 0;
    if ((!st.marca || !st.k) && !st.ov) return '';
    const v = [];
    if (st.ov) v.push(`--w:${st.ov.toFixed(2)}`);
    const k = st.k || ovK;
    if (k > 1) v.push(`--lejos:${e.lejos(k).toFixed(2)}`);
    if (st.marca === 'prevista' && st.ini) v.push(`--h-ini:${e.hueco(st.ini).toFixed(2)}`);
    if (st.marca === 'prevista' && st.fin) v.push(`--h-fin:${e.hueco(st.fin).toFixed(2)}`);
    return v.length ? ` style="${v.join(';')}"` : '';
  };

  // Clases CSS e iconos de un día (los usan el calendario y la tira semanal)
  e.botonDia = (f, texto, extraClases = '', base = 'dia') => {
    const st = e.estadoDia(f), r = e.dias[f], c = [base];
    if (st.hoy) c.push('hoy');
    if (st.regla) c.push('regla');
    if (st.anotado) c.push('anotado');
    if (st.marca) c.push(st.marca);
    if (st.ov) c.push('ov-dif');                                  // V10: día cercano a la ovulación estimada (difuminado según su peso)
    if (st.marca === 'prevista' && st.ini) c.push('ext-ini');
    if (st.marca === 'prevista' && st.fin) c.push('ext-fin');
    const [, mes, d] = e.partes(f);
    const pred = st.marca === 'prevista' ? ', regla prevista' : st.marca === 'fertil' ? ', día fértil estimado' : st.marca === 'ovulacion' ? ', ovulación estimada' : '';
    const posible = st.ov ? ', ovulación posible' : '';             // V10: un día de la nube de ovulación (también si ya es «fértil»)
    const etiqueta = `${d} de ${MESES[mes - 1]}${r ? ', con datos' : ''}${st.iconos.length ? ', ' + st.iconos.map(i => Campos.ETIQUETA[i]).join(', ') : ''}${pred}${posible}`;
    return `<button class="${c.join(' ')} ${extraClases}" data-fecha="${f}" aria-label="${etiqueta}"${e.estiloPrevista(st)}><span class="n">${d}</span>` +
      (st.iconos.length ? `<span class="ics">${st.iconos.map(i => Campos.icono(i)).join('')}</span>` : '') + '</button>';
  };

  // ---------- repintar ----------
  e.pintar = () => { Object.values(e.vistas).forEach(v => v.pintar()); };
  let turno = 0;
  e.refrescar = async () => {
    const mio = ++turno;
    await e.cargar();
    if (mio !== turno) return;                         // llegó una carga más reciente: esta se descarta
    e.pintar();
  };
  e.guardarAjuste = async (clave, valor) => {
    try { await BD.setAjuste(clave, valor); } catch (err) { e.avisar(FALLO); return; }
    e.ajustes[clave] = valor;
    if (clave === 'tema') e.aplicarTema(valor);
    e.calcular();
    e.pintar();
  };
  // V10: se acaba de hacer una copia de seguridad. Apunta la fecha y REINICIA el contador del aviso de copia (aviso.js):
  // vuelve a empezar la cuenta de 30 días y la próxima X volverá a valer 3 días. Lo llama copia.js tras cada exportación.
  e.copiaHecha = async () => {
    await e.guardarAjuste('avisoCopia', Aviso.reiniciar());
    await e.guardarAjuste('ultimaCopia', e.hoy());
  };

  // ---------- navegación entre pantallas ----------
  e.irA = vista => {
    e.vista = vista;
    document.querySelectorAll('.vista').forEach(s => { s.hidden = s.id !== 'v-' + vista; });
    document.querySelectorAll('.tab').forEach(b => {
      if (b.dataset.vista === vista) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
  };
  return e;
})();
