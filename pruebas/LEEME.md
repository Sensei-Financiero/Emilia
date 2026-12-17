# Pruebas de Emilia: cada versión tiene las suyas

Lo lanza todo `node pruebas/ejecutar.js` (con `--solo=node` solo las de lógica; con `--solo=navegador` solo las de navegador).
`ejecutar.js` lee `VERSION_ACTIVA` y busca esa versión en su catálogo (`SUITES`, al principio del archivo).

## Por qué hay dos clases de pruebas

| Clase | Dónde está | Para qué versión sirve |
| --- | --- | --- |
| **Vivas** | los archivos sueltos de `pruebas/` (`unit10a.js`, `browser105b.js`…) | La versión en construcción (ahora la V10.5). Se editan sin miedo cuando cambia el comportamiento de la app. |
| **Congeladas** | `pruebas/congeladas/V8/`, `V9/` y `V10/` | Una versión ya sellada. Son copias **exactas** de las pruebas tal como estaban cuando se selló esa versión: no se editan nunca. |

La razón: las pruebas vivas se van cambiando para describir la versión nueva (por ejemplo, la V9 movió el Historial a «Cómo se calcula» y la V10 renombró una página). Con esos cambios ya no describen la V8 ni la V9, así que antes, al volver a una versión vieja, salía rojo aunque la versión estuviera bien.
Es la misma idea que `versiones/`: lo viejo no se toca, así siempre se puede volver.

- Las pruebas congeladas se sacaron del historial de Git, byte a byte: V8 = `pruebas/` en el commit `a35fb11` (Fase 0), V9 = `pruebas/` en el commit `8d315b4` (última tarea de la V9). La V10 se congeló al abrir la V10.5, copiando las pruebas vivas de ese momento (que eran las de la V10, 27 de 27 en verde).
- Cada carpeta congelada lleva un `entorno.js` que es solo un **puente** hacia `pruebas/entorno.js` (así los archivos copiados no cambian ni una letra) y que se queja si se lanza una prueba congelada contra otra versión.
- `web-guia.js` prueba la web de la guía (`web/`), que no depende de la versión de la app: se lanza siempre, sea cual sea la versión activa.

## Qué comprueba `ejecutar.js` antes de lanzar nada (y se pone en rojo si falla)

1. Que `VERSION_ACTIVA` tenga pruebas registradas en `SUITES`. Si no, avisa en rojo en vez de no probar nada y salir en verde.
2. Que todas las pruebas de la lista existan.
3. Que no haya un archivo de prueba en la carpeta que **no** esté en la lista (una prueba sin registrar no se ejecutaría nunca y nadie se enteraría).

## Al abrir una versión nueva (ejemplo: V11)

(Así se hizo al abrir la V10.5: la V10 quedó congelada y la fila `'V10.5'` es la viva.) Hacerlo **antes** de editar ninguna prueba para la V11:

1. Congelar las pruebas vivas de la versión que se sella (la V10.5):
   ```
   mkdir pruebas/congeladas/V10.5
   cd pruebas && cp unit*.js browser*.js testpdf.js testinforme.js h8.js gen8.js congeladas/V10.5/
   ```
   y copiar `congeladas/V10/entorno.js` a `congeladas/V10.5/entorno.js` cambiando las dos veces que pone `V10` por `V10.5`.
2. En `SUITES` (`ejecutar.js`): la V10.5 pasa a `carpeta: 'congeladas/V10.5'` (se le quita `viva: true`) y se añade la V11 con `carpeta: '.'`, `viva: true` y las listas de la V10.5 más las pruebas nuevas.
3. Comprobar que **con `VERSION_ACTIVA=V10.5` todo sigue en verde** (en una copia, o cambiándolo y devolviéndolo) y solo entonces poner `V11`.
4. Cada prueba nueva (`unit11a.js`…) se añade a la lista de la V11; si se olvida, `ejecutar.js` avisa en rojo.

## Qué NO se puede comprobar con esto

- Que las pruebas congeladas sigan pasando en el robot de GitHub se comprueba la primera vez que alguien cambie `VERSION_ACTIVA` a esa versión (el robot del pull request lanza las de la versión que tenga escrita). Aquí se probaron en local con las cuatro versiones.
- Nada sustituye probar en un iPhone real (tacto, VoiceOver, instalación en la pantalla de inicio).

## Las pruebas nuevas de la V10.5

| Prueba | Qué comprueba |
| --- | --- |
| `unit105a.js` | `anillo.js` sin navegador: las 5 + 9 opciones, los pesos del difuminado, la mezcla de colores, la geometría (retraso, señales), y que los 45 dibujos son SVG bien formados sin `color-mix` ni direcciones web. |
| `unit105b.js` | `anillo.js` con la salida **real** de `prediccion.js`: el anillo se estira 1 día con retraso, la ovulación se queda quieta, test de ovulación y temperatura. |
| `browser105a.js` | El anillo de Hoy en pantalla: 5 estilos × 9 círculos en 5 momentos del ciclo (claro y oscuro), cambio de tema con la app abierta, colores de JavaScript = `color-mix` de CSS, el difuminado medido píxel a píxel y el retraso en pantalla. |
| `browser105b.js` | Ajustes › Personalizar: vista previa en vivo, los dos formatos (subpáginas y desplegables), copia de seguridad (también cifrada), sin conexión, iconos y versión, y accesibilidad con axe-core. |

Las pruebas heredadas de la V10 (`browser7v8.js`, `browser8c.js`, `browser9b.js`, `browser10a.js`, `browser10b.js`) se editaron para la V10.5 (textos nuevos, Personalizar con índice, 32 archivos en la caché). Las congeladas de `congeladas/V10/` siguen describiendo la V10.
