# Pantelleria 3D — source kit

Rebuilds the /pantelleria map (three.js, served from `public/pantelleria-3d/`).
Lives in the blog repo at `new_blog/pantelleria-src/` (not part of the Next app).
Everything lives here: scripts, fetch scripts, raw downloads in `data/` and `pantelleria.blend`. `data/` and `*.blend` are git-ignored (≈120 MB); they rebuild from the fetch scripts + `build.py`.

## Data (all real, all open)
| What | Source | Licence |
|---|---|---|
| Terrain, 10 m | TINITALY/1.1 tile `w40575_s10` (INGV) | CC BY 4.0 |
| Roads, 14.8k buildings, coastline, landuse, names | OpenStreetMap via Overpass (`fetch_osm.sh`) | ODbL |
| Colours | Sentinel-2 cloudless 2024, EOX, z15 tiles (`fetch_s2.sh`) | CC BY-NC-SA 4.0 |

The fetch scripts (`fetch_tin.sh`, `fetch_osm.sh`, `fetch_poi.sh`, `fetch_s2.sh`, writing into `data/`) must run natively on the Mac (osascript `do shell script`); the Cowork VM and the cloud container have no egress to these hosts.

## Pipeline
| Step | Command | Output |
|---|---|---|
| Prep | `python3 prep.py` (needs data/: dem10.tif, s2_mosaic.png, osm_*.json) | prep/grid.npz, terrain.png (cel), terrain_photo.png, coast.png, height.png, features.json |
| Town | `python3 town.py` (after prep; needs data/osm_town.json from fetch_town.sh, data/osm_land.json) | prep/town.json (zone 1 = town centre: buildings with storeys/colour, castle, church, POIs, boats, ferry, palms, lamps, cafés, piazzas); patches coast.png, terrain.png (quays/moles), grid.npz (harbour floor), classes.npy |
| Blender | `python3 build.py out` (bpy 5.x as a module) | out/pantelleria.blend (terrain chunks ×4 LOD, roads, buildings, domes, piers, lake), out/pantelleria.glb, out/instances.bin |
| Web assets | `python3 web_assets.py web/assets` (needs `npm i -g @gltf-transform/cli`) | island.glb (meshopt), terrain*.webp, coast.png, height.bin (gzip u16), instances.bin, meta.json |
| Viewer | `python3 assemble.py web <blog>/public/pantelleria-3d` | web/index.html, web/test.html, blog copy + assets |

