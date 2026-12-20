// Bake the circuit once. All distances use the same ground plane as the car.
function paintStage(image) {
  const ground = map.getContext("2d"),
    objects = props.getContext("2d");
  let m = ground;
  function material(col, row, size) {
    const tile = document.createElement("canvas");
    tile.width = tile.height = size * 2;
    const ctx = tile.getContext("2d"),
      w = image.width / 2,
      h = image.height / 2;
    for (const dx of [1, -1])
      for (const dy of [1, -1]) {
        ctx.setTransform(dx, 0, 0, dy, size, size);
        ctx.drawImage(
          image,
          col * w + 20,
          row * h + 20,
          w - 40,
          h - 40,
          0,
          0,
          size,
          size,
        );
      }
    return ground.createPattern(tile, "repeat");
  }
  const asphalt = material(0, 0, 480),
    grit = material(1, 0, 410);
  const grass = material(0, 1, 580),
    straw = material(1, 1, 490);

  function place(x, y, angle, draw) {
    m.save();
    m.translate(x, y);
    m.rotate(angle);
    draw();
    m.restore();
  }
  function add(id, x, y, size, angle = 0) {
    const small = (id >= 8 && id < 16) || id >= 28;
    const rail = id >= 24 && id < 28;
    scenery.push({ x, y, id, size, angle, prop: true });
    const width = size * (small ? 0.19 : rail ? 0.49 : 0.39);
    const shade = objects.createRadialGradient(x, y, 0, x, y, width);
    shade.addColorStop(0, "#20201966");
    shade.addColorStop(1, "#20201900");
    if (!rail) oval(objects, shade, x, y, width, width * 0.6);
  }
  const W = map.width,
    H = map.height;
  const meadow = m.createLinearGradient(0, 0, 500, H);
  for (const [stop, color] of [
    [0, "#527a60"],
    [0.32, "#81975d"],
    [0.61, "#c4b168"],
    [1, "#96ac67"],
  ])
    meadow.addColorStop(stop, color);
  box(m, meadow, 0, 0, W, H);
  m.globalAlpha = 0.74;
  box(m, grass, 0, 0, W, H);
  m.globalAlpha = 0.48;
  oval(m, straw, 680, 1560, 1040, 750);
  m.globalAlpha = 1;
  m = objects;
  // Keep the planted rows clear of the race line.
  for (let row = 0; row < 20; row++)
    for (let col = 0; col < 37; col++) {
      const x = 150 + col * 36,
        y = 1150 + row * 56 - col * 9;
      if (y < 1060 || nearest(x, y)[1] < 134) continue;
      add(20 + Math.floor(rand() * 4), x, y, 34 + rand() * 9);
    }
  m = ground;
  // A lake and a narrow inlet crossed by the main straight
  const water = m.createLinearGradient(2900, 0, 3960, 0);
  water.addColorStop(0, "#50b8b2");
  water.addColorStop(1, "#216680");
  function shore(pad) {
    const path = new Path2D();
    path.moveTo(4200, 250);
    path.bezierCurveTo(3400 - pad, 570, 3900 - pad, 1050, 3480 - pad, 1530);
    path.bezierCurveTo(3350 - pad, 1800, 3670 - pad, 2130, 3070 - pad, 2210);
    path.bezierCurveTo(3400 - pad, 2230, 3670 - pad, 2610, 4200, 2710);
    path.closePath();
    return path;
  }
  const bank = shore(74),
    lake = shore(0);
  for (const [fill, pad] of [
    ["#e6cd94", 65],
    ["#bde6cf", 15],
    [water, 0],
  ]) {
    m.fillStyle = fill;
    m.fill(shore(pad));
    oval(m, fill, 2270, 2490, 226 + pad, 620 + pad);
  }
  for (let j = 0; j < 3200; j++) {
    const x = rand() * W,
      y = rand() * H;
    if (
      ground.isPointInPath(lake, x, y) ||
      hypot((x - 2270) / 219, (y - 2490) / 610) < 1
    )
      oval(m, "#d7ffff50", x, y, rand() * 16, 1.3);
  }
  m = objects;
  for (const [id, x, y] of [
    [16, 2190, 2280],
    [17, 2350, 2650],
    [18, 3560, 1830],
    [19, 3590, 1580],
    [18, 2320, 2100],
    [19, 2170, 2700],
  ])
    add(id, x, y, 70);
  // Forest, sunlit clearings and boulder fields
  for (let j = 0; j < 3600; j++) {
    const x = rand() * W,
      y = rand() * H;
    if (
      (y > 1260 && x < 1700) ||
      x > 3350 ||
      ground.isPointInPath(bank, x, y) ||
      (x > 1920 && x < 2600 && y > 1750) ||
      (y > 2100 && x < 1850)
    )
      continue;
    if (nearest(x, y)[1] < 146) continue;
    const scale = 0.48 + rand() * 0.83;
    if (!(x > 1620 && x < 2600 && y < 1200)) {
      const species = y < 950 && x < 2800 ? 0 : x > 2700 ? 3 : 6;
      const id =
        (rand() < 0.78 ? species : 3 * Math.floor(rand() * 3)) +
        Math.floor(rand() * 3);
      const size = Math.min(1.13, scale) * 104;
      const distance = nearest(x, y)[1];
      if (distance < 100 + size * 0.81) continue;
      scenery.push({ x, y, id, size });
      place(x, y, 0, () => {
        m.scale(size / 100, size / 100);
        const shade = m.createRadialGradient(0, 0, 0, 0, 0, 53);
        shade.addColorStop(0, "#102322a6");
        shade.addColorStop(0.63, "#17282169");
        shade.addColorStop(1, "#16261600");
        m.transform(1, 0.38, -0.3, 0.81, 19, 10);
        oval(m, shade, 0, 0, 54, 54);
      });
      continue;
    }
    add(4 + Math.floor(rand() * 4), x, y, scale * 64);
  }
  for (let i = 0; i < 115; i++) {
    const x = rand() * 1780,
      y = 2150 + rand() * 630;
    if (nearest(x, y)[1] > 122) add((i % 2) + 30, x, y, 9 + rand() * 10);
  }
  for (let x = 720, j = 0; x < 1780; x += 146, j++) {
    add(j % 4, x, 2285 - rand() * 12, 115 + rand() * 19);
    add((j + 2) % 4, x + 40, 2790 + rand() * 13, 121 + rand() * 12);
  }
  m.globalCompositeOperation = "destination-out";
  line(m, 0, N, 213, "black");
  m.globalCompositeOperation = "source-over";
  m = ground;
  // Shoulder, asphalt, painted apex kerbs and gravel wheel tracks
  line(m, 0, N, 217, "#756950");
  line(m, 0, N, 207, "#d5bb8b");
  line(m, 0, N, 178, "#545766");
  line(m, 0, N, 177, asphalt);
  for (const s of [-1, 1]) {
    line(m, 0, N, 3, "#f7edd1", s * 79);
  }
  line(m, 0, N, 2, "#efe5c3", 0, [26, 30]);
  // Paint through a ragged mask. Wheel paths stay clean longer than the shoulders.
  for (const [start, end] of gravel) {
    const pavement = [];
    for (const [i, dir] of [
      [start, 1],
      [end, -1],
    ]) {
      const [x, y] = pt(i),
        [u, v] = pt(i + 1),
        angle = atan2(v - y, u - x);
      const radius = 245;
      pavement.push({
        x,
        y,
        dir,
        angle,
        radius,
        base: m.getImageData(
          round(x) - radius,
          round(y) - radius,
          2 * radius,
          2 * radius,
        ),
      });
    }
    line(m, start - 15, end + 15, 191, grit);
    for (const { x, y, dir, angle, radius, base } of pavement) {
      const r = radius,
        left = round(x) - r,
        top = round(y) - r;
      const result = m.getImageData(left, top, r * 2, r * 2);
      for (let j = -r; j < r; j++)
        for (let k = -r; k < r; k++) {
          const along = dir * (k * cos(angle) + j * sin(angle)),
            across = k * sin(angle) - j * cos(angle);
          const wear = abs(abs(across) - 33) < 13 ? 20 : 0;
          const noise =
            sin(across * 0.18 + sin(along * 0.13)) * 14 +
            sin(across * 0.51) * 6 +
            (rand() - 0.5) * 68;
          const t = max(
            0,
            min(1, 0.5 + (along + abs(across) * 0.45 - wear + noise) / 98),
          );
          const p = 4 * ((j + r) * 2 * r + k + r);
          for (let n = p; n < p + 3; n++)
            result.data[n] = base.data[n] + (result.data[n] - base.data[n]) * t;
        }
      m.putImageData(result, left, top);
    }
  }
  for (const j of [3, 4, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23]) {
    const i = j * 60,
      [x, y] = pt(i),
      [u, v] = pt(i - 15),
      [p, q] = pt(i + 15);
    const sign = Math.sign((x - u) * (q - y) - (y - v) * (p - x));
    m = ground;
    if (gravelAmount(i) === 0) {
      line(m, i - 23, i + 23, 14, "#fff2dc", sign * 88);
      line(m, i - 23, i + 23, 14, "#d94332", sign * 88, [18, 18]);
    }
    m = objects;
    // Place rails along a sampled offset curve and point chevrons into the bend.
    let previous;
    for (let k = -21; k <= 21; k++) {
      const [px, py] = pt(i + k),
        [nx, ny] = pt(i + k + 1),
        angle = atan2(ny - py, nx - px);
      const rx = px + sign * 108 * sin(angle),
        ry = py - sign * 108 * cos(angle);
      if (!previous) {
        previous = [rx, ry];
        continue;
      }
      const [ax, ay] = previous,
        len = hypot(rx - ax, ry - ay);
      if (len >= 36 || k === 21) {
        add(
          25,
          (rx + ax) / 2,
          (ry + ay) / 2,
          len * 1.14,
          atan2(ry - ay, rx - ax),
        );
        previous = [rx, ry];
      }
      if (k % 12 === 0)
        add(
          sign > 0 ? 29 : 28,
          rx + sign * 13 * sin(angle),
          ry - sign * 13 * cos(angle),
          24,
        );
    }
  }
  for (const s of [-1, 1]) {
    for (let x = 1980; x < 2580; x += 43) add(26, x, 2450 + s * 96, 48);
    for (let x = 700; x < 1710; x += 40) {
      const yy = 2450 + s * 118;
      add(24, x, yy, 45);
      if (rand() < 0.18) continue;
      for (let k = 0; k < 3; k++) {
        const xx = x - 14 + 14 * k + rand() * 4,
          cy = yy + s * (13 + rand() * 19);
        add((s < 0 ? 8 : 12) + Math.floor(rand() * 4), xx, cy, 22 + rand() * 5);
      }
    }
  }
  scenery.sort((a, b) => a.y - b.y);
  m = ground;
  for (let j = 0; j < 20; j++)
    for (let k = 0; k < 2; k++)
      box(
        m,
        (j + k) % 2 ? "#fff5da" : "#242536",
        950 + k * 8,
        2370 + j * 8,
        8,
        8,
      );
  for (let i = 0; i < 6; i++) {
    const y = 2450 + (i % 2 ? 34 : -34);
    box(m, "#ffffffaa", 885 - i * 70, y - 17, 3, 34);
    for (const s of [-1, 1])
      box(m, "#ffffffaa", 865 - i * 70, y + s * 17, 23, 2);
  }
}

