"""Soften the ink in the line-drawn materials.

Staw, looking at brick, planks and wood: "it looks like the textures
have HEAVY strokes ... while the rest of the textures dont have this
issue". He is right, and it is the art rather than the renderer. Those
three are drawn: a brick grid, plank seams with nails, wood grain, all
with hard dark outlines. Cobble and pebble are stippled all over, so
their detail reads as a surface instead of as pen work.

Measured, the three are the outliers on peak gradient against average
gradient (brick 7.4, planks 8.2, where cobble is 3.8): isolated hard
lines rather than detail everywhere.

This pulls everything below the midpoint back towards it, so a stroke
stays a stroke and stops being ink. Anything above the midpoint is left
exactly alone, so the field of the material does not shift.

Run once. Running it twice softens twice; git holds the originals.
"""
from PIL import Image
import numpy as np
import sys

# How far each one's darks come back towards the midpoint.
STRENGTH = {'brick': 0.55, 'planks': 0.55, 'wood': 0.45}

for name, strength in STRENGTH.items():
    path = f'public/engine/textures/{name}.webp'
    a = np.asarray(Image.open(path).convert('RGB')).astype(float)
    grey = a.mean(2)
    mid = np.percentile(grey, 50)
    # Only below the midpoint, and in proportion to how far below.
    below = np.clip((mid - grey) / max(mid, 1), 0, 1)[:, :, None]
    out = a + (mid - a) * below * strength
    out = np.clip(out, 0, 255).astype('uint8')
    p1o, p1n = np.percentile(grey, 1), np.percentile(out.mean(2), 1)
    print(f'{name:7s} midpoint {mid:5.1f}  darkest 1% {p1o:5.1f} -> {p1n:5.1f}')
    Image.fromarray(out).save(path, quality=93, method=6)
