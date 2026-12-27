// Vehicles of Pantelleria 3D, sculpted like the islanders (2026-12-27): our own designs in the spirit of a 60s beach car, an
// 80s rally hatchback, an Italian scooter, a kart, a wooden-age sports plane and a bubble helicopter. The map keeps the
// wheel positions, body groups and moving parts, so the driving is untouched; this file only makes shapes.
// Frame: +x forward, +y up, +z the vehicle's right, y 0 on the ground. Built by pantelleria-src/islander/build.sh.
import * as THREE from 'three';
const mixC = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
