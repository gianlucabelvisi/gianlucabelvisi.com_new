"""Wind Waker ground (2026-12-06): python3 stylise.py   (after web_assets.py, before assemble.py)
Gianluca: 'every time I go to the terrain I see a lot of roughness… elements that overlap in a weird way. It doesn't feel
like proper terrain. In Zelda Wind Waker all the terrain has its own intent' (Cicci's bar, the harbour). The ground colours
came straight from photos (Sentinel-2, Esri): every bush shadow, car and speck was a blotch. Here each colour texture is
re-painted from a small palette: the photo is blurred (features under ~6 m go), every pixel gets the nearest palette colour,
the class maps are smoothed (no speckle) and blended with a narrow edge, so the ground reads as clean zones with crisp
edges: black lava, brown-grey rock, pale stone and gravel, straw, olive grass, green, dark macchia, red tufo.
A little of the large-scale light/dark of the photo (> ~25 m) is kept so slopes and fields don't go flat.
Works on: terrain.webp, coast_atlas.webp (alpha kept), coast_detail.webp (alpha kept), site_bue.webp, site_lago.webp.
"""
import json, sys
import numpy as np
from PIL import Image
from scipy import ndimage
Image.MAX_IMAGE_PIXELS = None

PAL = np.array([                       # sRGB 0..255
    (52, 47, 45),     # 0 black lava
    (98, 90, 83),     # 1 brown-grey rock
    (150, 142, 131),  # 2 grey stone
    (196, 188, 170),  # 3 pale stone / gravel
    (224, 216, 198),  # 4 paving / sand
    (186, 168, 118),  # 5 straw
    (147, 148, 90),   # 6 olive grass
    (103, 123, 70),   # 7 green
    (68, 89, 51),     # 8 dark macchia
    (118, 62, 48),    # 9 red tufo
    (55, 120, 140),   # 10 water (lake, pools in photos)
], float)

def _lab(rgb):                          # rgb 0..1 -> rough Lab (good enough for nearest colour)
    c = np.where(rgb > 0.04045, ((rgb + 0.055) / 1.055) ** 2.4, rgb / 12.92)
    M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = c @ M.T / np.array([0.9505, 1.0, 1.089])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)

PLAB = _lab(PAL / 255)

def stylise(rgb, px, keep=0.15, k=9, seed=1, mask=None):
    """rgb float 0..1 (h, w, 3), px = metres per pixel -> posterised rgb. The palette is the texture's own: k-means on the
    blurred colours (so a field stays its own olive, the lava its own black), each cluster painted flat in its centre colour"""
    from scipy.cluster.vq import kmeans2
    s = max(0.6, 1.5 / px)
    bl = np.stack([ndimage.gaussian_filter(rgb[..., c], s) for c in range(3)], -1)
    L = _lab(bl)
    flat = L.reshape(-1, 3) if mask is None else L[mask]; rng = np.random.default_rng(seed)
    smp = flat[rng.choice(len(flat), min(len(flat), 60000), replace=False)]
    C, _ = kmeans2(smp * np.array([1.0, 1.4, 1.4]), k, seed=seed, minit='++', iter=25)
    C = C / np.array([1.0, 1.4, 1.4])
    L = L.astype(np.float32); W3 = np.array([1.0, 1.4, 1.4], np.float32)
    def d2j(j): return (((L - C[j].astype(np.float32)) ** 2) * W3).sum(-1)
    dmin = np.full(L.shape[:2], np.inf, np.float32); lab = np.zeros(L.shape[:2], np.int16)
    for j in range(k):                                          # memory: one class at a time (the coast atlas is 3840 px square)
        d = d2j(j); m = d < dmin; dmin[m] = d[m]; lab[m] = j
    mk = np.ones(lab.shape, bool) if mask is None else mask
    cols = np.array([bl[(lab == j) & mk].mean(0) if ((lab == j) & mk).any() else np.zeros(3) for j in range(k)])
    g = cols.mean(-1, keepdims=True); cols = np.clip(g + (cols - g) * 1.18, 0, 1).astype(np.float32)
    sm = max(0.5, 1.5 / px)                                     # smooth the class maps: no speckle, narrow soft edges
    acc = np.zeros(L.shape[:2] + (3,), np.float32); wsum = np.zeros(L.shape[:2], np.float32)
    for j in range(k):
        w = ndimage.gaussian_filter(np.exp(-(d2j(j) - dmin) / 40.0), sm) ** 8
        acc += w[..., None] * cols[j]; wsum += w
    out = acc / np.maximum(wsum, 1e-12)[..., None]
    big = max(1.0, 25.0 / px)                                   # large-scale light and dark of the photo, a little
    lum = 0.3 * rgb[..., 0] + 0.59 * rgb[..., 1] + 0.11 * rgb[..., 2]
    lo = 0.3 * out[..., 0] + 0.59 * out[..., 1] + 0.11 * out[..., 2]
    lb, lob = ndimage.gaussian_filter(lum, big), ndimage.gaussian_filter(lo, big)
    out = out * (1 + keep * np.clip((lb - lob) / np.maximum(lob, 0.05), -1, 1))[..., None]
    return np.clip(out, 0, 1)

def run(path, px, alpha=False, q=86, k=9):
    im = Image.open(path); a = np.asarray(im.convert('RGBA' if alpha else 'RGB')).astype(np.float32) / 255
    rgb = stylise(a[..., :3], px, k=k, mask=(a[..., 3] > 0.05) if alpha else None)
    if alpha: a[..., :3] = rgb; Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), 'RGBA').save(path, quality=q, method=6)
    else: Image.fromarray((rgb * 255).astype(np.uint8)).save(path, quality=q, method=6)
    print('stylised', path, im.size, '%.2f m/px' % px)

if __name__ == '__main__':
    A = 'web/assets/'
    if len(sys.argv) > 1:                                       # test: stylise.py in.png out.png px
        im = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32) / 255
        Image.fromarray((stylise(im, float(sys.argv[3])) * 255).astype(np.uint8)).save(sys.argv[2]); sys.exit()
    M = json.load(open(A + 'meta.json'))
    run(A + 'terrain.webp', (M['nx'] - 1) * M['cell'] / Image.open(A + 'terrain.webp').width, k=10)
    ca = M['coastAtlas']; run(A + 'coast_atlas.webp', ca['tile'] / (ca['slot'] - 2 * ca['gutter']), alpha=True)
    cd = M.get('coastDetail')
    if cd: run(A + 'coast_detail.webp', (cd['x1'] - cd['x0']) / Image.open(A + 'coast_detail.webp').width, alpha=True)
    for nm in M.get('sites', []):
        import gzip, struct
        raw = open(A + 'site_%s.bin' % nm, 'rb').read()
        try: raw = gzip.decompress(raw)
        except OSError: pass
        _, _, res, nx_, _ = struct.unpack('<3f2H', raw[:16])
        run(A + 'site_%s.webp' % nm, res * nx_ / Image.open(A + 'site_%s.webp' % nm).width)