`dem10.tif` is a copy of `data/tinitaly/w40575_s10/w40575_s10.tif`; `s2_mosaic.png` is made by stitching data/s2/*.jpg (z15, x 17467–17483, y 12770–12787).

## Frame
Local transverse Mercator centred at 36.785 N, 11.99 E (`+proj=tmerc +lat_0=36.785 +lon_0=11.99 +k=1`), metres, x east, y north, z up.
three.js: `b2t(x, y, z) = (x, z, -y)`. Height grid: 1521 × 1341 cells of 10 m from (−7600, −6400); `heightAt(x, y)` in the viewer.
Coast = OSM coastline (signed distance at 2.5 m); sea cells continue the coastal slope so the waterline follows it smoothly.

## Viewer (map.src.html)
- Terrain is built in JS from height.bin: 1 km chunks, LOD 10/20/40/80 m by distance, skirts, analytic normals, a 10 m object-space normal map, steep faces tinted lava rock.
- Roads/buildings/piers/lake come from island.glb; mesh names carry the material (`bld_Lava_3_2`, `roadB_RoadMinor_…`). Roads are pulled toward the camera in the vertex shader instead of polygon offset.
- Domes (white dammuso cupolas) and trees (pines in OSM woods, shrubs in scrub/heath) are InstancedMesh per 2 km tile.
- Cel style: MeshToonMaterial with a 4-step ramp + post pass (depth Laplacian + normal edges). C toggles to a natural photo-texture style.
- Keys: C cel, L names, T trees, B buildings, G 2D/3D, H time, N north, +/−. URL hash `#lat,lon,dist,heading,tilt`.
- Test hooks: `window.__pan` (setView, getView, updateSun, setStyle, heightAt, perf()).

## Tests
`cd web && python3 -m http.server 8765 &` then `node batch.mjs '[{"out":"/tmp/a.png","ll":[36.79,12.05],"dist":900,"heading":250,"tilt":65}]'` (SwiftShader: slow, wait ≥5 s per view).

## Later
Walking/driving: height.bin + `heightAt` give the ground; roads with z profiles are in prep/features.json. Inserts like the apartment's: pins at lat/lon.

## Houses missing from OSM (2026-10-22)
`fetch_esri.sh` downloads Esri World Imagery z18 tiles over the island (data/esri, ~85 MB, git-ignored; Esri imagery is approved for OSM tracing).
`python3 detect_houses.py` finds white roofs of house size that touch no OSM building, road or pool, fits a rotated rectangle and writes
`data/extra_buildings.json` (271 houses at the last run, ~85% precision on a 48-sample check). `prep.py` adds them as buildings (`src: esri`).

## Near detail (experiment)
`prep.py` also writes a 10 m class raster (vineyard, orchard, field, macchia, wood, rock, garden, mixed terraces; OSM landuse first, the
satellite palette as fallback), a 2.5 m road/house mask and wall polylines (OSM field edges, OSM walls, giardini panteschi).
`web_assets.py` packs them into `detail.bin` (~0.6 MB). The viewer builds 250 m tiles around the view when zoomed in under 1 km:
dry-stone walls, terrace walls traced along the contours of farmed slopes (every 3 m of height), alberello vines, olive trees,
macchia shrubs and tufts, a citrus tree per pantesco garden. Terrain near the camera is a 5 m bicubic level with ground blotches in the shader.

## Zone 1: town centre (town.py)
Town buildings are skipped by build.py and drawn by the viewer (town.json): one merged mesh with a facade shader (windows, shutters,
balconies, parapets, roof tanks), Castello Barbacane (battered lava walls, merlons, round tower with clock), Chiesa Madre (lava cladding,
gilded dome, bell tower), boats along the quays and pontoons, the ferry at Molo Karol Wojtyla, palms/lamps on the seafront, café tables,
paved piazzas, and ~96 labelled places (bars, restaurants, shops, quays) shown when zoomed in. Rural lava walls/terraces are suppressed
inside the zone. town.py is idempotent (it paints from prep/terrain_base.png).

## Navigation modes (Map 1 · Car 2 · Plane 3)
In the viewer (vehicle module in map.src.html). C cycles the camera: Follow (behind, drag to look around), Free orbit (camera
detached from the vehicle's heading), First person (cockpit, drag = head look). Wheel / +/- zoom, double-click resets the look, Esc = map.
- Car: arcade Fiat Panda 4x4, free drive, spawns wherever the map is centred (button: nearest road). W accelerator and S brake are
  pedals that ease in (gamepad triggers are analog); S at a standstill reverses; Space handbrake. ~50 kW engine, 5 gears, ~145 km/h
  top on asphalt; rolling resistance by surface (asphalt, cement, dirt, off road) and slope decide the speed. Houses, the sea, steep
  rock and the near layer's lava-stone walls are solid (glancing hits scrape along the wall).
- Plane: arcade Cessna 172. S/↓ pull up, W/↑ push, A/D roll, Q/E rudder, Shift/R throttle up, Ctrl/F down, Space brake, T = start on
  runway 26 (meta.runway from OSM); [ / ] speed x1, 1.5, 2, 3, 4 (thrust scales with the square, so top speed scales x; turns widen less than physics would). Coordinated turns, soft stall below ~47 kt, lands on the runway (sink < 4.5 m/s, wings level);
  hitting terrain or the sea respawns 300 m up. No collisions with buildings yet.
- Physics runs in fixed ~20 ms substeps. Test hook: window.__pan.vSim(seconds, keys).
- Gamepad (standard mapping): RT/LT gas/brake (plane: throttle), left stick steer / roll+pitch, LB/RB rudder, right stick look,
  A handbrake, Y camera, X respawn/runway, Start = map.
- Near roads are draped on the 5 m bicubic terrain (3 vertices across, +6 cm); far GLB roads are discarded inside near tiles; the
  constant part of the depth pull fades in with distance (min(c, 0.025 d)), so nothing floats in close-ups.
- In car/plane modes the near-detail tiles follow the camera frustum (car 1.1 km, plane 1.6 km ahead, 330 m all around); plane mode
  draws far trees/buildings 1.6x further.
- Models: lofted bodies (loftGeo: superellipse sections resampled by arc length, smooth normals, one colour per quad from its
  centre). Panda 4x4 with dark cladding, arches, glass with pillars, rails, mirrors, round tyres; Cessna 172 with tapered
  fuselage and outer wing panels, cheat line, swept extruded fin, wheel pants, struts, two-blade prop.
- Mobile / touch: map = one finger pan, pinch zoom, two-finger twist rotates, two-finger drag tilts. Car and plane show an
  on-screen stick (steer; plane roll + pitch, drag down = pull up), Gas / Brake / Handbrake pedals, plane throttle slider and
  Speed +/-; one finger on the scene looks around, pinch zooms the camera. Page zoom is disabled (viewport user-scalable=no).
- Car mode: only the 5 nearest place labels (< 450 m) and 4 street names (< 220 m); plane: labels by height above ground,
  main road names only. Depth outlines use a higher threshold in the car; the depth pull near the camera is 0.4% of the distance.

## Close-up buildings and walls (2026-10-24)
- Walls: only real ones (OSM barrier=wall/retaining_wall, giardini panteschi); the procedural roadside walls, contour terraces and
  landuse field edges are gone. Everything the car can hit is visible: building footprints (bld.bin), these walls, the sea.
- bld.bin (web_assets.py): every footprint with kind, zmin/zmax/h and a seed. Near-detail tiles redraw the buildings they own
  (by centroid): dammusi with lava-rubble or plastered walls (white / ochre / pink / red / grey, ~55% bare stone), lime coping,
  whitewashed rounded-square cupolas (one per room along the long axis), cannolo chimneys, arched door on the south-most long
  wall with lime frame, small windows, dukkena benches, reed pergolas; white houses as in town; ruins; greenhouses.
- build.py writes each building's centroid into the GLB UVs (export_texcoords=True; glTF flips V) and dome owners at the end of
  instances.bin; the viewer discards the far copy of any building whose owner tile is drawn up close.
- data/ref/dammuso: reference thumbnails; data/osm_campo.json: Campobello OSM extract (no house numbers on Via Posta Vecchia).
- Via Posta Vecchia, Campobello (HOME in map.src.html): hand-placed from Gianluca's photos and the aerial view — brown flat-roofed
  dammuso at the fork, lava shed with terracotta roof by the lane, pink dammuso with a dark timber veranda (white curtains, raised
  terrace) on its north front and a garden, a two-storey ruined dammuso beside it and low ruins behind, a tall date palm, lava walls
  round the property (two gates) and the walled citrus garden across Via Campobello Alto. Buildings are matched by OSM centroid.
- The outline (normal) pass applies the same far-copy masks (aOwn for buildings/domes, aFar for far roads/trees), so hidden far
  copies leave no ink lines inside close-up tiles.
- 2026-10-24 (2): roadside walls, contour terraces and field walls are back (they reflect reality), drawn as continuous dry-stone
  walls with the rubble shader (no more loose dark blocks) and solid for the car; the coast side of the Perimetrale is open where
  the sea is within ~260 m. roads_smooth.py (run after prep.py, before town.py) grades the main roads: smoothed elevation profile
  (Gaussian ~34 m + 9% grade limit) written into the road points, terrain graded to it in a 6 m + 18 m corridor; detail.bin road z
  now in 2 cm steps; the car drives on the road profile. Vegetation near the sea is sparser, with more dry grass.
  Home: pink dammuso turned 90 degrees right and three rooms long, ruin tower turned with it; brown and pink have two cupolas each.
- 2026-10-24 (3): wall sides were wound inward (one face culled) - fixed. Roadside walls are continuous: offsets from vertex
  normals so the pieces meet, gaps only at side roads/drives, houses, town, woods; the sea side is open only on the town-end
  stretch (west of Bue Marino), per Street View. coast_overlay.py (after town.py): 1 m/px overlay (web/assets/coast_detail.webp,
  meta.coastDetail bounds) for the strip seaward of the Perimetrale from town to Campobello, from Esri imagery: lava rock on a
  posterised dark ramp (real shelf/inlet outlines), green made summer-dry, dark wet rock at the waterline, the Bue Marino gravel
  car park (Cicci's Bistrot); those cells become class 7 (no macchia). Sea: shallow band narrowed, foam thinner.
- 2026-10-25 town centre: carZ no longer lifts the car near main roads (the max() made it fly); sea collisions only where the
  terrain is under water and not on the banchina; no rural walls within ~150 m of town or on the promenade (the invisible-ish
  walls near the castle). town.py adds the banchina (paved promenade between the seafront roads and the quay edge, quay walls,
  bollards every 7 m, benches, planters round the palms) and the lava-stone Gelateria/Pasticceria Katia (single storey, arches);
  the castle is near-black lava ashlar (authored shader palettes are now converted sRGB->linear); piazzas draped on the ground;
  boats re-modelled as lofted hulls with flare, sheer, antifouling and a coloured band (gozzi, fishing, sail, motor).

## Town centre pass 3 (2026-10-27, Street View + imagery)

- `town_extra.py` (new): 23 buildings OSM misses, traced by hand on Esri z18 with a 10 m grid (Conad City / Via Cavallotti, Emporio del Gusto / Via Napoli, around Katia, behind the castle) → `data/extra_town.json`. `prep.py` adds them as town buildings and drops any OSM part whose centroid falls inside one. An automatic roof detector was tried first and dropped: in the dense town it returned slivers of mapped roofs, paving and cars.
- The "empty field" behind Conad is real on both Esri and Google imagery. It is walled plots of dry earth and weeds. `town.py` now makes it class 4 (it was scrub, hence the dense shrubs) and draws 13 traced dry-stone plot walls. These are solid, and only drawn up close.
- `town.py` OVR table:
  - Hospital (dark-red facade, lunettes, glazed ground floor).
  - La Risacca (lava vaulted warehouse, gable, glass terrace room on top, no tables).
  - Blue Moon block (5 storeys, blue pilasters, stone base, blue awning).
  - Yacht Marina (6 storeys, arched windows, striped base) and Khamma (6 storeys, balconies, arcade).
  - Da Zaza (2 storeys, ochre); the green 5-storey by the castle.
  - Tiffany → building site (hoarding, concrete frame, tower crane).
  - Via Borgo Italia: 4–5 storeys.
  - Verandas replace the "buildings" on the banchina: Tikirriki and Alchimia (white canopy, green trim, tables); Policardo (empty, on the pier).
  - The kiosk by the castle roundabout (brown timber box), with sailboats moored in front.
- No café tables at Katia, La Risacca, Policardo, or where the verandas are.
- Church: beige board-formed concrete, no dome, fins and a big cross on the parvis side. The parvis is a raised platform (z 6.6) with a low wall and wide stairs at the NW corner.
- All 20 OSM `highway=steps` near town are real flights: treads, risers, lime-washed cheeks. This includes those behind the castle.
- Via Giovanni Falcone: a ramp on an embankment (about 7.5 % grade), meeting Via Napoli 1.6 m above the DEM. Via Napoli eases back down within 40 m (`roads_smooth.py`). These roads carry `lift` (bit 7 of the tier byte in detail.bin), so the viewer and carZ use their profile. Rubble retaining walls with parapets come from town.py.
- All drivable town roads are asphalt; Via Cagliari is 3.2 m wide. There are glazed shop fronts with striped awnings on Via Cagliari and at the Via Errera corner, and fruit crates at Zaza and Da Zaza.
- Castle: corbel row and string course under the merlons, two rows of small square windows, tricolore on the keep.
- Town walls (stairs, parapets, retaining walls, plot walls) are solid for the car via `TOWN.solid` in `wallHit`.

## Fixes + car types (2026-10-27, later)

- Hand-traced buildings are now trimmed off the carriageways (road buffer w/2 + 0.8 m) in `prep.py`. Any that would lose more than 45 % of their area are dropped. Two doubtful traces by the Via Napoli / Via Trieste steps were removed. This fixes a building on the Lungomare by the castle, and one at Emporio.
- OSM steps are clipped where they run on into a street (`town.py`), so no flight of steps crosses a road.
- Pasticceria da Giovanni: its tables are under a patio roof on Piazza Cavour, across the road (traced on the imagery). There are no longer umbrellas outside the shop.
- Car types: press **V**, or use the HUD button, to switch between the Panda 4x4 and a blue Rally car. The choice is remembered in localStorage (`pan.car`).
  - The Rally car (`rallyModel`) is low, with wide arches, a bonnet scoop, a big wing, gold wheels and spot lamps. It has no logos or livery text.
  - Arcade drift physics: heading `h` and travel direction `phi` are separate, and grip pulls phi towards h. The handbrake, or a big steering input above ~47 km/h, raises `drift`: grip drops, yaw rises, and the slide holds while you steer into it. Slip is capped at ~50°. Loose surfaces slide more. The handbrake barely slows the car, and the body leans out of the slide. The HUD shows `DRIFT n°`.
  - The Rally car has about 200 km/h top speed and six gears.

- Rally pass 2 (2026-10-27): drift holds on the throttle while steering (up to ~60 deg), less scrub; wall/house hits bounce (keep 86% of the speed along the obstacle, reflect 28% of the part into it) for both cars; more punch (11.5 m/s2); off-road resistance x0.35 / dirt x0.6 for the rally car; jumps off crests (vz follows the ground, airborne when the ground falls away, 0.9 g in the air, landing squat); rollovers on hard sideways hits, side slopes > 27 deg at speed, very fast full-lock slides off road, sideways landings; skid marks (ring buffer of 4000 quads, dark on tarmac, pale ruts on dirt, hidden from the outline pass).

- Rally pass 3 (2026-10-28), weight: body-frame vx/vy + yaw rate with inertia (the world velocity stays while the body turns), Coulomb lateral grip (mu g, constant force) instead of exponential; the tyres pull the nose back in line unless you steer into the slide; aero drag 0.0011 v2 (top ~200 km/h). Sprung body (pitch/roll/heave springs: squat, dive, lean, landing bounce, wall knocks). Wheels: spokes, capped visual spin + blur discs, wheelspin, droop in the air, counter-steer shown. Heavier in the air (1.3 g). Dust/tyre smoke (Points), skid marks fade (half-life ~12 s), marks on wheelspin and landings, blob shadow under the car, chase cam with lag + speed FOV + shake. FX list hidden from the outline pass.

- Rally pass 4 (2026-10-28): turns at speed again. Arcade grip grows with speed (mu x (1 + v/28), capped at 45 m/s), so plain steering asks for a yaw rate just inside the grip (0.92 mu g / v) and the tail only steps out a little; handbrake / a throttle flick still drift (drift x2 yaw). The aligning pull while steering into a slide scales with the drift (0.25 + 0.9 drift), so it no longer fights ordinary cornering. At 135 km/h on tarmac, full lock gives ~0.7 rad/s (radius ~55 m, ~8 deg slip).

- Rally pass 5 (2026-10-28), WRC-style entries: engine braking when you lift (1.9 m/s2); front-axle load c.lt (smoothed -a/g). Lift or brake while turning in = weight on the nose: the front bites (yaw demand x(1 + 0.8 lt)) and the light tail steps out (drift from lt + lift 0.18 + brake 0.35, up to 0.85). A quick left-right flick within 0.9 s swings it (pendulum). In the slide, throttle + steering hold and adjust the angle; past ~30 deg the tyres catch and the angle settles (~40 deg at full lock). Flat-out steady cornering stays grippy. Power cut in a slide 25 %, scrub 0.06.

## Ground pass (2026-10-28): floating buildings, road joins

- Pipeline: prep.py -> roads_smooth.py -> town.py -> coast_overlay.py -> **ground_fix.py** -> build.py -> web_assets.py -> assemble.py.
- ground_fix.py re-measures every building zmin/zmax on the final grid (after road grading + harbour floor), with the viewer heightCubic, along edges every 1.5 m and inside on a 2.5 m grid; updates features.json and town.json. Before: 685 buildings floated > 0.3 m (346 > 1 m, worst 36 m), 230 were sunk.
- Dammusi on slopes stand on a lava-rubble terrace: floor at max(mid, uphill - 1.1 m), rubble below (viewer and far GLB), instead of a tall whitewashed wedge. Big dammusi get a grid of 4-6 m cupolas instead of one giant dome.
- Roads: ribbons drape on max(bicubic, the drawn 5 m terrain triangles) so hollows no longer swallow stretches of road; side roads take the main road surface where they meet it and ease onto the ground over 3 m (roadGround), so junctions join instead of tearing.

## Drive feel + coast pass 1 (2026-11-01)

- Driving (pass 6): steering eases in and recentres; a light road assist (pure pursuit on the road ahead) when you are not steering hard; arcade rally drift (lift-off / brake / flick entries, hold by steering into it, opposite lock catches it); soft walls (keep ~95% of the along-wall speed, small bounce, no wall rollovers); side probes push the nose away from walls. Holding W for 12 s at 130-170 km/h on four test roads: no wall hits.
- Walls: rural wall segments within road half-width + 0.45 m of any road are cut (clipWallsOffRoads).
- Floating: ground_fix.py re-seats every building and tree on the viewer's own bicubic ground (after all grading).
- Coast: coast_atlas.py builds a 1.6 m/px rocky-coast atlas from the Esri imagery for every coastal 512 m tile (lava rock, wet rock at the waterline, no green within ~18 m of the sea, trees within 40 m dropped). coast_sea.py replaces coast.png with a 4096 px two-channel distance to the real waterline (the viewer terrain at z = 0): the foam is now a thin broken surf line on the rocks, not a sand strip, and the turquoise fringe is a few metres wide.
- Landmarks: Arco dell'Elefante (head, back, ear, trunk dipping into the sea with the passage open under it), the Faraglione di Tracino sea stack, the Faro di Punta Spadillo tower (Street View).
- Grass tufts are drawn without ink outlines (from afar they were black specks).
- Pipeline: run_all.sh (town_extra, prep, roads_smooth, town, coast_atlas, coast_sea, coast_overlay, ground_fix, build, web_assets, assemble).

## Drive pass 7 + Bue Marino site (2026-11-01, later)

- Rally drift is deliberate only: Space (handbrake) starts it; hold it with gas + steering into the turn, opposite lock catches it, letting go of the steering ends it in ~0.3 s. Lifting, braking and quick key flicks no longer throw the car sideways (a keyboard bot drifted 27-37 s out of 40 with pass 6, 0 s now).
- Road assist is a hint, not a hand on the wheel: max 0.3 rad/s, same road only (it used to swing the car into side roads at up to 1.6 rad/s), off as soon as you steer. Edge nudge 0.2 rad/s; side guard 0.2 rad/s.
- Hand-detailed coast sites (sites/): sites/bue_marino.py rebuilds Cala del Bue Marino at 0.5 m from the Esri photo: waterline traced from the photo (plus the dark open sea and the cliff shadows on the water), stepped trachyte shelves and ~70-degree cliff faces 4.6-7 m round the cove, a ~1 m swimming ledge on its west side, a low black shore to the west, boulders at the foot. Output web/assets/site_bue.bin/.webp/.json; it lowers the 10 m grid under the rock. In the viewer heightCubic() uses the site heightfield where it exists (the island mesh keeps heightCubicRaw).
- Cicci's Bistrot (from the Google Maps photos): pale-yellow prefab cabin with white shutters, white-framed veranda, one red-brown roof (15 x 10 m as on the photo), two sand shade sails on steel poles over timber picnic tables, flag, red/white rail on stone bollards, palm-leaf parasol with tyre seats and green chairs. Solid for the car; no rural walls through it.
- Sea: thinner turquoise fringe (3.5 m) and surf line.

## Drive pass 8, Perimetrale walls, Cicci's 2 (2026-11-02)

- Rally compromise: on the gas the car grips and follows the road (as pass 7). Lift off (or brake) and hold the wheel into a bend above ~43 km/h and the tail steps out a little (drift ~0.5-0.6, slip ~8-15 deg), built up over ~0.3-0.6 s; a quick key tap does nothing (the wheel must be held ~0.15 s). Steering into it holds it, on or off the gas; straightening ends it. A drift guide pulls the line of travel round the bend along the road ahead (same road, up to 1.2 rad/s) while you steer the way the road goes. Space is still the full handbrake drift.
- Perimetrale town -> Campobello walls from a Street View survey every 200 m (PERIM in map.src.html: route + [x, y, left, right]). Roadside walls there exist only where the survey shows them (town edge included), other walls within 9 m of that road are removed. Elsewhere generated roadside walls now come in runs with long open stretches (~1/3 removed).
- Cicci's: dark gravel car park and the pale terrace painted in the site texture (and the patch extended over them), the OSM footpaths across the gravel no longer drawn as lanes, six more picnic tables under 'fake palms' (poles thatched with dry palm leaves) plus four more round the terrace, the low kerb walls of the enclosure west of the cabin, the way in from the road through a gap in the road wall, drooping palm-leaf parasol.

## Via del Lago site (2026-11-02)

- sites/lago.py rebuilds the descent from the Perimetrale to the Specchio di Venere at 0.5 m (the 10 m DEM had the lakeside road 20-30 m above the water). Street View: upper leg along the plateau (~42-46 m) then down to a first hairpin (~22 m); middle leg back west across the crater wall with an ~8 m grey rock cut uphill and concrete guard blocks on the lake side, down to a second hairpin (~6 m); lower leg east along the shore at ~3.5 m with a low rubble retaining wall uphill, a grass verge and a line of black rocks in the shallows; the west-shore track at the same level. The strip between the middle leg and the water is re-modelled from the road levels and the shoreline; elsewhere the ground is cut and filled to seat the road. The road is asphalt and 4 m wide. No field walls on the crater wall (SITE_CLEAR).

## Lago site pass 2 (2026-11-02, later)

- sites/lago.py rewritten: the whole crater round the Specchio di Venere is one smooth surface (harmonic membrane solved at 1 m) pinned to the roads as flat benches at their design levels (descent legs, the ring road round the east/south/west shore at 2.8-6 m, the first 260 m of Via Bugeber) and to the water at 2.25 m, stitched to the island ground at the rim. No more cut/fill steps or ridges.
- The lake outline is traced from the photo (incl. the pale southern shallows) and replaces the OSM polygon (kept as pts_osm); the ring road no longer dips under the water.
- ground_fix.py samples the site heightfields, so houses and trees in a site sit on it.

## Lago site pass 3 (2026-11-03)

- Bumps: every road leg now ends exactly at the level of the leg it joins (hairpins, the NE corner), and all roads plus the car park share one blended level field (smoothed over 1.5 m where they meet). In a site the road ribbon drapes on the site surface only (groundTop no longer takes the max with the coarse island mesh). Probe: no kinks > 0.12 m/m along any lake road.
- Car park at the end of the asphalt (NE shore, from the photo): a flat dirt lot, ~45 parked cars in the rows seen on the photo, the shore wall opens onto it. Asphalt stops there; the ring road round the lake stays unpaved.
- Less N64: the lake is banded from the photo (navy deep crater, teal, turquoise, milky shallows); the site photo is sharpened and broken up with world-space grain up close; ~5000 macchia bushes where the photo is green.

## Campobello pass 1 (2026-11-03)

- sites/campobello.py (Street View every ~70 m along Via Campobello, plus Via Posta Vecchia and the photo): removes 9 drives/tracks the imagery does not show (one around Via Posta Vecchia), narrows unnamed drives to 2.6 m (no walls of their own), Via Campobello 4 m, Via Posta Vecchia 3.2 m (asphalt to the bend).
- Wall survey per side (height and kind: dry-stone, tall retaining, white plaster) drives the roadside walls on both roads; elsewhere roadside walls now vary in height (0.55-1.35 m). White walls are lime-washed.
- New assets: bougainvillea, oleander, big fig/frangipani, carob, Norfolk pine, agave, wooden utility poles, white street lamps, traffic mirror, cane fence, white gate posts. Placed from Street View; 124 trees from the dark crowns on the photo near the two roads.
- The two white guard posts on the island where Via Campobello splits from the Perimetrale.

## Kharuscia, Minardi, coast landmarks, Streets toggle (2026-11-04)

- Via Kharuscia (Perimetrale -> Via Campobello, Street View): 3.6 m asphalt lane, the two lava-stone WWII guard huts (garitte di Karuscia) either side of it ~25 m in, surveyed walls (dry-stone, tall retaining, white), agaves, palms, lamps, poles, pines, prickly pear.
- Cantina Minardi (Via Campobello 85, photos): lava-stone blocks with arches, the white barrel-vault cellar, a pink terrace with a dark timber pergola, white slats, white/orange curtains, pallet lounges with red cushions, tables with red and orange chairs.
- sites/cliffs.py: the north coast east of Il Porticello is a cliff dropping straight to the sea.
- Arco dell Elefante rebuilt as one continuous mass (back, head, trunk into the sea); Faraglione di Tracino ~38 m with a lower companion; Cala Tramontana timber sun decks and the slipway with timber steps.
- The car sits on the drawn ground (site surface or the 5 m mesh) so it no longer sinks or floats where they differ.
- Streets button (S) in the top-right menu shows or hides street names (on by default, remembered).

## 2026-11-07 airport, lake terrain redo, Kharuscia
- sites/airport.py (runs before cliffs.py): grades runways/taxiways/aprons, clears scrub (class 10 = paved, 4 = field grass), clips dry-stone walls inside the fence, writes web/assets/airport.json (paved, aprons, markings quads, fence, terminal footprints, props, parked cars).
- Viewer buildAirport(): draped runway/taxiway ribbons and clipped apron mesh, white/yellow markings, chain-link fence with barbed wire (solid), two-storey glass terminal with solar roof and pyramid entrance, control tower, floodlight masts, ATR 72 + business jet, windsocks, landside car parks. Airfield paving counts as asphalt for the car (airPavedAt).
- build.py no longer bakes runway ribbons.
- sites/lago.py: no cutting/bank; gentle verges, shore excluded from membrane pins, no grid lowering before the membrane (fixes rim walls, tall houses, vertical road). Brick parapet blocks on the hairpins.
- Via Kharuscia widened to 5.4 m two-lane asphalt. Tarmac drift less eager (lift-off > 15 m/s).

## 2026-11-07 later: lake road from a 20 m Street View survey
- sites/lago.py back to the lago-pass-3 base. Membrane = absolute near the water, displacement from the DEM up the crater wall (blend 35-80 m from the lake): natural slopes, no cliff at the rim. Grid lowered only 28 m inside the area (bicubic never pulls the rim down).
- Only cutting: last ~35 m before hairpin 1 (2.5 m / 1.5 m). Middle leg: uphill rock face (steepens existing rise only), brick parapet sections 1.6 m every 2.6 m for the first ~120 m after hairpin 1. Shore wall only from ~200 m after hairpin 2, 0.6 m.
- Via Kelima = footway (hikers), 3 lava posts at its mouth. Car treats footpaths/steps as off-road.
- ground_fix: plinth capped at 6 m (plinthMax). The long structure on the west crater slope (OSM 1160060288/89) is a low ruin.
- Airport: fence inside the public perimeter roads; landside (terminal, roundabout, car parks) has no field walls (class 1/10). Made-up glass pyramid removed.

## 2026-11-07 lake fixes 2
- Perimetrale junction: lake site starts 32 m in (link lane 389374588 no longer buried); field walls cleared; low lava-stone island in the fork; no shrubs within 6 m of the Perimetrale/link.
- Removed: middle-leg added rock face (ribbed walls), the 3 posts at Via Kelima (they sat on the road), OSM 1160060288/89 (65 m slab on the slope).
- Lane 1160060138 (to the pink houses) pinned at its natural level and trimmed to stop at the top of the crater wall (was a vertical ramp down to hairpin 2).

## 2026-11-08 vehicles
- Helicopter mode (4 / Heli button): heliModel() (R44 type), stepHeli(): stick asks for a speed, eases into it, hovers when released; Shift/R up, Ctrl/F down, W/S fwd/back, A/D turn, Q/E sideways, Space stop, T lands below; rides over terrain at speed; touch slider = collective.
- Vespa 150 (red, with rider) as car type vespa (V cycles Panda > Rally > Vespa): ~100 km/h top, leans atan(v^2/(R g)), no skid marks, small shadow, wheel radius from the model (c.wr).
- Panda/rally: real half-ring arch flares, bumpers, grille, lamps, mud flaps, slim rear wing, door roundels (no more painted stair-steps).
- Lake: macchia kept 4 m off every lane in the site, parked cars kept out of aisles.

## 2026-11-08 placement + lake
- Car placement: first press of Car (2) shows an orange marker (ring, arrow, bobbing pin) on the road nearest the map centre; move the map to change it; Car/2/Enter again drives, Esc/Map cancels (PLACE, carSpawnPoint, startPlacing/stopPlacing/updatePlace).
- lago.py: every other lane in the site (Perimetrale profile, drives/tracks at smoothed natural ground) gets a bench; the 32 m junction exclusion is gone.
- Lake colours: 7 bands, shallows mixed with the photo tones (no flat milky slab up close).

## 2026-11-08 roads clean + debug
- Road surfaces: roadProf(r) = 5 lines across, every 1 m, each the upper envelope of the ground (max over +-3 m then +-3 m mean): never below the terrain, smooth along; road mesh 5 verts across; carZ drives on the same surface. Island audit (web/road_audit.mjs): ground poking through roads 394 -> 19 points.
- road_clear.py (after the sites): drops trees on drivable roads, trims building/town footprints back to road edge + 0.3 m (935 trimmed, 1 dropped).
- build.py: no flat GLB copy of Lago Specchio di Venere (it covered the depth-coloured site lake up close).
- Debug (G / Debug button): off, light = FPS/ms/draws/tris, heavy = every building numbered (#n, stable: data/bld_numbers.json id->number, never reused; bld.bin header +uint32 num; town.json blds num).

## 2026-11-08 junction mounds (root cause)
- The mounds by the Perimetrale were the island bicubic ringing up 1-2 m next to grid nodes the lake site had lowered to -6 m (since the junction exclusion was dropped). lago.py: no grid lowering within 30 m of roads the site does not shape (perim, lanes, svc). Verge cap: ground beside those roads and the plateau leg rises at most 0.3 m/m (grid + site).
- Lake water polygon buffered 2 m under the shore; shore lip ZW+0.3 (no slivers of lake bed at the edge now that the flat GLB lake is gone).

## 2026-11-09 lake: middle leg + fake hills
- RULE: whenever terrain is altered, verify roads are not affected. Run python3 check_lago.py after run_all.sh (fake hills > 3 m above the original ground; walls beside roads) and look at the lake roads from above and from the car.
- Grid kept up only near the Perimetrale, or near lanes/svc > 40 m from a Via del Lago leg (keeping it up by the lane above the middle leg had buried the middle leg under a stepped wall).
- Lowered grid nodes are re-set after the membrane to 1 m under the lowest site ground within 12 m (not -6 m): the -6 m drop made the bicubic ring into 4-7 m ridges that became fake hills.
- Away from roads the site never stands above the original ground (+0.3), except a 1:1.2 fill falling from a road or the beach rising from the water line.

## 2026-11-09 performance pass 1
- Site surfaces in 64 m tiles with 4 levels (every 1/2/4/8 samples by distance: <70, <180, <450 m, x QUALITY); tile rings stay full-res so there are no cracks; off-screen tiles culled (updateSiteLOD).
- Far trees in 500 m tiles; a tile is not drawn when every close-up tile under it is up (they were drawn and then discarded per pixel).
- Close-up plants thin out with distance via InstancedMesh.count on shuffled instances (full within ~170 m, 1/3 at the ring edge) (updateVegLOD).
- Lake surface back in the ink pass (the lake bed steps were drawing ink lines across the water).
- Lake view: 8.5 M -> 1.8 M triangles per frame (all passes).


## 2026-11-11 the five-area pass

Workspace note: the cloud workspace was rebuilt from this folder on 2026-11-11. To rebuild from scratch you need, besides
the files here: `cp data/tinitaly/w40575_s10/w40575_s10.tif data/dem10.tif`, `python3 s2mosaic.py`, then
`python3 town_extra.py && python3 prep.py && python3 road_surface.py` once (road_surface.py needs prep/features.json and
writes data/road_surface.json), then `bash run_all.sh`. Tools: pip bpy shapely scipy rasterio pyproj pillow matplotlib,
npm -g @gltf-transform/cli, three@0.170 + playwright for the tests.

**Standing rule: whenever the terrain or anything on it changes, the roads must not be affected.** `run_all.sh` now ends with
- `python3 check_roads.py` — objects on carriageways (trees, buildings, site props, cars, walls, fence), fake hills
  (> 3 m above the original ground), wall-like rises beside roads, roads steeper than 35 % inside a site;
- `node tests/road_check.mjs` — in the real viewer: ground poking through the tarmac, kinks in the road surface.
Both compare 100 m cells with `data/road_check_baseline.json` and fail the build on anything new. `--accept` saves a new
baseline (only after looking at the place).
- `python3 suspicious_roads.py` → `suspicious_roads.md`: roads steeper than 22 % or with no trace on the Esri photo.

Viewer
- Outlines in one pass: every material writes its view normal to a second render target (ShaderChunk patch at the top,
  `gNrm`, alpha 0 = no ink). `?mrt=0` falls back to the old two passes. No-ink objects use `noInk(o)`.
- Automatic resolution (`DYN`, Settings), benchmark (`G` then `B`): five places, 30 s, copyable result.
- All files are requested at once at boot.
- Debug (`G`): `O` satellite photo over the model (Esri tiles, 60 % / 100 %), `K` Street View here, heavy debug: click
  copies a location line (lat/lon, x/y, building number, road), colliders drawn in magenta.
- Sound (Web Audio, synthesised: engine, tyres, wind, rotor, thumps), `M`.
- Rally stage (`Y` in the car): Perimetrale town → Campobello, ten gates, best time per car (localStorage `pan.rally`).
- Vespa: own steering (short wheelbase, lock limited to ~0.75 g) and brakes.
- Plane: `RUNWAYS` (four ends, `T` cycles), approach line in the HUD, taxiways/aprons count as runway, field landings.
- Helicopter: landing spots (`PADS`, found on clear flat ground near twelve places, `N`), auto-land (`L`), lands on the
  lake surface.
- UI: Places (`/`) and Settings buttons; settings menu (names, streets, time, sound, automatic resolution, detail
  auto/high/low = QUALITY, photo mode `P`, full screen, debug, help `?`); first-visit help; while placing the car a
  click on the map moves the marker; touch: Up / Down / Auto-land buttons for the helicopter, rotate hint.
- Closest ring (`buildClose`, tiles within 250 m): pergola + stone bench, flower pots, agave / prickly pear,
  bougainvillea next to houses; never on a road or in a building. Finer ground grit under 110 m; tar patches and edge
  lines on roads.
- prep.py: villages outside Pantelleria town are low (half the small footprints become dammusi, two storeys are rare).

Not done: side-by-side Street View review sheets (use `K`), cross-fades between detail levels, per-land-type ground
textures, compressing island.glb further.

## 2026-11-11 (b3) roads cannot be unnaturally steep · stutter

Rule (from Gianluca): a road that is unnaturally steep, or bumps at a junction, means the terrain is wrong. Fix the ground, not the road.

- `roads_smooth.py` stage 2: every drivable street is graded (max 16/18/22 % by class), pinned to already-graded roads at junctions, and the ground is graded to it. Short links that would still need > 30 % become steps (91). Leftovers are listed in `prep/steep_after_grading.json`.
- `sites/lago.py`: lanes are held to the level of the nearest Via del Lago leg (the hump before the car park). `sites/bue_marino.py`: sea specks under 2000 px are land (a 6 px speck dug a 14 m pit across Via Santa Chiara). `sites/airport.py`: no parked cars on lanes, fence opens where roads cross. `sites/campobello.py`: garitte slide clear of lanes.
- `tests/road_check.mjs` now also fails on drawn streets steeper than 30 % over 8 m. `tests/steep_probe.mjs` reports the whole island: 6920 m -> 1658 m of 384 km. Still steep: Tracino (Via Marina, the main-road cut into the escarpment), Via Khania, Via del Fante, Vicolo delle Rose, Via Zighidi.
- Lesson: a guard baseline only proves nothing new broke. The old baselines had accepted real faults (cars on lanes, the lake hump, the pit). Look at what is in a baseline before trusting it.
- Stutter: `roadProf` built a whole road's surface the first time a tile touched it (up to 320 ms). It is now built in 32 m chunks on demand (same result). `buildDetailTile` and `roadMeshFor` are generators: a tile is built a stage at a time inside a per-frame budget (`stepTile`, `DETAIL.jobs`) and shown when complete. Worst tile step in the test drive: 368 ms -> 36 ms. Automatic resolution has hysteresis (no more bouncing). The debug FPS line names the part behind any hitch (`PROF`); `tests/t_stutter.mjs` profiles a drive (run from `web/`).
- Not verified on a real GPU.

## 2026-11-12 (b4) no trenches on main roads · steep links removed · town sidewalks

- `roads_smooth.py` main roads: the 9 % profile cut or filled up to 35 m in places (Tracino's Via Marina was a trench). Outside the reviewed north-west box `KEEP` (town, Campobello, lake: sites are pinned to the old levels) the profile now stays within 3 m of the ground and may be up to 20 % steep. Inside the box nothing changed (worst cut there: 19 m at about (-816, 4049), still to do).
- The short links that cannot be driven are removed from the map altogether (77 after the change above), not turned into steps.
- Drawn-road guard after this: poke 2, kink 59 (was 146), steep 289 points (was 457).
- `town.py` writes `sidewalks` to town.json: ribbons [kerb x, y, outer x, y] every 2.5 m along both sides of town streets at least 4.4 m wide; 1.5 m wide, or out to the house front when that is within 3.2 m; open at junctions; none on the promenade, squares or where a house stands on the kerb. Viewer: drawn in buildTown, kerb top 14 cm above the drawn road edge (`carZ`), shader kind 18 (grey pavers, light kerb stone). The car does not ride up on them yet (it sinks 14 cm into the slab).

## 2026-11-12 (b5) roads join at junctions

Gianluca: bumps and slabs at almost every intersection. Measured with the new `junctionCheck` (viewer, exposed on `__pan`; `tests/junction_probe.mjs`; now a `junction` key in `tests/road_check.mjs`): where two carriageways overlap, their drawn surfaces differed by more than 12 cm at 13,795 sample points in 1,587 cells. After this pass: 100.

- Cause: every road is its own ribbon on its own surface (`roadProf`); nothing made two roads agree where they cross.
- Viewer (`rpEnsure`): roads are ranked (`roadRank`: main before minor, wide before narrow, built-up ramps first within a class). Where a road's centre line runs onto a higher-ranked carriageway (a contact, `higherRoad`), it lies 3 cm under that road's surface and eases back to its own level over 8-30 m along it (longer when the levels differ more), never under the ground. Roads merely running alongside another are untouched; a road's rounded end cap is not a contact. `?nojn` switches it off for comparison.
- Pipeline (`roads_smooth.py`): main-road lines each had their own profile; 58 ends met the road they join up to 6.9 m off. Ends are now pinned to the road they meet, eased over 60 m.
- Cost of making it honest: 21 more cells with a kink and 23 with a steep stretch (none in town, two steep ones near the lake/Campobello side: (-950, 4450), (-150, 3850)). There the levels really differ in the terrain, and the joint is now a short ramp instead of a floating slab. Per the rule, the fix is in the ground (next).
- Known: on the inside of a sharp, steep bend a ribbon overlaps itself at two heights (e.g. Via Borgo Italia tertiary at (-4462, 5104)).

## 2026-11-12 (b6) phone layout

Gianluca: on a phone the UI is confusing and takes a large part of the screen.

- `body.phone` (set from `(max-width: 640px), (pointer: coarse) and (max-height: 520px)`); all rules are at the end of the stylesheet. Desktop is unchanged.
- One row at the top: modes in the middle, Places and Settings as two icons on the right. No title card. On touch only the compass button remains (pinch zooms, two fingers rotate and tilt).
- Vehicle readout is one line (speed, gear or height, surface; the extras carry class `x` and are hidden). Follow / Sound / car type / Rally stage / Back on the road fold behind `#hudMore` ("⋯").
- Credits are a small tab bottom-right; tap to read them in full.
- First hint in a vehicle talks about thumbs, not keys.
- `assemble.py`: test.html now has the viewport meta (without it phone screenshots were laid out 980 px wide and meant nothing). `web/ph.mjs` takes the phone screenshots (portrait and landscape, every mode).

## 2026-11-12 (b7) phone held sideways · tilt to steer

- Landscape phone: everything is in the top row (back, readout top-left, modes in the middle, two icons right); nothing sits in the middle of the view; smaller stick and pedals; settings in two columns.
- Blog side (outside this folder): `pages/pantelleria.tsx` adds the class `immersive` (in `styles/Apartment.module.css`): on a phone held sideways the map covers the 4rem site header (it was a fifth of the height). The viewer notices it fills the parent window (`body.covered`) and shows its own back button (`#backBtn`, history.back()). The iframe also allows accelerometer and gyroscope.
- Tilt to steer (optional; "⋯" in a vehicle, or Settings; touch devices only): `TILT`, `tiltEvent`, `setTilt`. Roll like a steering wheel = steer / bank (full lock at about 25°); in the air tipping the top away / towards you = nose down / up, helicopter forward / back (full at about 22°). The way the phone is held when switched on is level. iPhones ask for permission each visit. The on-screen stick still works and wins; in the car it is hidden while tilt is on.
- Not tried on a real phone: the direction signs come from the orientation maths only (checked with synthetic events). If steering or pitch is reversed on a device, flip the sign of `st` or `pt` in `tiltEvent`.

- 2026-11-12 (b8): tilt twice as sensitive (full lock at about 12 degrees, full pitch at about 14), less smoothing lag. Gianluca: it did not steer much.

## 2026-11-12 (b9) town close-up façades, pass 1

Gianluca: town buildings feel like placeholders, not lived in; a first-person walk is coming, so buildings need a level of detail worth looking at up close. Mix Street View and procedural detail.

- Viewer only (`FAC`, `facIndex`, `facadeHouse`, `facSignMesh`, `facBuildCell`, `updateFacades`). Within ~95 m (and low), every ordinary town house (`kind: house`, no `style`) gets a skin 5 cm proud of its walls: plain plaster (shader kind 19) over the painted windows, then real parts on the shader's own 3.3 m x 3.1 m grid: framed windows with sills and louvred shutters (open / closed / one leaf), balconies with railings, French doors, pots and air conditioners, front doors with surrounds, steps, house numbers and lamps, garages and roller shutters (23), shop fronts with a fascia board, ground-floor windows behind grilles, drainpipes, cornice, string course. Party walls stay blank (`facInOther`). Dropped beyond ~150 m. Built a house at a time in 60 m cells inside the frame budget.
- Real data so far: each named place in town.json `pois` goes to the nearest house (within 9 m) and becomes a shop front on its street side with its name on the fascia (canvas texture per cell). Colours per house come from its id (shutters, door, trim).
- New shader kinds: 19 skin, 20 louvres, 21 glass, 22 panelled door, 23 ribbed shutter, 24 balcony side bars (discard).
- Not done yet: a Street View survey per street (which houses have shops, balconies, colours, heights); the special buildings (Blue Moon, hotel, hospital, town hall, church) keep their old look; nothing at street level between houses (bins, scooters, benches, signs, cables, parked cars); windows pop from painted to real at ~95 m (same grid, different pattern); not measured on a real GPU (about 1 M more triangles in the town centre).

## 2026-11-12 (b10) Lungomare Street View survey, part 1

- `survey_list.py "Road name|Road name" tag` lists the houses that face the named roads with a Street View viewpoint each (lat, lon, heading) -> `snip/survey_<tag>.json` in the workspace. Street View: `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=LAT,LON&heading=H&pitch=15&fov=90`, one pano at a time (several in one batch can time out). Imagery there is Sep 2012.
- `data/town_survey.json` (new, the source of truth for surveyed houses): per building id `st`, `col`, and `fac` for the close-up façade (`blind` roller|louvre|none, `blindCol`, `balc` solid|iron|none, `accent`, `arches`, `trim`, `signs`). `town.py` applies it to town.json (heights too).
- Finding: OSM has no heights in town and the guesses were far off on the seafront. 7 Via Borgo Italia (Acquamarina / Tikirriki) was 5 storeys, is 2; the shops under the castle were 3, are 1; 49 Via Borgo Italia was 4, is 1; 21 was 5, is 3; 27 was 5, is 4.
- Finding: the post-war town has roller blinds (tapparelle) and long balconies with solid parapets far more than louvred shutters and iron railings. The viewer now has both: roller blinds part-way down (`shut 4`), long solid or iron balconies along a whole front (`longBalc`), arched ground-floor openings (`arch`). Unsurveyed houses pick roller blinds 55 % of the time and long solid balconies 30 %.
- Surveyed so far (6): 3237373 Khamma Hotel (keeps its old hotel look: it has a `style`, which the close-up skips), 238574869, 238571915, 238571914, 238571920, 238924050.
- Still to survey on the seafront: -100013, -100017 (west end), -100015, 1056831679 (by Gelateria Katia), the hotel 238574871, and everything east of the castle. Then the centre (Piazza Cavour, Corso Umberto).

## 2026-11-12 (b11) survey part 2: rest of the seafront, first centre houses

- Seafront done (11 houses; the two hotels keep their special look). New: -100013 petrol station kiosk (grey, yellow roof band, 1 storey), -100015 old storerooms under the castle (1 storey, was 3), 1056831679 low white hut by the castle (1, was 2).
- Centre started (4 of about 95 houses facing Piazza Cavour, Corso Umberto I, Via Arciprete d'Aietti, Via Roma, Via Bellini, Via Verdi; list: `python3 survey_list.py "Piazza Cavour|Corso Umberto I|Via Arciprete d'Aietti|Via Roma|Via Vincenzo Bellini|Via Giuseppe Verdi" centre`): 310343618 (8 Via Arciprete d'Aietti: 3 storeys, grey, pink surrounds, panelled doors), 310343620 and 310343621 (Via Bellini, pink and grey blocks), 310343697 (25 Via Bellini: pink, beige roller blinds, blue awnings, Pasticceria da Giovanni).
- New `fac` keys: `trimCol`, `cornice`, `awning`. `balc: mixed` = scattered iron balconies.
- Not usable from the panos tried: 310343619 (Da Pina; the view was an empty lot), -100019 (south side of Via Arciprete d'Aietti; a garage gate and a palm). The centre's old streets are narrow: aim panos along the street (heading ± 40° off the façade) instead of square on, or the house fills the frame.

## 2026-11-12 (b12) survey part 3: around Piazza Cavour, Via Roma, start of Corso Umberto

- 8 more houses in data/town_survey.json (21 in all; names and what was seen are in the file). Heights corrected: Max supermarket 5 -> 1 storey, Il Cappero 4 -> 3, the block behind Carrefour 4 -> 3, the old palazzo at 53 Corso Umberto I 4 -> 3.
- New fac value: balc every (an iron balcony at every upper window).
- Not modelled: stone cladding on Max, the double stair and raised basement of the palazzo at 53 Corso Umberto I, the pierced bands on the long balconies of Via Roma.
- Left in the centre list: about 80 houses, mostly Corso Umberto I eastwards and Via Giuseppe Verdi.

## 2026-11-13 (b13) Via Marina (Tracino): not floating, no centre line · survey part 4

Gianluca: the steep road up to Tracino's square now feels right, but it had centre stripes on a one-lane road and it floated from start to end.

- Centre and edge lines are drawn only on main roads at least 5.5 m wide (Via Marina is 2.5 m).
- Floating had three causes, all fixed:
  1. `roads_smooth.py`: outside the KEEP box the profile was the 9 % profile clipped to 3 m of the ground, which left Via Marina in a 3 m cut along its whole length (it needs 13 % on average). It now starts from the ground itself (smoothed over 16 m), up to 20 %, still within 3 m.
  2. Viewer `rpEnsure`: the upper envelope was taken of heights, which lifts a road by gradient x 3 m (0.6 m at 20 %). It is now taken of the bumps around a running mean (+-8 m).
  3. Viewer `rpRaw`: the graded profile may carry a main road at most `MAINLIFT` (0.35 m, `?ml=` to try others) above the drawn ground, except built-up ramps (`lift`).
- Road shoulders: where a road edge still sits above the ground beside it, a short bank runs down to the ground (`roadMeshFor`).
- `tests/float_probe.mjs` (run from `web/`) measures Via Marina: centre 0.20 m above the drawn ground on average (was 0.29), worst 0.67 (was 1.71). Guard after this: poke 2, kink 106 (was 155), steep 360 (was 397), junction 100.
- Survey: 24 houses (3 more on Corso Umberto I: 1056842030, 1056846130, 1056846133). About 75 left in the centre list.

- 2026-11-13 (b14): survey at 27 houses (3 more on the east part of Corso Umberto I / Via Roma: 310343630, 1056846144, 1056846142; skipped ones and why are under _skipped in data/town_survey.json). About 70 left in the centre list. East of Via Bellini the street is mostly houses behind garden walls, so the remaining value is in the blocks between Piazza Cavour and the seafront.

- 2026-11-13 (b15): survey at 43 houses (16 more: Via Napoli, Corso Umberto I by the castle, next to the Blue Moon, Via Manzoni, Via Dante Alighieri, Piazza Cavour north). Heights corrected again (north side of Corso Umberto by the castle 5 -> 2; Casa della frutta 3 -> 2; villa on Corso Umberto 4 -> 2; several 4 -> 3; rear blocks on Via Manzoni 3 -> 5). Core list left: about 25 larger fronts (python3 survey_list.py with the street names in snip/survey_core, filter L >= 9, d <= 9).

## 2026-11-13 (b16) main-town survey done for the larger fronts · villages get the close-up dressing

- 58 houses in `data/town_survey.json` (15 more: Via Napoli shops, north of Piazza Cavour, Via Alessandro Manzoni, Via Roma north, Corso Umberto). Skipped (no Street View or hidden) under `_skipped`; larger fronts still on the procedural look under `_not_surveyed`.
- Villages: `facIndexVillages()` gives every plain box house outside the town (Khamma, Tracino, Scauri…) the close-up dressing in the village manner (louvred shutters, few balconies, no shops); `updateFacades` is no longer limited to the town zone. Dammusi, ruins and Gianluca's place unchanged.
- No village Street View survey yet: village houses are BLD records; per-house overrides need an id path first (next).

## 2026-11-13 (b17) village Street View survey: the path, and the first 11 houses (Tracino, Khamma)

- `data/village_survey.json` (building ids from prep/features.json): `kind` house|dammuso, `st`, `col`, `fac` (as in town_survey.json, plus `doorCol`). `village_survey.py` (new step right after prep.py in run_all.sh) applies kind and height to features.json and writes prep/village_fac.json; `web_assets.py` writes `village_fac.json` for the viewer keyed by building number; the viewer (`VFAC`) uses it for colour, storeys and the close-up dressing, in `buildingsMeshFor` and `facIndexVillages`.
- `survey_list_village.py X Y RADIUS tag [n]` lists houses near a point with a viewpoint each (Tracino: 4366 727 260; Khamma: 3748 1758 300). Both villages have Street View; the lanes are narrow, so many panos are close-ups of a wall.
- Seen: the villages are mostly single-storey; white, pink and ochre plaster; blue or brown doors; garages; a few two-storey houses with an iron or wooden balcony; some bare lava-stone buildings. Unsurveyed village houses keep storeys from the old guess.
- Done: Tracino 5 (around Piazza Perugia, Via Tracino, 25 Via Marina), Khamma 6 (Via Khamma, Via Asilo). Left: about 160 houses in Tracino and 120 in Khamma on the lists; the long fronts first.

- 2026-11-13 (b18): village survey at 21 houses (Tracino 10, Khamma 11). Surveyed village houses now carry their storeys to the viewer (village_fac.json st), so a two-storey house on a slope no longer shows three rows of windows. Two houses that the old guess had as plain boxes are lava-stone dammusi (1149425070, 1150782457); one L=36 dammuso guess is a low ochre villa (1149425032). No Street View: 1149425003 (Tracino), 1149508022 (Khamma).

- 2026-11-13 (b19): village survey at 25 houses (Tracino 12, Khamma 13); more skipped ones recorded (no Street View, or the pano only looked along a lane). Petrol station on Via Borgo Italia: town.py splits the traced footprint -100013 into the kiosk (west 40 %) and a canopy (town.json petrol), drawn in buildTown as a flat roof on four red columns with two pumps. Surveyed styled blocks (the Khamma Hotel) now get the close-up dressing too (facBuildCell). Still open in town: Hotel Mediterraneo, hospital, town hall, church close-ups; palazzo stair at 53 Corso Umberto I; cladding on Max.

## 2026-11-13 (b20) fix: b19 built no close-up façades at all · special buildings

- b19 broke the close-up façades everywhere: a `//` comment added in the middle of the one-line loop in facBuildCell swallowed the call to facadeHouse, so every cell came out empty. (Same trap as the README warns about for GLSL one-liners: never put a `//` comment inside a one-line statement; use /* */.) Fixed. `__pan.facTest(id)` builds one house and returns its triangle count or the error.
- Khamma Hotel and Hotel Mediterraneo now get the close-up dressing from the survey (kind hotel is dressed once it has fac). Max has stone-tile cladding (fac.clad, shader kind 25). The palazzo at 53 Corso Umberto I has a raised entrance with a double flight (fac.stair) — written but not seen in a render yet. Petrol canopy band is yellow.
- town.json in public/ was patched with the new fac entries directly; the next full build writes the same from data/town_survey.json.

