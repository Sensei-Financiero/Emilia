# Emilia V10 · Cómo funciona por debajo

> Documento para aprender, escrito para alguien que está empezando. No hace falta saber programar para seguirlo:
> cada idea se explica con un ejemplo. Si algo no se entiende, es culpa de este documento, no tuya.
>
> La V10 hace lo que Yan aprobó el 12 de diciembre:
> 1. **Colorear la tarjeta de fase** de *Hoy* con la paleta de la app, con los extremos difuminados.
> 2. **Difuminar la ovulación** (calendario, año y anillo): cuanto menos probable es un día, más borroso.
> 3. Un **botón en Análisis** que lleva al historial de reglas (Ajustes › Cómo se calcula).
> 4. Un **aviso de copia de seguridad** que insiste poco: 30 días, X = 3 días, X siguientes = 3 meses.
> 5. **Retraso sin alarma**: con la regla retrasada no se enseña ningún «N días de retraso».
> 6. **Ajustes › Personalizar**: ahora con una opción «Quitar frases orientativas» antes de «Personalizar registro».

---

## 0. Antes de nada: cómo está organizada la V10

### 0.1 Las carpetas
```
versiones/V9/   la versión anterior. INTOCABLE (no se ha modificado ni un byte).
versiones/V10/  la versión nueva: una copia de la V9 + los cambios de este documento.
VERSION_ACTIVA  un archivo con una palabra. En esta rama pone V10.
pruebas/        las pruebas automáticas (no forman parte de la app).
herramientas/   los «guardianes» (reglas de privacidad y coherencia) y los scripts de publicación.
docs/           este documento (y el de la V9).
```

### 0.2 Dos archivos nuevos en la app
Antes de la V10 la app tenía 22 archivos `.js`. Ahora tiene 24:

| Archivo nuevo | Para qué sirve | ¿Función pura? |
|---|---|---|
| `ovulacion.js` | Calcula cuánto «pesa» cada día de la nube de ovulación (de 0 a 1). | Sí |
| `aviso.js` | Decide si hoy toca enseñar el aviso de copia y qué pasa al cerrarlo. | Sí |

Una **función pura** es una función que solo mira lo que le pasas y solo devuelve un resultado: no dibuja, no lee la base
de datos, no guarda nada. Es lo mejor que se puede hacer para poder **probarla** (con Node, en un segundo, sin abrir
navegador). Quien dibuja es otro archivo (`hoy.js`, `calendario.js`) que lee los números y los convierte en color.

Cada archivo nuevo hay que apuntarlo en **tres sitios**; si falta uno, la app se rompe sin conexión:
1. En `index.html`, con su `<script src="...">`, **antes** de quien lo use (el orden importa: el navegador los carga de arriba abajo).
2. En `sw.js`, en la lista `ARCHIVOS` (así el iPhone los guarda para funcionar sin internet).
3. En las pruebas (`browser7v8.js` comprueba que la lista de la caché y la de `index.html` coinciden: ahora son 24 scripts).

### 0.3 Los dos números de versión
- `sw.js` → `const CACHE = 'emilia-v10';`
- `ajustes.js` → `const VERSION_NUM = 10;`

Se subieron los dos. Un guardián (`herramientas/guardianes.js`) comprueba que coinciden. Si no, el iPhone seguiría usando la
caja vieja `emilia-v9` y nunca verías los cambios.

### 0.4 La V9 sigue «abierta» (y por qué)
Dentro de `versiones/V9/` hay un archivo vacío llamado `.en-curso`. Es una señal: «esta versión se puede modificar».
El plan decía que lo primero de la V10 era **sellar la V9 borrándolo**. No lo he hecho, y te explico por qué:

El guardián «ninguna versión anterior ha cambiado» mira el PR y, si en `versiones/V9/` aparece cualquier cambio
(incluido **borrar** `.en-curso`) y `.en-curso` ya no está, lo rechaza. Es decir: la regla que protege las versiones viejas
también impide el gesto de sellarlas. Para sellar la V9 hay que enseñarle al guardián que borrar `.en-curso` y nada más
es legal. Eso es cambiar una regla de seguridad del repositorio, y no me pareció que me tocara decidirlo sola. Te lo
dejé como pregunta (ver sección 11). Mientras tanto, la V9 no ha cambiado ni un byte, que es lo que importa.

---

## 1. La idea común: «cuanto menos probable, más difuminado»

La app **no sabe** qué día ovulas. Sabe un día «más probable» y un margen de error. Por ejemplo, en Hoy ves
«2 ene (±2 días)»: el día más probable es el 2, pero puede caer entre el 31 de diciembre y el 4 de enero.

