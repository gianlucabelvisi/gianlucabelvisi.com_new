const preferences = JSON.parse(localStorage.getItem("tornante") || "{}");
const c = game.getContext("2d"),
  map = document.createElement("canvas"),
  m = map.getContext("2d");

map.width = 4200;
map.height = 3000;
const { cos, sin, atan2, hypot, PI, abs, min, max, round } = Math;
let seed = 9;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function box(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(round(x), round(y), round(w), round(h));
}
const anchors = [
  [950, 2450],
  [1740, 2450],
  [2750, 2450],
  [3180, 2240],
  [3330, 1780],
  [3070, 1450],
  [3360, 1070],
  [3510, 580],
  [3120, 370],
  [2660, 640],
  [2220, 410],
  [1760, 520],
  [1840, 920],
  [2380, 1050],
  [2530, 1380],
  [2110, 1590],
  [1570, 1290],
  [1320, 640],
  [890, 360],
  [440, 600],
  [510, 1030],
  [1040, 1370],
  [950, 1700],
  [420, 1950],
  [460, 2320],
  [650, 2450],
];
const gravel = [
  [485, 960],
  [1195, 1400],
];
const sectors = [
  [0, "Borgo"],
  [81, "Ponte"],
  [152, "Lago"],
  [480, "Valico"],
  [960, "Bosco"],
  [1190, "Vigneti"],
  [1440, "Borgo"],
];
function spline(anchors, open) {
  const points = [],
    N = (anchors.length - (open ? 1 : 0)) * 60;
  for (let i = 0; i < N; i++) {
    const j = Math.floor(i / 60),
      t = i / 60 - j;
    points.push(
      [0, 1].map((k) => {
        const [a, b, d, e] = [-1, 0, 1, 2].map(
          (q) =>
            anchors[
              open
                ? max(0, min(anchors.length - 1, j + q))
                : (j + q + anchors.length) % anchors.length
            ][k],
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
  if (open) points.push(anchors.at(-1));
  return points;
}
const circuitPoints = spline(anchors, false),
  coastPoints = spline(coastAnchors, true);
let coastal = false,
  points = circuitPoints,
  N = points.length;
const pt = (i) => points[coastal ? max(0, min(N - 1, i)) : (i + N) % N],
  dirt = (i) => gravel.some(([start, end]) => i >= start && i < end);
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
function oval(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, 0, 0, 2 * PI);
  ctx.fill();
}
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
const props = document.createElement("canvas");
props.width = map.width;
props.height = map.height;
const terrain = new Image();
function gravelAmount(i) {
  if (coastal) return 0;
  let weight = 0;
  for (const [a, b] of gravel) {
    const t = max(0, min(1, 0.5 + min(i - a, b - i) / 26));
    weight = max(weight, t * t * (3 - 2 * t));
  }
  return weight;
}
const lineup = [
  ["subaru", "Subaru", "Impreza WRC", "#55aaff"],
  ["evo", "Mitsubishi", "Lancer Evo VI", "#ff5a47"],
  ["audi", "Audi", "Sport quattro S1", "#ffd74a"],
  ["smooth", "Lancia", "Delta Integrale", "#ffffff"],
].map(([id, make, model, color]) => ({
  id,
  make,
  model,
  color,
  sprite: new Image(),
}));
let choice =
  lineup.find(
    (model) => model.id === (location.hash.slice(1) || preferences.car),
  ) || lineup[0];
let x,
  y,
  vx,
  vy,
  field = [],
  player,
  phase = "splash",
  elapsed = 0,
  clock = 0,
  paused = false,
  keys = {},
  particles = [],
  marks = [];
const camera = { scale: 1.16, leadX: 0, leadY: 0 };
function timeText(seconds) {
  const ticks = round(seconds * 100);
  return (
    Math.floor(ticks / 6000) +
    ":" +
    ((ticks % 6000) / 100).toFixed(2).padStart(5, "0")
  );
}
function syncCamera(dt = 0) {
  ({ x, y, vx, vy } = player);
  if (!dt) {
    camera.scale = 1.16;
    camera.leadX = camera.leadY = 0;
    return;
  }
  // Ease out with speed. Hold the wider view through braking and slides.
  const speed = hypot(vx, vy);
  const t = min(1, max(0, (speed - 45) / 290));
  const target = 1.16 - 0.39 * t * t * (3 - 2 * t);
  const response = target < camera.scale ? 0.33 : 0.95;
  camera.scale += (target - camera.scale) * -Math.expm1(-dt / response);
  // Smooth the lead independently so steering never snaps the view sideways.
  const follow = -Math.expm1(-dt / 0.16);
  camera.leadX += (vx * 0.31 - camera.leadX) * follow;
  camera.leadY += (vy * 0.31 - camera.leadY) * follow;
}

function saveSettings() {
  localStorage.setItem("tornante", JSON.stringify({ car: choice.id }));
}
let ready = false,
  rotation = -0.65 - PI,
  spinning = !matchMedia("(prefers-reduced-motion: reduce)").matches,
  dragX = null;
function select(model) {
  choice = model;
  carName.textContent = model.make + " " + model.model;
  carNumber.textContent =
    "Garage " + String(lineup.indexOf(model) + 1).padStart(2, "0") + " / 04";
  rotation = -0.65 - PI;
  saveSettings();
}
function cycle(step) {
  select(
    lineup[(lineup.indexOf(choice) + step + lineup.length) % lineup.length],
  );
}
previous.onclick = () => cycle(-1);
nextCar.onclick = () => cycle(1);
function spin(on) {
  spinning = on;
  spinCar.textContent = on ? "Pause rotation" : "Rotate car";
}
spinCar.onclick = () => spin(!spinning);
turntable.onpointerdown = (e) => {
  spin(false);
  dragX = e.clientX;
  turntable.setPointerCapture(e.pointerId);
};
turntable.onpointermove = (e) => {
  if (dragX !== null) {
    rotation += (e.clientX - dragX) * 0.012;
    dragX = e.clientX;
  }
};
turntable.onlostpointercapture = () => (dragX = null);
let lastAngle, lastModel, lastWidth;
function showCar() {
  const w = turntable.clientWidth,
    h = turntable.clientHeight;
  if (lastAngle === rotation && lastModel === choice && lastWidth === w + h)
    return;
  lastAngle = rotation;
  lastModel = choice;
  lastWidth = w + h;
  const density = min(2, devicePixelRatio);
  const width = round(w * density),
    height = round(h * density);
  if (turntable.width !== width || turntable.height !== height) {
    turntable.width = width;
    turntable.height = height;
  }
  const ctx = turntable.getContext("2d");
  ctx.resetTransform();
  ctx.clearRect(0, 0, width, height);
  // The bay narrows towards the rear wall. Anchor perspective at floor level.
  turntable.style.transformOrigin = "50% 64%";
  turntable.style.transform = `matrix3d(1,0,0,0, 0,1,0,${-0.58 / h}, 0,0,1,0, 0,0,0,1)`;
  const scale = min((width * 0.74) / 62, (height * 0.68) / 56);
  ctx.translate(width / 2, height * 0.64);
  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.save();
  // Window light falls from the left. Keep the contact shadow under the chassis.
  ctx.translate(3, -0.5);
  ctx.scale(0.62, 0.28);
  ctx.rotate(rotation + PI);
  for (let i = 0; i < 10; i++) oval(ctx, "#34291e09", 0, 0, 41 + i, 17 + i);
  ctx.restore();
  ctx.save();
  ctx.scale(0.62, 0.28);
  ctx.rotate(rotation + PI);
  for (let i = 0; i < 9; i++) oval(ctx, "#19161021", 0, 0, 36 + i, 14 + i);
  for (const x of [-26, 26])
    for (const y of [-15, 15]) oval(ctx, "#160f09b0", x, y, 7, 3.5);
  ctx.restore();
  drawCar(ctx, choice.sprite, 0, 0, rotation, 0.28, 0.176);
}
function screen(name, push = true) {
  if (push && history.state?.page !== name)
    history.pushState({ page: name }, "", "#" + name);
  splash.hidden = name !== "splash";
  showroom.hidden = name !== "garage";
  raceView.hidden = name !== "race";
  phase = name;
  paused = false;
  keys = {};
  last = 0;
  accumulator = 0;
  stage.classList.remove("arrivo");
  results.hidden = true;
  if (name === "splash") chooseRoute(coastal);
  if (name === "race") grid();
  else if (name === "garage") {
    lastModel = null;
    showCar();
  }
}
history.replaceState(
  { page: "splash" },
  "",
  location.pathname + location.search,
);
onpopstate = (e) => {
  if (ready) screen(e.state?.page || "splash", false);
};
enterGarage.onclick = () => screen("garage");
backHome.onclick = () => history.back();
mode.onclick = () => screen("race");
reset.onclick = change.onclick = () => history.back();
again.onclick = () => screen("race", false);
function grid() {
  phase = "countdown";
  field = [driver(choice, 3)];
  player = field[0];
  startRoute();
  if (!coastal)
    lineup
      .filter((m) => m !== choice)
      .forEach((m, i) => field.push(driver(m, i)));
  elapsed = -3;
  clock = 0;
  particles = [];
  marks = [];
  signal.textContent = "3";
  pause.textContent = "Pause";
  pause.disabled = false;
  syncCamera();
  hud();
  render();
}
let finishAge = 0,
  finishClock = 0;
function beginFinish() {
  phase = "runout";
  finishAge = 0;
  finishClock = clock;
  keys = {};
  pause.disabled = true;
  const place = standings(field).indexOf(player) + 1;
  signal.textContent =
    place === 1
      ? "Vittoria!"
      : "Arrivo · " + ["", "1st", "2nd", "3rd", "4th"][place];
  if (coastal) signal.textContent = timeText(player.finished);
  stage.classList.add("arrivo");
  for (const d of field) {
    d.coasting = d === player || !d.finished;
  }
}
function runout(dt) {
  finishAge += dt;
  const step = dt * (0.31 + 0.35 * min(1, finishAge / 2));
  clock += step;
  for (const d of field) {
    if (!d.coasting) continue;
    if (!d.finished) {
      drive(d, step, null, field);
      if (d.x >= 950 && d.progress >= laps * N && d.distance < 106)
        d.finished = elapsed + clock - finishClock;
    } else {
      d.a += wrapAngle(-d.a) * step * 6;
      d.vx = max(55, d.vx) * Math.exp(-step * 0.83);
      d.vy *= Math.exp(-step * 8);
      d.x += d.vx * step;
      d.y += d.vy * step;
    }
  }
  for (const p of particles) p.life -= step * 1.6;
  ({ x, y, vx, vy } = player);
  camera.scale += (1.68 - camera.scale) * -Math.expm1(-dt * 1.55);
  camera.leadX *= Math.exp(-dt * 3);
  camera.leadY *= Math.exp(-dt * 3);
  if (finishAge >= 2.8) finish();
}
function finishEffects() {
  // Paper streamers launched from both spectator pens.
  for (let i = 0; i < 115; i++) {
    const t = finishAge - (i % 19) * 0.024;
    if (t < 0) continue;
    const u =
      (i % 2 ? 480 : 0) + (i % 2 ? -1 : 1) * t * (48 + ((i * 73) % 211));
    const v = 218 - t * (215 + ((i * 53) % 205)) + t * t * 132;
    c.save();
    c.translate(u, v);
    c.rotate(i + t * 6);
    box(c, ["#f54229", "#fff3d4", "#ffbf40", "#18936b"][i % 4], 0, 0, 4, 1.8);
    c.restore();
  }
}
function finish() {
  phase = "finished";
  stage.classList.remove("arrivo");
  signal.textContent = "";
  results.hidden = false;
  pause.disabled = true;
  if (coastal) return stageResults();
  const list = standings(field),
    pos = list.indexOf(player) + 1;
  outcome.textContent =
    pos === 1
      ? "Victory!"
      : "Finished " + ["", "1st", "2nd", "3rd", "4th"][pos];
  order.replaceChildren();
  for (const [i, d] of list.entries()) {
    const row = document.createElement("div");
    if (d === player) row.className = "you";
    const status = d.finished
      ? timeText(d.finished)
      : "Lap " + min(laps, max(1, 1 + Math.floor(d.progress / N)));
    row.innerHTML =
      "<span>" +
      (i + 1) +
      " · " +
      d.model.make +
      " " +
      d.model.model +
      (d === player ? " · You" : "") +
      "</span><span>" +
      status +
      "</span>";
    order.append(row);
  }
  const best = min(
    ...player.splits.map((t, i) => t - (player.splits[i - 1] || 0)),
  );
  tip.textContent =
    "Race " + timeText(player.finished) + " · Best lap " + timeText(best);
}
pause.onclick = () => {
  if (!player || phase === "finished") return;
  paused = !paused;
  pause.textContent = paused ? "Resume" : "Pause";
  keys = {};
  signal.textContent = paused ? "Paused" : "";
};
const controls = {
  ArrowUp: "w",
  ArrowDown: "s",
  ArrowLeft: "a",
  ArrowRight: "d",
};
onkeydown = onkeyup = (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || !ready) return;
  const down = e.type === "keydown",
    k = controls[e.key] || e.key.toLowerCase();
  if (phase === "splash") return;
  if (phase === "garage") {
    if (down && ["a", "d"].includes(k)) {
      e.preventDefault();
      cycle(k === "a" ? -1 : 1);
    }
    if (down && k === "Escape") history.back();
    return;
  }
  if (phase === "finished" || phase === "runout") return;
  if (["w", "a", "s", "d", " "].includes(k)) {
    e.preventDefault();
    keys[k] = down;
  }
  if (down && !e.repeat) {
    if (k === "r" && phase === "race" && !paused) recover(player);
    if (k === "p") pause.click();
  }
};
onblur = () => {
  keys = {};
  if (!paused && ["race", "countdown"].includes(phase)) pause.click();
};
for (const b of document.querySelectorAll("[data-k]")) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    keys[b.dataset.k] = true;
  };
  b.onlostpointercapture = () => (keys[b.dataset.k] = false);
}
function traces(d) {
  const speed = hypot(d.vx, d.vy);
  if (d.finished || speed < 22 || d.distance > (coastal ? 57 : 94)) {
    d.trail = null;
    return;
  }
  const intensity = min(1, d.mix * 0.87 + d.slip * 0.65);
  if (d.trail && hypot(d.x - d.trail.x, d.y - d.trail.y) < 5) return;
  const p = { x: d.x, y: d.y, a: d.a };
  if (d.trail && intensity > 0.09) {
    const last = d.trail;
    marks.push({
      last,
      p,
      intensity,
      dirt: d.mix > 0.35,
      start: clock,
      life: 5 + 7 * d.mix,
    });
    if (speed > 55 && rand() < intensity * 0.78) {
      const side = rand() < 0.5 ? -10 : 10;
      particles.push({
        x: d.x - 22 * cos(d.a) - side * sin(d.a),
        y: d.y - 22 * sin(d.a) + side * cos(d.a),
        life: 1,
        color: d.mix > 0.15 ? "#ffda97" : "#e9e5db",
      });
    }
  }
  d.trail = p;
}
function update(dt) {
  if (phase === "runout") return runout(dt);
  elapsed += dt;
  clock += dt;
  if (phase === "countdown") {
    if (elapsed < 0) return;
    phase = "race";
    elapsed = 0;
  }
  advance(field, dt, elapsed, keys);
  for (const d of field) traces(d);
  for (const p of particles) p.life -= dt * 1.6;
  if (player.finished) beginFinish();
  syncCamera(dt);
}
function hud() {
  if (phase === "runout" || phase === "finished") {
    info.textContent =
      (coastal ? "Costa Brava · " : "Passo Verde · ") +
      timeText(player.finished);
    return;
  }
  const rank = standings(field).indexOf(player) + 1;
  const label = coastal
    ? "S" +
      min(3, player.splits.length + 1) +
      "/3 · " +
      round((100 * coastLength[player.i]) / coastLength[N - 1]) +
      "% · " +
      timeText(max(0, elapsed))
    : "P" +
      rank +
      "/4 · LAP " +
      min(laps, player.splits.length + 1) +
      "/" +
      laps +
      " · " +
      timeText(max(0, elapsed));
  const messageText =
    label +
    " · " +
    (player.distance > (coastal ? 55 : 92)
      ? "GRASS"
      : player.mix > 0.5
        ? "DIRT"
        : "ASPHALT") +
    " · " +
    round(hypot(vx, vy) * 0.59) +
    " km/h";
  if (info.textContent !== messageText) info.textContent = messageText;
  if (paused || phase === "finished") return;
  const wrong = cos(player.a - direction(player.i)) < -0.4;
  const message =
    phase === "countdown"
      ? Math.ceil(-elapsed)
      : phase === "race"
        ? elapsed < 0.8
          ? "GO!"
          : wrong
            ? "Wrong way"
            : coastal && elapsed < splitUntil
              ? splitMessage
              : ""
        : "";
  if (signal.textContent !== String(message)) signal.textContent = message;
}
function drawMarks(X, Y, halfW, halfH) {
  c.save();
  c.translate(240 - X, 135 - Y * 0.65);
  c.scale(1, 0.65);
  c.lineCap = "round";
  for (const { last, p, start, life, intensity, dirt } of marks) {
    if (abs(p.x - X) > halfW + 36 || abs(p.y - Y) > halfH + 36) continue;
    c.globalAlpha =
      (1 - (clock - start) / life) * intensity * (dirt ? 0.55 : 0.42);
    c.strokeStyle = dirt ? "#5f3019" : "#101316";
    c.lineWidth = dirt ? 3.5 : 2.7;
    c.beginPath();
    for (const s of [-10, 10]) {
      c.moveTo(
        last.x - 15 * cos(last.a) - s * sin(last.a),
        last.y - 15 * sin(last.a) + s * cos(last.a),
      );
      c.lineTo(
        p.x - 15 * cos(p.a) - s * sin(p.a),
        p.y - 15 * sin(p.a) + s * cos(p.a),
      );
    }
    c.stroke();
  }
  c.restore();
}
// Cache nearby headings, with a bounded number of canvases.
const carFrames = new Map();
function renderDriver(d, X, Y) {
  const u = 240 + d.x - X,
    v = 135 + (d.y - Y) * 0.65;
  const heading = ((round((d.a * 96) / PI) % 192) + 192) % 192;
  const key = d.model.id + heading;
  let canvas = carFrames.get(key);
  if (!canvas) {
    canvas = document.createElement("canvas");
    const ratio = 3;
    canvas.width = 68 * ratio;
    canvas.height = 64 * ratio;
    const ctx = canvas.getContext("2d");
    ctx.scale(ratio, ratio);
    ctx.save();
    ctx.translate(34, 40);
    ctx.scale(0.62, 0.403);
    ctx.rotate(d.a + PI);
    for (let j = 0; j < 6; j++) oval(ctx, "#10102130", 3, 3, 44 + j, 20 + j);
    ctx.restore();
    drawCar(ctx, d.model.sprite, 34, 40, (heading * PI) / 96);
    if (carFrames.size >= 160) carFrames.delete(carFrames.keys().next().value);
    carFrames.set(key, canvas);
  }
  c.drawImage(canvas, u - 34, v - 40, 68, 64);
  if (!player.finished && field.length > 1 && d === player) {
    c.fillStyle = "#ffdc45";
    c.beginPath();
    c.moveTo(u - 4, v - 36);
    c.lineTo(u + 4, v - 36);
    c.lineTo(u, v - 30);
    c.fill();
  }
}
function render() {
  const scale = camera.scale;
  const halfW = 240 / scale,
    halfH = 135 / (scale * 0.65);
  const X = max(
      halfW,
      min((coastal ? coastWidth : map.width) - halfW, x + camera.leadX),
    ),
    Y = max(
      halfH,
      min((coastal ? coastHeight : map.height) - halfH, y + camera.leadY),
    );
  c.imageSmoothingEnabled = true;
  c.fillStyle = "#8f9e63";
  c.fillRect(0, 0, 480, 270);
  c.save();
  c.translate(240, 135);
  c.scale(scale, scale);
  c.translate(-240, -135);
  if (coastal) drawCoast(X, Y, halfW, halfH);
  else
    for (const layer of [map, props])
      c.drawImage(
        layer,
        X - halfW,
        Y - halfH,
        2 * halfW,
        2 * halfH,
        240 - halfW,
        135 - halfH * 0.65,
        2 * halfW,
        1.3 * halfH,
      );
  drawMarks(X, Y, halfW, halfH);
  drawScenery(X, Y, halfW, halfH, false);
  for (const p of particles) {
    c.globalAlpha = p.life * 0.78;
    const r = 2 + 10 * (1 - p.life);

    const u = 240 + p.x - X,
      v = 135 + (p.y - Y) * 0.65 - r;
    const cloud = c.createRadialGradient(u, v, 0, u, v, r * 2);
    cloud.addColorStop(0, p.color);
    cloud.addColorStop(1, p.color + "00");
    oval(c, cloud, u, v, r * 2, r * 2);
  }
  c.globalAlpha = 1;
  for (const d of field
    .filter((d) => !d.finished || d.coasting || d === player)
    .sort((a, b) => a.y - b.y)) {
    if (abs(d.x - X) < halfW + 45 && abs(d.y - Y) < halfH + 60)
      renderDriver(d, X, Y);
  }
  drawScenery(X, Y, halfW, halfH, true);
  c.restore();
  if (player.finished) {
    finishEffects();
    return;
  }
  box(c, "#111720cc", 376, 6, 98, 72);
  if (coastal) return paceMap();
  c.drawImage(minimap, 376, 6, 98, 72);
  for (const d of field.slice(1))
    if (!d.finished)
      oval(c, d.model.color, 378 + d.x * 0.022, 9 + d.y * 0.022, 2.4, 2.4);
  box(c, "#ffdc45", 376 + x * 0.022, 7 + y * 0.022, 5, 5);
}
const minimap = document.createElement("canvas");
minimap.width = 294;
minimap.height = 216;
const mini = minimap.getContext("2d");
mini.scale(3, 3);
mini.translate(2, 3);
mini.scale(0.022, 0.022);
line(mini, 0, N, 86, "#fffae7");
for (const [start, end] of gravel) line(mini, start, end, 86, "#f2a04c");
let last = 0,
  accumulator = 0;
let hudTime = -100;
function frame(now) {
  const dt = last ? min(0.1, (now - last) / 1000) : 0;
  last = now;
  if (phase === "garage") {
    if (spinning) rotation += dt * 0.42;
    showCar();
  } else if (
    !paused &&
    (phase === "race" || phase === "countdown" || phase === "runout")
  ) {
    accumulator += dt;
    while (accumulator >= 0.01 && phase !== "finished") {
      update(0.01);
      accumulator -= 0.01;
    }
    particles = particles.filter((p) => p.life > 0);
    marks = marks.filter((t) => clock - t.start < t.life);
    if (now - hudTime > 70 || phase === "finished") {
      hud();
      hudTime = now;
    }
    render();
  }
  requestAnimationFrame(frame);
}
function drawCar(ctx, sprite, cx, cy, heading, depth = 0.403, rise = 0.157) {
  for (let z = 0; z < 96; z++) {
    ctx.save();
    ctx.translate(cx, cy - z * rise);
    ctx.scale(0.62, depth);
    ctx.rotate(heading + PI);
    ctx.drawImage(
      sprite,
      (z % 8) * 264,
      Math.floor(z / 8) * 126,
      264,
      126,
      -44,
      -21,
      88,
      42,
    );

    ctx.restore();
  }
}

async function loadRace() {
  terrain.src = "terrain.jpg";
  for (const model of lineup) model.sprite.src = model.id + ".png";
  await Promise.all(
    [terrain, ...lineup.map((m) => m.sprite), relief, foliage].map((img) =>
      img.decode(),
    ),
  );
  ready = true;
  select(choice);
  spin(spinning);
  enterGarage.disabled = false;
  enterGarage.textContent = "Enter garage →";

  requestAnimationFrame(frame);
}
game.width = 1200;
game.height = 675;
c.setTransform(2.5, 0, 0, 2.5, 0, 0);
if (parent !== window) {
  const menu = document.getElementById("blogMenu");
  menu.hidden = false;
  menu.onclick = () =>
    parent.postMessage({ type: "project:menu" }, location.origin);
}

circuitButton.onclick = () => chooseRoute(false);
coastButton.onclick = () => chooseRoute(true);
chooseRoute(new URLSearchParams(location.search).get("stage") === "coast");
loadRace().catch((error) => {
  console.error(error);
  enterGarage.textContent = "Reload to retry";
  enterGarage.disabled = false;
  enterGarage.onclick = () => location.reload();
});
