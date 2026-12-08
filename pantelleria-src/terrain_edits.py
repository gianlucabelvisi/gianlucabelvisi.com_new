"""Hand edits to the height grid: python3 terrain_edits.py   (right after prep.py, before the roads are graded)
Small, named, local changes where the 10 m DEM cannot show what is there. Each edit sets grid nodes to a level.
RULE (Gianluca): whenever the terrain is altered the roads must not be affected -> an edit is refused if a drivable
road edge is within 12 m of any node it moves (the 10 m grid is cubic-interpolated: a node's reach is about a cell).
"""
import json
import numpy as np
EDITS = [
    # Sataria: the sea cave is a hollow under the bank; the DEM shows a plain slope. Floor ~0.8 m above the sea,
    # the bank behind (north, east) stays, so the hollow gets steep rock walls; the viewer puts the lava roof over it.
    # NB the Perimetrale runs right above (y ~ -110), so only the node at the foot of the bank moves; the cave is shallow.
    ('Sataria cave floor', 0.8, [(-3430, -130)]),
    # Gadir (2026-12-05): the Scalo delle Lance, a narrow harbour basin (aerial + Street View) that the OSM coastline fills in
    # as land (a 0.4 m shelf). Basin x 3133-3154, y 2967-2996 (Via Gadir along its west end), channel to the sea along y 2956-2966 out to x 3172.
    ('Gadir harbour basin', -2.0, [(x, y) for x in (3140, 3150) for y in (2970, 2980, 2990)] + [(x, 2960) for x in (3140, 3150, 3160, 3170)], 'skip'),   # Via Gadir runs down the west end (x ~3122-3132)
    # Laghetto delle Ondine (2026-12-08; photos + aerial): a rock pool ~25 x 10 m in the lava shelf behind a rock barrier,
    # its water at sea level; the DEM has a 4 m shelf there. The viewer rings it with lava rock and sets the water in it.
    ('Laghetto delle Ondine', -1.0, [(1310, 4370), (1320, 4370)], 'skip'),
    # Arco dell'Elefante (2026-12-08, photos): the sea runs right under the trunk, west to east; the grid had land at the
    # east mouth of the passage (2.5 m), closing the arch
    ("Arco dell'Elefante passage", -3.0, [(5690, 910), (5690, 920), (5690, 930)], 'skip'),
]
G = np.load('prep/grid.npz'); Z = G['z'].copy(); X0, Y0, C = float(G['x0']), float(G['y0']), float(G['cell'])
F = json.load(open('prep/features.json'))
drv = [(np.array([p[:2] for p in r['pts']], float), r['w'] / 2) for r in F['roads'] if r['cls'] not in ('steps', 'footway', 'path', 'pedestrian')]
# moles: OSM draws the coastline round them, so the 10 m land mask gives each pier a shelf of rock at +0.4 m; the pier stands in the sea.
# Grid nodes within 12 m of the pier polygon that are at most 1.2 m high go to -1.2 m (the pier prism covers its own footprint).
from shapely.geometry import Polygon as _Poly, Point as _Pt
MOLES = [('Scauri mole', (-2289, -1863)), ('Scauri west mole', (-2464, -1830))]
for name, (mx, my) in MOLES:
    pp = [p for p in F['piers'] if p['closed'] and abs(np.mean([q[0] for q in p['pts']]) - mx) < 15 and abs(np.mean([q[1] for q in p['pts']]) - my) < 15]
    if not pp: print('terrain edit: no pier found for', name); continue
    poly = _Poly(pp[0]['pts']).buffer(0); x0_, y0_, x1_, y1_ = poly.bounds; nodes = []
    for i in range(int((y0_ - 20 - Y0) // C), int((y1_ + 20 - Y0) // C) + 2):
        for j in range(int((x0_ - 20 - X0) // C), int((x1_ + 20 - X0) // C) + 2):
            x, y = X0 + j * C, Y0 + i * C
            if Z[i, j] <= 1.2 and poly.distance(_Pt(x, y)) < 12: nodes.append((x, y))
    EDITS.append((name + ' (sea round it)', -1.2, nodes, 'skip'))   # 'skip': nodes near a road are left out, the rest applied
# Ospedale Bernardo Nagar (2026-12-08): the house pads levelled its plot to 11.8 m while the building stands on the piazzale
# level (~5.5 m); its courtyards were filled almost to the roof. Grid nodes inside its outline (convex hull, 3 m in) go to 5.6.
try:
    from shapely.geometry import MultiPoint as _MP
    _hosp = [e for e in json.load(open('data/osm_town.json'))['elements'] if e.get('tags', {}).get('amenity') == 'hospital']
    from pyproj import Transformer as _Tr
    _T = _Tr.from_crs('EPSG:4326', '+proj=tmerc +lat_0=36.785 +lon_0=11.99 +ellps=WGS84', always_xy=True)
    for _e in _hosp:
        _pts = [_T.transform(m['lon'], m['lat']) for mem in _e.get('members', [_e]) for m in mem.get('geometry', [])]
        if len(_pts) < 3: continue
        _hull = _MP(_pts).convex_hull.buffer(-3)
        _n = [(X0 + j * C, Y0 + i * C) for i in range(Z.shape[0]) for j in range(Z.shape[1]) if _hull.bounds[0] <= X0 + j * C <= _hull.bounds[2] and _hull.bounds[1] <= Y0 + i * C <= _hull.bounds[3] and _hull.contains(_Pt(X0 + j * C, Y0 + i * C))]
        EDITS.append(('Ospedale courtyards', 5.6, _n, 'skip'))
except Exception as _x: print('terrain edit: hospital skipped', _x)
for name, lvl, nodes, *mode in EDITS:
    bad = [n for n in nodes if any(np.min(np.hypot(P[:, 0] - n[0], P[:, 1] - n[1])) - hw < 12 for P, hw in drv)]
    if bad and mode: nodes = [n for n in nodes if n not in bad]; print('terrain edit:', name, 'left', len(bad), 'nodes near a road alone')
    elif bad: print('terrain edit REFUSED (road within 12 m):', name, bad); continue
    for x, y in nodes:
        Z[int(round((y - Y0) / C)), int(round((x - X0) / C))] = lvl
    print('terrain edit:', name, len(nodes), 'nodes ->', lvl, 'm')
np.savez_compressed('prep/grid.npz', z=Z.astype(np.float32), land=G['land'], x0=X0, y0=Y0, cell=C)
# footpaths that would now run across water (the Ondine pool): the path goes round it, so the part inside is cut out
POOLS = [((1315, 4370), 24.0)]
nr = []; cut = 0
for r in F['roads']:
    if r['cls'] not in ('path', 'footway', 'steps', 'track') or not any(np.hypot(p[0] - c[0], p[1] - c[1]) < rad for p in r['pts'] for c, rad in POOLS): nr.append(r); continue
    run = []
    for p in r['pts']:
        if any(np.hypot(p[0] - c[0], p[1] - c[1]) < rad for c, rad in POOLS):
            if len(run) > 1: nr.append(dict(r, pts=run))
            run = []; cut += 1
        else: run.append(p)
    if len(run) > 1: nr.append(dict(r, pts=run))
if cut: F['roads'] = nr; json.dump(F, open('prep/features.json', 'w'), separators=(',', ':')); print('terrain edit: path points cut out of pools', cut)
