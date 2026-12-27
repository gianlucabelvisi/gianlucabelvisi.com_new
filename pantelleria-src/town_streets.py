"""Town street level (2026-12-23): one ground and one road surface for the town, instead of a ribbon per street over a 10 m grid.
in : work/town_dump.json (tests/dump_town.mjs), assets/terrain.webp, assets/meta.json
out: assets/site_town.bin/.json/.webp  1.5 m ground graded to the streets (same format as the coast sites)
     assets/streets.bin                meshes (asphalt, paving, pavements, kerbs, markings, island) + a 0.75 m class mask
"""
import json, math, gzip, struct, sys
import numpy as np
from scipy import ndimage
from scipy.spatial import cKDTree
from shapely.geometry import Polygon, LineString, Point, MultiPolygon, box, MultiLineString
from shapely.ops import unary_union
from shapely.strtree import STRtree
from shapely import prepare, contains_xy, make_valid
import mapbox_earcut as earcut
d = json.load(open('work/town_dump.json')); bx0, by0, bx1, by1 = d['bb']; RES = 1.5
Zone = Polygon(d['zone']).buffer(0)
H1 = np.array(d['H'], np.float64).reshape(d['ny'], d['nx']) / 100          # bicubic ground, 1 m cells
roads = [r for r in d['roads'] if not r['lift']]
for r in roads: r['surf'] = 2 if r['i'] == 1777 else r['surf']     # a 7 m stub across the banchina, tagged as a dirt track (Gianluca: 'misplaced dirt road')
for r in roads: r['P'] = np.array(r['pts']).reshape(-1, 3); r['len'] = float(np.hypot(*np.diff(r['P'][:, :2], axis=0).T).sum())
# Via Borgo Italia by the slipway (Gianluca, 2026-12-23: 'too elevated, this area is flatter'): the elevation data has the road at 5-6 m where Street
# View shows it about level with the quay. Lowered by up to 1.8 m there, back to nothing at the junction in the west and by the hotel in the east.
_w = next(r for r in roads if r['i'] == 427)['P']; _wl = LineString(_w[:, :2])
for r in roads:
    for q in r['P']:
        t_ = _wl.project(Point(q[0], q[1])); n_ = _wl.interpolate(t_); f_ = max(0.0, 1 - max(0.0, n_.distance(Point(q[0], q[1])) - 4) / 26); q[2] += f_ * float(np.interp(n_.x, [-4506, -4488, -4471, -4453, -4436, -4412], [0, -1.4, -1.8, -1.3, -0.7, 0]))
def ground(x, y): return ndimage.map_coordinates(H1, [np.asarray(y) - by0 - 0.5, np.asarray(x) - bx0 - 0.5], order=1, mode='nearest')
# roundabouts: a short closed loop of a main road
loops = [r for r in roads if r['tier'] == 0 and r['len'] < 60 and np.hypot(*(r['P'][0, :2] - r['P'][-1, :2])) < 1]
RND = []
for r in loops:
    q = r['P'][:-1]; c = q[:, :2].mean(0); R = np.hypot(*(q[:, :2] - c).T).mean(); RND.append((c, max(R, 6.0), q[:, 2].mean())); r['skip'] = True
print('roundabouts', [(tuple(np.round(c, 1)), round(R, 1)) for c, R, z in RND])
S = [r for r in roads if r['tier'] <= 2]
# ---- 1 ground -------------------------------------------------------------------------------------------------------
nx, ny = int((bx1 - bx0) / RES), int((by1 - by0) / RES)
X, Y = np.meshgrid(bx0 + (np.arange(nx) + 0.5) * RES, by0 + (np.arange(ny) + 0.5) * RES)
DEM = ground(X, Y); num = np.zeros_like(DEM); den = np.zeros_like(DEM); edge = np.full_like(DEM, 1e9)
def smooth(z, s=3):
    k = np.exp(-0.5 * (np.arange(-3 * s, 3 * s + 1) / s) ** 2); k /= k.sum(); p = np.pad(z, 3 * s, mode='reflect', reflect_type='odd') if len(z) > 3 * s + 1 else None
    return z if p is None else np.convolve(p, k, 'valid')
def dens(P, st=1.0):
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]; n = max(2, int(s[-1] / st) + 1); t = np.linspace(0, s[-1], n)
    return np.c_[[np.interp(t, s, P[:, k]) for k in range(3)]].T
