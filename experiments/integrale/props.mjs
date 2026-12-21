import sharp from "sharp";
// Each column is one prop. Layers run from the feet to the highest point.
const tile = 128,
  width = tile * 32,
  levels = 20;
const layers = Buffer.alloc(width * tile * levels * 4),
  flat = Buffer.alloc(width * tile * 4);
for (const [sheet, file] of ["village.jpg", "lakeside.jpg"].entries()) {
  const raw = await sharp(file)
    .resize(1024, 1024)
    .removeAlpha()
    .raw()
    .toBuffer();
  for (let n = 0; n < 16; n++) {
    const id = sheet * 16 + n;
    const pixel = (x, y) => {
      const p = 3 * ((Math.floor(n / 4) * 256 + y) * 1024 + (n % 4) * 256 + x);
      const [r, g, b] = raw.subarray(p, p + 3);
      if (Math.min(r, b) > g + 35) return null;
      return [Math.min(r, g + 110), g, Math.min(b, g + 48), 255];
    };
    let left = 255,
      right = 0,
      top = 255,
      bottom = 0;
    for (let y = 2; y < 254; y++)
      for (let x = 2; x < 254; x++) {
        if (!pixel(x, y)) continue;
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    const factor = Math.max(right - left, bottom - top) / 118;
    const depth =
      id < 4 ? 39 : id < 8 ? 34 : id < 16 ? 8 : id < 20 ? 23 : id < 24 ? 16 : 6;
    // Offset horizontal cross sections so the original projection stays registered.
    for (let x = 0; x < tile; x++)
      for (let y = 0; y < tile; y++) {
        const u = Math.round((left + right) / 2 + (x - 64) * factor),
          v = Math.round(bottom + (y - 123) * factor);
        if (u < left || u > right || v < top || v > bottom) continue;
        const color = pixel(u, v);
        if (!color) continue;
        const index = 4 * (id * tile + x);
        flat.set(color, index + 4 * width * y);
        const t = (bottom - v) / (bottom - top);
        const radius = depth * (0.55 + 0.45 * Math.sin(t * Math.PI));
        for (let z = 0; z < levels; z++) {
          const dy = y - 123 + (z * 118) / (levels - 1);
          if (Math.abs(dy) > radius * 0.5 + 3.5) continue;
          const row = Math.round(64 + dy * 2);
          const offset = index + 4 * width * (tile * z + row);
          layers.set(color, offset);
          layers.set(color, offset + 4 * width);
        }
      }
  }
}
for (const [name, data, height] of [
  ["roadside", layers, tile * levels],
  ["roadside-flat", flat, tile],
])
  await sharp(data, { raw: { width, height, channels: 4 } })
    .png({ palette: true, dither: 0 })
    .toFile(name + ".png");
