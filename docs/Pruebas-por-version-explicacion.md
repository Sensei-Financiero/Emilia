# Pruebas por versión · Cómo funciona por debajo

> Documento para aprender, escrito para alguien que está empezando. No hace falta saber programar para seguirlo:
> cada idea se explica con un ejemplo. Si algo no se entiende, es culpa de este documento, no tuya.
>
> Este trabajo **no cambia nada de lo que se ve en la app** (no se ha tocado ninguna carpeta de `versiones/`).
> Cambia cómo se **prueban** las versiones, para que volver a la V8 o a la V9 sea tan seguro como quedarse en la V10.
> Hace dos cosas:
> 1. `pruebas/ejecutar.js` lanza ahora **las pruebas de la versión que toca** (antes lanzaba siempre la lista entera de la V10).
> 2. Se intentó limpiar una rama sobrante de GitHub (`revert-4-claude/project-thread-u36v7j`); desde la nube no se puede borrar, ver el apartado 9.

---

## 1. El problema, con un ejemplo de la vida real

Imagina que una panadería tiene un cartel con la lista de lo que hay que revisar cada mañana: «¿hay baguettes? ¿hay
croissants? ¿hay empanadas?». Un día la panadería deja de hacer empanadas y empieza a hacer rosquillas, y el dueño
**edita el cartel**: quita «empanadas» y pone «rosquillas».

Meses después, un cliente pide volver a la carta de hace tres meses, la de las empanadas. El encargado coge el cartel,
que ahora dice «¿hay rosquillas?», y la revisión sale **en rojo** aunque la panadería antigua esté perfecta.
El problema no es la carta antigua: es que el cartel ya no habla de ella.

En Emilia pasaba exactamente eso:

- Cada versión (V8, V9, V10) vive en su carpeta: `versiones/V8/`, `versiones/V9/`, `versiones/V10/`.
- `VERSION_ACTIVA` es un archivo con una sola palabra (ahora `V10`). Es la carpeta que se publica en la web.
  Para **volver atrás** basta con cambiar esa palabra a `V9` o `V8`. Nunca se borra nada.
- Las pruebas automáticas (`pruebas/`) comprueban la versión activa. **Pero eran una sola lista, la de la V10**, y,
  además, algunas pruebas antiguas se habían **editado** para describir la V9 y la V10 (el cartel cambiado).

Resultado, medido antes de tocar nada (cada «grupo» es un archivo de prueba; en total la lista tiene 14 de lógica y 13 de navegador):

| Versión activa | Pruebas de lógica en rojo | Pruebas de navegador en rojo | Total en rojo |
| --- | --- | --- | --- |
| V10 | 0 de 14 | 0 de 13 | **0 de 27** |
| V9 | 4 de 14 | 5 de 13 | **9 de 27** |
| V8 | 5 de 14 | 7 de 13 | **12 de 27** |

(La V8 y la V9 estaban bien: lo que fallaba eran las pruebas.)

Un caso concreto. En la V9 se decidió mover el «Historial de reglas» de la pantalla *Análisis* a *Ajustes › Cómo se
calcula*. Entonces se editó la prueba `browser7v8.js`, que antes decía «el Historial está en Análisis», para que dijera
«el Historial ya **no** está en Análisis». Con la V8 activa (que sí lo tiene en Análisis), esa prueba falla. Y no es un
fallo pequeño: la prueba intenta pulsar un botón que en la V8 no existe, espera 30 segundos, y **se rompe a mitad**:
todas las comprobaciones que venían después ni siquiera se ejecutan.

---

## 2. Cómo se lanzan las pruebas (la maquinaria que ya existía)

Conviene entender esto antes de ver el arreglo.

### 2.1 `VERSION_ACTIVA` → `entorno.js`
`pruebas/entorno.js` es el «mapa» común. Hace tres cosas:
```js
const ACTIVA = fs.readFileSync(path.join(REPO, 'VERSION_ACTIVA'), 'utf8').trim();   // "V10"
const RAIZ = path.resolve(process.env.EMILIA_DIR || path.join(REPO, 'versiones', ACTIVA)); // …/versiones/V10
module.exports = { REPO, ACTIVA, RAIZ, SHOT, ruta: f => path.join(RAIZ, f) };
```
1. Lee la palabra de `VERSION_ACTIVA`.
2. Calcula la carpeta de esa versión (`RAIZ`). Cada prueba abre los archivos de **esa** carpeta.
3. Lo deja disponible (`module.exports`) para que cualquier prueba escriba `require('./entorno.js')` y lo reciba.

