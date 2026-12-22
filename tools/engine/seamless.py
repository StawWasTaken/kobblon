"""Make the line-drawn materials tile without a visible join.

Measured per axis against that axis' own neighbouring-pixel difference
(comparing a vertical seam to a horizontal one is what made wood and
planks look broken when they tile fine), brick joins vertically about
three times worse than its own detail, and marble on both axes. On a
wall that is a hard line straight across, repeated every tile.

The trick is to blend in a copy of the image rolled along the bad axis.
A rolled copy is continuous exactly where the original is not, because
its own join sits somewhere in the middle. The offset is CHOSEN rather
than taken as half: half landed on a mortar line in brick and made the
join worse than leaving it alone. The quietest line in the picture is
the one to hide a join behind.

Run once. Running it twice blends twice; git holds the originals.
"""
from PIL import Image
import numpy as np

BAND = 40

def edge(a, axis):
    n = a.shape[axis]
    lo = a.take(0, axis=axis); hi = a.take(n - 1, axis=axis)
    mid = a.take(n // 2, axis=axis); nxt = a.take(n // 2 + 1, axis=axis)
    return np.abs(hi - lo).mean(), np.abs(mid - nxt).mean()

def quietest(a, axis):
    """Where the picture changes least from one line to the next."""
    n = a.shape[axis]
    best, score = n // 2, None
    for k in range(BAND, n - BAND):
        d = np.abs(a.take(k, axis=axis) - a.take(k - 1, axis=axis)).mean()
        if score is None or d < score: best, score = k, d
    return best

def heal(a, axis):
    n = a.shape[axis]
    rolled = np.roll(a, -quietest(a, axis), axis=axis)
    t = np.arange(n)
    m = np.clip(np.minimum(t, n - t) / BAND, 0, 1)
    m = m * m * (3 - 2 * m)
    shape = [1, 1, 1]; shape[axis] = n
    return a * m.reshape(shape) + rolled * (1 - m.reshape(shape))

for name in ['brick', 'planks', 'wood', 'cobble', 'marble', 'pebble', 'plate',
             'slate', 'concrete', 'sand', 'grass']:
    path = f'public/engine/textures/{name}.webp'
    a = np.asarray(Image.open(path).convert('RGB')).astype(float)
    did = []
    for axis, label in ((0, 'y'), (1, 'x')):
        seam, nb = edge(a, axis)
        if seam > nb * 1.8:
            a = heal(a, axis); did.append(label)
    if not did:
        print(f'{name:9s} already tiles'); continue
    out = []
    for axis, label in ((0, 'y'), (1, 'x')):
        seam, nb = edge(a, axis)
        out.append(f'{label} {seam:5.2f} vs {nb:5.2f} = {seam / max(nb, 0.01):4.1f}x')
    print(f'{name:9s} healed {",".join(did):3s}  ' + '   '.join(out))
    Image.fromarray(np.clip(a, 0, 255).astype('uint8')).save(path, quality=93, method=6)
