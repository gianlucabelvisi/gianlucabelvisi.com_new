import sharp from "sharp";
// Reconstruct horizontal cross sections from the foliage silhouette.
// Sample each visible point at its projected height in the original illustration.
const size = 192,
  depth = 32,
  width = size * 9,
  height = size * depth;
const sheet = await sharp("trees.jpg")
  .resize(size * 3)
  .raw()
  .toBuffer();
const layers = Buffer.alloc(width * height * 4),
  flat = Buffer.alloc(width * size * 4);
for (let tree = 0; tree < 9; tree++) {
  const conifer = tree < 3,
    pine = tree >= 3 && tree < 6;
  const bottom = conifer ? 174 : pine ? 162 : 171;
  const top = conifer ? 16 : pine ? 32 : 21;
  function sample(x, y) {
    if (x < 0 || x >= size || y < 0 || y >= size) return;
    const i =
      3 *
      ((Math.floor(tree / 3) * size + y) * size * 3 + (tree % 3) * size + x);
    let [r, g, b] = sheet.subarray(i, i + 3);
    if (r > g + 26 && b > g + 19) return;
    if (b > g + 6) {
      r = Math.min(r, g + 8);
      b = g;
    }
    return [r, g, b, 255];
  }
  for (let x = 0; x < size; x++)
    for (let y = 0; y < size; y++) {
      const color = sample(x, y);
      if (color) flat.set(color, 4 * (width * y + tree * size + x));
    }
  for (let z = 0; z < depth; z++) {
    const t = z / (depth - 1),
      base = bottom - (bottom - top) * t;
    const radius = conifer
      ? Math.max(3, 53 * (1 - t) ** 0.65)
      : Math.max(4, 79 * Math.sqrt(Math.max(0, 1 - ((t - 0.58) / 0.44) ** 2)));
    for (let x = 0; x < size; x++)
      for (let y = 0; y < size; y++) {
        const dx = x - 96,
          dy = y - 96;
        if (
          Math.hypot(dx, dy) >
          radius *
            (1 +
              0.08 * Math.sin(dx * 0.24 + z * 0.55) +
              0.05 * Math.cos(dy * 0.32))
        )
          continue;
        const color = sample(x, Math.round(base + dy * 0.5));
        if (!color) continue;
        layers.set(color, 4 * (width * (size * z + y) + tree * size + x));
      }
  }
}
for (const [file, data, h] of [
  ["forest.png", layers, height],
  ["canopies.png", flat, size],
])
  await sharp(data, { raw: { width, height: h, channels: 4 } })
    .png({ palette: true, colours: 256, dither: 0 })
    .toFile(file);
