#!/usr/bin/env python3
"""Optimasi foto kampus unggahan untuk header APT UNITA.
Crop 16:10.5 fokus papan nama (kartu desktop) + simpan JPEG progresif ringan.
Sumber: upload/University Facade with Kampus Berdampak Sign.png (1491x1055).
"""
from PIL import Image

SRC = 'upload/University Facade with Kampus Berdampak Sign.png'
OUT = 'public/kampus-berdampak.jpg'

im = Image.open(SRC).convert('RGB')
W, H = im.size  # 1491x1055

# Kartu desktop rasio 16/10.5 (sama dengan .hero::after) — fokus bangunan + papan nama.
aspect = 16 / 10.5
h = H - 250              # buang sebagian besar langit, sisakan sedikit di atas papan nama
w = int(h * aspect)      # ~1227
cx = 820                 # pusat papan nama "UNIVERSITAS TULUNGAGUNG"
x0 = max(0, min(W - w, cx - w // 2))
box = (x0, 250, x0 + w, 250 + h)
card = im.crop(box)
if card.width > 1280:    # cukup untuk tampilan retina kartu ≤430px
    card = card.resize((1280, int(1280 * h / w)), Image.LANCZOS)
card.save(OUT, 'JPEG', quality=84, optimize=True, progressive=True)
print('kartu:', card.size, box)

# Varian lebar untuk banner mobile (16:9) — crop terpisah agar komposisi tetap bagus.
aspect_m = 16 / 9
wm = W
hm = int(W / aspect_m)   # ~839
ym = max(0, min(H - hm, 320))  # mulai sedikit di bawah puncak atap
mob = im.crop((0, ym, W, ym + hm))
if mob.width > 1400:
    mob = mob.resize((1400, int(1400 * hm / W)), Image.LANCZOS)
mob.save('public/kampus-berdampak-wide.jpg', 'JPEG', quality=84, optimize=True, progressive=True)
print('banner:', mob.size, (0, ym, W, ym + hm))

import os
for f in (OUT, 'public/kampus-berdampak-wide.jpg'):
    print(f, '%.0f KB' % (os.path.getsize(f) / 1024))