Por eso, para probar la V9 no hay que cambiar ninguna prueba: basta cambiar la palabra de `VERSION_ACTIVA`.

### 2.2 `ejecutar.js` es un «director de orquesta»
No prueba nada por sí mismo. Tiene una lista de archivos de prueba y, para cada uno:
1. Lo lanza como un **programa aparte** (`spawnSync`, un «proceso hijo»). Así, si una prueba se rompe del todo,
   no arrastra a las demás.
2. Recoge lo que la prueba escribe en pantalla (líneas `OK …` y `FALLO …`).
3. Decide si es rojo o verde con la función `veredicto`: rojo si el programa terminó con error, si imprimió una línea
   `FALLO`, si aparece «EXCEPCIÓN», si dice «N fallos» con N mayor que 0, o si no imprimió nada (¡una prueba muda no es
   una prueba que pasa!).
4. Al final, si alguna salió roja, termina con `process.exit(1)`. **Ese «1» es lo que pone la ❌ en GitHub.**
   (Un programa que termina con 0 significa «todo bien»; con otro número, «algo falló». Es una convención de todos los
   programas del mundo.)

### 2.3 Dos clases de prueba
- **De lógica** (`unit*.js`, `testpdf.js`…): usan solo Node. Le dan datos inventados a una función y miran la respuesta.
  Tardan menos de un segundo en total.
- **De navegador** (`browser*.js`, `web-guia.js`): abren la app en un Chromium de verdad (Playwright), con un iPhone
  simulado, y la manejan como una persona: pulsar, escribir, mirar lo que se ve. Tardan unos 3 minutos y medio en total.

---

## 3. Qué opciones había

| Opción | Idea | Por qué sí / por qué no |
| --- | --- | --- |
| **A. «Desde qué versión»** | Etiquetar cada prueba con la versión en la que nace (`unit10a.js` → «desde V10») y saltarla si la versión activa es anterior. | Es lo más sencillo, **pero no basta**: arregla las pruebas nuevas (`unit9b`, `unit10a`…) y no las viejas editadas, como `browser7v8.js`, que existe desde la V8 y dice cosas distintas según la versión. Habría que meter «si la versión es V9 o más, comprueba esto; si no, esto otro» **dentro** de cientos de comprobaciones, y acordarse de hacerlo cada vez. Si se olvida una, vuelve el rojo. |
| **B. Pruebas congeladas por versión** *(elegida)* | Guardar, junto al repositorio, una copia exacta de las pruebas tal como estaban cuando esa versión se selló. | Cada versión se prueba con **sus** pruebas, las que ya pasaban en su día. Las pruebas vivas se pueden seguir editando sin miedo. Es la misma regla que `versiones/`: lo viejo no se toca. Coste: archivos duplicados (unos 230 KB por versión) y un paso nuevo al abrir cada versión. |
| **C. Ir a buscarlas a Git al vuelo** | Si la versión activa es V9, pedirle a Git las pruebas de aquel día. | Funciona en un ordenador con toda la historia, pero el robot de GitHub descarga solo la última foto por defecto y habría que cambiarlo; además es difícil de leer para quien está aprendiendo. |

Se eligió la **B**. La razón de fondo es que la A pide disciplina permanente (acordarse siempre) y la B convierte
la disciplina en una regla mecánica: «lo congelado no se edita».

---

## 4. Qué se ha hecho exactamente

### 4.1 Estructura nueva
```
pruebas/
  ejecutar.js            el director: ahora elige qué pruebas lanzar según VERSION_ACTIVA
  entorno.js             (sin cambios) rutas comunes
  LEEME.md               cómo abrir una versión nueva sin romper nada
  unit10a.js, …          las pruebas VIVAS (las de la V10, la versión en construcción)
  web-guia.js            prueba la web de la guía (carpeta web/): vale para cualquier versión
  congeladas/
    V8/                  las pruebas de la V8 tal como eran al sellarla (+ un puente entorno.js)
    V9/                  las pruebas de la V9 tal como eran al sellarla (+ un puente entorno.js)
```

