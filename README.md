# Emilia

Seguimiento del ciclo **privado y local**: sin cuenta, sin servidor y sin que ningún dato salga del dispositivo.
Es una PWA (web instalable) de uso personal, escrita en HTML + CSS + JavaScript puro, sin librerías.

Web publicada: https://sensei-financiero.github.io/Emilia/

## Cómo está ordenado este repositorio

| Carpeta o archivo | Qué es |
| --- | --- |
| `versiones/V8/`, `versiones/V9/`… | Una carpeta por versión de la app. **Las versiones ya publicadas no se tocan nunca**: si algo sale mal se vuelve a la anterior. |
| `VERSION_ACTIVA` | Un archivo con una sola palabra (`V8`). Es la versión que se publica en la web. Cambiar de versión = cambiar esa palabra. |
| `web/` | La **guía de instalación**: una web aparte (solo HTML, CSS y JS puros) que lleva paso a paso a instalar Emilia en el iPhone. No es la app ni se publica con ella; ver `web/LEEME.md`. |
| `pruebas/` | Pruebas automáticas (solo desarrollo, no se publican). `node pruebas/ejecutar.js` lanza las de la versión activa: la versión en construcción usa las pruebas "vivas" y cada versión sellada tiene las suyas congeladas en `pruebas/congeladas/Vn/` (ver `pruebas/LEEME.md`). |
| `herramientas/` | Los guardianes (privacidad, coherencia, versiones antiguas) y los scripts de publicación. |
| `.github/workflows/` | Las dos recetas de los robots de GitHub: **Pruebas** y **Publicar**. |

## Cómo llega un cambio al iPhone

1. Se trabaja en una rama (nunca en `main`) y se abre un *pull request*.
2. El robot **Pruebas** lo comprueba: ✅ o ❌.
3. Si todo está en verde, el dueño pulsa **Merge**.
4. El robot **Publicar** repite las pruebas, copia la versión activa tal cual a GitHub Pages y descarga la web publicada para comprobar que es idéntica.
5. En el iPhone: Ajustes › Acerca de › Buscar actualización › Actualizar ahora.

## Reglas que vigilan los robots

- Ninguna conexión a otros dominios, CDN ni analíticas (la privacidad es la prioridad máxima).
- Ninguna copia de seguridad, captura ni PDF en el repositorio (es público).
- Una versión ya publicada no cambia. Para trabajar en una versión abierta se crea dentro de su carpeta un archivo vacío llamado `.en-curso`, y se borra al cerrarla.
- Si cambia la app, el número de caché de `sw.js` tiene que cambiar.

## Volver a una versión anterior

Se cambia **solo** el contenido de `VERSION_ACTIVA` (por ejemplo `V9`), por pull request, sin borrar ni tocar ninguna carpeta de `versiones/`. Los robots lanzan entonces las pruebas de esa versión (las congeladas en `pruebas/congeladas/V9/`), comprueban que lo publicado sea idéntico a `versiones/V9/` y, si todo está en verde, se puede aceptar.