Hasta la V9 la ovulación se pintaba como **un solo día** violeta oscuro, que da una sensación de precisión que no existe.
Ya había un truco parecido en la regla prevista del calendario: sus extremos se ven borrosos porque son los días menos
seguros. La V10 usa **la misma lógica** en la ovulación y en la tarjeta de fase.

### El «peso» de un día
Un peso es un número de 0 a 1: 1 = «este es el día más probable, píntalo sólido»; 0 = «aquí seguro que no, no pintes nada».
La fórmula (en `ovulacion.js`):

```js
function peso(delta, margen) {
  if (margen === 0) return delta === 0 ? 1 : 0;        // ya medida con temperatura: un solo día
  return Math.max(0, 1 - Math.abs(delta) / (margen + 1));
}
```

`delta` es la distancia en días al día más probable (−2, −1, 0, +1, +2…). La fórmula dice: «el peso baja **en línea recta**
desde 1 hasta 0, y llega a 0 justo un día más allá del margen». Ejemplos:

| Margen | −3 | −2 | −1 | **0** | +1 | +2 | +3 |
|---|---|---|---|---|---|---|---|
| ±1 día | | | 0,50 | **1** | 0,50 | | |
| ±2 días | | 0,33 | 0,67 | **1** | 0,67 | 0,33 | |
| ±3 días | 0,25 | 0,50 | 0,75 | **1** | 0,75 | 0,50 | 0,25 |

**Por qué una recta y no una campana (curva de Gauss):** porque se explica con una frase («cada día que te alejas del
centro pierde la misma parte de intensidad») y porque una campana pintaría días casi invisibles que solo ensucian.

Dos límites de seguridad:
- `RADIO_MAX = 5`: como mucho 11 días de nube. Con un margen enorme la nube sería tan larga que ya no se entendería.
- `SUELO = 0.15`: un día con peso menor que 0,15 no se pinta (sería casi invisible).

---

## 2. Ovulación difuminada (calendario, año y anillo)

### 2.1 El mapa de días
`Ovulacion.mapa(pred, { hoy, fertil })` recorre las predicciones de `E.pred` y devuelve un objeto así:

```js
{ '2026-12-15': { w: 0.67, k: 1, centro: false },
  '2026-12-16': { w: 1,    k: 1, centro: true  },   // el día más probable
  '2026-12-17': { w: 0.67, k: 1, centro: false } }
```

(`k` = qué predicción es: 1 = la próxima ovulación, 2 = la siguiente…). Reglas que aplica:
- Si «Mostrar ventana fértil» está desactivado, devuelve `{}` (no se pinta ninguna ovulación). Es la misma regla que ya existía.
- **Solo hacia delante**: los días pasados no se pintan, como ya hacía la ventana fértil (no se «predice» el pasado).
  Única excepción: el día central de la próxima ovulación, si ya hay una señal (test o temperatura).
- Si la temperatura ya **confirmó** la ovulación (`nivel === 'confirmada'`), el margen es 0: un solo día sólido. No hay nada que dudar.
- Si dos nubes se solapan, en cada día gana el peso más alto.

`ui.js` lo llama dentro de `e.calcular` (la función que recalcula todo cada vez que cambian los datos) y lo deja en `E.ovPeso`.

### 2.2 Calendario (mes, pantalla completa y año)
En `ui.js`, `estadoDia()` consulta `E.ovPeso` y, si un día tiene peso y **no** es regla, ni regla prevista, ni el día
central, añade `ov: peso`. Después `botonDia()` le pone la clase `ov-dif` y dos variables CSS (`--w` y `--lejos`).
El CSS de `index.html` hace el resto:

```css
.dia.ov-dif::before {
  content: ""; position: absolute; inset: -2px; border-radius: 50%; background: var(--fer);
  opacity: calc(var(--w, .5) * .55 * max(.75, var(--lejos, 1)));
  filter: blur(calc((1 - var(--w, .5)) * 3px));
}
```

Lectura: un círculo violeta (`--fer`) **detrás** del número del día (`::before` es un elemento decorativo que CSS
inventa). Cuanto menor es el peso (`--w`), **menos opaco** y **más borroso** (`blur`). Así el efecto es doble: se aclara y
se desenfoca hacia los extremos. En la vista de año (`.mini-g i.ov-dif`) solo hay opacidad, porque los cuadraditos son demasiado pequeños para desenfocar.

**Accesibilidad:** a cada día de la nube se le añade «, ovulación posible» al final de lo que lee VoiceOver. El color nunca es la única señal.

