# Imágenes de arranque del iPhone (herramientas/generar-arranque.js)

Solo desarrollo: nada de esta carpeta se publica ni se carga en la app.

- `Nunito-700.woff2`: la letra con la que se dibuja la palabra «Emilia» en las imágenes `arranque-*.png`. Es **Nunito Bold**
  (licencia SIL Open Font License 1.1, https://github.com/googlefonts/nunito), tomada del paquete `@fontsource/nunito` de npm.
  Se usa porque la letra de la app en el iPhone (`ui-rounded`, «SF Pro Rounded») es de Apple y no se puede usar fuera de sus aparatos:
  Nunito es redondeada y de grosor parecido. Dentro de la app, la capa de carga (HTML) sí usa la letra real del iPhone.
- Cómo se regeneran las imágenes (hace falta `npm ci --prefix pruebas`, que instala Playwright y Chromium):

      node herramientas/generar-arranque.js            # usa la versión de VERSION_ACTIVA
      node herramientas/generar-arranque.js V10.8      # o una concreta

  El script lee `index.html` de esa versión (la capa `#carga`, el CSS y el dibujo de la firma), busca sus líneas
  `<link rel="apple-touch-startup-image" … media="…">` y, para cada una, saca una captura del tamaño exacto de esa pantalla
  (ancho × alto × densidad de píxeles) y la guarda con el nombre del `href`.