- 2026-11-13 (b21): town hall (Municipio, 810864530) dressed from Street View: pale stone, ground-floor portico on square piers (fac.portico), long railed balconies, MUNICIPIO lettered at the top (fac.signs now go at the top of the main front for any building). kind townhall is dressed by the close-up layer. tests/facade_probe.mjs (run from web/) prints triangle counts for a few buildings via __pan.facTest. Seen but not modelled: hospital is a dark red block behind a barrier with a beige wing (already has its own model); church is board-formed concrete with a row of tall concrete fins and a slim bell tower (own model). Palazzo stair at 53 Corso Umberto I: built by the code (7364 triangles) but not seen in a render from the right side yet.

## 2026-11-13 (b22) walk mode · parapets open at junctions

- Walk mode (button Walk, key 5; WALK, spawnWalk, stepWalk, walkBlocked, walkGround): first person, eye 1.65 m, fov 68, near 0.15. W/S walk, A/D sidestep, arrows or drag look, Shift runs; touch: the stick walks, a drag elsewhere looks. Starts where the map is centred (or beside the car when coming from the car, which stays there); houses (buildingAt), walls (wallHit) and the sea block; steps up over 0.45 m block; stands on carZ or a platform. vSim walks too; tests/walk_test.mjs (run from web/).
- Gianluca: the road was blocked by a wall at the Via Napoli / Via Giovanni Falcone junction (by Donne Fugate). The parapets of the built-up roads (town.py retaining) each ran to the end of their own road, across the junction. They now open wherever another carriageway meets the road.
- Open for walking: names in the readout need road names in ROADS2; too many labels at eye level; no street furniture yet; sidewalks are not stepped onto (14 cm); no interiors.