### 2.3 El anillo de Hoy
Antes: un punto violeta en la posición de la ovulación. Ahora, en `hoy.js`, un **arco por cada día de la nube**:

```js
Ovulacion.nube(medida ? 0 : p.proxima.ovMargen).forEach(({ delta, w }) => {
  const d = arco((ov + delta - 1) / L, (ov + delta) / L);
  if (d) dentro += `<path class="arco-ov" ... style="opacity:${(0.9 * w).toFixed(2)}"/>`;
});
```

`arco(a, b)` dibuja el trozo del círculo entre dos fracciones del ciclo (0 = día 1, 1 = el último día). Cada arco es un día;
su opacidad es `0,9 × peso`. El punto violeta de siempre se queda encima como referencia.

### 2.4 Qué deberías ver
- **Calendario:** el día más probable de ovulación con su violeta sólido de siempre; a cada lado, círculos cada vez más
  pálidos y borrosos. Con margen ±1 verás 1 día a cada lado; con ±3, tres.
- **Anillo:** un trozo violeta con el centro intenso y los extremos que se desvanecen.
- **Si hay temperatura que confirma:** un solo día sólido, sin nube.
- **Con «Mostrar ventana fértil» desactivado:** nada de violeta.

---

## 3. La tarjeta de fase, con color y extremos difuminados

### 3.1 Los colores
La tarjeta «Día 22 · fase lútea» antes era neutra, sin color propio. Ahora usa la paleta de la app, definida en `index.html`:

| Fase | Color | Cómo se obtiene |
|---|---|---|
| Menstrual | rosa (`--acc`, el de la regla) | directo |
| Folicular | rosa con algo de violeta | `color-mix(in srgb, var(--acc) 60%, var(--fer))` |
| Ovulatoria | violeta (`--fer`, el de la ovulación) | directo |
| Lútea | casi violeta con algo de rosa | `color-mix(in srgb, var(--acc) 35%, var(--fer))` |

`color-mix` es una función de CSS que **mezcla dos colores** en el porcentaje que le digas. No hace falta calcular nada
a mano ni guardar tonos intermedios: el navegador lo hace al pintar.

El **fondo** de la tarjeta no es el color puro (el texto no se leería): es `--tinte` por ciento de ese color sobre el
blanco (o el negro, en modo oscuro). `--tinte` vale **18 %** en claro y **12 %** en oscuro. ¿Por qué 12 y no 18 en oscuro?
Lo descubrió una prueba (sección 9): con 18 % en modo oscuro el texto secundario quedaba en contraste 4,44, y el mínimo
aceptable (WCAG AA) es 4,5.

**El color nunca es la única señal:** el nombre de la fase sigue escrito («fase lútea»), y antes del título hay un puntito
del color de la fase (`.f-punto`), decorativo.

### 3.2 Los extremos difuminados
Aquí hay que pensar en qué significa «extremos» en una tarjeta que no tiene un principio y un final visibles.
Mi interpretación (a confirmar contigo, sección 11): **el borde izquierdo de la tarjeta es «el principio de la fase» y el
derecho es «el final»**. Si hoy estás cerca del principio, el borde izquierdo se tiñe con el color de la fase anterior; si
estás cerca del final, el derecho se tiñe con el de la siguiente. En medio de una fase, la tarjeta es de un solo color.

`fase.js` calcula dos números nuevos entre 0 y 1: `mezclaIni` y `mezclaFin` («cuánto se mezcla el borde con la fase
vecina»), más `ant` y `sig` (cuáles son las fases vecinas). El cálculo:

1. Se saca el primer y último día de la fase actual a partir de la duración de la regla, el día de la ovulación estimada y
   el ciclo estimado (por ejemplo, la folicular va del día `duración+1` hasta `díaOv−2`).
2. Se calcula cuántos días faltan hasta cada extremo.
3. Se convierte esa distancia en peso con **la misma recta** que la ovulación, con un ancho de entre 1 y 4 días (el margen de
   error de tus ciclos: cuanto más irregulares son, más ancha es la zona de mezcla, porque más dudoso es cuándo cambia la fase).

```js
const mezcla = d => Math.round(Math.max(0, 1 - d / (ancho + 1)) * 100) / 100;
const mezclaIni = mezcla(dia - primero), mezclaFin = ultimo === null ? 0 : mezcla(ultimo - dia);
```

Ejemplo: ancho = 2 y hoy es el último día de la folicular. `mezclaFin = 1` (el borde derecho es del todo el color de la
ovulatoria). Dos días antes: `mezclaFin = 0,33`. Tres días antes: 0 (la tarjeta ya es de un solo color).

