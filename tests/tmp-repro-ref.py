#!/usr/bin/env python3
# Reprodução: herói da referência -> grade 24x44 via downsample + quantização CPAL.
# Saída: docs/preview-policial-repro.html (render de avaliação; kk.html intacto).
import json
from PIL import Image

REF = "/var/folders/46/x5gc7qq13mg3kz94d78j5j7c0000gn/T/orca-drops-501/orca-drop-sayB8h/Captura de Tela 2026-12-27 às 12.20.13.png"
CPAL = {"1":"#0c0620","2":"#0a0f30","3":"#112288","4":"#2244cc","5":"#4477ee","6":"#ccd6ff","7":"#8ab0ff",
"g":"#b08010","y":"#f0c020","G":"#ffe066","d":"#7a5210","u":"#fff7c0","U":"#fffbe0",
"s":"#c89060","S":"#f0c090","8":"#ffd9b0","9":"#ffe9cc","H":"#8a5a3a",
"k":"#0a0812","m":"#101014","M":"#181818","z":"#3a3a4a","x":"#999999","X":"#c8c8d8",
"w":"#5c5c7a","W":"#8a8a98","i":"#b8b8c8","I":"#f0f0f0","o":"#ffffff","O":"#fffcf0","Q":"#fff3d9",
"r":"#3a0a20","R":"#5c0f1a","e":"#881122","E":"#cc2233","a":"#ff5566","A":"#ff7766","F":"#ff9988",
"p":"#5c2c14","P":"#884422","b":"#b06a34","v":"#d99a5b","V":"#ffd9a3","J":"#3a1c0e"}

def rgb(hexc): return tuple(int(hexc[i:i+2], 16) for i in (1, 3, 5))
PAL = [(ch, rgb(h)) for ch, h in CPAL.items()]

im = Image.open(REF).convert("RGB")
# caixa do herói (medida visual na referência 407×713)
crop = im.crop((22, 18, 192, 648)).convert("RGBA")
# fundo = slate dessaturado; uniforme/pele/ouro têm saturação; preto tem luminância baixa
px = crop.load()
for y in range(crop.height):
    for x in range(crop.width):
        r, g, b, _a = px[x, y]
        if (max(r, g, b) - min(r, g, b) < 25 and (r + g + b) / 3 > 25):
            px[x, y] = (r, g, b, 0)
        else:
            px[x, y] = (r, g, b, 255)
crop = crop.resize((24, 44), Image.BOX)
grid = []
for y in range(44):
    row = ""
    for x in range(24):
        r, g, b, a = crop.getpixel((x, y))
        if a < 90:
            row += "."
        else:
            row += min(PAL, key=lambda kv: (kv[1][0]-r)**2 + (kv[1][1]-g)**2 + (kv[1][2]-b)**2)[0]
    grid.append(row)

for i, r in enumerate(grid):
    print(f"{i:2} {r}")
json.dump(grid, open("/private/var/folders/46/x5gc7qq13mg3kz94d78j5j7c0000gn/T/opencode/repro-raw.json", "w"))
print("salvo repro-raw.json")
