import sharp from "sharp";
const src = await sharp("garage.jpg")
  .resize(2100)
  .removeAlpha()
  .raw()
  .toBuffer();
const width = 264 * 8,
  height = 126 * 12;
function sample(x, y) {
  const i = 3 * (Math.round(y * 3) * 2100 + Math.round(x * 3));
  const [r, g, b] = src.subarray(i, i + 3);
  return g > r + 35 && g > b + 35 ? null : [r, g, b];
}
const dark = [21, 26, 38],
  glass = [31, 48, 70];
for (const [id, base, center, front, rear, paint, profile, wing] of [
  [
    "subaru",
    187,
    122,
    90,
    269,
    [32, 100, 175],
    [
      [28, 11],
      [39, 16],
      [66, 18],
      [111, 20],
      [166, 30],
      [239, 30],
      [296, 21],
      [322, 20],
      [331, 12],
    ],
    26,
  ],
  [
    "evo",
    418,
    350,
    89,
    267,
    [203, 41, 38],
    [
      [28, 11],
      [44, 16],
      [110, 20],
      [166, 30],
      [246, 30],
      [298, 22],
      [324, 21],
      [331, 12],
    ],
    27,
  ],
  [
    "audi",
    652,
    583,
    100,
    264,
    [240, 238, 222],
    [
      [28, 6],
      [41, 17],
      [61, 19],
      [133, 21],
      [174, 30],
      [254, 30],
      [315, 21],
      [324, 18],
      [331, 12],
    ],
    30,
  ],
]) {
  const buf = Buffer.alloc(width * height * 4);
  for (let i = 0; i < 264; i++) {
    const x = 28 + (i * 303) / 263;
    const k = profile.findIndex(([u], j) => j > 0 && x <= u);
    const [x0, h0] = profile[k - 1],
      [x1, h1] = profile[k];
    const roof = h0 + ((h1 - h0) * (x - x0)) / (x1 - x0);
    const wheelX = Math.min(Math.abs(x - front), Math.abs(x - rear));
    for (let layer = 0; layer < 96; layer++) {
      const z = layer / 3,
        sy = base - z * 3.4;
      const flank = sample(x, sy);
      const radius = Math.hypot(wheelX, base - 24 - sy);
      const inset =
        2 +
        Math.min(1.6, Math.max(0, (wheelX - 24) / 5)) +
        Math.max(0, z - 20) * 0.4;
      for (let j = 0; j < 126; j++) {
        const y = (j - 62.5) / 3,
          d = 21 - Math.abs(y),
          edge = d - inset;
        const top = sample(369 + x - 28, center + y * 3.16);
        let color = null;
        if (radius < 24 && d >= 2 && d < 8)
          color = d < 3 ? flank || dark : dark;
        else if (z >= 3.9 && z <= roof && edge >= 0 && top) {
          color = top;
          if (edge < 1.6) color = flank || paint;
          if (z < 5) color = dark;
          if (x < 41 && edge >= 1.6 && z < 15) {
            color = z < 6 || (z > 10 && z < 12) ? dark : paint;
            if (z >= 12 && Math.abs(y) > 9) color = [245, 240, 212];
            if (z < 10 && Math.abs(y) < 10) color = dark;
          }
          if (x > 320 && z < 19 && edge >= 1.6) {
            color = z > 12 && Math.abs(y) > 9 ? [173, 23, 26] : paint;
            if (z > 8 && z < 12 && Math.abs(y) < 5) color = [248, 238, 195];
          }
          if (z > 21 && edge < 1.6 && z < 28 && !flank) color = glass;
        }
        if (
          x > 297 &&
          x < 327 &&
          z > 20 &&
          z <= wing &&
          d > 3 &&
          (z > wing - 1.6 || Math.abs(d - 5) < 1.2)
        )
          color = flank || paint;
        if (x > 132 && x < 146 && z > 19 && z < 21 && d < 5) color = paint;
        if (
          id === "subaru" &&
          x > 80 &&
          x < 99 &&
          Math.abs(y) < 6 &&
          z > 19 &&
          z < 21
        )
          color = x < 85 ? dark : paint;
        if (color)
          buf.set(
            [...color, 255],
            4 *
              ((Math.floor(layer / 8) * 126 + j) * width +
                (layer % 8) * 264 +
                i),
          );
      }
    }
  }
  await sharp(buf, { raw: { width, height, channels: 4 } })
    .png()
    .toFile(id + ".png");
}
