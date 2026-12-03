"""Street furniture for the town: python3 street_furniture.py   (after ground_fix.py; writes 'furn' into prep/town.json, web_assets.py ships it)
Gianluca (2026-12-03): 'too many vespas, street signs and bins; you placed them where they wouldn't be, like the middle of
a roundabout'. The viewer used to drop one item every 9-16 m on every pavement (~2,400 in town). Now, on the pavements
town.py lays (sections [kerb x, y, outer x, y] every 2.5 m):
 - only where the pavement runs along a house front (a building within 0.4 m of its outer edge) and is >= 1.2 m wide;
 - never on a roundabout or traffic island (a pavement on the inside of a closed carriageway loop), never within 7 m of
   the end of a pavement (corners, crossings, junction mouths), never within 2 m of another item;
 - scooters in twos or threes, every 60-120 m, mostly in the centre; flower pots by doors, every 70-140 m;
   bins only as a collection point (3 bins together) about every 300 m of pavement;
 - signs only where a street meets another: one at the corner of a pavement that ends at a junction, at most one per
   junction area (45 m), at about a third of them, on the kerb; none in the middle of a street.
Density fades from the centre (Piazza Cavour) to a quarter at 900 m. Deterministic (hashes of positions).
"""
import json, math
import numpy as np
from shapely.geometry import Polygon, Point, LineString
from shapely.ops import unary_union
from shapely.prepared import prep as sprep

T = json.load(open('prep/town.json'))
F = json.load(open('prep/features.json'))
CENTRE = (-4005.0, 5196.0)

def h(x, y, k):                       # stable 0..1 hash
    v = math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453
    return v - math.floor(v)

blds = unary_union([Polygon(b['pts']).buffer(0) for b in T['blds'] if len(b['pts']) > 2])
bp = sprep(blds.buffer(0.4))
DRV = [r for r in F['roads'] if r['cls'] not in ('footway', 'path', 'steps', 'pedestrian') and len(r['pts']) > 1]
# islands: the inside of any closed carriageway loop (roundabouts, one-way rings round a block of greenery)
isl = []
for r in DRV:
    P = [p[:2] for p in r['pts']]
    if len(P) > 4 and math.hypot(P[0][0] - P[-1][0], P[0][1] - P[-1][1]) < 1.0:
        pg = Polygon(P).buffer(0)
        if pg.area < 6000: isl.append(pg.buffer(0.6))
ISL = sprep(unary_union(isl)) if isl else None
roads_l = [LineString([p[:2] for p in r['pts']]) for r in DRV]
from shapely.strtree import STRtree
RT = STRtree(roads_l)

def near_junction(x, y, own_dir):
    """another carriageway (not running along this pavement) within 9 m of the point"""
    p = Point(x, y)
    for i in RT.query(p.buffer(9)):
        L = roads_l[i]
        if L.distance(p) > 9: continue
        s = L.project(p); a = L.interpolate(max(0, s - 2)); b = L.interpolate(min(L.length, s + 2))
        d = math.atan2(b.y - a.y, b.x - a.x)
        if abs(math.sin(d - own_dir)) > 0.5: return True       # crosses at a good angle: a junction
    return False

def density(x, y):
    d = math.hypot(x - CENTRE[0], y - CENTRE[1])
    return 1.0 if d < 350 else max(0.25, 1 - 0.75 * (d - 350) / 550)

out = {'scoot': [], 'bin': [], 'pot': [], 'sign': []}
taken = []                                            # every placed item (x, y) — keep 2 m apart
signs_at = []
bins_at = []
def free(x, y, r=2.0):
    return all((x - a) ** 2 + (y - b) ** 2 > r * r for a, b in taken[-400:])

