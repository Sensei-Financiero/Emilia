#!/usr/bin/env python3
"""Genera el código QR (en SVG) de la dirección de Emilia.
Uso:  python3 generar-qr.py https://sensei-rpg.github.io/Emilia/  > qr.svg.txt
Necesita:  pip install qrcode
El QR es solo un dibujo hecho con cuadraditos: no hace falta ninguna librería en la web."""
import sys, qrcode
from qrcode.constants import ERROR_CORRECT_Q

url = sys.argv[1] if len(sys.argv) > 1 else "https://sensei-rpg.github.io/Emilia/"
qr = qrcode.QRCode(error_correction=ERROR_CORRECT_Q, border=0, box_size=1)
qr.add_data(url); qr.make(fit=True)
m = qr.get_matrix(); n = len(m)
Q = 3  # zona de silencio (en módulos) incluida en el viewBox
tam = n + 2 * Q

def en_buscador(x, y):  # las tres esquinas grandes (7x7)
    return (x < 7 and y < 7) or (x >= n - 7 and y < 7) or (x < 7 and y >= n - 7)

partes = []
# módulos de datos: tiras horizontales de cuadraditos unidas en un solo trazo (archivo pequeño)
d = []
for y in range(n):
    x = 0
    while x < n:
        if m[y][x] and not en_buscador(x, y):
            x0 = x
            while x < n and m[y][x] and not en_buscador(x, y): x += 1
            d.append(f"M{x0+Q+0.08:.2f} {y+Q+0.08:.2f}h{x-x0-0.16:.2f}v0.84h-{x-x0-0.16:.2f}z")
        else: x += 1
partes.append(f'<path stroke-linejoin="round" stroke-width="0.16" stroke="#2b0f1b" d="{"".join(d)}"/>')
# buscadores: anillo exterior 7x7, hueco 5x5, centro 3x3
def buscador(ox, oy):
    X, Y = ox + Q, oy + Q
    return (f'<path fill-rule="evenodd" d="M{X+1.6} {Y}h3.8a1.6 1.6 0 0 1 1.6 1.6v3.8a1.6 1.6 0 0 1-1.6 1.6h-3.8a1.6 1.6 0 0 1-1.6-1.6v-3.8a1.6 1.6 0 0 1 1.6-1.6z'
            f'M{X+2.3} {Y+1}h2.4a1.3 1.3 0 0 1 1.3 1.3v2.4a1.3 1.3 0 0 1-1.3 1.3h-2.4a1.3 1.3 0 0 1-1.3-1.3v-2.4a1.3 1.3 0 0 1 1.3-1.3z"/>'
            f'<rect x="{X+2}" y="{Y+2}" width="3" height="3" rx="0.9"/>')
partes.append(buscador(0, 0)); partes.append(buscador(n - 7, 0)); partes.append(buscador(0, n - 7))
print(f'<svg class="qr" viewBox="0 0 {tam} {tam}" role="img" aria-labelledby="qr-t" xmlns="http://www.w3.org/2000/svg"><title id="qr-t">Código QR que abre {url}</title><rect width="{tam}" height="{tam}" rx="2" fill="#fff"/><g fill="#2b0f1b">{"".join(partes)}</g></svg>')
print(f"<!-- módulos: {n}x{n}, corrección Q, destino: {url} -->", file=sys.stderr)