pts, zs, hw = [], [], []
for r in S:
    if r.get('skip'): continue
    q = dens(r['P']); z = smooth(q[:, 2]) if len(q) > 12 else q[:, 2]
    z = z + (q[:, 2] - z) * np.exp(-np.minimum(np.arange(len(q)), np.arange(len(q))[::-1]) / 4.0)   # ends keep their node level
    pts.append(q[:, :2]); zs.append(z); hw.append(np.full(len(q), r['w'] / 2))
for c, R, z in RND:
    a = np.linspace(0, 2 * np.pi, 60); pts.append(np.c_[c[0] + np.cos(a) * R, c[1] + np.sin(a) * R]); zs.append(np.full(60, z)); hw.append(np.full(60, 3.6))
    g = np.linspace(-R, R, 9); gx, gy = np.meshgrid(g, g); m = np.hypot(gx, gy) < R; pts.append(np.c_[c[0] + gx[m], c[1] + gy[m]]); zs.append(np.full(m.sum(), z)); hw.append(np.full(m.sum(), 1.0))
pts, zs, hw = np.vstack(pts), np.concatenate(zs), np.concatenate(hw)
T = cKDTree(pts); D, I = T.query(np.c_[X.ravel(), Y.ravel()], k=24, distance_upper_bound=24)
ok = np.isfinite(D); I2 = np.where(ok, I, 0); e = np.where(ok, D - hw[I2], 1e9); w = np.where(ok, np.exp(-(np.maximum(e, 0) + 0.25 * np.minimum(np.where(ok, D, 0), 8)) / 0.9), 0)
E = e.min(1).reshape(DEM.shape); Wt = w.sum(1); ZR = np.where(Wt > 0, (w * zs[I2]).sum(1) / np.maximum(Wt, 1e-300), 0).reshape(DEM.shape)
near = E < 1e8; ZR = np.where(near, ZR, DEM)
# smooth the road field a little where roads merge
m = near.astype(float); ZR = np.where(near, ndimage.gaussian_filter(ZR * m, 1.0) / np.maximum(ndimage.gaussian_filter(m, 1.0), 1e-6), DEM)
diff = DEM - ZR; reach = np.clip(4 + 3.0 * np.abs(diff), 5, 14); t = np.clip((E - 2.0) / reach, 0, 1); t = t * t * (3 - 2 * t)
G = ZR + diff * t
prom = [Polygon(p).buffer(0) for p in d['prom']]
k_ = min(range(len(prom)), key=lambda i: prom[i].distance(Point(-4475, 5131)))                     # the slipway's apron runs right up to the road: no grass between
band = Polygon([(x, _wl.interpolate(_wl.project(Point(x, 5112))).y) for x in range(-4503, -4437, 4)] + [(-4441, 5122), (-4487, 5122), (-4491.1, 5121), (-4503, 5125)]).buffer(0)
band = band.difference(unary_union([LineString(r['P'][:, :2]).buffer(r['w'] / 2 + 0.05) for r in roads if r['tier'] < 3])).buffer(0)
print('apron band m2', round(band.area), 'prom', round(prom[k_].area), 'touch', band.distance(prom[k_]))
prom[k_] = max((g for g in getattr(prom[k_].union(band).buffer(0.3).buffer(-0.3), 'geoms', [prom[k_].union(band).buffer(0.3).buffer(-0.3)])), key=lambda g: g.area)
PROM = unary_union(prom) if prom else Polygon()
prepare(Zone); prepare(PROM)
BANK = Polygon([(-4500, 5111), (-4511, 5114.5), (-4524, 5117.5), (-4527.5, 5134.5), (-4519, 5142), (-4494, 5152), (-4460, 5134), (-4438, 5137), (-4438, 5112)])      # the yard by the slipway and the bank west of it: outside the town's zone, but graded with it
prepare(BANK); inB = contains_xy(BANK, X, Y); inZ = contains_xy(Zone, X, Y) | inB; inP = contains_xy(PROM, X, Y)
print('prom m2', round(PROM.area))
OFF = 0.12 * np.clip((E - 1.0) / 1.6, 0, 1)                       # eased in from the tarmac's edge: a sudden step there stuck out through the road between its vertices
G = np.where(inP, np.minimum(G, ZR - OFF), G)
G = np.where(inP, np.minimum(G, np.maximum(-1.5, ZR - OFF - np.where(X < -4478, 0.7, 0.26) * np.maximum(0, ndimage.distance_transform_edt(inP) * RES - 1.5) * np.clip((-4398 - X) / 10, 0, 1))), G)     # falling away from the road's edge faster than the apron does: nothing of the ground shows through the low apron by the slipway
_up = np.maximum(ZR - 1.3, 0); LV = 1.3 + _up * (1 - np.minimum(1, np.maximum(E - 1.0, 0) / np.maximum(8, _up * 5)))      # the yard's level, as promZS in the viewer: 1 in 5 down from the road, then flat
inB &= E > 0.0                                          # not the road itself
G = np.where(inB & inP, np.minimum(G, np.where((E > 6) & (ndimage.distance_transform_edt(inP) * RES > 3), -1.5, LV - OFF)), np.where(inB, np.minimum(G, LV + 0.35 * ndimage.distance_transform_edt(~inP) * RES), G))
dist_edge = ndimage.distance_transform_edt(np.pad(inZ | inP | (DEM < 0.45), 1))[1:-1, 1:-1] * RES       # meet the ordinary ground at the zone's border
for T_ in json.load(open('web/assets/town.json'))['terraces']:                                      # under a raised terrace the ground stays out of the way
    q_ = Polygon(T_['pts']).buffer(-0.8); G = np.where(contains_xy(q_, X, Y), np.minimum(G, 4.2), G)