Si no se conoce el largo del ciclo (`cicloEstimado` vacío), la fase lútea no tiene «final» y `mezclaFin = 0`.

### 3.3 Cómo se pinta
`hoy.js` pone cuatro variables en la tarjeta: `--c-ini`, `--c-fin` (colores vecinos) y `--w-ini`, `--w-fin` (los pesos). El CSS:

```css
background: linear-gradient(to right,
  var(--borde-ini) 0%, var(--fondo) calc(var(--w-ini, 0) * 60%),
  var(--fondo) calc(100% - var(--w-fin, 0) * 60%), var(--borde-fin) 100%);
```

Un `linear-gradient` es un degradado: aquí va de izquierda a derecha, con cuatro «paradas». Del 0 % hasta `w-ini × 60 %`
pasa del color vecino al color de la fase; el tramo central es plano; y al final vuelve a pasar al vecino. Con peso 0 el
tramo de degradado mide 0 y la tarjeta es plana. Con peso 1 el degradado ocupa el 60 % del ancho.

### 3.4 Qué deberías ver
- Día 3: tarjeta rosa. Día 28 en un ciclo de 28: casi toda violeta, con el borde derecho tirando a rosa (viene la regla).
- Un día en medio de la folicular: un solo color, plano.
- Día de ovulación estimada: violeta con los bordes con un toque del color vecino.
- Modo oscuro: lo mismo, con tonos más sobrios y texto legible.

---

## 4. Retraso sin alarma

Decisión tuya (12 dic): no somos médicos y «2 días de retraso» puede alarmar. Cambios:

| Dónde | Antes (V9) | Ahora (V10) |
|---|---|---|
| Tarjeta de fase en Hoy | no salía | sale como siempre: «Día 32 · fase lútea» |
| Título del anillo | «Retraso de N días» | «Esperando tu próxima regla» |
| Subtítulo del anillo | contaba el retraso | «Los ciclos no siempre duran lo mismo. Si ya te ha bajado, anótalo y las predicciones se actualizan.» |
| Subtítulo en perimenopausia | (igual que arriba) | «En la perimenopausia los ciclos pueden alargarse. Si te baja, anótala.» |
| Lectura de VoiceOver del anillo | «Día N de un ciclo estimado de L días» (con retraso sonaba a alarma) | «Día N del ciclo» |

En `fase.js` el cambio es una línea: la condición que decidía si hay tarjeta ahora acepta también `estado === 'retraso'`.
Cuánto dura realmente tu ciclo largo se sigue viendo en **Análisis** (barras de duración), que es donde tiene sentido
mirar datos, sin que te lo digan al abrir la app.

**Lo que NO cambia:** si pasa mucho tiempo (estado `desactualizado`) la app sigue explicando lo suyo, y en embarazo no
hay tarjeta de fase.

---

## 5. El aviso de copia (una máquina de estados pequeña)

### 5.1 Las reglas
1. Sale cuando llevas **30 días sin copia**. Si nunca la hiciste, los 30 días se cuentan desde que la app vio tus primeros datos.
2. **Tocar el aviso** te lleva a Ajustes › Copia de seguridad.
3. **La X** lo silencia: la 1.ª vez, **3 días**; la 2.ª vez y las siguientes, **3 meses**.
4. **Hacer una copia** lo reinicia todo.
5. El contador es **solo de este iPhone**: no viaja dentro de las copias.

### 5.2 Qué se guarda
Un ajuste llamado `avisoCopia` en la base de datos del iPhone (IndexedDB), con esta forma:

```js
{ desde: '2026-11-14' | null,   // el día en que se empezó a contar (solo vale si nunca hubo copia)
  cierres: 0,                    // cuántas veces has cerrado el aviso desde la última copia
  hasta: '2026-12-17' | null }   // no vuelve a salir antes de este día
```

### 5.3 Las tres funciones importantes de `aviso.js`
- `Aviso.estado(ultimaCopia, avisoGuardado, hoy, hayDatos)` → `{ mostrar, nunca, dias, proxima }`: «¿lo enseño hoy?».
- `Aviso.cerrar(avisoGuardado, hoy)` → el objeto nuevo para guardar tras pulsar la X (suma un cierre y calcula `hasta`).
- `Aviso.reiniciar()` → `{ desde: null, cierres: 0, hasta: null }` (se llama al hacer una copia).

Más una cuarta, `Aviso.iniciar(...)`, que `ui.js` llama al cargar: si hay datos, nunca hubo copia y todavía no se apuntó
`desde`, devuelve «desde = hoy» para guardarlo. Así la app aprende **cuándo empezó a tener algo que perder**.

