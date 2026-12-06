"""Town harbour dressing (2026-12-06): python3 harbour.py   (after town.py; writes 'harbour' into prep/town.json)
Gianluca: the harbour 'feels like a collection of elements that don't really fit together. It doesn't feel like a harbor.'
The moles were plain grey prisms 1.6 m above the sea. From the aerial: the west mole (Molo Karol Wojtyla) has a wall of
dark concrete armour blocks along its whole open-sea side; the east breakwater curves round from the shore with rock
armour on its outside; inside, quays with straight edges, bollards and boats stern-to. Here every pier edge is sorted:
 - facing the open sea (outside the basin): armour blocks piled against it, stepping down into the water;
 - facing the basin: a capping kerb along the edge and bollards every ~13 m;
 - mole heads get a harbour light (west mole green, east breakwater red; IALA A, entering from the north).
"""
import json, math
import numpy as np
from shapely.geometry import Polygon, LineString, Point, shape
from shapely.ops import unary_union

F = json.load(open('prep/features.json')); T = json.load(open('prep/town.json'))
T['bollards'] = [b[:2] for b in T.get('bollards', []) if len(b) == 2]
G = np.load('prep/grid.npz'); Z = G['z']; X0, Y0, C = float(G['x0']), float(G['y0']), float(G['cell'])
def zat(x, y):
    i, j = int(round((y - Y0) / C)), int(round((x - X0) / C))
    return float(Z[i, j]) if 0 <= i < Z.shape[0] and 0 <= j < Z.shape[1] else -5.0
BOX = (-4700, 5000, -3900, 5800)
basin = shape(json.load(open('prep/harbour.json')))
polys = []
for p in F['piers']:
    a = np.array(p['pts'], float)[:, :2]; c = a.mean(0)
    if not (BOX[0] < c[0] < BOX[2] and BOX[1] < c[1] < BOX[3]): continue
    if p['closed']: pg = Polygon(a).buffer(0)
    else: pg = LineString(a).buffer((7 if p.get('kind') == 'breakwater' else 5) / 2, cap_style=2)
    if pg.area > 30: polys.append((pg, p.get('kind')))
allp = unary_union([pg for pg, _ in polys])
out = {'wall': [], 'bollards': [], 'armour': [], 'lights': []}
rng = np.random.default_rng(5)
# the two rubble breakwaters are the big closed 'pier' polygons: in OSM they are the armour strip itself (the mole's deck
# beside them is land). Fill them with blocks; a wave wall along their land side; build.py draws them only under water.
arm = [(pg, k) for pg, k in polys if pg.area > 1500]
for p in F['piers']:
    a = np.array(p['pts'], float)[:, :2]
    if p['closed'] and any(Polygon(a).buffer(0).equals_exact(pg, 1e-6) for pg, _ in arm): p['kind'] = 'armour'
from scipy import ndimage
for pg, _ in arm:
    x0, y0, x1, y1 = pg.bounds
    ring = LineString(pg.exterior.coords)
    land_side = []                                             # edge pieces with land (z > 0.3) right behind them
    cs = list(pg.exterior.coords)
    for (ax, ay), (bx, by) in zip(cs[:-1], cs[1:]):
        L = math.hypot(bx - ax, by - ay)
        if L < 0.5: continue
        for t in np.arange(0, L, 1.0):
            x, y = ax + (bx - ax) * t / L, ay + (by - ay) * t / L
            nx, ny = -(by - ay) / L, (bx - ax) / L
            for sgn in (1, -1):
                ox, oy = x + sgn * nx * 2.0, y + sgn * ny * 2.0
                if not pg.contains(Point(ox, oy)) and zat(ox, oy) > 0.3: land_side.append((x, y)); break
    LS = np.array(land_side) if land_side else np.zeros((0, 2))
    from scipy.spatial import cKDTree
    kd = cKDTree(LS) if len(LS) else None
    for gx in np.arange(x0, x1, 2.0):
        for gy in np.arange(y0, y1, 2.0):
            x, y = gx + (rng.random() - 0.5) * 1.2, gy + (rng.random() - 0.5) * 1.2
            if not pg.contains(Point(x, y)): continue
            dl = kd.query([x, y])[0] if kd else 6.0          # distance from the wave wall
            dout = ring.distance(Point(x, y)) if dl > 1.0 else 9
            width = dl + dout
            f = np.clip(dl / max(width, 1.0), 0, 1)            # 0 at the wall, 1 at the sea edge
            z = 1.9 - 2.8 * f + rng.random() * 0.5
            out['armour'].append([round(x, 2), round(y, 2), round(z, 2), round(1.6 + rng.random() * 0.7, 2), round(rng.random() * 6.28, 2), round(rng.random() * 0.6, 2)])
    # the wave wall: along the land side, in runs
    if len(LS):
        order = []; used = np.zeros(len(LS), bool)
        for i in range(len(LS)):
            if used[i]: continue
            run = [i]; used[i] = True
            while True:
                d, j = kd.query(LS[run[-1]], k=4)
                nxt = [jj for dd, jj in zip(d, j) if not used[jj] and dd < 1.6]
                if not nxt: break
                used[nxt[0]] = True; run.append(nxt[0])
            if len(run) > 4: out['wall'].append([[round(float(LS[k][0]), 2), round(float(LS[k][1]), 2)] for k in run[::3]])
