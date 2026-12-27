"""Punta San Leonardo to the Perimetrale (Gianluca, 2026-12-23: 'this is reef area, not green'): traced on the aerial photo.
From the water in: a black lava reef 20-40 m wide, the pale footpath along its top, then low brown heath up to the road.
Extends coast_detail.webp 120 m to the west (meta.coastDetail) and sets the plant classes in detail.bin.
Run after coast_overlay.py / stylise.py, from the project folder: python3 sites/reef_leonardo.py"""
import gzip, json, struct, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
M = json.load(open('web/assets/meta.json')); cd = M['coastDetail']; im = Image.open('web/assets/coast_detail.webp').convert('RGBA')
if cd['x0'] == -4000.0:                                            # 1 m/px; 120 m more in the west
    w = Image.new('RGBA', (im.size[0] + 120, im.size[1]), (0, 0, 0, 0)); w.paste(im, (120, 0)); im = w; cd['x0'] = -4120.0; json.dump(M, open('web/assets/meta.json', 'w'), separators=(',', ':'))
X0, Y1 = cd['x0'], cd['y1']; P = lambda px, py: (-3862.1 + (px - 382) * .525, 5759.8 - (py - 383) * .525)    # pixels of the aerial (0.525 m)
edge = [P(*q) for q in [(-110, 560), (-50, 548), (0, 545), (60, 560), (130, 580), (200, 592), (250, 590), (300, 560), (350, 510), (400, 465), (450, 435), (510, 395), (560, 368), (620, 355), (650, 343), (700, 310), (764, 268)]]
back = [P(*q) for q in [(-110, 574), (-50, 562), (0, 560), (60, 577), (130, 596), (200, 607), (250, 606), (310, 582), (370, 530), (420, 485), (470, 456), (530, 416), (600, 378), (655, 352), (706, 318), (770, 276)]]
road = [P(*q) for q in [(764, 316), (700, 366), (640, 408), (560, 470), (500, 515), (470, 560), (450, 610), (430, 660), (410, 720), (405, 760), (404, 800), (388, 850), (300, 872), (230, 850), (110, 800), (0, 790), (-110, 790)]]
S = 2; W, H = im.size
def mask(poly, r):
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).polygon([(x - X0, Y1 - y) for x, y in poly], fill=255); return nd.gaussian_filter(np.asarray(m) / 255., r)
sea = [(-4120, 5990), (-3661, 5990)]
XX, YY = np.meshgrid(X0 + np.arange(W) + .5, Y1 - np.arange(H) - .5); rng = np.random.default_rng(8)
nz = lambda s: (lambda n: n / n.std())(nd.gaussian_filter(rng.standard_normal((H, W)), s)); n1, n2, n3 = nz(3), nz(7), nz(1.6)
wob = 1.6 * nz(4)                                                  # uneven edges
lava, path, heath = mask(sea + edge[::-1], 0.6), mask(edge + back[::-1], 0.6), mask(back + road, 1.2)
lava, path, heath = (np.clip((nd.gaussian_filter(m, 1.5) + 0.05 * wob - 0.5) * 3 + 0.5, 0, 1) for m in (lava, path, heath))
c = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
def zones(n, cols, cuts): o = np.zeros((H, W, 3)) + c(cols[0]); [o.__setitem__(n > k, c(q)) for q, k in zip(cols[1:], cuts)]; return np.stack([nd.gaussian_filter(o[..., i], .6) for i in range(3)], -1)
L = zones(n1 + .5 * n3, ['#2b2927', '#393633', '#4a4641', '#5b554d'], [-.7, .35, 1.35]); T = zones(n2, ['#c3b08c', '#cfbd9a'], [0]); B = zones(n2 + .4 * n1, ['#7d705a', '#8b7d63', '#9a8b6d'], [-.4, .8])
A = np.asarray(im).astype(float); fade = np.clip((XX + 4118) / 24, 0, 1) * np.clip((-3668 - XX) / 40, 0, 1)
for m, q in ((heath, B), (lava, L), (path, T)):
    k = (m * fade)[..., None]; a0 = A[..., 3:] / 255; a = k + a0 * (1 - k); A[..., :3] = np.where(a > 1e-4, (q * k + A[..., :3] * a0 * (1 - k)) / np.maximum(a, 1e-4), A[..., :3]); A[..., 3:] = a * 255
Image.fromarray(np.round(A).clip(0, 255).astype('u1'), 'RGBA').save('web/assets/coast_detail.webp', quality=88, method=6, exact=True)
b = open('web/assets/detail.bin', 'rb').read(); gz = b[:2] == b'\x1f\x8b'; r = bytearray(gzip.decompress(b) if gz else b); nx, ny = struct.unpack('<2I', r[:8]); C = np.frombuffer(bytes(r[16:16 + nx * ny]), 'u1').reshape(ny, nx).copy(); n = 0
for i in range(ny):
    y = M['y0'] + i * 10
    if not 5470 < y < 5990: continue
    for j in range(int((-4120 - M['x0']) / 10), int((-3661 - M['x0']) / 10)):
        x = M['x0'] + j * 10; u, v = int(x - X0), int(Y1 - y)
        if C[i, j] == 0 or not (0 <= u < W and 0 <= v < H): continue
        if max(lava[v, u], path[v, u]) > .5: C[i, j] = 7; n += 1
        elif heath[v, u] > .5: C[i, j] = 9 if (i * 7 + j * 3) % 5 == 0 else 12; n += 1
r[16:16 + nx * ny] = C.tobytes(); open('web/assets/detail.bin', 'wb').write(gzip.compress(bytes(r), 9) if gz else bytes(r)); print('classes set', n, 'image', im.size)