### 5.4 Una simulación
`unit10b.js` simula 400 días con una usuaria que **siempre cierra el aviso en cuanto sale**:

| Día en que sale | Qué pasa | Siguiente aparición |
|---|---|---|
| 30 | 1.ª X: silencio de 3 días | día 33 |
| 33 | 2.ª X: silencio de 90 días | día 123 |
| 123 | 3.ª X: 90 días | día 213 |
| 213, 303 | igual | 303, 393 |

### 5.5 Detalles de seguridad (las trampas que se han tapado)
- **Fecha manipulada o rota:** `limpiar()` convierte cualquier cosa guardada en un objeto seguro. Una fecha vale solo si
  tiene forma `AAAA-MM-DD` **y existe**: «2026-02-30» se descarta (se comprueba convirtiéndola a número y de vuelta).
- **Reloj del iPhone atrasado:** si `hasta` queda a más de 90 días vista (imposible en un uso normal), se ignora. Si no, un
  reloj mal puesto podría dejar el aviso mudo para siempre.
- **No viaja en la copia:** `copia.js` borra `avisoCopia` al exportar (igual que ya hacía con `ultimaCopia`), y al importar
  `sanearAjustes` solo deja pasar una lista cerrada de ajustes (`avisoCopia` no está), así que un archivo manipulado no puede inyectar uno.
- **Hacer copia reinicia:** `ui.js` tiene una función nueva, `E.copiaHecha()`, que guarda `ultimaCopia = hoy` y reinicia
  `avisoCopia`. `copia.js` la llama en los dos sitios donde antes se guardaba solo `ultimaCopia`: al terminar una exportación y al pulsar «Guardar» cuando iOS exige un toque antes de abrir la hoja de compartir.
- **Restaurar una copia** cuenta como copia fresca (ya era así en la V9) y por tanto también reinicia el contador.
- **Si ya usabas Emilia sin haber hecho ninguna copia:** tu primer aviso sale a los 30 días de abrir la V10 con datos (no
  cuenta hacia atrás desde un pasado que la app no conoce). Es un efecto de que la app no sabe cuándo la empezaste a usar.

### 5.6 Cómo se dibuja
`hoy.js` → `bannerCopia()`:
```html
<div class="banner copia" role="group" aria-label="Aviso de copia de seguridad">
  <button class="banner-txt" data-acc="copia">Hace 30 días de tu última copia de seguridad. <u>Hacer copia</u></button>
  <button class="banner-x" data-acc="copia-x" aria-label="Cerrar el aviso. Volverá a avisarte dentro de 3 días">✕</button>
</div>
```
Son **dos botones** (no uno dentro de otro): el texto entero lleva a la copia y la X silencia. El texto de VoiceOver de la X
dice cuándo volverá a salir (3 días o 3 meses). Cuando se pulsa, `hoy.js` ejecuta
`E.guardarAjuste('avisoCopia', Aviso.cerrar(E.ajustes.avisoCopia, hoy))` y la pantalla se redibuja sola.

---

## 6. El botón del historial en Análisis

En la tarjeta «Duración de tus ciclos», debajo de la gráfica, hay un botón **«Ver el historial de reglas»**. Solo sale si
hay al menos una regla anotada (si no, no habría nada que ver). Al pulsarlo (`analisis.js`):

```js
E.irA('ajustes');            // cambia de pestaña
E.ajustesAbrir('calculo');   // abre la página «Cómo se calcula»
$('hist-reglas').scrollIntoView({ block: 'start' });   // baja hasta el título «Historial de reglas»
```

Para poder bajar hasta ahí, en `calculo.js` el título lleva ahora un identificador: `<h2 class="sec" id="hist-reglas">`.
Un `id` es un «nombre único» que se le pone a un elemento para poder encontrarlo. Ya existía el botón «Cómo se calcula tu
predicción» en Análisis, que lleva al principio de esa página; este lleva directamente a la parte del historial.

**Qué deberías ver:** pulsas el botón y estás en Ajustes › Cómo se calcula, con el título «Historial de reglas» y las
filas a la vista. Tocar una regla abre su edición, y al cancelar vuelves ahí (como en la V9).

*Nota:* si el historial está casi al final de la página, el título no llega a pegarse arriba del todo (la pantalla no da
más de sí al bajar). Es normal; lo importante es que queda a la vista.

---

## 7. Ajustes › Personalizar, y «Quitar frases orientativas»

