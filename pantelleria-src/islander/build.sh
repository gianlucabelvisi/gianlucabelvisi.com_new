#!/bin/bash
# Joins the pieces: the islanders into islander.js (what the map loads), the vehicles into vehicles.js next to this file (what bake.mjs reads).
#   bash pantelleria-src/islander/build.sh [out/islander.js]
# The vehicles then have to be baked, only when their shapes change (about a minute; needs `three` and `meshoptimizer`, e.g. npm i --no-save meshoptimizer):
#   node pantelleria-src/islander/bake.mjs public/pantelleria-3d/vehicles.bin     → vehicles.bin and vehicles_lite.bin
out="${1:-$(cd "$(dirname "$0")" && pwd)/../../public/pantelleria-3d/islander.js}"; out="$(cd "$(dirname "$out")" && pwd)/$(basename "$out")"
cd "$(dirname "$0")"; cat head0.js core.js body.js face.js hair.js hats.js clothes.js wear.js feet.js extras.js carry.js figure.js > "$out"
cat vhead.js core.js vbody.js vcars.js vrest.js > vehicles.js
