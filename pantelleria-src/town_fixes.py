"""Hand corrections to web/assets/town.json reported from the map (Gianluca, 2026-12-23). Run after town.py and before town_streets.py.
Each is idempotent."""
import json
F = 'web/assets/town.json'; T = json.load(open(F)); B = {b['num']: b for b in T['blds']}
# the petrol station at the west end of Via Borgo Italia has been taken down: no kiosk, no canopy (the viewer drops footprints 15083 and 8970 too: GONE)
T['blds'] = [b for b in T['blds'] if b['num'] not in (15083, 8970)]; T['petrol'] = None
# Emporio del Gusto: wine bar with a covered patio in the wedge between Via Napoli and Via Genova
B[8969].update(kind='gusto')
for p in T['pois']:
    if p['name'] == 'Emporio del Gusto' and abs(p['x'] + 4490) < 12: p.update(x=-4492.5, y=5077.5, own=1)
# by the San Leonardo reef: the exhibition building (white, wooden portal, drum and dome); Gelateria Katia
B[5453].update(kind='expo'); B[19].update(kind='katia')
# 24 Via San Leonardo: yellow flats, five floors from the car park, green roller blinds, plaster balconies
B[445].update(st=5, h=16.1, col=2, fac={'blind': 'roller', 'blindCol': '#3f8f78', 'balc': 'solid'})
# the parvis of the Chiesa Madre reaches the church: no gap between the steps, the paving and the walls
t = T['terraces'][0]; t['pts'][0] = [-4085.34, 5185.58]; t['pts'][1] = [-4057.7, 5174.1]; t['pts'][2] = [-4062.94, 5161.61]; t['pts'][9] = [-4078.64, 5201.68]; t['stairs'] = [[4, 0.1, 0.8], [9, 0.05, 1.0]]
json.dump(T, open(F, 'w'), separators=(',', ':'), ensure_ascii=False); print('town fixes applied')