### 7.1 El cambio de nombre
La fila de Ajustes «Personalizar registro» se llama ahora **«Personalizar»**. Dentro, la página tiene primero el
interruptor nuevo y **debajo** el título «Personalizar registro» con la lista de siempre (`personalizar.js`):

```js
html: arg => (arg ? categoria(arg) : `${bloqueFrases()}<h2 class="sec">Personalizar registro</h2>${lista()}`)
```

(`arg` es «qué subpágina abrir»; sin argumento, la principal. Las subpáginas de cada categoría no cambian de nombre.)

### 7.2 El interruptor
`E.ajustes.sinFrases` (verdadero/falso, por defecto falso, guardado en IndexedDB). Ahora sí viaja en la copia de seguridad
(es una preferencia tuya, no un contador): se añadió a la lista blanca de `sanearAjustes` en `copia.js`.

### 7.3 Qué se oculta, exactamente
**Solo** en Hoy y en Calendario, tal como lo pediste:

| Dónde | Con el interruptor apagado | Con «Quitar frases» encendido |
|---|---|---|
| Tarjeta de fase (Hoy) | … + «Es una estimación según tus ciclos, no un diagnóstico.» (o su variante con pocos ciclos / perimenopausia) | la frase desaparece |
| Nota bajo el anillo (Hoy) | «Estimación basada en N ciclos anotados. Con pocos ciclos es solo orientativa. Son estimaciones y no sirven como método anticonceptivo.» | «Estimación basada en N ciclos anotados.» |
| Calendario | «Los extremos de la regla prevista se difuminan…» y «Toca un día para anotar…» | las dos notas desaparecen |

**Nada más.** Análisis queda igual (menos el botón nuevo), y Ajustes › Cómo se calcula conserva todas sus explicaciones.

### 7.4 Un detalle que quiero que decidas tú
Seguí tu instrucción al pie de la letra: con el interruptor activo también desaparece «Son estimaciones y no sirven como método
anticonceptivo» de la nota de Hoy. Es una frase con función de **seguridad** (que nadie use Emilia como anticonceptivo), no un
simple adorno. Sigue estando en «Cómo se calcula», pero si prefieres que esa frase se quede siempre, es un cambio de una línea.

---

## 8. Cómo se ha probado

| Prueba | Qué comprueba | Resultado |
|---|---|---|
| `unit10a.js` (Node) | `ovulacion.js`: pesos, nube, mapa, límites, margen 0, ventana fértil apagada… | 40 de 40 |
| `unit10b.js` (Node) | `aviso.js`: días 29/30/31, X, silencios, fecha rota, reloj atrasado, simulación de 400 días | 41 de 41 |
| `unit10c.js` (Node) | `fase.js`: mezclas, retraso, + contraste de color calculado **sobre el CSS real** (claro y oscuro, 4 fases, extremos) | 42 de 42 |
| `browser10a.js` (Chromium) | nube en calendario/año/anillo, colores y mezclas de la tarjeta, retraso, interruptor de frases | 69 de 69 |
| `browser10b.js` (Chromium) | aviso completo (tocar, X, X, copia), restaurar, borrar todo, copia sin contador, botón de Análisis, 320 px, oscuro | 55 de 55 |
| Pruebas antiguas | `browser7v8` (312), `8a`, `8b`, `8c`, `8d`, `8e`, `8f`, `9a`, `9b`, `9c` y las de lógica de V8/V9 | todas en verde tras actualizar las que cambian de comportamiento a propósito |

**Pruebas antiguas que hubo que modificar** (porque la V10 cambia a propósito lo que comprobaban): `unit9b` (retraso ya tiene
tarjeta), `browser9b` (retraso, y el fondo ahora es un degradado), `browser8c` (el título «Personalizar»), `browser7v8` (aviso,
retraso del anillo, nombre de la fila, lista de 24 scripts). No se ha quitado ni relajado ninguna comprobación de seguridad.

**Guardianes** (privacidad y coherencia), en local: los 9 en verde (los 30 archivos de `sw.js` existen, los 24 scripts están
en `sw.js`, sin conexiones externas, sin copias ni capturas en el repo, ninguna versión anterior ha cambiado, CACHE = VERSION_NUM).

---

## 9. Errores que aparecieron por el camino (y cómo se arreglaron)

1. **El 30 de febrero:** `Date.parse('2026-02-30')` lo acepta (lo lee como 2 de marzo). Eso dejaba pasar fechas imposibles
   en `avisoCopia`. Ahora se valida convirtiendo a número y de vuelta.
