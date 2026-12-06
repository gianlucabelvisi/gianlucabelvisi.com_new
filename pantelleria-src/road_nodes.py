"""Shared road nodes agree (2026-12-07): python3 road_nodes.py   (after road_clear.py)
Where two roads share a node (same x, y) their heights there must be the same, or the junction is a step (found: airport
service roads 212532102 / 212532738 / 302862010 at (-2109.4, 3865.0), 0.68 m apart). The level is taken from a road that
passes through the node (not ending there), else from the most important road; a road that ends there is eased onto
that level over 12 m."""
import json, math
from collections import defaultdict
F = json.load(open('prep/features.json'))
RANK = {'trunk': 0, 'primary': 0, 'secondary': 1, 'tertiary': 2, 'unclassified': 3, 'residential': 3, 'living_street': 4, 'service': 4, 'track': 5}
DRV = [r for r in F['roads'] if r['cls'] in RANK and len(r['pts']) > 1 and len(r['pts'][0]) > 2]
nodes = defaultdict(list)
for ri, r in enumerate(DRV):
    for k, p in enumerate(r['pts']): nodes[(round(p[0], 1), round(p[1], 1))].append((ri, k))
fixed = worst = 0
for key, L in nodes.items():
    if len({ri for ri, _ in L}) < 2: continue
    zs = [DRV[ri]['pts'][k][2] for ri, k in L]
    gap = max(zs) - min(zs)
    if gap < 0.12 or gap > 1.2: continue          # bigger gaps are deliberate (ramps over lower roads, site levels): left alone
    if -640 < key[0] < 60 and 3070 < key[1] < 3990: continue   # the lake site owns its levels
    inner = [(ri, k) for ri, k in L if 0 < k < len(DRV[ri]['pts']) - 1]
    ref = min(L, key=lambda t: (RANK[DRV[t[0]]['cls']], not (0 < t[1] < len(DRV[t[0]]['pts']) - 1), -len(DRV[t[0]]['pts'])))   # the more important road sets the level
    z0 = DRV[ref[0]]['pts'][ref[1]][2]
    for ri, k in L:
        P = DRV[ri]['pts']; dz = z0 - P[k][2]
        if abs(dz) < 0.05: continue
        worst = max(worst, abs(dz)); fixed += 1
        for step in ([1] if k == 0 else [-1] if k == len(P) - 1 else [1, -1]):   # ease onto it over 12 m (both ways through a road that passes)
            s = 0.0; j = k; prev = P[k]
            while 0 <= j < len(P):
                if j != k: s += math.hypot(P[j][0] - prev[0], P[j][1] - prev[1]); prev = P[j]
                if s > 12: break
                if j != k or step == 1 or k == len(P) - 1: P[j][2] += dz * (1 - s / 12)
                j += step
json.dump(F, open('prep/features.json', 'w'), separators=(',', ':'))
import numpy as np
print('road nodes: %d road ends/nodes moved onto the shared level · worst gap was %.2f m' % (fixed, worst))