### 4.2 Cómo se congelaron (para que no haya trampa)
No se reescribió nada «de memoria». Cada archivo se sacó de la historia de Git, tal cual estaba, con una orden como:
```
git show a35fb11:pruebas/browser7v8.js > pruebas/congeladas/V8/browser7v8.js
```
`git show <commit>:<ruta>` dice «enséñame ese archivo tal como estaba en ese commit». Los dos commits elegidos:

- **V8 → `a35fb11`** (la Fase 0, cuando se montó el repositorio con la V8). Es el último commit en el que `versiones/V8/`
  cambió, y las pruebas de ese commit son las que dieron «306 de 306» en el navegador.
- **V9 → `8d315b4`** (la última tarea de la V9). Es el último commit que tocó `versiones/V9/`; desde entonces solo se
  borró `.en-curso` para sellarla.

Después se comprobó **byte a byte** con `cmp` que cada copia es idéntica a lo que había en Git. Y una prueba de que
el criterio era correcto: la `browser7v8.js` congelada de la V8 da **306 comprobaciones correctas, 0 fallos**, justo el
número con el que se entregó la V8.

### 4.3 El «puente» `entorno.js` dentro de cada carpeta congelada
Las pruebas viejas empiezan con `require('./entorno.js')`, es decir, «busca `entorno.js` en MI misma carpeta». Pero el
`entorno.js` de verdad está una carpeta más arriba. Había dos formas de arreglarlo:

1. Editar cada prueba para que busque más arriba → cambiaría el archivo congelado (y dejaría de ser «exactamente igual»).
2. **Poner en la carpeta congelada un `entorno.js` pequeño que solo reenvíe al verdadero** → las pruebas quedan intactas.

Se hizo la 2:
```js
const E = require('../../entorno.js');          // el entorno de verdad, dos carpetas más arriba
if (E.ACTIVA !== 'V8' && !process.env.EMILIA_DIR) {
  throw new Error('Esta prueba es de la V8 (congelada), pero VERSION_ACTIVA dice ' + E.ACTIVA + '. …');
}
module.exports = E;                              // se lo entrega a la prueba como si fuera suyo
```
`require` es la orden de Node para «tráeme lo que exporta ese archivo»; `module.exports` es lo que un archivo ofrece
a quien lo pide. El puente solo hace de intermediario. Y tiene un seguro: si alguien lanza a mano una prueba de la V8
con otra versión activa, se detiene con un mensaje claro en vez de dar un rojo confuso.

Las pruebas congeladas también necesitan `playwright` (el navegador automático). No hay que instalar nada más: Node
busca los paquetes **subiendo por las carpetas** hasta encontrar `pruebas/node_modules`, y las carpetas congeladas están
dentro de `pruebas/`.

### 4.4 El catálogo `SUITES` en `ejecutar.js`
```js
const SUITES = {
  V8:  { carpeta: 'congeladas/V8', node: NODE_V8, navegador: NAVEGADOR_V8 },
  V9:  { carpeta: 'congeladas/V9', node: NODE_V9, navegador: NAVEGADOR_V9 },
  V10: { carpeta: '.', viva: true, node: […], navegador: […] },
};
```
Es una tabla de «para cada versión: en qué carpeta están sus pruebas y cuáles son». Una *suite* es simplemente un
conjunto de pruebas que se lanzan juntas. `ejecutar.js` mira `ENT.ACTIVA` y coge la fila que toca. `web-guia.js` se
lanza siempre (prueba `web/`, que es independiente de la versión de la app).

### 4.5 Tres comprobaciones nuevas antes de lanzar nada
Si alguna falla, sale **rojo** con una explicación (en vez de verde sin haber probado nada):
1. **Versión sin pruebas.** Si `VERSION_ACTIVA` dice `V11` y no hay fila `V11`, antes lanzaba una lista que no era suya;
   ahora dice «no hay pruebas registradas para esa versión».
2. **Prueba nombrada que no existe** (un error de escritura en la lista).
3. **Prueba que existe pero no está en la lista.** Es la más importante: una prueba que nadie lanza es una prueba que
   «pasa» siempre, y nadie se entera. Ahora se avisa.

### 4.6 Qué se ve al lanzarlo
La primera línea de la salida dice qué se está probando:
```
Versión activa: V9 → pruebas congeladas (pruebas/congeladas/V9/): 11 de lógica + 11 de navegador
```
y el resto es igual que siempre (✅/❌ por prueba y un resumen final). Con V10 activa pone «pruebas vivas».