2. **Contraste en modo oscuro:** la prueba de contraste (calculada con los colores reales del CSS) dio 4,44 < 4,5 para el
   texto secundario sobre la tarjeta. Solución: `--tinte` 12 % en oscuro y 18 % en claro (antes era un valor único).
3. **La prueba de contraste de la V9 dejó de funcionar:** buscaba `background-color`, pero ahora el fondo es un degradado
   (el color de fondo queda «transparente»). Se reescribió leyendo las variables `--fondo`, `--borde-ini`, `--borde-fin`.
4. **`color(srgb …)`:** el navegador devuelve a veces los colores mezclados en ese formato y no en `rgb(…)`; el ayudante de las
   pruebas no lo entendía. Corregido.
5. **Aria-label incompleto:** los días fértiles que también eran de la nube no decían «ovulación posible». Corregido.
6. **Arrastrar en Personalizar:** la prueba de arrastrar filas falló porque el interruptor nuevo empujaba la lista hacia abajo
   y el arrastre llegaba al borde de la pantalla (donde la página se desplaza sola). La prueba ahora baja primero hasta la lista.
7. **Una comprobación de posición demasiado estricta** (botón del historial: el título tenía que quedar a menos de 120 px del
   borde). Si el historial está casi al final de la página, el título no puede subir más; ahora se pide que quede visible.
8. **`qpdf`:** las pruebas del PDF necesitan esa herramienta, que no viene en la nube. Se instaló y las pruebas de la V9 pasan
   (en la V9 se veían 4 fallos solo por no tenerla).

---

## 10. Lo que NO se ha podido probar (con honestidad)

| Qué | Por qué | Qué hacer |
|---|---|---|
| El aspecto en un **Safari/iPhone real** | Aquí hay Chromium (Chrome) emulando un iPhone, no Safari. `color-mix`, `filter: blur` y los degradados se ven bien en Chromium; en Safari deberían, pero no lo he visto. | Mirar la lista de la sección 12 en tu iPhone. |
| **WebKit** (el motor de Safari) | No está instalado aquí. La prueba de humo de WebKit sí corre en GitHub (cuarto robot). | Mirar que el cuarto robot salga verde. |
| **VoiceOver** | Solo se comprueba que las etiquetas existen y dicen lo esperado, no cómo suenan. | Activar VoiceOver y pasar por el aviso, la X y un día de la nube. |
| El **tacto** (pulsar la X con el dedo, el arrastre) | Playwright emula toques, pero no el dedo real. | Probar con el dedo. |
| El aspecto de los degradados con **brillo bajo, sol de cara o pantalla True Tone** | No se puede simular. | Mirar la tarjeta y el calendario a distintas horas. |
| El **reloj real**: aviso a los 30 días de verdad | Se simulan las fechas, no se espera un mes. | Es una función pura probada día a día; el riesgo es bajo. |

---

## 11. Decisiones mías y preguntas abiertas (para ti, Yan)

1. **Sellar la V9** (la dejé abierta, ver 0.4). ¿Quieres que cambie el guardián para que admita borrar `.en-curso` y nada más?
2. **«Extremos difuminados» en la tarjeta de fase.** Lo he entendido como borde izquierdo = principio de la fase y borde
   derecho = final, teñidos con la fase vecina. ¿Es lo que imaginabas? Hay otras lecturas (por ejemplo, una barra de progreso).
3. **Modelo de la nube de ovulación:** pesos en recta a partir del margen de error (máx. ±5 días); con temperatura, un día sólido.
4. **Frase de seguridad anticonceptiva** oculta con «Quitar frases» (ver 7.4). ¿Se queda siempre?
5. **Frase que añadí sin pedirla:** en la nota del calendario puse «La ovulación también se difumina: cuanto menos probable es
   ese día, más borroso.» (se oculta con «Quitar frases»). Si no la quieres, se quita.
6. **«3 meses» = 90 días** (más fácil de explicar y de probar que «un mes de calendario»). Y «30 días» incluye el día 30
   (a los 30 días ya sale).
7. **La tarjeta oculta su frase en sus tres variantes** (normal, pocos ciclos, perimenopausia) con «Quitar frases».
8. **«Personalizar registro»** quedó como **una sección dentro de la misma página** (debajo del interruptor), no como subpágina.
9. **El campo `app` de las copias** ahora pone «Emilia 10» (la V9 aún escribía «Emilia 8» por un despiste antiguo). Las copias
   viejas se siguen importando igual.
10. **Idea para más adelante (no hecha):** la posición de la ovulación en el **anillo** sigue calculándose con la fórmula
    vieja (ciclo menos fase lútea) y no con la señal medida; en el calendario sí se corrige. Lo dejé como estaba para no
    cambiar cálculos en esta versión.