const scenery = [],
  foliage = new Image(),
  relief = new Image();
foliage.src = "forest.png";
relief.src = "roadside.png";
// The angle of elevation never changes. Cache projected slices once per
// variant, then shear the assembled image slightly as the camera passes.
const projections = new Map();
function projection(item) {
  const { id, prop } = item;
  const key = (prop ? "prop" : "tree") + id;
  if (projections.has(key)) return projections.get(key);
  const source = prop ? relief : foliage;
  if (!source.naturalWidth) return;
  const tile = prop ? 128 : 192;
  const bottom = prop ? 123 : id < 3 ? 174 : id < 6 ? 162 : 171;
  const top = prop ? 5 : id < 3 ? 16 : id < 6 ? 32 : 21;
  const count = prop ? 20 : 32;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = tile;
  const ctx = canvas.getContext("2d");

  for (let z = 0; z < count; z++) {
    const h = (z * (bottom - top)) / (count - 1);
    ctx.drawImage(
      source,
      id * tile,
      z * tile,
      tile,
      tile,
      0,
      bottom - h - tile / 4,
      tile,
      tile * 0.5,
    );
  }

  const result = { canvas, base: bottom / tile };
  projections.set(key, result);
  return result;
}
function drawScenery(X, Y, halfW, halfH, foreground) {
  const bob = Math.sin(performance.now() * 0.0017) * 0.85;
  for (const item of scenery) {
    const { x: tx, y: ty, size, id, prop, angle } = item;
    if (ty > Y + halfH + 210) break;
    if (
      ty > y !== foreground ||
      abs(tx - X) > halfW + size * 0.6 ||
      ty < Y - halfH - 20 ||
      ty > Y + halfH + size * 1.6
    )
      continue;
    const sprite = projection(item);
    if (!sprite) continue;
    const u = 240 + tx - X,
      v = 135 + (ty - Y) * 0.65;
    const rail = prop && id >= 24 && id < 28;
    const boat = prop && id >= 16 && id < 20;
    c.save();
    if (
      foreground &&
      hypot(tx - x, (ty - y) * 0.65 - size * 0.34) < size * 0.51
    )
      c.globalAlpha = 0.36;
    c.translate(u, v + (boat ? bob : 0));
    if (rail) {
      const a =
        angle > PI / 2 ? angle - PI : angle < -PI / 2 ? angle + PI : angle;
      c.transform(cos(a), 0.65 * sin(a), -0.32 * sin(a), 0.48, 0, 0);
      c.transform(1, -0.38, 0, 1, 0, 0);
    } else c.transform(1, 0, -(tx - X) * 0.00024, 1, 0, 0);
    c.drawImage(sprite.canvas, -size / 2, -sprite.base * size, size, size);
    c.restore();
  }
}