skipped = {'island': 0, 'no house front': 0, 'narrow': 0, 'corner': 0}
for rb in T.get('sidewalks', []):
    n = len(rb)
    if n < 4: continue
    # walking distance along the ribbon (2.5 m sections)
    nxt = {'scoot': 25 + 60 * h(rb[0][0], rb[0][1], 1), 'pot': 20 + 70 * h(rb[0][0], rb[0][1], 2), 'bin': 60 + 160 * h(rb[0][0], rb[0][1], 3)}
    for k in range(1, n - 1):
        xi, yi, xo, yo = rb[k][:4]; s = k * 2.5
        w = math.hypot(xo - xi, yo - yi)
        if w < 1e-3: continue
        nx, ny = (xo - xi) / w, (yo - yi) / w
        ang = math.atan2(rb[k + 1][1] - yi, rb[k + 1][0] - xi)
        mid = (xi + nx * w * 0.5, yi + ny * w * 0.5)
        if ISL is not None and ISL.contains(Point(mid)): skipped['island'] += 1; continue
        if k * 2.5 < 7 or (n - 1 - k) * 2.5 < 7: skipped['corner'] += 1; continue
        front = bp.contains(Point(xo + nx * 0.15, yo + ny * 0.15))
        dens = density(xi, yi)
        for kind in ('scoot', 'pot', 'bin'):
            if s < nxt[kind]: continue
            r = h(xi, yi, {'scoot': 4, 'pot': 5, 'bin': 6}[kind])
            step = {'scoot': 60 + 60 * r, 'pot': 70 + 70 * r, 'bin': 280 + 80 * r}[kind] / dens
            if kind != 'bin' and not front: skipped['no house front'] += 1; continue
            if w < (1.3 if kind == 'scoot' else 1.2): skipped['narrow'] += 1; continue
            if not free(*mid): continue
            if kind == 'bin' and any((xi - a) ** 2 + (yi - b) ** 2 < 160 ** 2 for a, b in bins_at): nxt[kind] = s + 20; continue   # collection points ~160 m apart, town-wide
            nxt[kind] = s + step
            if kind == 'scoot':
                m = 2 + (r > 0.55) + (r > 0.85) if dens > 0.6 else 1 + (r > 0.6)
                perp = w >= 1.9             # wide pavement: side by side, nose to the kerb; narrow: one behind the other along it
                for j in range(m):
                    off, gap = (w / 2, 0.9) if perp else (0.45, 2.0)
                    ex, ey = xi + nx * off + math.cos(ang) * gap * j, yi + ny * off + math.sin(ang) * gap * j
                    rot = (ang + math.pi / 2 + (h(ex, ey, 7) - 0.5) * 0.3) if perp else (ang + (math.pi if h(ex, ey, 7) < 0.5 else 0))
                    out['scoot'].append([round(ex, 2), round(ey, 2), round(rot, 3), 1, round(h(ex, ey, 8), 3)]); taken.append((ex, ey))
            elif kind == 'pot':
                ex, ey = xo - nx * 0.32, yo - ny * 0.32
                out['pot'].append([round(ex, 2), round(ey, 2), round(r * 40, 2), round(0.8 + r * 0.5, 2), round(r, 3)]); taken.append((ex, ey))
            else:                           # a collection point: three bins in a row, lids to the street
                bins_at.append((xi, yi))
                for j in range(3):
                    ex, ey = xi + nx * 0.45 + math.cos(ang) * 0.7 * j, yi + ny * 0.45 + math.sin(ang) * 0.7 * j
                    out['bin'].append([round(ex, 2), round(ey, 2), round(ang + math.pi / 2, 3), 1, round((h(xi, yi, 9) + j * 0.31) % 1, 3)]); taken.append((ex, ey))
            break
    # a sign at a pavement end that meets another street (one per junction)
    for e, f2 in ((1, 2), (n - 2, n - 3)):
        xi, yi, xo, yo = rb[e][:4]; w = math.hypot(xo - xi, yo - yi)
        if w < 1.0 or (ISL is not None and ISL.contains(Point(xi, yi))): continue
        own = math.atan2(rb[f2][1] - yi, rb[f2][0] - xi)
        if not near_junction(xi, yi, own) or h(xi, yi, 11) > 0.3: continue
        if any((xi - a) ** 2 + (yi - b) ** 2 < 45 ** 2 for a, b in signs_at): continue
        nx, ny = (xo - xi) / w, (yo - yi) / w
        ex, ey = xi + nx * 0.3, yi + ny * 0.3
        if not free(ex, ey, 1.5): continue
        out['sign'].append([round(ex, 2), round(ey, 2), round(own + math.pi, 3), 1, round(h(ex, ey, 12), 3)]); signs_at.append((ex, ey)); taken.append((ex, ey))

# last check: nothing may stand on a carriageway (a row of bins can reach a junction mouth)
CW = [LineString([p[:2] for p in r['pts']]).buffer(r['w'] / 2 + 0.2) for r in DRV]
CT = STRtree(CW); dropped = 0
for k in out:
    keep = [it for it in out[k] if not any(CW[i].contains(Point(it[0], it[1])) for i in CT.query(Point(it[0], it[1])))]
    dropped += len(out[k]) - len(keep); out[k] = keep
print('street furniture: dropped', dropped, 'on a carriageway')
T['furn'] = out
json.dump(T, open('prep/town.json', 'w'), separators=(',', ':'))
km = sum(2.5 * (len(r) - 1) for r in T.get('sidewalks', [])) / 1000
print('street furniture on %.1f km of pavement: scooters %d, pots %d, bins %d (%d points), signs %d · islands %d' % (
    km, len(out['scoot']), len(out['pot']), len(out['bin']), len(out['bin']) // 3, len(out['sign']), len(isl)))
