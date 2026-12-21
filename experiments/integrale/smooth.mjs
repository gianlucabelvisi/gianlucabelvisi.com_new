import sharp from "sharp";
const src = await sharp("source.jpg")
  .resize(1500)
  .removeAlpha()
  .raw()
  .toBuffer();
const width = 264 * 8,
  height = 126 * 12,
  buf = Buffer.alloc(width * height * 4);
function paint(x, y) {
  const i = 3 * (Math.round(y * 3) * 1500 + Math.round(x * 3));
  const [r, g, b] = src.subarray(i, i + 3);
  return g > r + 28 && g > b + 28 ? [24, 30, 44] : [r, g, b];
}
for (let layer = 0; layer < 96; layer++) {
  const z = layer / 3;
  for (let i = 0; i < 264; i++)
    for (let j = 0; j < 126; j++) {
      const x = i / 3,
        y = j / 3,
        d = Math.min(y, 42 - y),
        u = Math.min(Math.abs(x - 17.5), Math.abs(x - 73)),
        r = Math.hypot(u, z - 7.3);
      const edge =
        3.5 -
        Math.max(0, Math.min(1.7, (11 - u) * 0.6)) +
        Math.max(0, z - 20) * 0.4;
      const left =
        z < 13
          ? 0.4
          : z < 18
            ? 2
            : z < 21
              ? 2 + (z - 18) * 7.6
              : 25 + (z - 21) * 1.47;
      const right = z < 20 ? 87 : 86 - (z - 20) * 1.15;
      const end = Math.min(x - left, right - x),
        side = d - edge;
      let rgb;
      const X = 93 + x * 3.57,
        Y = 160 - z * 3.52;
      if (r < 7.45 && d > 2 && d < 8)
        rgb = d < 2.8 ? paint(X, Y) : [25, 27, 34];
      else if (z >= 4.4 && side >= 0 && end >= 0 && end + side >= 1.8) {
        rgb = paint(X, 181 + y * 3.4);
        if (side < 1.6 && z < 31) rgb = paint(X, Y);
        if (end < 1.7 && z < 19 && side > 0.6)
          rgb = paint(
            (x < 44 ? 156 : 344) + (x < 44 ? 1 : -1) * (y - 21) * 3.76,
            469 - z * 3.72,
          );
        if (z > 20 && end < 1.8 && side > 1 && z < 31)
          rgb = paint(
            x < 44 ? 182 + (z - 21) * 4.7 : 389 - (z - 21) * 2.7,
            196 + (y - 6) * 3.7,
          );
        if (z < 5) rgb = [28, 29, 39];
      } else if (z > 20 && z < 22 && x > 29 && x < 33 && d < 4)
        rgb = z > 21 ? [204, 42, 38] : [28, 30, 40];
      else continue;
      buf.set(
        [...rgb, 255],
        4 * ((Math.floor(layer / 8) * 126 + j) * width + (layer % 8) * 264 + i),
      );
    }
}
await sharp(buf, { raw: { width, height, channels: 4 } })
  .png()
  .toFile("smooth.png");
