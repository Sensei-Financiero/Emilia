# Recomprime un PNG sin perder NI UN píxel (mismo dibujo, menos bytes): las capturas de Chromium salen en ~1 MB y así bajan a ~⅓.
#   python3 herramientas/arranque/optimizar-png.py archivo.png [otro.png …]
# Usa Pillow (PIL) con el nivel máximo de compresión de zlib. Si Pillow no está instalado, avisa y deja el archivo como estaba.
import os, sys
try:
    from PIL import Image
except ImportError:
    print('aviso: Pillow no está instalado; los PNG se quedan sin recomprimir (pip install pillow)')
    sys.exit(0)
for ruta in sys.argv[1:]:
    antes = os.path.getsize(ruta)
    im = Image.open(ruta).convert('RGB')
    im.save(ruta + '.tmp', 'PNG', optimize=True, compress_level=9)
    os.replace(ruta + '.tmp', ruta)
    print(f'   {os.path.basename(ruta)}: {antes // 1024} KB -> {os.path.getsize(ruta) // 1024} KB')