---

## 12. Qué mirar en tu iPhone (lista de comprobación)

1. Abre Hoy. ¿La tarjeta de fase tiene color? ¿Se lee bien el texto en claro y en oscuro?
2. Mira el anillo: ¿la ovulación se ve como un trozo que se desvanece por los lados?
3. Calendario: ¿los días de alrededor de la ovulación son cada vez más borrosos? ¿Se ven nítidos los números?
4. Análisis: ¿sale «Ver el historial de reglas» bajo la gráfica y te lleva al historial?
5. Ajustes › Personalizar: ¿primero el interruptor y luego «Personalizar registro»? Actívalo y mira Hoy y Calendario.
6. El aviso de copia: como la app empieza a contar cuando ve tus datos por primera vez con la V10 (y no hay copia), **no lo
   verás hasta dentro de 30 días**. No he puesto ningún botón secreto para adelantarlo (sería una puerta que no hace falta
   en una app de privacidad). Lo he probado con fechas simuladas; si quieres verlo antes, dímelo y preparo una versión
   de prueba aparte.
7. Activa VoiceOver y recorre el aviso y un día de la nube.

---

## 13. Prueba tú (experimentos para aprender)

- **Cambia el margen:** en `ovulacion.js`, cambia `RADIO_MAX` a 2 y recarga: ¿qué pasa con la nube de un margen de ±4?
- **Cambia la recta por otra cosa:** prueba `1 - (Math.abs(delta) / (margen + 1)) ** 2` (una curva). ¿Qué pesos salen? Ejecuta
  `node pruebas/unit10a.js` y mira qué pruebas se rompen: son las que describen el comportamiento que prometías.
- **Mira el aviso a mano en Node:**
  ```js
  const Aviso = require('./versiones/V10/aviso.js');
  Aviso.estado('2026-11-01T10:00:00Z', null, '2026-12-01', true);   // { mostrar: true, dias: 30, ... }
  Aviso.cerrar(null, '2026-12-01');                                 // { cierres: 1, hasta: '2026-12-04', ... }
  ```
- **Juega con `--tinte`:** en `index.html` pon 40 % y mira cuándo deja de leerse el texto. Después ejecuta `unit10c.js` y
  verás que el contraste calculado te avisa.

---

## 14. Autoevaluación (5 preguntas)

1. ¿Por qué `ovulacion.js` y `aviso.js` son «funciones puras» y qué ventaja da?
2. Con margen ±2, ¿qué peso tiene el día +1 respecto al centro? ¿Y el +3?
3. Un usuario cierra el aviso el día 30, el 33 y el 123. ¿Cuándo vuelve a salir tras el último cierre?
4. ¿Por qué `avisoCopia` no viaja en la copia de seguridad y `sinFrases` sí?
5. ¿Por qué la tarjeta de fase usa `color-mix` y un degradado en vez de guardar un color distinto para cada día?

*(Respuestas: 1. No tocan nada fuera de sí mismas, así se prueban con Node en un segundo. 2. 0,67 y 0 (no se pinta). 3. A los
90 días: el día 213. 4. El contador es un estado propio de cada iPhone y un archivo manipulado no debe poder silenciar el
aviso; `sinFrases` es una preferencia tuya. 5. Porque el color se calcula al pintar a partir de dos números por extremo; no hay
nada que guardar ni mantener.)*

---

## 15. Glosario

- **Función pura:** función que solo depende de lo que recibe y solo devuelve un resultado.
- **Peso:** número de 0 a 1 que dice cuánto «cuenta» un día. 1 = el más probable.
- **Nube (de ovulación):** los días alrededor del más probable, cada uno con su peso.
- **Margen de error:** los «±N días» de las estimaciones.
- **`color-mix`:** función de CSS que mezcla dos colores en la proporción que se le diga.
- **Degradado (`linear-gradient`):** fondo que pasa poco a poco de un color a otro.
- **Variable CSS (`--w`, `--c`…):** un valor con nombre que se puede reutilizar y que JavaScript puede cambiar desde fuera.
- **IndexedDB:** la base de datos que lleva dentro el navegador; ahí vive todo lo tuyo, en el iPhone.
- **Service worker (`sw.js`):** el «portero» que guarda los archivos para que la app funcione sin conexión.
- **Guardianes:** scripts que impiden que se cuele una conexión externa, una captura, o un cambio en una versión antigua.
- **WCAG AA (contraste 4,5:1):** el mínimo de legibilidad recomendado para texto normal.
- **VoiceOver:** el lector de pantalla del iPhone.