# bollards along the quays inside the basin (aerial): west mole deck edge and the pale east quay
for (ax, ay), (bx, by), side in [((-4339, 5462), (-4359, 5419), 1), ((-4361, 5414), (-4395, 5330), 1), ((-4430, 5280), (-4476, 5202), 1), ((-4244, 5337), (-4157, 5309), -1)]:
    L = math.hypot(bx - ax, by - ay); ux, uy = (bx - ax) / L, (by - ay) / L
    for t in np.arange(3.0, L - 1.0, 12.0):
        x, y = ax + ux * t, ay + uy * t; nx, ny = -uy, ux
        if zat(x + nx * 4, y + ny * 4) < zat(x - nx * 4, y - ny * 4): nx, ny = -nx, -ny   # step in towards the quay
        out['bollards'].append([round(x + nx * 0.6, 2), round(y + ny * 0.6, 2)])
# harbour lights on the mole heads (aerial): west mole head green, east breakwater head red (IALA A)
out['lights'] = [[-4384.0, 5521.0, 'green'], [-4251.0, 5352.0, 'red']]
json.dump(F, open('prep/features.json', 'w'), separators=(',', ':'))
# ---- the banchina (Lungomare) as one flat stone quay (2026-12-06; Gianluca: 'a pier… with square angles, not with the
# sand, not with these changes of levels… regular tiles… with water'). The viewer draws each promenade polygon as a level
# slab at QUAY m with a vertical wall into the sea; here the ground under it goes below that level, and the strip of
# 'sand' between its sea edge and the water (the OSM coast is a few metres out) becomes sea. ----
QUAY = 1.5
from shapely.geometry import MultiPoint
from shapely.prepared import prep as _prep
Zg = G['z'].copy(); LANDg = G['land'].copy(); nlow = nsea = 0
road_buf = unary_union([LineString([p_[:2] for p_ in r['pts']]).buffer(r['w'] / 2 + 10.0) for r in F['roads']
                        if len(r['pts']) > 1 and r['cls'] not in ('footway', 'path', 'steps', 'pedestrian')
                        and BOX[0] - 50 < r['pts'][0][0] < BOX[2] + 50 and BOX[1] - 50 < r['pts'][0][1] < BOX[3] + 50])
RB = _prep(road_buf)
# the verandas on the banchina stand on it: no notch in the quay under them (it showed as a pit with quay walls)
_ver = [Polygon(d['pts']).buffer(0) for d in T['blds'] if d['kind'] == 'veranda']
_np = []
for pr in T.get('promenade', []):
    pg = Polygon(pr).buffer(0)
    for v in _ver:
        if pg.distance(v) < 1.5: pg = unary_union([pg, v.buffer(1.0, join_style=2)]).buffer(0.5, join_style=2).buffer(-0.5, join_style=2)
    for g in getattr(pg, 'geoms', [pg]):
        if g.geom_type == 'Polygon' and g.area > 40: _np.append([[round(x, 2), round(y, 2)] for x, y in g.simplify(0.6).exterior.coords[:-1]])
T['promenade'] = _np
T['bollards'] = [b for b in T['bollards'] if not any(v.buffer(1.6).contains(Point(b)) for v in _ver)]
T['benches'] = [b for b in T.get('benches', []) if not any(v.buffer(1.0).contains(Point(b[0], b[1])) for v in _ver)]
T['promZ'] = []
for pr in T.get('promenade', []):
    pg = Polygon(pr).buffer(0); T['promZ'].append(QUAY)
    # sea edges: outline pieces with water (grid z < 0.3 or OSM sea) a few metres out
    sea_edge = []
    cs = list(pg.exterior.coords)
    for (ax, ay), (bx, by) in zip(cs[:-1], cs[1:]):
        L = math.hypot(bx - ax, by - ay)
        if L < 0.3: continue
        nx, ny = (by - ay) / L, -(bx - ax) / L
        mx, my = (ax + bx) / 2, (ay + by) / 2
        if pg.contains(Point(mx + nx * 1.0, my + ny * 1.0)): nx, ny = -nx, -ny
        if zat(mx + nx * 6, my + ny * 6) < 0.6 or basin.contains(Point(mx + nx * 6, my + ny * 6)) and not pg.contains(Point(mx + nx * 6, my + ny * 6)):
            sea_edge.append(LineString([(ax, ay), (bx, by)]))
    SE = unary_union(sea_edge) if sea_edge else None
    PP = _prep(pg)
    x0, y0, x1, y1 = pg.bounds
    for i in range(int((y0 - 20 - Y0) / C), int((y1 + 20 - Y0) / C) + 2):
        for j in range(int((x0 - 20 - X0) / C), int((x1 + 20 - X0) / C) + 2):
            x, y = X0 + j * C, Y0 + i * C; p = Point(x, y)
            if RB.contains(p): continue                         # never move ground the roads sit on
            if PP.contains(p):
                if Zg[i, j] > QUAY - 0.45: Zg[i, j] = QUAY - 0.45; nlow += 1
            elif SE is not None and SE.distance(p) < 9 and pg.distance(p) > 0.5 and not allp.contains(p):
                if Zg[i, j] > -1.5: Zg[i, j] = -1.5; LANDg[i, j] = False; nsea += 1
G2 = dict(G); G2['z'] = Zg; G2['land'] = LANDg
np.savez('prep/grid.npz', **G2)
print('banchina: quay level', QUAY, 'm · ground nodes lowered under it', nlow, '· nodes turned to sea off its edge', nsea)
T['harbour'] = out
json.dump(T, open('prep/town.json', 'w'), separators=(',', ':'))
print('harbour: piers', len(polys), '· wave walls', len(out['wall']), '· bollards', len(out['bollards']), '· armour blocks', len(out['armour']), '· lights', out['lights'])
