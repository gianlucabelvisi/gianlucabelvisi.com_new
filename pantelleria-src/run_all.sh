#!/bin/bash
# full rebuild of the Pantelleria map assets (see README for what each step does)
set -e
cd "$(dirname "$0")"
python3 town_extra.py
python3 prep.py > /tmp/prep.log 2>&1
python3 terrain_edits.py
python3 village_survey.py
python3 roads_smooth.py
python3 town.py
python3 harbour.py
python3 sites/airport.py
python3 sites/cliffs.py
python3 coast_atlas.py
python3 sites/west_coast.py
python3 sites/bue_marino.py
python3 sites/lago.py
python3 sites/campobello.py
python3 road_clear.py
python3 road_nodes.py
python3 coast_sea.py
python3 coast_overlay.py
python3 house_pads.py
python3 house_pads.py --second   # second pass: neighbours share nodes, a second pass settles the clusters (2026-12-08)
python3 ground_fix.py
python3 street_furniture.py
python3 build.py > /tmp/build.log 2>&1
python3 web_assets.py
python3 stylise.py
python3 assemble.py web
python3 check_roads.py
node tests/road_check.mjs