---

## 5. Cómo se probó (y qué mide cada prueba)

### 5.1 Las tres versiones, enteras, en verde
Todo con el mismo ordenador, una versión detrás de otra (comparten puertos, así que no se lanzan a la vez):

| Versión activa | Suite | Resultado |
| --- | --- | --- |
| V8 | congelada V8: 9 de lógica + 8 de navegador | ✅ 17 de 17 (browser7v8: 306 correctas) |
| V9 | congelada V9: 11 de lógica + 11 de navegador | ✅ 22 de 22 |
| V10 | viva: 14 de lógica + 13 de navegador | ✅ 27 de 27 (igual que antes del cambio) |

Los guardianes (`herramientas/guardianes.js`: privacidad, coherencia, versiones antiguas intactas) también salen en verde
con V8 y con V9 activas.

### 5.2 «Probar las pruebas»: que un fallo real SÍ da rojo
Un semáforo que siempre está verde es peor que ninguno. Para asegurarse de que no se «arregló» el rojo simplemente
saltándose las pruebas, se **rompió a propósito** la app en una copia desechable y se miró qué pasaba:

| Qué se rompió | Con qué versión activa | Resultado esperado | Resultado |
| --- | --- | --- | --- |
| `versiones/V9/fase.js`: el título «Día 22 · fase lútea» pasa a «Dia 22 - fase lútea» | V9 | rojo en `unit9b.js` | ❌ rojo, como debe |
| lo mismo, pero mirando V8 y V10 | V8 y V10 | verde (no les afecta) | ✅ verde |
| `versiones/V10/fase.js`, mismo cambio | V10 | rojo en `unit9b.js` y `unit10c.js` | ❌ rojo, como debe |
| `versiones/V8/prediccion.js`: la mediana devuelve un número disparatado | V8 | rojo en `unit8.js` y `unit8d.js` | ❌ rojo, como debe |
| una prueba nueva `unit11x.js` sin añadirla a la lista | V10 | rojo: «sin registrar» | ❌ rojo, como debe |
| `VERSION_ACTIVA` = `V11` | V11 | rojo: «no hay pruebas registradas» | ❌ rojo, como debe |
| se borra `unit9c.js` de la carpeta congelada de la V9 | V9 | rojo: «la lista nombra… y no existe» | ❌ rojo, como debe |
| lanzar a mano `congeladas/V9/unit9b.js` con V8 activa | V8 | error claro del puente | ❌ error, como debe |

(Esto se hizo en copias en `/tmp`; el repositorio no se tocó.)

### 5.3 Qué NO se ha podido comprobar
- **En el robot de GitHub.** Las comprobaciones se hicieron en el ordenador de la nube donde trabajo, que tiene
  Chromium, Node y las herramientas de PDF. El robot del pull request lanza las pruebas con `VERSION_ACTIVA=V10`, así que
  **solo ejercita la suite viva**. Las congeladas se verán por primera vez en GitHub el día que alguien cambie
  `VERSION_ACTIVA` a `V8` o `V9` en un pull request (y entonces será el propio pull request quien lo demuestre).
- **WebKit** (la prueba de humo con el motor de Safari): no se ha lanzado aquí; no se ha modificado.
- **El iPhone real** (tacto, VoiceOver, instalar en la pantalla de inicio): nada de esto lo sustituye. Para volver a la V9
  de verdad, el iPhone tiene que descargar los archivos de la V9 y su base de datos (IndexedDB) es la misma versión 2 en
  V8, V9 y V10, pero eso no se ha probado en el móvil.

---

## 6. Cómo se usa (guía rápida)

- **Lanzar las pruebas de la versión activa:** `node pruebas/ejecutar.js` (solo lógica: `--solo=node`; solo navegador: `--solo=navegador`).
- **Volver a la V9 en un pull request:** cambiar la palabra de `VERSION_ACTIVA` a `V9`. El robot lanzará entonces las
  pruebas congeladas de la V9, los guardianes, y al publicar comparará lo publicado con `versiones/V9/`.
  **No hay que borrar ni tocar ninguna carpeta de `versiones/`** (eso es justo lo que el guardián rechaza).
