const c = game.getContext("2d"),
  map = document.createElement("canvas"),
  m = map.getContext("2d"),
  car = new Image();
map.width = 2600;
map.height = 1900;
const { cos, sin, atan2, hypot, PI, abs, min, max, round } = Math;
let seed = 9;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function box(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(round(x), round(y), round(w), round(h));
}
const anchors = [
  [950, 1510],
  [1650, 1510],
  [2140, 1310],
  [2170, 930],
  [1730, 850],
  [1910, 440],
  [1490, 335],
  [1130, 660],
  [640, 420],
  [340, 690],
  [725, 1000],
  [445, 1360],
];
const points = [],
  N = anchors.length * 60;
for (let i = 0; i < N; i++) {
  const j = Math.floor(i / 60),
    t = i / 60 - j;
  points.push(
    [0, 1].map((k) => {
      const [a, b, d, e] = [-1, 0, 1, 2].map(
        (q) => anchors[(j + q + anchors.length) % anchors.length][k],
      );
      return (
        b +
        0.5 *
          t *
          (d -
            a +
            t * (2 * a - 5 * b + 4 * d - e + t * (3 * b - a - 3 * d + e)))
      );
    }),
  );
}
const pt = (i) => points[(i + N) % N],
  dirt = (i) => i >= 200 && i < 530;
function nearest(x, y) {
  let dist = Infinity,
    index = 0;
  for (let i = 0; i < N; i++) {
    const p = points[i],
      v = (x - p[0]) ** 2 + (y - p[1]) ** 2;
    if (v < dist) {
      dist = v;
      index = i;
    }
  }
  return [index, Math.sqrt(dist)];
}
box(m, "#92b65e", 0, 0, 2600, 1900);
for (let i = 0; i < 18000; i++)
  box(
    m,
    i % 2 ? "#a6c76b" : "#82ac57",
    rand() * 2600,
    rand() * 1900,
    rand() * 22 + 2,
    rand() * 6 + 2,
  );