## 2026-11-13 (b23) walk polish · skid marks 10 s + tyre sounds · arcade drift style

- Walk: Run toggle on touch (#tRun, WALK.run); at most 4 place labels within 90 m; steps up onto sidewalks (SWIDX, onSidewalk, +0.14 m); the readout shows the nearest street name (from the road labels).
- Skid marks: SKID.t / SKID.a0 per quad; full for 7 s, fade over the last 3, gone at 10 s (tests/skid_test.mjs). Dirt marks are darker ruts.
- Sounds: tyre squeal on tarmac (SND.sqG: two detuned saws with a wobble through a sharp band-pass) and gravel scrabble on dirt (SND.grG: bright noise chopped at a rattle rate), both only while marks are being laid (c.marking). Not heard by me; tune gains 0.11 / 0.28 in sndUpdate.
- Rally car styles (X or the HUD button, localStorage pan.rallyStyle): Rally = as before; Arcade drift = same triggers (handbrake, or lift/brake while holding the wheel), earlier (from 9 m/s), deeper (drift 0.8-0.85, about 27 degrees at 130 km/h on tarmac vs 8), held as long as you steer into it, scrubs a third of the speed, stronger road guide, opposite lock catches in under a second. Gas + steering alone never starts a slide in either style (tests/arcade_test.mjs).

## 2026-11-13 (b24 + b25) street furniture · props redone so every object makes sense

- b24: street furniture on the town sidewalks (TOWN.furn: wheelie bins, parked scooters, potted plants, signs), never on a carriageway, one item every 9-16 m by a position hash; shown when the camera is close and low; not solid. Fewer street labels on foot.
- b25 (Gianluca: scooters, boats, airport planes and parked cars looked like no effort; minimal Wind Waker style is fine but every object must make sense):
  - Parked vehicles are the driven models baked to static meshes (parkedGeo: paintwork tinted per instance + the rest): parked cars are Pandas (parkedCars, used at the lake car park and the airport), scooters are Vespas without the rider.
  - Boats (BOATS): every part now stands on the deck (deck = 0.56 x D amidships). Before, cabins floated up to 0.5 m above it. Gozzo with foredeck, thwarts, oars, outboard; fishing boat with wheelhouse, derrick, gantry, net drum; sailboat with coachroof, stays, boom, wheel; cruiser with cabin, flybridge, radar arch, bathing platform.
  - Aircraft at the airport: ATR 72 and business jet rebuilt from lofts (wingGeo, finGeo): tapered wings, T-tails, engines with propellers, window lines, landing gear.
- Still plain: the ferry, the signs (coloured discs), cafe tables, the airport tower and masts.

## 2026-11-13 (b26) ferry · floating house · Scauri walk-only lanes

- Ferry (ferryGeo) rebuilt from lofts: a hull that sits in the water (waterline y = 0), car-deck portholes, two passenger decks with window rows, bridge with wings, funnel, mast, lifeboats, stern ramp. It was a stack of boxes hanging 4 m above the sea.
- Floating house (#846 near Monte Sant Elmo, 36.81906 N 11.95680 E): (1) viewer: dammuso terraces and house plinths now go down to the lowest ground under the footprint (the recorded zmin is capped at 6 m below zmax); (2) cause: one of two deep main-road cuttings left inside the KEEP box. roads_smooth.py FOLLOW = [(-2926, 3779, 160), (-816, 4049, 260)] applies the follow-the-ground rule there too. Worst main-road cut or fill is now 8.9 m (a fill by the lake junction, left alone because the lake site is pinned to it).
- Scauri: walk-only lanes. data/village_survey.json _walk_only {steps, footway} (road ids); village_survey.py turns them into 2 m paved footways or stone steps before roads_smooth, so they follow the hillside as it is and the ground is not graded for them. web_assets writes surface 3 for steps; the near-road shader draws stone treads. Seven lanes so far (Via Padre Piccirilli, Vicolo Maestrale, Vicolo dell Autera, Via Sciuvechi and three unnamed links), chosen by natural slope (20-70 %) and Street View (stone steps down from the Perimetrale).
- Scauri not done yet: no house survey, the harbour (Scauri Scalo) and the lighthouse at (-2588, -1852) are not modelled, nothing stops a car entering a stair lane.

## 2026-11-13 (b27) no tower houses · Scauri survey started

- RULE (Gianluca): houses are one or two floors, never towers. b26 had extended house bases down to the lowest ground, which made towers on steep ground (Scauri, the lake). Reverted. Instead every house is seated on the LOW side of its plot (viewer: footGround, seatBld; town houses d.z = lowest ground - 0.2): the floor is at most 1.2 m above the lowest ground under the footprint and the uphill side is dug into the slope. Nothing floats, nothing is taller than its storeys. Gianluca place (homeRole) is untouched.
- Known side effect: on very steep plots a house can be buried up to its roof on the uphill side. The proper cure is a small level pad in the terrain under such houses (not done; must not touch roads).
- Scauri house survey: 6 houses (31 village houses in all): three lava-stone houses set as dammusi, a white single-storey with an arched garage, a white house with brick-lattice terrace, the pink CineTeatro. Two skipped (hedge, wall close-up).

### b28 (2026-11-13) house pads
- New step house_pads.py (before ground_fix): under houses on plots steeper than a storey the ground is levelled a little towards the plot mean (max 4 m per node, fades over 14 m), never within a road corridor, the sea or a site. Houses buried to the roof uphill: 1210 -> 804. Road guards unchanged.

### b29 (2026-11-13) west coast, town -> Scauri (first pass)
- sites/west_coast.py (after coast_atlas): dark-brown lava reef seaward of the Perimetrale, dry garrigue belt inland, red tufo at the Kuddie Rosse, bare aa lava field at Punta Fram. New land classes 11 (bare west lava) and 12 (dry garrigue). Heights and roads untouched.
- Viewer westCoast(): Sesiventi terrace (Mursia), Lido Shurhuq decks (Suvaki), Sataria cave with pools, stair rail. Sesiventi and the lido are from descriptions, not photos.
- Survey: Mursia hotels (arched loggias), 16 more Scauri buildings incl. the church (the last 5 enter at the next full build).

### b30 (2026-11-13) west coast, second pass
- terrain_edits.py (after prep.py): named node edits, refused within 12 m of a drivable road edge. Sataria: the hollow under the bank is cut in (one node); the Perimetrale runs right above, so the cave is shallow.
- Viewer: cave moved over the hollow; Sese Grande tomb (OSM footprint dropped via _modelled in village_survey.json); Mursia hotel tower; a light tower at Faro di Scauri (generic form, not surveyed).
- All 50 surveyed village buildings are in this build. tests/wk_at.mjs = walk-mode screenshots.

### b31 (2026-11-14) DEM fusion + Sesiventi and Lido Shurhuq from photos
- ROOT CAUSE of buried houses / wrong Mursia: TINITALY is a smooth ramp over much of the west and south (Kuddie Rosse 11 m instead of 44; summits up to 40 m low; Scauri cliffs up to 100 m off). prep.py now adds the low-passed difference to Copernicus GLO-30 (needs data/Copernicus_DSM_COG_10_N36_00_E011/E012 tiles) outside the hand-tuned boxes (town, airport, lake, Bue Marino) and the shore strip. A third of the island moved by more than 4 m.
- Road surface baseline re-accepted: totals improved (kink 101->63, steep 344->265, junction 99->100) but the places changed.
- Sesiventi rebuilt from photos (patio, pergola, white bar, walkable roof by white steps); Lido Shurhuq rebuilt (dark building with the painted name, gazebo, loungers on the rocks). Steps now stop at the kerb of the road they meet.

### b32 (2026-11-14) DEM fusion v2 + Oxidiana
- Fusion v2: full correction from 4 m (v1 left up to 4.5 m), carried out to the shore from the nearest inland cell (Sataria coast road ~19 m, was 9), protection shrunk to the town core, airport, lake, Bue Marino. 444,742 of 835,190 land cells moved more than 4 m.
- Road surface baseline re-accepted (kink 78, steep 257, junction 98, poke 2; before the fusion 101 / 344 / 99 / 2).
- Oxidiana (closed disco bar) on the Cuddie Rosse hill: octagonal walled terrace, concrete drive, gateposts with a chain, faded sign. Red tufo extended east over the motocross ground (aerial).

### b33 (2026-11-14) Mursia pools, Oxidiana tidy (viewer only)
- Mursia: the three hotel pools are level stone terraces with water, sunbeds, white parasols, a pool bar (walkable). Oxidiana: smaller terrace, continuous concrete drive.

### b34 (2026-11-14) terrain v3, Scauri harbour, 10 more Scauri houses
- DEM fusion v3: the radar surface reads roofs and tree tops (+4.4 m over Scauri houses, +2.3 m mean / +12 m p90 over woods), so the correction is now measured on open ground only and filled in under houses and woods. Villages came out 1-2 m lower. Road baseline re-accepted (kink 89, steep 281, junction 104, poke 2): a few steep Tracino lanes crossed the threshold.
- terrain_edits.py: sea round the two Scauri moles (OSM gave them a rock shelf); nodes near a road are left alone.
- Scauri Scalo: armour blocks on the open-sea side of both moles, bollards, lamp posts, five gozzi moored inside.
- Village survey: 59 buildings (10 more in Scauri). Town centre left on its hand-tuned terrain (measured: within ~1 m of the radar on open ground).

### b35 (2026-11-14) terrain v4 (Scauri lifted), San Gaetano church, Sesiventi steps
- DEM fusion v4: houses are kept in the measurement less a 4 m roof allowance (v3 had dropped them, which emptied Scauri centre and left it 10-15 m low and lumpy); woods still left out; smoothing 25 m instead of 40 m. Scauri church square now ~95 m (radar ~96). Road guard better: kink 73, steep 242, junction 97; one new 0.3 m poke at the Via del Porto T-junction (the branch arrives 1 m above the road it joins) accepted as a known spot.
- Scauri: church of San Gaetano front (salmon gable, iron cross, pilasters, brown door, square window, side doors), seated at the level of Piazza San Gaetano; benches. 5 more houses surveyed (64 village buildings).
- Sesiventi: the patio no longer blocks the first step (a field wall ran under it); you can walk up the seven white steps and across the roof.

### b36 (2026-11-18) full screen on phones + blog menu
- Phones (upright or sideways): /pantelleria is full screen over the site header and footer, nothing scrolls behind it (Apartment.module.css .immersive, globals.css html.map-immersive).
- The map's top-left button is now ☰: it posts {type: "pantelleria:menu"} to the page, which opens a bottom sheet with the blog sections (Home, Archive, Tags, Projects, Search) and Back to the map (pages/pantelleria.tsx, styles/PantelleriaMenu.module.css). Desktop unchanged.

### b37 (2026-12-03) street furniture review
- Gianluca: too many scooters, signs and bins, some where they would never be (a roundabout island). The viewer used to drop one item every 9-16 m on every town pavement (~2,280).
- New step street_furniture.py (after ground_fix): only along house fronts on pavements >= 1.2 m wide; never on roundabouts or traffic islands, never within 7 m of a corner, never on a carriageway; scooters in twos or threes every 60-120 m (side by side on wide pavements, one behind the other on narrow ones); flower pots by doors; bins only as 3-bin collection points at least 160 m apart; a sign only at about a third of junctions, one per 45 m, on the kerb. Thinner away from the centre. Now 150 scooters (~60 groups), 54 pots, 71 bins (23 points), 100 signs.

### b38 (2026-12-04) clouds and weather
- Settings > Weather cycles clear, few clouds (20), many clouds (90), storm (64 dark towering clouds); remembered in localStorage pan.weather, default few. Positions are random on every load. Clouds are merged spheres with a flat base, vertex-coloured from the base up, cel-shaded with ink outlines; they drift with a north-west wind, wrap round a 30 km square, and cast shadows (the shadow map is redrawn every 3 s for that).
- Storm: bases 600-850 m (the summit is in them), the sun dims by 72 percent, sky and haze go grey.
- Map mode: a cloud between the camera and what it looks at disappears (short dithered fade), so the target stays visible.

- 2026-12-05 b39: Gadir harbour (Scalo delle Lance basin lowered in skip mode beside Via Gadir; quays, timber deck, ladder, hot-spring tubs, gozzi, palms) and a go-kart (V cycles Panda > rally > Vespa > go-kart): quick throttle, ~80 km/h, tight grippy steering; hold Space while steering to hop into a drift, hold for blue then orange sparks, release for a mini-turbo (up to ~97 km/h). Low close chase camera.

- 2026-12-05 b40 (coast pass 1): sea cliffs. prep.py raises the OSM-land/DEM-sea shelf under cliffs (it was a flat 0.4 m strip that dipped below the sea and showed turquoise pools on land) so cliffs meet the water; terrain shader paints faces steeper than ~45 deg as layered rock beds (was ~60 deg; the photo smeared into diagonal streaks); no shrubs or trees on faces steeper than ~43 deg (viewer steepAt + build.py, 1211 far trees dropped). Faro di Punta Li Marsi: 5 m round white bottle light (lighthouse list). Road guards unchanged.

- 2026-12-05 b41: rock beds less brick-like (long irregular blocks, darker brown-grey); macchia shrubs toned from lime to dusty lentisk greens.

- 2026-12-06 b42 (coast pass 2): coast_atlas.py band stops at the cliff top under high coasts (full to 12 m, gone by 37 m; was 45/130 m: dark macchia in the photo became a grey smudge on the slopes). Cala Nika: bathers stone basin at the waterline (ring of lava boulders, milky warm water, rough steps). Balata dei Turchi: trodden dirt patch with four parked cars where the track ends. Road guards unchanged.

- 2026-12-06 b43 (ground with intent): new stylise.py (after web_assets.py) repaints terrain.webp, coast_atlas.webp, coast_detail.webp and the site textures as flat colour zones: k-means palette taken from each texture, blurred input (~1.5 m), smoothed class maps with narrow edges, a little large-scale shading kept. Terrain/site shaders lost their 0.5-2 m speckle (only broad soft shading). Cicci: car park = one clean tilted plane, terrace level on a 0.35 m kerb, flatter shelves. New harbour.py (after town.py): the two OSM breakwater polygons become armour (build.py keeps them under water) filled with ~1900 concrete blocks stepping down to the sea, a wave wall on their land side, bollards along the west mole quay and the east quay, harbour lights on the mole heads (west green, east red). Road guards unchanged.

- 2026-12-06 b44: banchina as one flat stone quay (level 1.5 m, outline simplified to straight edges; dark quay wall straight into the sea with a pale capping line; stone face where it meets street level; the island ground is masked away under the slab so nothing pokes through; grid under it lowered and the strip of sand off its sea edge turned to sea, both kept 10 m off roads). Cicci: the cabin is three walls and a bar side (counter, open hatch, shelves with bottles, fridge, six stools); the veranda is a walkable deck entered through a gap in the south rail; only cabin walls, counter and rail are solid. Cantina Minardi terrace walkable (was a solid ring). Road baseline re-accepted for one junction at (-4150,5250), 13-15 cm vs the 12 cm threshold.

- 2026-12-06 b45 (walkability pass): tests/reach.mjs flood-fills the walk rules (walkBlocked, 0.45 m step-up) from a start point and reports which targets you can reach on foot. Fixed: Lido Shurhuq (the whole ledge is a walkable floor, steps up from the track, the building is now solid instead of walk-through); Mursia pools (you walk round the water, not on it); quays and decks over the sea are walkable (Gadir mole was blocked as sea); the three banchina verandas are open to walk into (were solid blocks). Checked reachable: Cicci veranda and bar, Oxidiana terrace, Pasticceria da Giovanni patio, Gadir quays.

- 2026-12-06 b46: banchina level with the road (Gianluca: road and banchina are at the same level): each slab vertex = nearest drawn road edge + 14 cm (promZAt), outline densified every 2 m, a kerb instead of a wall on the land side; terrain also cut in a 3 m ring off its sea edge where it is under 1 m (no sand slivers at the quay wall); nothing grows on the quay (no prickly pears in the paving); verandas sit at the quay level and the quay runs under them. Trattoria Runcune (Via Roncone Pigna 22): shaded stone courtyard with a lava wall, cloth on white posts, tables and string lights, walkable (from the guides and the aerial; ask for photos). La Risacca: the roof is reachable from the street end, the glass room has a door and tables (glass is opaque). Sesiventi: low shallow domes on its walkable roofs.

- 2026-12-06 b47: the canyon down Montagna Grande was the seam between the two Copernicus tiles (lon 12 E, x ~892): points within half a pixel of a tile edge counted as outside both, got no correction, and stayed up to 9 m below their corrected neighbours along a straight north-south line. prep.py now accepts half a pixel either side. Road baseline re-accepted for two airport-area junctions that moved (-2111,3864: 0.42 m service roads; -3851,3431: 0.18 m), knock-on from the regrading.

- 2026-12-07 b48: Runcune courtyard and the La Risacca roof access REMOVED (Gianluca: not realistic; build such places only with real references). New road_nodes.py (after road_clear.py): where roads share a node their heights must agree; gaps 0.12-1.2 m resolved to the more important road, eased over 12 m (913 nodes; fixed the 0.42 m airport service-road step). Banchina: car and walker use the quay level (carZ checks the promenade first); quay top tessellated in 2 m cells at that level and the level smoothed over ~5 m, so nothing sinks into the paving; no sidewalk ribbons on the quay.

- 2026-12-07 b49: cafe tables and chairs remodelled (seat 45 cm on four legs, back on the far side, table 74 cm on a round foot; the chairs were solid 45 cm blocks with a back floating beside them). Banchina verandas: deck at the highest corner of the quay under it with a skirt down to the lowest (no sinking at one end), walkable at the chairs level. The water inlet by the west veranda was the sea on either side of the Policardo jetty, which matches the aerial.

- 2026-12-07 b50: eye-level check of every furnished place (Lido Shurhuq, Mursia pools, Gadir, Sesiventi, Cicci, Oxidiana). Sun loungers remodelled (slim frame on four legs, mattress, raised back; they were a thick brown box with planks on top); Lido straw mattresses on them; rough lava blocks along the foot of the Lido ledge.

- 2026-12-08 b51 (attractions from photos): Laghetto delle Ondine (terrain edit dips the grid so the sea fills a rock pool at (1315,4370); lava rock ring higher on the sea side; footpath cut out of the pool), Bagno Asciutto / Grotta di Benikula at (-401,-953) (two big leaning trachyte blocks with moss, stone floor, stone seats and an olive), Favara Grande at (1015,-1958) (stained boulder field, animated steam plumes, old stone channel with a pipe, round cistern). Also: Balata dei Turchi spur track and car spot at the real place (3012,-5506); Lido Shurhuq ledge with sloping rock banks instead of a box; Cicci veranda chairs on legs; drier sparser macchia on the south coast.

- 2026-12-08 b52: Arco dell Elefante from photos (terrain edit opens the passage under the trunk at x 5690, y 910-930; the trunk stays ~8 m above the water over the passage, then drops into the sea like a leg). Faro di Punta Spadillo: 21 m tower rising out of a white two-storey keeper house (OSM 434979186 was drawn as a dammuso). Bagno Asciutto di Benikula: two tall blocks leaning together with a narrow triangular gap you can walk into; seats and wall on their own ground.

- 2026-12-08 b53: Cala Levante (photos + aerial): concrete landing at the water east of the lane end (2.4 m, bollards, three gozzi pulled up), a ramp down from the lane (walkable), four boats moored in the cove.

- 2026-12-08 b54: Campo sportivo comunale (levelled dirt pitch with lines and netted goals, fence with a gate and steps, corner floodlights, two blocks of covered tiers); Acropoli di San Marco (ochre dig inside a retaining wall, low block walls of rooms on two street axes, cistern mouths, timber walkway); Montagna Grande summit (red-white lattice mast with dishes and hut, fenced viewpoint with a bench, trachyte boulders). Hospital: courtyards were filled almost to the roof by the plot levelling; terrain edit puts them back at the piazzale level. No bushes in the dig, the pitch, the Ondine pool or the Levante landing (NOVEG).

- 2026-12-08 b55: hospital (photos): white entrance canopy with the red OSPEDALE sign on the west front, two rows of parked cars on the Piazzale (never on a carriageway).

- 2026-12-08 b56: La Risacca dining room rebuilt from its photos: glazed room on the warehouse roof, entered at street level from the east; see-through glass on a low lava wall, white mullions, pitched roof on dark exposed rafters with ceiling fans, terracotta floor, tables in white over burgundy cloths with wooden chairs. The roof around it is walkable from the street.

- 2026-12-08 b57: roads_smooth stage 2 grades adaptively: if a capped profile leaves the ground by more than 4 m, it may climb up to 30 percent before earthworks. 45 minor roads ran on 4-23 m embankments or trenches (Via Martingana 20 m); now 7. Kinks 71 -> 30; steep points 226 -> 275 where the ground really is that steep. Road baseline re-accepted.

- b58 (2026-12-08): buried houses. house_pads may cut (never fill) 4-16 m from road edges and runs a second pass (26 m clear of roads); the viewer seats a house whose roof would still sink uphill on a dry-stone terrace up to 3 m. Roofs buried by uphill ground 773 -> 46. Road guards unchanged.

- b59 (2026-12-08): sunrise, sunset and night. Sky shader: twilight bands (orange/red at the sun, pink and violet above, Belt of Venus and earth shadow opposite), a real sun disc, a moon with phase, twinkling stars and the Milky Way. Time slider 0-24 h with a Let time pass button (1 h every 4 s). Night lights (buildNight): town windows ~45 % lit (some go dark after midnight), villages ~1 in 4, country dammusi and Campobello ~1 in 10 and dimmer; 305 new wall-mounted street lamps on town house fronts plus the existing posts and Campobello lamps, with warm ground pools and 6 real point lights near you; flashing harbour lights; rotating beams at Punta Spadillo and Scauri. The sea stays dark at night.

- b60 (2026-12-09): real sun and moon. SunCalc formulas at Pantelleria for the chosen date (date picker in the time panel, default today; slider = Italian local time); moon phase and brightness real; opens on the golden hour of the day. Car lamps at night: headlight beam (SpotLight), white lamp glows, red tail glows brighter when braking (not on the go-kart). Street lighting reaches further: 10 real lamp lights (42 m) picked around a point 30 m ahead of you; ground pools now sit on the road surface.

- b61 (2026-12-09): interface streamlined. Welcome card (also the loading screen): what the map is + five ways to explore (Look around, Drive, Walk, Fly a plane, Helicopter); the island turns slowly behind it; deep links (#view) and ?nowelcome skip it, test runs too unless ?welcome. Top bar: blog menu and name (reopens the welcome) on the left, icon mode bar in the middle, search and settings on the right. One settings panel: time of day + date + let time pass, weather, place/street names, sound, tilt, detail, photo mode, full screen, keys, about. Zoom + compass only (rotate by dragging or Q/E). Blog menu button now on desktop too. Vehicle HUDs unchanged (next pass).

- b62 (2026-12-09): fixed the dotted vertical line above the sun (NaN from pow() of a value a hair below zero in the twilight term).

- b63 (2026-12-09): Via Posta Vecchia 33 rebuilt from Gianluca photos and aerial: pink house turned to its real axis (12 deg E of N), flat roof; walkable veranda on the west front (tiles, pink bench + planter, dark posts, cane roof, curtains tied at the posts, pendant lamps, table and chairs; entrance with steps at the south end); two-storey ruin at the north end with the palm in front. GPS readout back (exact WGS84, 6 decimals + DMS + height, click to copy).

- b64 (2026-12-09): Via Posta Vecchia 33 turned 180 deg (Gianluca): veranda on the east front looking at the sea and the dawn; ruin and palm at the south end; veranda steps walkable.

- b65 (2026-12-11): bush moved off the veranda steps at Via Posta Vecchia 33 (and no wild shrubs there).

- b66 (2026-12-11): new look, Island postcard (Gianluca chose mockup A): cream panels, sea blue and terracotta, Fraunces + DM Sans. Full-screen welcome postcard with picture cards (thumb_*.webp, real renders); map: name, search bar, time + map options, labelled dock, first-time hints, coordinates, zoom/compass; driving: round gauge, key legend, vehicle chooser, Back to the map.

- b67 (2026-12-11): no street names while driving; progressive, wider steering (taps = small corrections, hold = sharp turns); dammuso cupolas fitted inside the walls (no overhanging/floating domes); mobile vehicle + driving-style pill (top right) with a Driving style segment for the rally car; dirt feel: loose grip and tail wag, scrub, rut tracks, bigger dust plume, body/camera rumble, gravel sound.

- b68 (2026-12-11): islanders. Storybook characters (public/pantelleria-3d/islander.js: look data, palettes, poses, merged toon geometry) with a full-screen creator (welcome pill, Map options, vehicle card): body, face, hair, hat, clothes, extras, Surprise me, name. Saved in localStorage (pan.player, pan.me) and in Convex (convex/pantelleria.ts, table panPlayers; pages/pantelleria.tsx passes ?cx=NEXT_PUBLIC_CONVEX_URL). The islander rides the Vespa and the kart. Test: tests/creator.mjs.

- b69 (2026-12-11): storybook vehicles. Panda (open-top cabrio, folded hood, roll hoop), rally car (open with roll cage, low screen), Vespa (rounder), kart, low-wing open-cockpit plane, yellow open-bubble helicopter; toy tyres; same footprints/wheel positions. The islander is seated in every vehicle (SEATS + attachRider: separate mesh, re-seated on save; drivers scaled 1.1-1.25 toy-style). Parked Pandas/Vespas use the new models. Test: tests/vehicles.mjs.

- b70 (2026-12-11): tidy-up. Walk mode: a finger now grabs the view (Street View style; mouse unchanged). Welcome cards re-rendered with the storybook vehicles (tests/thumbs.mjs). Vehicle card without key suffixes (Camera: follow, Sound on, Rally stage, Land here); key legend sits between gauge and card; no duplicate control toasts; keyboard hints hidden on touch; touch controls in the postcard palette; plane/heli chase cameras closer; lower heli hump so the pilot shows from behind.

- b71 (2026-12-12): feedback round. Stutter: scatter bbox-gated (16->3 ms avg, 93->4 max), small ring and buildings staged across frames, smooth camera rumble, HUD/coord DOM only on change. Loading = sky with clouds, then the camera comes down onto the island. Live Italian date/time (Live button), clock pill = time+weather only. Islander required before exploring (named). Many more islander options (8 hats, 6 tops, 3 patterns, 3 bottoms, 3 shoes, earrings, neck slot, 6 carried items), curated Surprise me. Mobile dock fits. Photo mode exit button. Panda renamed Spiaggina; proper rally car livery. No road assist / wall steering. Camera eases back behind after looking around. Dirt: bumps by position, per-wheel suspension, looser tail, louder gravel. Rally stage: start/finish cards, big countdown, gate dots, split vs best, no car change mid-stage. Vehicle card folded behind one pill.

## Campobello pilot

Map options → Island style reloads the viewer at the current map position. Original keeps the old rendering, Soft light changes the ramp, lighting, walking shadows and ink, and Detailed adds the bend treatment, near materials, shrubs and studio. The viewer accepts `?edition=classic`, `?edition=light` and `?edition=detail` (default). The style comparison applies to cel shading. The guest character can be customised later.

In Detailed, use Map options → Visit the Campobello studio or search for Campobello studio. Click the contextual prompt or press F. Walk with WASD, turn by dragging, or use the touch joystick. Walk out through the same door. Stop and choose Get out in the vehicle menu or press 5. Tap Get in or press F beside the parked car to return. The room, furnishings, planting and worn path are artistic interpretations. The shell follows the existing corrected exterior. The interior and door are two shared-material batches generated within 95 m, released beyond 160 m. The door state lives only for the current page. No network storage is used for room state.

### Road review

Use G twice in map mode and click near a road. The report includes estimated grade over up to 10 m, crossfall across the road and surface. The signs follow increasing polyline distance and the positive lateral axis. O cycles satellite overlay opacity. These are model measurements. Check against references before editing. The older suspicious road list is a set of leads, not verified errors.

`road_survey.json` accepts OSM node IDs mapped to absolute [latitude, longitude] pairs under `nodes` and way IDs mapped to widths in metres under `widths`. Use string keys. Shared junction nodes move together. The file is intentionally empty until surveyed. Run the normal prep and downstream pipeline to apply changes. The bend test compares the render interpolation against the source polyline and cannot establish geographic accuracy.

### Local verification

- Run `python3 pantelleria-src/tests/bends.py` from the blog root. In pantelleria-src run `python3 -m unittest discover -s tests` for the survey checks.
- With playwright-core, its Chromium browser and three@0.170.0 available to Node, run `node pantelleria-src/tests/studio.mjs`, then repeat with `--phone`. Set CHROMIUM for a custom executable. The test intercepts the CDN and loads public assets locally without a backend. It exercises the map menu, closed and open threshold, exit and parked-car return. It writes review renders under /tmp.
- With G enabled, `__pan.journeyStats()` reports up to 300 active frame intervals for the current mode including p50, p95 and p99 in milliseconds, frames over 50 ms, resolution multiplier and renderer resource counts. Use real hardware. B still runs the fixed map benchmark. For a repeatable comparison try the harbour on foot, the Campobello approach by car and entering and leaving the studio. Compare cold and warm runs with identical time, weather and display size.
- Reassemble the public document with assemble.py using a temporary web directory containing a copy of map.src.html and an empty assets directory for HTML-only changes. Leave generated island assets in place.

## Driving and loose surfaces

Search for **Campobello · Asphalt** or **Campobello · Dirt track**. Both place the selected vehicle facing down the road. Press V or use the vehicle menu to switch. The closest drivable track now wins over a more distant paved road when placing a car manually.

- `CHASSIS` in map.src.html sets each vehicle's torque, braking and lateral grip multipliers on dirt, rolling resistance, yaw response, spring frequency, damping, suspension travel and weight transfer. The kart retains its drift boost. The rally car retains both rally and arcade styles.
- `trackRelief` generates synthetic relief from road distance, lateral fraction and the first mapped point. It supplies both near-road vertices and tyre samples. Smooth underlying grades still govern takeoff and landing. The visual mesh interpolates samples roughly every 85 cm along dirt tracks. Wheel locations query the continuous field using the original road segments, so the two can differ slightly on tight bends. The ridges are procedural, not surveyed potholes.
- Tyres use their model's actual axle and track offsets. A fitted plane follows the broad road grade. Short bumps feed damped body heave, pitch and roll. The simulation also uses changes in tyre height to vary traction, rolling losses and gravel sound. Steering stays manual outside the optional arcade drift guide.
- Run `node pantelleria-src/tests/handling.mjs` with the same dependencies as studio.mjs. Use `--phone` for a narrow screen and touch throttle check. The controlled runway comparison forces the surface coefficients on identical terrain. It measures speed after three seconds, braking distance from 12 m/s to below 0.4 m/s, and turn angle and slip after 0.8 seconds at full steering. Separately it exercises the actual Campobello tracks with no surface override, checks the marker, and saves chase-camera screenshots under /tmp.

## 2026-12-22 (b72) one island style · third-person walk · other islanders + test bots · report a problem
- **Island style**: the Classic / Light / Detailed switch is hidden; visitors get Detailed. `?edition=classic|light|detail` still compares them.
- **Islander required again** before Drive / Walk / Plane / Helicopter (`needIslander`; bypassed under webdriver). The Astra 6.3 version had dropped it.
- **Walking is third person** with your own islander, rigged (islander.js `islanderGeo(look, pose, { rig: true })` adds skin weights and 11 joints) and animated procedurally (`animRig`: idle breathing and look-around, walk, run, lean into turns). The camera orbits behind and pulls in when a wall or the hill is in the way. C toggles first person.
- **Other islanders** (menu → Other islanders): presence through Convex (`pantelleria:move / leave / around`, table `panPresence`, rows older than 12 s ignored, older than 60 s swept). Walkers show as their rigged islander, drivers and pilots in their vehicle with their look; name tags within 260 m (1.5 km for aircraft). **Test bots** (Off / 6 / 16, or `?bots=N`): a helicopter, a plane, cars of every type on main roads and walkers in town; with a backend they're written by `pantelleria:moveBots` so every viewer sees them, without one they're local. `tests/mp_bots.mjs`.
- **Report a problem** (I, or menu → Report a problem): click the spot (driving / walking: where you are). It's recognised as road, house, wall, ground, trees, sea, name or vehicle (changeable), described like the G-tool click (coordinates, building #, road, grade, crossfall, surface, nearby place), then sent with your note and the camera view to `pantelleria:report` (table `panReports`). Open reports show as numbered pins while the panel is open; click one to fly there; the author can take theirs back. Without a backend it's kept on the device (`pan.reports`) and copied as JSON. Read them with `npx convex run pantelleria:reports '{}'`; close with `npx convex run pantelleria:setReportStatus '{"id":"…","status":"fixed"}'`. `tests/report.mjs`.
- **Convex needs a deploy** for presence and reports (`npm run convex` for dev, `npm run deploy` for prod).

## 2026-12-22 (b73) fixes after the b72 review
- **Owner**: `panPlayers.owner` marks Gianluca's own browsers. Your id is at the bottom of Map options → Other islanders; set it with `npx convex run pantelleria:setOwner '{"publicId":"…"}'` (add `--prod` for the live site), once per browser. The owner sees every report ("Mark fixed" → `closeReport`), and only the owner's test bots reach other people (`moveBots` refuses anyone else). The bots row shows for the owner or with `?bots=N`; without owner rights they stay on your own screen.
- **Reports are private**: `reports` returns only your own unless you're the owner. An islander is needed to send one; 5 s apart, 20 a day, 500 open in all. From the command line: `npx convex run pantelleria:allReports`. The world pauses while the panel is open, and you can click the thing itself in any mode.
- **Level of detail** for islanders and vehicles of others: `coarsen()` clusters vertices on a grid; three levels at 9 m and 30 m (`LOD`), made when first needed. 16 bots: 1.6 M vertices before, 0.16 M from the map now. Characters are built one per frame-slot, and `freeGroup` releases graphics memory when someone leaves.
- **Calls** (`mpPace`): 5 s alone, 0.45 s / 1 s only with someone within 1.5 km. Rows whose stamp stops moving for 15 s are dropped (the query cache can serve old answers).
- **Walking**: 1.8 m/s (was 2.7), stride matched to the legs. The camera rises over dry-stone walls and stays clear of balconies; it pulls in only when no height helps. "Eyes" button for first person on phones.
- The Campobello studio button is back in Map options (hiding the style switch had hidden it).
- Tests: `tests/mp_backend.mjs` (stand-in Convex, two or three islanders, about 8 min on the software renderer), `tests/walkcam.mjs`.

## 2026-12-22 (b74) live weather · dirt that slides
- **Weather** (`WEATHER.now` drives clouds, light, haze, rain, sea, plants, sound and grip). Every visit opens **live**, like the clock; nothing is remembered. In the sun panel: ● Live, five presets, sliders (clouds, rain, wind, direction, waves; touching one makes it your own, starting from what it is now) and "Back to live time and weather".
- **Live source**: Open-Meteo, straight from the visitor's browser, no key: forecast at 36.79 N 11.99 E, marine at 36.88 N 11.88 E (open water NW of the island), every 15 min while the tab is visible (2 min after a failure). Model data, not a station. CC BY 4.0, free for non-commercial use: the credit in the footer and the panel is required. No marine data → waves estimated from the wind and labelled so; no data at all → a fair day, and the panel says so. `wxParse` does the mapping.
- **Drawn**: cloud number, size, grey and drift; rain streaks that wrap round the camera (`updateWeather`); roads darken in ~30 s and dry in minutes; haze from the visibility near the ground only; swell lines spaced by the wave period, white horses from ~5 m/s, wider surf in higher seas (sea shader `uWave uWind uPeriod uWDir uSDir`); shrubs sway (`SWAY`); wind and rain sounds. Wet: −16 % grip on asphalt, −7 % on dirt, hardly any dust. Aircraft are not pushed by the wind.
- **Dirt handling after Tornante** (stepCar: `push`, `bite`, `slipN`): the travel lags the nose, power opens the slide, lifting off or opposite lock closes it. Fades in with `gravel`; dry asphalt is numerically unchanged. Rally (rally style) and Spiaggina most, Vespa a little, kart hardly; arcade drift style as before. Compare builds with `tests/dirt_feel.mjs`; weather: `tests/weather.mjs`.

## 2026-12-23 (b75) the town's street level, rebuilt · interface kept to a centred frame on wide screens
- **One surface instead of ribbons** (`town_streets.py`; run `node tests/dump_town.mjs` from web/ first, it writes work/town_dump.json; needs shapely, mapbox_earcut). Ground: `site_town` (1.5 m, same format as the coast sites) graded to the streets, blended back to the DEM over 5-14 m. `streets.bin`: asphalt / paving / pavement / marking / island meshes cut in 2.5 m cells, kerb segments, the quay outlines cut back to the road edge, and a 0.5 m class mask. `STREETS.at(x, y)`: 1 road, 2 pavement, 3 roundabout island, 4 square, 0 open ground, -1 outside. **Everything stands on groundTop + STREETS.up[class]**, which is what is drawn; `carZ0` starts with it.
- The 10 m terrain, its shadow and the distant roads are cut away under the town (`TOWN_MASK`). Road ribbons (`roadMeshFor`) stop at the town's edge.
- **Footpaths** (tier 3, everywhere on the island) lie on the ground. They were bridged over dips like roads while walkers followed the ground, so you sank into them.
- Windows and doors of town houses are placed above the ground outside them (`out(s)` in facadeHouse).
- Check: `tests/town_ground.mjs` drops a ray at 1,400 points in ten places: 22 differ by more than 7 cm, all on kerb edges (301 before the terrain was cut away). `tests/syntax.sh` checks the script with real line numbers.
- Not surveyed: the roundabout's planting, the give-way markings and pavements running up to every house front are plausible, not measured.
- **Wide screens**: `--side` keeps the interface within 1760 px (`tests/wide.mjs`). The welcome page is no longer dimmed by an overcast sky it doesn't show.

## 2026-12-23 (b76): one interface, a real islander creator, a report tool that explains itself; church, castle, windows
- Interface: top right on every screen = time and weather, your islander, Report, Options; bottom = how you get around (also inside vehicles). Key legend fades. Walk / run is a switch (Shift or the button), not a key to hold. The debug overlay is one card: frames a second, one coordinate (click copies), Satellite / Street View / Speed test, numbers folded away.
- Islander creator: gender shapes the body, about 190 options in five tabs, picture tiles, ready-made starting points, Undo, Surprise me. The welcome asks for one; the button then shows the face and name. `MAX_KEYS` in convex/pantelleria.ts is 60 (production needs a Convex deploy).
- Report: click the thing, pick a reason, Send.
- Chiesa Madre rebuilt from photographs, Street View and the aerial: blue-grey concrete box, beige attic, shallow four-sided ochre dome, belfry, bronze door on Via Mazzini; the pillars and the cross stand apart by the Corso. Heights are read off photographs, not surveyed.
- Parvis: it was set 1.5 m below the Corso. Now at 8.6 m with a short flight from the Corso and a long one on the west side; `T.zf` / `TREADS` give feet the height of the drawn tread (all town steps).
- Castle rebuilt from the same kind of sources: battered walls, open courtyard, wide uneven battlements, round tower with clock turret, square south tower, low bastion on the Lungomare.
- Windows: shop glazing was at the depth of the close-up wall skin (flicker); the curtain was cut at whole metres (beige blocks). Curtains are now a pair of drapes per window.
- Town paths and squares are in streets.bin (`town_streets.py`), cut to the kerbs; nothing runs across a raised terrace. No palm on the roundabout.
- Tests: `tests/landmarks.mjs` walks both flights with the keys.

## 2026-12-23 (b77): Italian, tooltips, cabins, first corrections from the reports
- **English / Italian**: `I18N` (its own script block before the module) shows Italian over the English source, for text nodes, tooltips, placeholders and aria-labels as they appear. First visit: Italian if the device's time zone is Italy's, else English; the choice (title screen or Options) is kept in `pan.lang`. New English text needs a dictionary line; `tests/lang.mjs` lists what is missing (place names and brand names are meant to stay). Reports are stored in English.
- Mode bar is icons only on big screens, with tooltips (`data-tip`); phones keep the words. "Copy coordinates" button on the debug card.
- Cars: the body shells are opened into a lined cabin (`openCabin`), seats, dials, a proper steering wheel (`steering`) within reach. Hands and feet go to their own side (they were crossed in every car).
- Reports fixed: slipway by Via Borgo Italia (pale concrete apron at 1.3 m, `SLIP` ramp into the water; that stretch of road lowered by up to 1.8 m in `town_streets.py`), three walls (`WALL_CUT`: the joined run through a point goes), second guard hut across the lane, shore at Cala del Bue Marino (`sites/bue_shore.py`, run after bue_marino.py).
- Reading and closing reports: `npx convex run pantelleria:allReports`, then `pantelleria:setReportStatus '{"id":"…","status":"fixed"}'`.
- `tests/at.mjs` takes pictures of any spot.

## 2026-12-23 (b78): new cars, foam, flags, fixed reports
- **Rally car**: our own toy of an '80s hatchback (square, box arches, round eyes, lamp rack, wing, number 7). **Spiaggina**: orange, with a straw canopy (`strawRoof`). Both are original designs: Gianluca asked for a Lancia Delta and a Citroen Mehari, and real models are not copied. Parked cars keep the plain open version.
- **Foam**: streaks out to the horizon from the wind and from a high sea; lines of breakers on the coasts that face the waves (`face` from the swell direction and the slope of the coast distance); a white hem from far off; bursts on the rocks near the camera (`SPRAY`) from 0.9 m waves. `tests/sea.mjs` pictures it at three strengths.
- Language choice is two flags (title screen and Options).
- Report panel has a "Fixed" list (fly there, or "Still wrong" which files a new report).
- Walls at the mouth of Via Cala Pozzolana lowered to 0.4 m (`WALL_LOW`), as Street View shows a low ledge.
- b79: in the report lists a "Go there" button flies to the spot (the line itself is no longer clickable), switching to the map by itself from any mode.

## 2026-12-23 (b80): twelve reports, areas in reports
- **Report an area**: "Draw an area" in the report panel, drag over the ground. Outline and fill lie on the terrain; a see-through column of light stands on each corner, all ending at one height (`AREA`, `areaBuild`). Corners can be dragged. "Go there" shows it again. Stored as `area` (8 numbers) in `panReports` and written into `target`, so an older backend still gets the corners (`repPost`). `tests/report_area.mjs`.
- **Buildings with their own model** (`OWN_MODEL`, by kind in town or by building number): Emporio del Gusto (patio and shop you can walk into), Gelateria Katia (arched doors, lettering), the exhibition building on the Perimetrale (5453), Hotel Bue Marino (5604, tents 14877, rooms 15090-15092 added with `addBld` as the map data lacks them), the store at the root of the mole (212). From Street View (Sep 2012) and the aerial; the wine bar also from its public photos. Heights by eye. Hotel pool and grounds not made; the wine bar's inside is a guess at the layout.
- 24 Via San Leonardo (445): five floors, yellow, green blinds.
- `town_fixes.py` (after town.py, before town_streets.py): these kinds, petrol station removed (`GONE` 15083, 8970 in the viewer), parvis outline up to the church walls (the gap by the west steps).
- `town_streets.py`: stray dirt stub on the banchina (road 1777) is paved; the petrol station's lot and the ground by the yard are paved.
- Yard by the slipway: worn concrete (town shader kind 26), boats ashore (`DRY_BOATS`), the bank beside it concreted.
- `sites/reef_leonardo.py`: black reef, footpath and brown heath between Punta San Leonardo and the Perimetrale, traced on the aerial (coast_detail.webp is now 2970 px wide, plant classes in detail.bin).
- Track beside the Perimetrale west of Bue Marino (road 1254): dirt, no walls (`bare`).

## Island guide and outings

The welcome cards start a guest session. A guest look lives in `pan.guest` and never starts multiplayer by itself. The creator remains available from the welcome screen, toolbar and guide. Localising a new outing requires both its card text in the English/Italian dictionary and the guide labels in `trips` in `map.src.html`.

- The town walk follows the boatyard, Via Borgo Italia, the Emporio terrace and the parked Vespa. The route continues on the sampled town streets, the surveyed `PERIM.route` and the turn inland to the Campobello dirt track. These are authored waypoints. Guide me for an arbitrary landmark uses a compass bearing and straight-line distance. The guide offers a path reset on the authored outings.
- The guide stores visits, garage, home, notebook and pins in `pan.guide1`, the latest session in `pan.visit1`, and the best local rally replay by vehicle in `pan.ghost1.*`. Photos are opt-in IndexedDB entries in `pan.postcards`. A postcard records the rendered image, viewpoint and time. Opening a link uses the recipient’s current environment and islander. The parent route carries the public view as a bounded JSON query. Never pass the iframe query through to recipients.
- Satellite challenges use the existing north-up Sentinel-2 texture. Card images `thumb_vespa.webp` and `thumb_rally.webp` are captures from the running viewer. Keep these assets alongside the other viewer thumbnails.
- The optional Convex update adds `panHouseholds`, private backup/restore for an existing browser identity, and anonymous approved stories. The save/me return flag enables backups. Review public submissions as the owner in Reports. Only memory submissions are eligible for publication, which requires explicit confirmation. Approved stories can be unpublished in the guide. Private notes and photos stay on the device. The guest features do not require a Convex deployment.

From the blog root run `node pantelleria-src/tests/guide_backend.mjs` to exercise the handler logic with in-memory records. With Playwright installed and a local blog running, run `node pantelleria-src/tests/guide.mjs`. Set `CHROME_CHANNEL=chrome` to use installed Chrome or `PAN_URL` to target another standalone viewer. The browser test uses a fresh context. It checks guest entry, walking, a quiz, the Vespa, parking, home, resume and reopening an invitation.

## First visit, welcome scenes and wind

The welcome creator starts a five-step tutorial on save or guest skip. The other cards launch their outings directly. Replay the tutorial in Guide. Keys 1–5 follow the toolbar in order, from map to drive, walk, plane and helicopter. Drive still uses a placement step on the map.

Guide → My island has separate confirmation screens for resetting progress or resetting the character. Progress reset preserves the album, private notes, settings, character and existing online backups. Character reset creates a guest and suppresses online character restoration on this browser until another character is saved. The browser identity stays intact to preserve ownership and access to previous reports.

The welcome reel uses the map camera and a temporary animated character. Its town, night and lake shots have their own lighting. Leaving a preview restores the selected clock. The pause control and reduced motion setting stop automatic scene changes. The weather arrow points downwind relative to the camera. The label is the meteorological direction of origin. The badge highlights sustained winds from 30 km/h or gusts from 50 km/h.

Run `node pantelleria-src/tests/arrival.mjs` with the same Playwright setup as the guide test. It uses a fresh browser context with no backend and checks the creator, tutorial, shortcuts, popup dismissal, resets and simulated storm.
## 2026-12-24 (b81): overall review
- Plants on the tarmac: 817 at 67 sample spots (shrubs, tufts), now 0: `onCarriageway` tests the real road edge + 0.5 m instead of the old 2.5 m mask. Walls on roads: 0. New checks: `tests/audit.mjs` (footprints on roads, inside each other, below the sea), `tests/audit_roads.mjs` (plants, walls), `tests/tour.mjs` (a picture per mode, desktop and phone), `tests/walk80.mjs`.
- Quay: old footpath ribbons and dirt stubs stuck out through the paving (`roadMeshFor` skips them on PROM; `town_streets.py` cuts paving and dirt back to the quay).
- Slipway yard: b80 left a 1-2.5 m ledge between the road and the yard. The ground itself is now graded (`BANK`, `LV`, `OFF` in town_streets.py), an even slope you can walk; the first metre from the tarmac stays level so nothing sticks out through the road.
- Phone: "Tap it", speed dial text fits. Five unused functions removed.
- Known, not changed: the island is very dark at night on the map; field walls appear only within about 600 m of the point you look at, with a visible edge; start-up is about 0.7 s slower than b79 in the software renderer. `handling.mjs` and `studio.mjs` run from the blog root (playwright-core).

## 2026-12-26: town survey against Street View
- `tests/sv_compare.mjs` draws our view from a Street View panorama's own position, heading and lens, to hold next to the photo; `tests/sv_pin.mjs` turns "pixel x, y in view n" findings into reports with the map's own picker. 46 viewpoints, 117 reports filed by "Claude" in dev Convex (`panReports`), each with its Street View position in `target`. The imagery is from September 2012: check anything that may have been rebuilt.

## 2026-12-27: sculpted islanders, new creator, six new vehicles
- `public/pantelleria-3d/islander.js` is now built: `bash pantelleria-src/islander/build.sh` joins the pieces in `pantelleria-src/islander/`. Bodies, clothes and hats are distance fields meshed on the spot (`sculpt` in core.js), hair is made of locks (`sweep`), faces are shapes laid on the skin, patterns are cut into the cloth along their edge (`stencil`). About 270 options. `OPT` in head0.js holds `[id, English, Italian]`; ids are saved with every look, so append and never rename. Old saves still load (`cleanLook`).
- The vehicles are sculpted with the same tools (vbody, vcars, vrest) but baked, because their shape never changes: `build.sh`, then `node pantelleria-src/islander/bake.mjs public/pantelleria-3d/vehicles.bin` (needs `three` and `meshoptimizer`). `vehicles_lite.bin` (0.5 MB: two lighter levels, parked car and scooter) loads at the start, `vehicles.bin` (1.3 MB: the finest level) when you first take a vehicle. Wheel positions and footprints are the old ones, so physics and collisions did not change. Seats, hands and feet: `SEATS` in the map; the first-person eye follows from it (`seatEye`).
- Creator: six tabs, a row of chips, one thing to choose at a time; the camera goes to look at it (`CVIEW`), the little pictures use `TFOC`. Colour rows appear only when the piece takes that colour (`lookUses` finds out by trying).
- Tests: `islanders.mjs` (contact sheet of every option), `vehicle_shots.mjs` (every vehicle from three sides, any level), `creator.mjs` (one picture per section, desktop and phone), `thumbs.mjs` (welcome cards, each with its own islander).

## 2026-12-27, evening: men, places behind you
- **Two sessions edit `map.src.html`.** Read the file again right before writing it and merge; a stale copy written back removed the new vehicles and creator once today. The vehicles use `VEHM` / `vehGeo` / `vehCar`, the creator `creatorGroup` / `cSecs`.
- Men have their own face (smaller eyes, heavier brows, squarer jaw) and body (shoulders, neck, arms). Choosing Woman or Man brings a haircut that suits (`genderLook`); Gender comes first.
- Behind the islander: 12 real spots on the map (`CPLACES`, `place_*.webp`, taken with `tests/places.mjs`). Surprise me and the place button change it. Surprise me and Undo sit in the footer.
- The "Visit the Campobello studio" button is gone from Options (the studio itself stays, by its door, search and the guide).
- The islander's feet stand on the ground in the picture: the last two numbers of each `CPLACES` entry are that spot (0-1 across, down); `creatorFrame` keeps it under the feet at any window shape.
- Night: every house and dammuso (not ruins or greenhouses) has two lamps, front and back, that burn all night (`winAt` / `porch` in `buildNight`); outside the town they also light the wall and the ground.

## 2026-12-27, night: the 45 open reports, houses redrawn from Street View
- `SURVEYED` (after `OWN_MODEL`): one entry per building number, in town and in the villages. Footprint, volumes, colours and a string of letters per wall (`'d.w.w/b.b'`: door, window, balcony…, storeys split by `/`). The comment above it lists the letters. `surveyed()` draws them and wins over `townFronts`, facades and dammusi. Heights and depths are estimates from the September 2012 photos.
- Own details there: the Comune (portico, balcony, clock tower), the church on Piazza Perugia in Tracino, the wooden bar front, the terrace at Khamma, the sports shop awning. `SV_NEW` adds buildings the data does not have; `GONE` removes them (six more).
- Walls, plants, the petrol station on Via Errera, the pepper tree, Tre Pietre, poster boards: end of `townSurvey`, "second survey". `near(x, y, pad)` finds the nearest free spot. Power poles follow the 7 m wide road in the east (x > 4100), about every 46 m; only one stretch was compared with a photo.
- `NO_WALL`: circles where the made-up roadside lava walls are left out.
- The small sky-coloured squares along the edge of the town's ground were holes: the mask now looks at the diagonals too.
- The airport had stopped building since the new vehicles (`wingGeo` / `finGeo` had been removed with the old plane); both are back.
- Things carried on the back use the bind `'spine'` in `islander/carry.js`: rigid. `'body'` bends with the hips and legs, for cloth and straps. Check with `tests/carry_walk.mjs`.

## 2026-12-27, late: reports are reviewed before they close
- Report status: open → `review` → `fixed`, or back to open. Whoever fixes a report sends it to review, never straight to fixed: `npx convex run pantelleria:setReportStatus '{"id":"…","status":"review","fix":"what was changed"}'`.
- The owner sees "To review" in the report panel: Go there, Approve, Reject (with an optional note). A rejected report is open again with `feedback` and `rejected` (how many times); `allReports` shows both, so read them before fixing it again.
- `reviewReport` in convex/pantelleria.ts is owner-only. Production needs `npm run deploy`. Test: `tests/report_review.mjs` (pretend backend).

## 2026-12-28: fog, sheltered water
- **Fog** (time and weather panel, also a slider, and live when Open-Meteo says so): ground fog, thick at sea level, thinning by a factor e every 115 m (`LAYER`, `layerTau` in the fog chunks of three.js, one shared uniform). Hills stand clear; planes climb out of it. Much thinner on the map seen from above, so the streets stay readable. `WEATHER.veil` = how far the eye is inside it (sun and sky dim). `tests/fog.mjs`.
- **Shelter** (`SHELTER`, `shelterStep`): for every point of sea, how much of the waves and of the wind gets there past headlands and moles. Harbours are calm from any direction, bays when they lie in the lee. Drawn on the graphics card when wind or waves turn by 6 degrees or more. `tests/shelter.mjs` fails if waves get into Porto Vecchio or Scauri.
- It needs the blue channel of `coast.png`: run `coast_shelter.py` after anything that rewrites that file.

## 2026-12-29: multiplayer over a websocket, bots for everybody
- Positions no longer touch Convex. `pantelleria-server/` (a Cloudflare Worker called `pantelleria`) connects everyone; see its README for the messages, running it and putting it online. This replaces what b72 and b73 say about presence, `panPresence`, `move / leave / around / moveBots`, `mpPace` and the owner's bot switch.
- Bots are the same on every page and cost no messages: `makeBots(n)` derives bot i from its number, `stepBots()` its place from the server's clock (`mpNow`). How many: `BOTS` in the server's `wrangler.jsonc`; `?bots=N` overrides it on one page, also without a server.
- People watching the map are connected too, so they see walkers. A page that is hidden for a minute leaves and comes back.
- **Markers on the map** (`WHO`, `whoTick`, `#who`): face and name for everyone out, people with an orange ring. Where they'd overlap one stands for the others (`+3`), people before bots. Tap: go there and follow, until you touch the map. In a vehicle or on foot the name tags take over. `tests/mp_markers.mjs`.
- Next: dialog lines, as more messages on the same connection.

## 2026-12-29: bots with somewhere to go
- Each bot has a journey: a closed loop with stops and a timetable (`botTrack`), worked out from its number and the date, so every page has the same ones. `botAt(b, t)` says where it is. New people, looks and journeys every day at midnight UTC; no two share a name on the same day (`BOT_NAMES`, 500 women and 500 men).
- `botNet()` turns `ROADS2` into a network (nodes where roads meet), `botWays()` finds the quickest way. Drivers (`botDrive`: Spiaggina, Vespa, rally car): one in three tours the island (about 44 km, an hour), the others run errands between the villages in `BOT_PLACES`; they keep right, slow down for bends and in town, pull over, turn round. Walkers (`botWalk`) use pavements and avoid ways our walls block (`footCost`).
- `botPlane`: taxi, take off and land on runway 26, 20 minutes a round, three slots 400 s apart so the runway is never shared. `botHeli`: between open landing spots (`BOT_PADS`), shared out so two never meet.
- Kinds per eight bots: `BOT_KINDS`. Vehicles of other people and bots now tilt with the road and bank in the air. Bots do not react to anyone yet.