b = np.clip((dist_edge - 2) / 14, 0, 1); b = np.where(inB, np.maximum(b, np.clip(ndimage.distance_transform_edt(inB) * RES / 5, 0, 1)), b); G = DEM + (G - DEM) * b
cls = np.array(d['C']).reshape((d['ny'] + 1) // 2, (d['nx'] + 1) // 2); C2 = cls[np.clip(((Y - by0) / 2).astype(int), 0, cls.shape[0] - 1), np.clip(((X - bx0) / 2).astype(int), 0, cls.shape[1] - 1)]
sea = ndimage.binary_dilation((DEM < 0.45), iterations=2) & ~(E < 3); use = inZ & ~sea
use = ndimage.binary_opening(use, iterations=2) | (use & (E < 4))
use |= inP & (X > -4506) & (X < -4425) & (Y < 5123)      # the town's own ground goes on under the slipway's apron, so its border isn't along the road
print('cells', use.sum(), 'cut/fill m', round(float((G - DEM)[use].min()), 2), round(float((G - DEM)[use].max()), 2))
Zi = np.where(use, np.round(G * 100), -32768).astype('<i2')
open('web/assets/site_town.bin', 'wb').write(gzip.compress(struct.pack('<fffHH', bx0, by0, RES, nx, ny) + Zi.tobytes(), 9))
json.dump({}, open('web/assets/site_town.json', 'w'))
from PIL import Image, ImageDraw
M = json.load(open('web/assets/meta.json')); im = Image.open('web/assets/terrain.webp').convert('RGB'); W_, H_ = im.size
mx0, my0 = M['x0'], M['y0']; mx1, my1 = mx0 + (M['nx'] - 1) * M['cell'], my0 + (M['ny'] - 1) * M['cell']
crop = (int((bx0 - mx0) / (mx1 - mx0) * W_), int((my1 - (by0 + ny * RES)) / (my1 - my0) * H_), int((bx0 + nx * RES - mx0) / (mx1 - mx0) * W_), int((my1 - by0) / (my1 - my0) * H_))
im.crop(crop).resize((1024, int(1024 * ny / nx)), Image.BICUBIC).save('web/assets/site_town.webp', quality=82)
# ---- 2 streets ------------------------------------------------------------------------------------------------------
line = lambda r: LineString(r['P'][:, :2])
blds = unary_union([Polygon(q['pts']).buffer(0) for q in d['bld'] if len(q['pts']) > 2 and q['n'] not in (15083, 8970)]).buffer(0)
rib = lambda rs: unary_union([line(r).buffer(r['w'] / 2, cap_style='round', join_style='round', quad_segs=6) for r in rs])
disc = unary_union([Point(*c).buffer(R + 3.6, quad_segs=24) for c, R, z in RND]) if RND else Polygon()
A = unary_union([rib([r for r in S if r['surf'] == 0 and not r.get('skip')]), disc])
B = rib([r for r in S if r['surf'] in (2, 3) and not r.get('skip')]); D1 = rib([r for r in S if r['surf'] == 1])
PATHS = unary_union([line(r).buffer(0.8, cap_style='round', join_style='round', quad_segs=5) for r in roads if r['tier'] == 3 and r['surf'] != 3 and r['w'] >= 1.2])   # paved footpaths; the stairs are built as stairs
TER = unary_union([Polygon(T_['pts']).buffer(0) for T_ in json.load(open('web/assets/town.json'))['terraces']])   # raised terraces: no road, path or pavement across them
PATHS = PATHS.difference(TER)
def fillet(P, r): return P.buffer(r, quad_segs=6).buffer(-2 * r + 0.0, quad_segs=6).buffer(r, quad_segs=6) if False else P.buffer(r, quad_segs=6).buffer(-r, quad_segs=6)
A = fillet(A, 2.4).difference(blds.buffer(0.15)).union(A).buffer(0)
A = unary_union([Polygon(g.exterior, [h for h in g.interiors if Polygon(h).area > 7]) for g in (A.geoms if A.geom_type == 'MultiPolygon' else [A])])   # no slivers left between lanes
All = fillet(unary_union([A, B, D1]), 2.4).difference(blds.buffer(0.15)).union(unary_union([A, B, D1]))
B = All.difference(A).difference(D1.difference(A)).buffer(-0.05).buffer(0.05); D1 = D1.difference(A).difference(B)
PT = PATHS.intersection(Zone).difference(unary_union([A, B, D1])).difference(blds).difference(unary_union([Polygon(q_).buffer(0) for q_ in d['piazzas']])).difference(PROM)
A, B, D1 = (g.difference(TER) for g in (A, B, D1)); B, D1 = B.difference(PROM.buffer(0.02)), D1.difference(PROM.buffer(0.02));     # the quay has its own paving: footpaths along it are not drawn on top
C = unary_union([A, B, D1])
islands = [(Point(*c), R) for c, R, z in RND]; ISL = unary_union([p.buffer(max(1.8, R - 3.4), quad_segs=20) for p, R in islands]) if islands else Polygon()
A = A.difference(ISL)
# pavements: where the town had them, but following the one road edge, rounded at the corners, never across a road
side = []
for rb in d['side']:
    for a, b_ in zip(rb, rb[1:]):
        q = Polygon([a[:2], b_[:2], b_[2:], a[2:]]);
        if q.area > 0.02: side.append(make_valid(q))
side = unary_union(side).buffer(0.3); P = side.union(C.buffer(1.45).intersection(side.buffer(1.8)))
# and right up to the houses where they stand close to the street: no bare strips between the road and the doorsteps
houses = unary_union([Polygon(q['pts']).buffer(0) for q in d['bld'] if len(q['pts']) > 2 and q['town'] and q['n'] not in (15083, 8970)])
P = P.union(C.buffer(5.5).intersection(houses.buffer(4.2, join_style='mitre')))
P = P.difference(C).difference(blds).difference(PROM.buffer(0.2)).difference(ISL)
P = P.buffer(1.2, quad_segs=4).buffer(-1.2, quad_segs=4).difference(C.buffer(0.001)).difference(blds).difference(PROM.buffer(0.2)).difference(ISL)
P = P.buffer(-0.42, join_style='mitre').buffer(0.42, quad_segs=5).difference(C).difference(blds)
for fx, fy in [(-4490, 5103)]:                      # open lots paved from kerb to kerb: where the petrol station stood
    lot = Point(fx, fy).buffer(26).difference(unary_union([C, P.buffer(-0.02), PROM])).difference(blds)
    g_ = next((g for g in (lot.geoms if hasattr(lot, 'geoms') else [lot]) if g.contains(Point(fx, fy))), None); print('lot m2', g_ and round(g_.area))
    if g_ is not None and g_.area < 700: P = P.union(g_.buffer(0.05)).difference(C)
for fx, fy in [(-4507, 5122), (-4502, 5120)]:       # and the bare ground between the road and the slipway's yard: tarmac (aerial photo)
    lot = Point(fx, fy).buffer(34).difference(unary_union([C, P.buffer(-0.02), PROM])).difference(blds); g_ = next((g for g in (lot.geoms if hasattr(lot, 'geoms') else [lot]) if g.contains(Point(fx, fy))), None); print('yard lot m2', g_ and round(g_.area))
    if g_ is not None and g_.area < 1500: A = A.union(g_.buffer(0.05)).buffer(0); C = C.union(g_.buffer(0.05)).buffer(0); P = P.difference(C)
polys = lambda G_: [g for g in (G_.geoms if hasattr(G_, 'geoms') else [G_]) if g.geom_type == 'Polygon' and g.area > 0.01]
P = unary_union([g for g in polys(P.difference(TER)) if g.area > 5]).simplify(0.04)
PT = unary_union([g for g in polys(PT.difference(P.buffer(0.02))) if g.area > 1.5]); B = unary_union([B, PT])
SQ = unary_union([Polygon(q_).buffer(0) for q_ in d['piazzas']]).difference(unary_union([A, B, D1, P, ISL])).difference(blds).difference(PROM).difference(TER)
for n in ('A', 'B', 'D1', 'P', 'ISL', 'SQ'): globals()[n] = globals()[n].intersection(Zone)
print('m2 asphalt %d paving %d dirt %d pavement %d' % (A.area, B.area, D1.area, P.area))
def mesh(G_, cell=2.5):   # cut in cells so it follows the ground
    out = []
    def rec(g, x0, y0, x1, y1):
        if g.is_empty: return
        if x1 - x0 <= cell + 1e-6 and y1 - y0 <= cell + 1e-6:
            for p in polys(g):
                rings = [np.array(p.exterior.coords)[:-1]] + [np.array(h.coords)[:-1] for h in p.interiors]; v = np.vstack(rings).astype(np.float64); ends = np.cumsum([len(q) for q in rings]).astype(np.uint32)
                k = earcut.triangulate_float64(v, ends).reshape(-1, 3)
                for a, b_, c in k:
                    u, w_, q = v[a], v[b_], v[c]; s = (w_[0] - u[0]) * (q[1] - u[1]) - (w_[1] - u[1]) * (q[0] - u[0])
                    if abs(s) < 1e-5: continue
                    out.extend([u, w_, q] if s > 0 else [u, q, w_])
            return
        if x1 - x0 >= y1 - y0: xm = x0 + cell * math.ceil((x1 - x0) / cell / 2); parts = [(x0, y0, xm, y1), (xm, y0, x1, y1)]
        else: ym = y0 + cell * math.ceil((y1 - y0) / cell / 2); parts = [(x0, y0, x1, ym), (x0, ym, x1, y1)]
        for q in parts:
            h = g.intersection(box(*q))
            if not h.is_empty: rec(h, *q)
    for g in polys(G_):
        x0, y0, x1, y1 = g.bounds; x0, y0 = math.floor(x0 / cell) * cell, math.floor(y0 / cell) * cell
        rec(g, x0, y0, x0 + cell * math.ceil((x1 - x0) / cell + 1e-9), y0 + cell * math.ceil((y1 - y0) / cell + 1e-9))
    return np.array(out).reshape(-1, 2) if out else np.zeros((0, 2))
# kerbs: every pavement edge that touches the road, and the island's rim; segments with the road on their left (-> face normal)
def kerbs(G_, road):
    out = []; near = road.buffer(0.12); prepare(near)
    for g in polys(G_):
        for ring in [g.exterior] + list(g.interiors):
            q = np.array(ring.segmentize(2.0).coords)
            if (ring.is_ccw) != (ring is g.exterior): q = q[::-1]           # solid on the left
            for a, b_ in zip(q, q[1:]):
                L = np.hypot(*(b_ - a));
                if L < 0.03: continue
                on = near.contains(Point(*(a + b_) / 2)); out.append([*a, *b_, 1.0 if on else 0.0])
    return np.array(out) if out else np.zeros((0, 5))
# markings
mark = []
def dash(ls, on, off, w, start=0.0):
    L = ls.length; s = start
    while s + on * 0.6 < L:
        seg = [ls.interpolate(min(L, s + k * on / 3)) for k in range(4)]; mark.append(LineString(seg).buffer(w / 2, cap_style='flat')); s += on + off
lines = lambda g: [q for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type == 'LineString' and q.length > 0.5]
idx = {r['i']: line(r).buffer(r['w'] / 2) for r in S if not r.get('skip')}; tree_r = [r for r in S if not r.get('skip')]; tree = STRtree([idx[r['i']] for r in tree_r])
RB = disc.buffer(1.0)
def goes_on(P, Q):
    for a, a2 in ((P[0, :2], P[min(2, len(P) - 1), :2]), (P[-1, :2], P[max(-3, -len(P)), :2])):
        for b_, b2 in ((Q[0, :2], Q[min(2, len(Q) - 1), :2]), (Q[-1, :2], Q[max(-3, -len(Q)), :2])):
            if np.hypot(*(a - b_)) < 1.5:
                u, v = a2 - a, b2 - b_
                if (u @ v) / (np.hypot(*u) * np.hypot(*v) + 1e-9) < -0.6: return True
    return False
for r in tree_r:
    if r['tier'] != 0 or r['w'] < 5.5: continue
    l = line(r); others = []
    for k in tree.query(l.buffer(r['w'] / 2)):
        o = tree_r[k]
        if o['i'] == r['i']: continue
        if o['tier'] == 0 and goes_on(r['P'], o['P']): continue   # the same street going on (not one that runs back beside it)
        others.append(idx[o['i']])
    O = unary_union(others + [RB]) if others else RB
    for s in lines(l.difference(O.buffer(3.0))): dash(s, 2.6, 4.2, 0.13, 1.2)
    for sg in (1, -1):
        for s in lines(l.offset_curve(sg * (r['w'] / 2 - 0.28)).difference(O.buffer(0.6))):
            if s.length > 2: mark.append(s.buffer(0.055, cap_style='flat'))
def giveway(r, end):   # shark's teeth across the lane that comes in
    l = line(r); L = l.length
    if L < 12: return
    main = disc if disc.distance(Point(*r['P'][0 if end == 0 else -1, :2])) < 1.5 else None
    if main is None:
        q = Point(*r['P'][0 if end == 0 else -1, :2]); c = [idx[o['i']] for o in tree_r if o['tier'] == 0 and o['i'] != r['i'] and idx[o['i']].distance(q) < 0.6]
        if r['tier'] == 0 or not c: return
        main = unary_union(c)
    s = 0.0
    while s < min(L, 14) and main.buffer(0.9).contains(l.interpolate(s if end == 0 else L - s)): s += 0.25
    if s >= 14 or s > L - 6: return
    p, q = l.interpolate(s if end == 0 else L - s), l.interpolate(s + 1 if end == 0 else L - s - 1); u = np.array([q.x - p.x, q.y - p.y]); u /= np.hypot(*u) or 1; n = np.array([-u[1], u[0]]); p = np.array([p.x, p.y])
    half = r['w'] / 2 - 0.35; k = -half
    while k + 0.45 <= half: a = p + n * k; mark.append(Polygon([a, a + n * 0.45, a + n * 0.225 + u * 0.6])); k += 0.75
for r in tree_r:
    if r['surf'] == 0: giveway(r, 0); giveway(r, 1)
for (c, R), (cc, RR, z) in zip(islands, RND):   # ring: an apron line round the island
    ring = LineString(c.buffer(max(1.8, R - 3.4) + 0.75, quad_segs=24).exterior.coords); mark.append(ring.buffer(0.06))
MK = unary_union([m_ for m_ in mark if m_.is_valid]).intersection(A.buffer(-0.12)).difference(P)
layers = {'asphalt': mesh(A), 'paving': mesh(B), 'dirt': mesh(D1), 'walk': mesh(P), 'mark': mesh(MK, 4.0), 'island': mesh(ISL, 1.0), 'square': mesh(SQ)}
K = kerbs(P, C); KI = kerbs(ISL, A.union(ISL.buffer(0.5)))
for k, v in layers.items(): print(k, len(v) // 3, 'triangles')
print('kerb segments', len(K), len(KI))
# class mask: 1 road, 2 pavement, 3 island
mr = 0.5; mw, mh = int((bx1 - bx0) / mr), int((by1 - by0) / mr); m8 = np.zeros((mh, mw), np.uint8)
def stamp(G_, v):   # a cell belongs to a shape when its centre is in it
    for g in polys(G_):
        x0, y0, x1, y1 = g.bounds; a0, a1 = max(0, int((x0 - bx0) / mr)), min(mw, int((x1 - bx0) / mr) + 2); b0, b1 = max(0, int((y0 - by0) / mr)), min(mh, int((y1 - by0) / mr) + 2)
        if g.area > 4000:                                   # big connected networks: in blocks
            for a in range(a0, a1, 200):
                for b in range(b0, b1, 200):
                    h = g.intersection(box(bx0 + a * mr, by0 + b * mr, bx0 + (a + 200) * mr, by0 + (b + 200) * mr))
                    if not h.is_empty: one(h, a, min(a + 200, a1), b, min(b + 200, b1), v)
        else: one(g, a0, a1, b0, b1, v)
def one(h, a0, a1, b0, b1, v):
    if a1 <= a0 or b1 <= b0: return
    xx, yy = np.meshgrid(bx0 + (np.arange(a0, a1) + 0.5) * mr, by0 + (np.arange(b0, b1) + 0.5) * mr); m8[b0:b1, a0:a1][contains_xy(h, xx, yy)] = v
PZ = unary_union([Polygon(q_).buffer(0) for q_ in d['piazzas']]).difference(PROM)
for G_, v in ((PZ, 4), (PT.intersection(Zone), 1), (C.intersection(Zone), 1), (P, 2), (ISL, 3)): stamp(G_, v)
q = lambda a: np.round((a - [bx0, by0]) * 30).astype('<u2')          # 3.3 cm
hdr = {'x0': bx0, 'y0': by0, 'q': 30, 'layers': [], 'mask': [mr, mw, mh], 'rnd': [[*map(float, c), float(R)] for c, R, z in RND]}; blob = b''
hdr['prom'] = []                                   # the quays, cut back to the road edge
for g in prom:
    h = max(polys(g.difference(A.buffer(0.02)).buffer(-0.3).buffer(0.3, join_style='mitre')), key=lambda t_: t_.area); hdr['prom'].append([[round(x, 2), round(y, 2)] for x, y in Polygon(h.exterior).simplify(0.05).exterior.coords[:-1]])
for k, v in layers.items():
    u, inv = np.unique(q(v).astype(np.uint32) @ np.array([65536, 1], np.uint32), return_inverse=True); inv = inv.astype(np.int64)
    hdr['layers'].append([k, len(u), len(inv)]); vb = np.c_[u >> 16, u & 65535].astype('<u2').tobytes(); blob += vb + np.diff(inv, prepend=0).astype('<i4').tobytes()
for k, v in (('kerb', K), ('kerbI', KI)): hdr['layers'].append([k, len(v), 0]); blob += np.c_[q(v[:, :2]), q(v[:, 2:4]), v[:, 4:].astype('<u2')].astype('<u2').tobytes()
j = json.dumps(hdr).encode(); j += b' ' * ((4 - len(j) % 4) % 4); raw = struct.pack('<I', len(j)) + j + blob + m8.tobytes()
open('web/assets/streets.bin', 'wb').write(gzip.compress(raw, 9)); import os
print({f: os.path.getsize('web/assets/' + f) // 1024 for f in ('site_town.bin', 'site_town.webp', 'streets.bin')}, 'KB')
# picture for a check
sc = 14; cx, cy = (-4112, 5213); im = Image.new('RGB', (1100, 900), '#d8d2a6'); dr = ImageDraw.Draw(im)
def pt(p): return ((p[0] - cx) * sc + 550, 450 - (p[1] - cy) * sc)
for v, c in ((layers['asphalt'], '#55555a'), (layers['paving'], '#b0aca2'), (layers['dirt'], '#a07a4a'), (layers['walk'], '#8f8c86'), (layers['island'], '#6f9a4a'), (layers['mark'], '#ffffff')):
    for t3 in v.reshape(-1, 3, 2):
        if abs(t3[0, 0] - cx) < 45 and abs(t3[0, 1] - cy) < 38: dr.polygon([pt(p) for p in t3], fill=c)
for k in K:
    if abs(k[0] - cx) < 45 and abs(k[1] - cy) < 38 and k[4]: dr.line([pt(k[:2]), pt(k[2:4])], fill='#eeeeee', width=2)
for q_ in d['bld']:
    if abs(q_['pts'][0][0] - cx) < 70 and abs(q_['pts'][0][1] - cy) < 60: dr.polygon([pt(p) for p in q_['pts']], outline='#aa3333')
im.save(sys.argv[1] if len(sys.argv) > 1 else '/tmp/streets.png')
