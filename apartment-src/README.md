# Apartment 3D — web source kit

Everything needed to rebuild the /apartment walkthrough from a fresh cloud session.
Lives in the blog repo at `new_blog/apartment-src/` (ignored by ESLint; not part of the Next app).
`build.py` (the Blender scene), `geom.json` and `cameras.json` live here too (moved from `~/Documents/Apartment 3D/` on 2026-11-18).
The rest of that folder moved here as well: `drawings/` (plan + elevations PDF/PNG), `contact_sheet.jpg`, and `renders/`
(full-size Blender PNGs + .blend). `renders/`, `web/`, .blend files and render_log.txt are git-ignored: they are rebuilt by
`render_and_publish.sh` / `run_web.py`, and the web-sized JPGs are committed in `public/walkthrough/media/`.

| File | What |
|---|---|
| walk.src.html | Shell of the viewer (three.js 0.170 via CDN): head, HTML, import map; `__PLAN__` is inlined, the JS/CSS come from `src/` |
| src/style.css, src/js/NN-*.js | The viewer itself, one ES-module scope, concatenated in order by assemble.py |
| plan.json | 2D plan data for the viewer (rooms, walls, doors, outlets, shots, spawns, sliders). Static. |
| build.py | The Blender scene (bpy): walls, kitchen, bath, outside, cameras; `blender -b --python build.py -- geom.json <out> <samples> <pct> <views>` |
| geom.json, cameras.json | Plan geometry from prep.py · Blender camera viewpoints |
| render_and_publish.sh | Mac: renders every viewpoint with Blender.app and writes web-sized JPGs to public/walkthrough/media |
| run_web.py | bpy: runs build.py (views=none) then export_web.py → web/apartment.blend + web/apartment.glb |
| export_web.py | Merges the Blender scene per material into collide__/nocollide__/above__/ceiling__ meshes, box UVs, GLB |
| assemble.py | `python3 assemble.py web [blog_out.html]` → web/index.html, web/test.html, web/apartment.glb.gz (+ blog copy with apartment.glb and apartment.glb.gz next to it) |
| smoke.mjs | Smoke test: every piece builds, every panel opens, no page errors (serve web/ on :8765, `node smoke.mjs`) |
| prep.py | Original plan.png → geom.json wall/opening extraction (only needed if the plan changes) |
| drawings.py | Plan/elevation PDF drawings from plan.json |
| shot_template.mjs, walktest.mjs, perf.mjs | Older Playwright scripts (they still click #go; the page now opens by itself from above) |

## The model file (since 2026-11-18)

The GLB is no longer base64 inside the HTML. assemble.py writes `apartment.glb` and a gzip copy `apartment.glb.gz`
(1.3 MB → 0.23 MB) next to the page; the viewer fetches the .gz and unpacks it with `DecompressionStream`
(falling back to the plain .glb). The deployed copy in `public/walkthrough/apartment.glb` is the current model:
for JS-only work, copy it into `web/` instead of re-running Blender.

Rebuild:
```
pip install bpy==5.3.0 --break-system-packages   # Python 3.13; or reuse public/walkthrough/apartment.glb
cd <workdir> && cp apartment-src/{build.py,geom.json,cameras.json,run_web.py,export_web.py} . ; mkdir -p web; cp -r walk.src.html src plan.json web/
python3 run_web.py   # or: cp <blog>/public/walkthrough/apartment.glb web/
python3 assemble.py web /mnt/user-data/outputs/blog-bundle/public/walkthrough/index.html
cd web && npm i three@0.186 three-mesh-bvh@0.8.3   # only for test.html
```

## Source layout (since 2026-10-18)

`walk.src.html` is a thin shell. Its `/*@include src/...*/` lines pull in `src/style.css` and the JS modules
`src/js/01-core.js` … in order (16-coffee-rug, 17-study and 18-ux are included before 15-loop-hud, because the
loop's MOVERS list uses their objects). Add new features as a new numbered module or in the module of the room
they belong to; later modules may use anything defined earlier.

## High-quality stills (Cycles, since 2026-11-24)

The furniture only exists in the viewer, so stills go through an export:
1. `node render_export.mjs renders/export 10.5 21` (serve web/ on :8765 first): Playwright loads test.html and exports the furnished
   scene with three's GLTFExporter, once by day (lights off) and once at night (every Hue light on): `scene_day.glb`, `scene_night.glb`,
   plus `lights.json` (sun/moon direction, every lit light and Hue fixture in Blender coordinates).
2. `Blender -b --python render_shots.py -- renders/export renders/shots all all 2400 1024` (on the Mac: Metal GPU). Imports the GLB,
   turns window glass into real glass (light passes through it), Nishita sky + sun by day, dark sky + moon + the Hue lights by night,
   then renders the framed shots in `SHOTS` (dining, living, bedroom, værelse, entrance, bathroom) as `<shot>_<day|night>.jpg`.
   Arguments: export dir, out dir, day|night|all, shot list|all, width, samples. Windowless rooms get their ceiling lights by day too.
`renders/` is git-ignored.

## P1 and direct sunlight

Press H for the Copenhagen clock, balcony viewpoints and the P1 toggle. Plan → Sun compares the selected day and the four seasonal dates in that year. Both states use the same time and sky. Before means an open P1 site. This is a clear-sky geometric estimate. Do not infer cloud cover, room brightness or thermal gain from these hours.

- [Plan 621](https://elmeholm.dk/wp-content/uploads/2024/10/Bilag-1.18-Lokalplan-nr.-621-Sluseholmen-Stationsomraade.pdf) pp. 42, 56, 59–60 gives minimum grade +2.2 m, the service route, building lines, roof elevations and passage zone. At 850 px page width the 200 m scale is about 324 px. The P2 corner to P1 displacement projects to about 20 m along Grethe Ingmanns Vej, with a few metres of lateral offset. In model terms the actual components are +20 m along plan +Y and +3.5 m along +X. The balcony slab projects about 1.5 m from the wall. Local −X points 29° east of true north, and the window wall adds about 4° to the +Y bearing of 119°.
- [Preliminary perspective](https://www.kk.dk/sites/default/files/agenda/3f9dadbe-9552-4e09-af6e-79e48b4c65df/231bd0c6-d0db-411b-89eb-7b0f99b23fe2-bilag-2.pdf) and [2026 dispensation S2025-3185](https://www.kk.dk/sites/default/files/agenda/b2f78507-1b1e-48fd-ac48-c59551faa7df/6667fc8b-fbae-4fb7-b20c-b9da82e10b2b-bilag-2_0.pdf#page=11) inform 09-p1.js. The 80 × 17 m envelope, street-relative height of 19 m, rear windows, passage and service paving remain estimates. Check the final survey, elevations, plant and loading plans before treating them as built. A roof at +25 m DVR90 over +2.2 m ground would be 22.8 m above grade. The controls test alternate heights by scaling the whole volume.
- 14-sun.js samples every ten minutes at the midpoint. Reported spans can be discontinuous. A single unobstructed ray counts. Opening samples come from geom.json. Occluders include the model shell, balcony stack, main opposite blocks and optionally P1, independent of overview visibility. Glazing, furniture, movable shades and landscaping are excluded. The renderer can still show their local shadows. P1 is generated in the interactive viewer. Pre-rendered Blender images remain unchanged.
- For regression testing, compare the results of await window.__apt.computeDaylight() with P1 visible and hidden, then check that the first span list for each area is unchanged when raising the roof. Each second list must be a subset of the first. Verify 21 March at 10:00 in 2028 gives approximately 28° altitude and 140° azimuth, and check a summer date for the UTC+2 offset.

H → Find Sun or Find Moon aims from your current walking position. First sun here searches at two-minute intervals at eye level. From overview the sky buttons use the balcony corner. A roof or balcony can hide a body even above the horizon. For example, on 21 April 2028 the model first clears the opposite roof near 06:56 CEST from the corner. This is later than astronomical sunrise.

Sheet 3b sections B and C distinguish the service street from the shared quay path. The path through P1 is modelled with a 4 m cycle track and 2.5 m footway (§4). Sedum represents the green roof rule for qualifying flat roofs (p. 41). The nine young trees represent planting zone l (pp. 48, 65). No surveyed tree heights or final bridge detail were available. Vegetation is decorative in the exposure calculation.

The bedroom leaf opens into the hallway with the original hinge end. The default bathroom-wall run is two 100 cm frames with four doors. Existing saved layouts can restore a different wardrobe selection.

## Furniture autosave

The /apartment iframe receives NEXT_PUBLIC_CONVEX_URL through data-layout-backend.
For a standalone export, set the same attribute on the document body when packaging.
Omit it to keep a build local only. Never embed a deployment key or an edit code.
The Convex functions and table are in convex/apartment.ts and convex/schema.ts.

The renderer saves the last setup locally under aptLast. Only the furniture snapshot
(v and f) goes to Convex. A random 256-bit bearer code and a pending write are kept
in local storage per backend. Anyone with the code can read or change the layout.
Keep a copy of the code before clearing site storage. Share links open isolated
previews and contain no code. Named snapshots stay on the device.

To test, move the plant and hide the rug. Check Layouts for the saved status, reload,
then enter the private code in a separate browser profile. Verify both changes.
Make independent edits in both profiles before refocusing either. The stale save
should offer a choice in Layouts. Offline edits should sync on reconnect.
