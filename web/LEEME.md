# Guía de instalación de Emilia (web aparte de la app)

Una página estática que lleva, paso a paso, a instalar Emilia en la pantalla de inicio del iPhone.
No es la app: la app vive en `versiones/` y se publica desde ahí. Esta carpeta no toca nada de eso.

| Archivo | Qué es |
| --- | --- |
| `index.html` | Toda la página: texto, estructura, el código QR y el iPhone dibujado (en SVG y CSS, sin imágenes). |
| `estilos.css` | El aspecto: colores (iguales a los de la app), tema claro/oscuro, adaptación a móvil, animaciones. |
| `guia.js` | Lo que se mueve: botón de tema, pasos del instalador, copiar enlace, animaciones. La guía se lee entera aunque este archivo falle. |
| `tema.js` | Diminuto: aplica el tema elegido antes de pintar la página para que no parpadee. |
| `icono.svg` | El icono de la pestaña del navegador (el ala de Emilia). |

## Cómo verla

- **En tu ordenador:** doble clic en `index.html`. No necesita servidor.
- **Con un servidor de prueba:** desde esta carpeta, `python3 -m http.server 8080` y abre `http://localhost:8080`.
- **En un servidor de verdad:** copia estos 5 archivos (y ninguno más) a la carpeta que sirve el servidor. Todas las rutas son relativas, así que funciona en la raíz o en una subcarpeta.

## Reglas de privacidad (las vigila un robot en cada cambio)

- Ninguna petición a otros sitios: ni fuentes, ni analíticas, ni CDN. El candado `Content-Security-Policy` de `index.html` lo impide en el propio navegador.
- Sin cookies. Lo único que se guarda, solo si se pulsa el botón del tema, es esa elección (`localStorage`, clave `emilia-guia-tema`).
- Solo archivos de texto: nada de PNG, JPG ni PDF (el repositorio es público). Los dibujos son SVG o CSS.
- Los únicos enlaces a otros sitios son a Emilia (`https://sensei-rpg.github.io/Emilia/`) y a su código (`https://github.com/Sensei-RPG/Emilia`).

Explicación completa, pensada para principiantes: ver el documento didáctico que acompaña a esta guía.

## Si cambias la dirección de Emilia

Aparece en `index.html` (varios enlaces, el botón «Copiar enlace» y el código QR) y en `pruebas/web-guia.js`. El QR se regenera con `herramientas/generar-qr.py` (necesita `pip install qrcode`).