function line(ctx, start, end, width, color, offset = 0, dash = []) {
  ctx.beginPath();
  for (let i = start; i <= end; i++) {
    const [x, y] = pt(i),
      [u, v] = pt(i + 1),
      a = atan2(v - y, u - x);
    ctx.lineTo(x - offset * sin(a), y + offset * cos(a));
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.setLineDash(dash);
  ctx.stroke();
}
line(m, 0, N, 214, "#678e48");
line(m, 0, N, 202, "#e1ba7d");
line(m, 0, N, 178, "#505363");
line(m, 0, N, 150, "#454857");
for (const s of [-1, 1]) {
  line(m, 0, N, 4, "#fff0cc", s * 79);
  line(m, 0, N, 4, "#383d50", s * 32);
  for (const [a, b] of [
    [85, 145],
    [560, 623],
    [643, 685],
  ]) {
    line(m, a, b, 13, "#fff5dc", s * 89);
    line(m, a, b, 13, "#e54a36", s * 89, [20, 20]);
  }
}
line(m, 0, N, 3, "#e8dbbd", 0, [26, 30]);
line(m, 200, 530, 190, "#b8774b");
line(m, 200, 530, 164, "#d99458");
for (const s of [-1, 1]) line(m, 200, 530, 29, "#e6a96a", s * 34);
for (let i = 0; i < 11500; i++) {
  const j = Math.floor(rand() * N),
    [x, y] = pt(j);
  box(
    m,
    dirt(j) ? (i % 2 ? "#ba7849" : "#f4c787") : i % 2 ? "#585a69" : "#393b4a",
    x + rand() * 152 - 76,
    y + rand() * 152 - 76,
    rand() * 5 + 1,
    2,
  );
}
for (let j = 0; j < 20; j++)
  for (let k = 0; k < 2; k++)
    box(
      m,
      (j + k) % 2 ? "#fff5da" : "#242536",
      950 + k * 8,
      1430 + j * 8,
      8,
      8,
    );
for (let i = 0; i < 1450; i++) {
  const x = rand() * 2600,
    y = rand() * 1900;
  if (nearest(x, y)[1] < 136) continue;
  box(m, "#577e48", x - 11, y - 6, 43, 16);
  box(m, "#613f38", x - 5, y - 23, 10, 26);
  for (let j = 0; j < 8; j++) {
    const w = 23 - j * 2.7;
    box(m, "#194743", x - w, y - 17 - j * 8, w * 2, 10);
    box(m, j % 3 ? "#287354" : "#388755", x - w, y - 17 - j * 8, w * 1.35, 8);
    box(m, "#60a450", x - w, y - 17 - j * 8, w * 0.5, 6);
  }
}
let x,
  y,
  a,
  vx,
  vy,
  auto = true,
  paused = false,
  lap,
  progress,
  prev,
  particles = [],
  keys = {};
function restart() {
  x = 950;
  y = 1510;
  a = 0;
  vx = auto ? 165 : 0;
  vy = 0;
  lap = 1;
  progress = prev = 0;
  particles = [];
}
restart();
function demo(on) {
  auto = on;
  mode.textContent = on ? "Take wheel" : "Demo";
  if (on) restart();
}
mode.onclick = () => demo(!auto);
reset.onclick = restart;
pause.onclick = () => {
  paused = !paused;
  pause.textContent = paused ? "Resume" : "Pause";
};
const controls = {
  ArrowUp: "w",
  ArrowDown: "s",
  ArrowLeft: "a",
  ArrowRight: "d",
};
function input(k, on) {
  keys[k] = on;
  if (on && auto) demo(false);
}
onkeydown = onkeyup = (e) => {
  const k = controls[e.key] || e.key.toLowerCase();
  if (["w", "a", "s", "d", " "].includes(k)) {
    e.preventDefault();
    input(k, e.type === "keydown");
  }
  if (!e.repeat && e.type === "keydown") {
    if (k === "r") restart();
    if (k === "p") pause.click();
  }
};
onblur = () => (keys = {});
for (const b of document.querySelectorAll("[data-k]")) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    input(b.dataset.k, true);
  };
  b.onlostpointercapture = () => input(b.dataset.k, false);
}
function update(dt) {
  const [i, dist] = nearest(x, y),
    grass = dist > 92,
    loose = dirt(i),
    slide = keys[" "];
  const speed = hypot(vx, vy);
  progress += ((i - prev + N * 1.5) % N) - N / 2;
  prev = i;
  if (progress >= N) {
    progress -= N;
    lap++;
  }
  if (auto) {
    const [u, v] = pt(i + 10),
      target = atan2(v - y, u - x);
    a += atan2(sin(target - a), cos(target - a)) * dt * 8;
  } else {
    const steer = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
    a +=
      steer *
      dt *
      (slide ? 3.9 : 2.55) *
      min(1, speed / 36) *
      (vx * cos(a) + vy * sin(a) < -5 ? -1 : 1);
  }
  let f = vx * cos(a) + vy * sin(a),
    l = vy * cos(a) - vx * sin(a);
  const limit = grass ? 85 : loose ? 208 : 258;
  f += dt * (auto ? 160 : keys.s ? (f > 0 ? -340 : -115) : keys.w ? 192 : 0);
  f *= Math.exp(-dt * (slide ? 1.35 : auto || keys.w || keys.s ? 0.22 : 1.1));
  f = max(-75, min(f, max(limit, speed - 330 * dt)));
  l *= Math.exp(-dt * (slide ? 1.55 : loose ? 4.7 : 10));
  vx = f * cos(a) - l * sin(a);
  vy = f * sin(a) + l * cos(a);
  x += vx * dt;
  y += vy * dt;
  if (dist > 205) {
    [x, y] = pt(i);
    a = atan2(pt(i + 1)[1] - y, pt(i + 1)[0] - x);
    vx = vy = 0;
  }
  if (
    speed > 55 &&
    (loose || grass || slide || abs(l) > 35) &&
    rand() < dt * 48
  ) {
    for (const s of [-10, 10])
      particles.push({
        x: x - 22 * cos(a) - s * sin(a),
        y: y - 22 * sin(a) + s * cos(a),
        life: 1,
        color: grass ? "#bfce76" : loose ? "#ffda97" : "#e9e5db",
      });
  }
  particles = particles.filter((p) => (p.life -= dt * 1.35) > 0);
  info.textContent =
    (auto ? "DEMO" : "LAP " + lap) +
    " · " +
    (grass ? "GRASS" : loose ? "DIRT" : "ASPHALT") +
    " · " +
    round(speed * 0.59) +
    " km/h";
}
function render() {
  const X = round(x + vx * 0.29),
    Y = round(y + vy * 0.29),
    cx = 240 + x - X,
    cy = 135 + (y - Y) * 0.65;
  c.imageSmoothingEnabled = false;
  c.drawImage(map, 240 - X, 135 - Y * 0.65, 2600, 1900 * 0.65);
  for (const p of particles) {
    c.globalAlpha = p.life * 0.78;
    const r = 2 + 10 * (1 - p.life);
    box(
      c,
      p.color,
      240 + p.x - X - r,
      135 + (p.y - Y) * 0.65 - r * 2,
      2 * r,
      r * 1.5,
    );
  }
  c.globalAlpha = 1;
  c.save();
  c.translate(cx, cy);
  c.scale(0.62, 0.403);
  c.rotate(a + PI);
  box(c, "#151326b0", -44, -21, 91, 44);
  c.restore();
  for (let z = 0; z < 32; z++) {
    c.save();
    c.translate(cx, cy - z * 0.47);
    c.scale(0.62, 0.403);
    c.rotate(a + PI);
    c.drawImage(car, 0, z * 42, 88, 42, -44, -21, 88, 42);
    c.restore();
  }
  box(c, "#111720cc", 376, 6, 98, 72);
  c.save();
  c.translate(373, 4);
  c.scale(0.04, 0.04);
  line(c, 0, N, 60, "#fffae7");
  line(c, 200, 530, 60, "#f2a04c");
  c.restore();
  box(c, "#ff3644", 371 + x * 0.04, 2 + y * 0.04, 5, 5);
}
let last = 0;
function frame(now) {
  let dt = min(0.05, (now - last) / 1000);
  last = now;
  if (!paused) {
    while (dt > 0) {
      update(min(dt, 0.01));
      dt -= 0.01;
    }
    render();
  }
  requestAnimationFrame(frame);
}
car.onload = () => requestAnimationFrame(frame);
car.src = "stack.png";