- **Al abrir una versión nueva (V11):** primero congelar las pruebas de la V10 y registrar la V11. Los pasos exactos, con
  las órdenes, están en `pruebas/LEEME.md`. Si se olvida añadir una prueba nueva a la lista, `ejecutar.js` lo avisa en rojo.

---

## 7. Qué se aprende de esto (ideas para llevarse)

1. **Una prueba describe una versión concreta.** Cuando el comportamiento cambia a propósito, la prueba cambia; por eso
   las pruebas viejas dejan de valer para las versiones viejas.
2. **«Congelar» = no editar, solo añadir.** Es la idea de `versiones/` aplicada a las pruebas.
3. **Un verde sospechoso es peor que un rojo.** Por eso se rompió la app a propósito: para ver que el semáforo sigue
   funcionando.
4. **Que algo exista no significa que se ejecute.** La comprobación de «prueba sin registrar» cubre ese hueco.
5. **Un archivo puente permite no tocar lo antiguo.** Muy útil cuando algo ya funciona y solo hay que redirigirlo.

---

## 8. Ideas opcionales (no se han hecho; decide tú)

- **Un guardián para `pruebas/congeladas/`**: igual que protege `versiones/`, que se pueda **añadir** una carpeta
  congelada pero no **modificar ni borrar** archivos de las ya existentes. Hoy la regla solo está escrita en el LEEME.
- **Una receta de GitHub que pruebe también V8 y V9** en cada pull request (con una copia temporal donde `VERSION_ACTIVA`
  valga V8 o V9). Daría la prueba en el robot real todos los días, a cambio de unos 4 minutos más por versión de robot.
- **Un script `congelar-pruebas`** que haga el paso 1 de «abrir una versión nueva» con un solo comando, para no copiar
  archivos a mano.

---

## 9. La rama sobrante `revert-4-claude/project-thread-u36v7j`

Una **rama** de Git es una línea de trabajo paralela. Cuando se intentó deshacer la V10 desde la web de GitHub (botón
*Revert*), GitHub creó esa rama con un solo commit («Revert V10…») y abrió el pull request nº 5. Ese pull request se cerró
**sin aceptar** (el guardián lo rechazaba porque borraba una versión entera), así que la rama quedó sin uso.

- No está protegida, no tiene pull request abierto y `main` no depende de ella.
- Borrarla no cambia nada de lo que ve el iPhone ni de lo publicado.
- **No he podido borrarla desde aquí, aunque tú diste el visto bueno.** Lo intenté por dos caminos: la API de GitHub
  (`DELETE …/git/refs/heads/<rama>`) y `git push origin --delete <rama>`. Los dos devuelven **403**: el mensaje dice
  *«Write access to this GitHub API path is not permitted through this proxy»*. Es decir, la nube donde trabajo pasa por un
  «portero» (proxy) que, por lo que se ve, no permite borrar ramas (sí crear y actualizar las `claude/…`). No es un error de tu repositorio ni de
  tus permisos: es un límite de este entorno (antes, el modo automático de Claude Code también había frenado el primer
  intento hasta tener tu OK por escrito, que ya llegó).
- **Cómo borrarla a mano (30 segundos):** entra en `github.com/Sensei-RPG/Emilia/branches`, busca
  `revert-4-claude/project-thread-u36v7j` y pulsa el icono de la papelera de su fila. No pasa nada si la dejas: es inofensiva.

---

## 10. Glosario

- **Suite de pruebas:** un conjunto de pruebas que se lanzan juntas.
- **Pruebas vivas / congeladas:** las que se pueden editar (versión en construcción) / las copias exactas que ya no se tocan (versiones selladas).
- **Commit:** una «foto» del repositorio en un momento dado, con un identificador (`a35fb11`).
- **Rama:** una línea de trabajo paralela. `main` es la principal.
- **Pull request (PR):** una propuesta para unir una rama con `main`; los robots la revisan antes de aceptarla.
- **Proceso hijo:** un programa que lanza otro programa y espera su resultado (así `ejecutar.js` lanza cada prueba).
- **Código de salida:** el número con el que termina un programa. 0 = bien; cualquier otro = algo falló.
- **`require` / `module.exports`:** la forma de Node de pedir y ofrecer cosas entre archivos.
- **Puente (shim):** un archivo mínimo que solo redirige a otro, para no tener que modificar lo que lo llama.
