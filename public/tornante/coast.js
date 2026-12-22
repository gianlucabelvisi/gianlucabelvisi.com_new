// Fictional Mediterranean special stage. Straight approaches leave room
// for both the standing start and the run beyond the timing beam.
const coastAnchors = [
  [450, 1100],
  [1050, 1100],
  [1520, 910],
  [1920, 970],
  [2300, 1280],
  [2710, 1330],
  [3050, 1050],
  [3140, 550],
  [3470, 370],
  [3790, 650],
  [3730, 1010],
  [4080, 1220],
  [4860, 900],
  [5260, 970],
  [5740, 1350],
  [6250, 1160],
  [6770, 1240],
  [7220, 1010],
  [7360, 690],
  [6970, 530],
  [6890, 320],
  [7240, 210],
  [7850, 420],
  [8180, 970],
  [8560, 1310],
  [8910, 1260],
  [9260, 910],
  [9870, 1040],
  [10300, 890],
  [10780, 1070],
  [11350, 1260],
  [11740, 900],
  [11620, 470],
  [11940, 270],
  [12230, 450],
  [12280, 970],
  [12640, 1180],
  [13010, 1050],
  [13420, 1320],
  [14040, 1360],
  [14430, 1010],
  [14950, 1110],
  [15450, 870],
  [15920, 1140],
  [16340, 1050],
  [16540, 700],
  [16230, 400],
  [16450, 220],
  [17040, 360],
  [17350, 810],
  [17760, 910],
  [18020, 1310],
  [18470, 1340],
  [18880, 1010],
  [19440, 1160],
  [19970, 870],
  [20420, 1000],
  [20830, 1280],
  [21460, 1030],
  [22200, 1030],
];
const coastWidth = 23200,
  coastHeight = 2100,
  tileWidth = 960;
const coastTiles = new Map(),
  coastProps = [],
  shoreY = [];
let coastRoad,
  coastGrass,
  coastSand,
  coastLength = [],
  bestStage,
  splitMessage = "",
  splitUntil = 0;
const stageNames = ["Cala Roja", "Coll del Pi", "Port Blau"];
function buildCoast() {
  coastRoad = material(0, 0, 480);
  coastGrass = material(0, 1, 580);
  coastSand = material(1, 1, 490);
  let state = 319;
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const samples = new Map();
  for (let i = 0; i < N; i++) {
    const [x, y] = pt(i),
      [u, v] = pt(i - 1);
    coastLength.push((coastLength[i - 1] || 0) + hypot(x - u, y - v));
    const key = Math.floor(x / 100);
    if (!samples.has(key)) samples.set(key, []);
    samples.get(key).push(pt(i));
    for (let k = Math.floor(x / 10) - 15; k <= Math.ceil(x / 10) + 15; k++) {
      const dx = x - k * 10;
      if (abs(dx) < 145)
        shoreY[k] = max(shoreY[k] || 0, y + Math.sqrt(145 ** 2 - dx ** 2));
    }
  }
  for (let i = 0; i <= coastWidth / 10; i++) {
    shoreY[i] =
      (i < 45 ? 1245 : i > 2220 ? 1175 : shoreY[i]) +
      15 * sin(i * 0.27) +
      7 * sin(i * 0.87) +
      random() * 8 +
      max(0, sin(i * 0.043)) * 62;
  }
  const gap = (x, y) => {
    if (x < 450) return abs(y - 1100);
    if (x > 22200) return abs(y - 1030);
    let best = 1e6;
    for (let j = -2; j <= 2; j++)
      for (const [u, v] of samples.get(Math.floor(x / 100) + j) || [])
        best = min(best, (u - x) ** 2 + (v - y) ** 2);
    return Math.sqrt(best);
  };
  const add = (id, x, y, size, angle = 0, prop = true) =>
    coastProps.push({ id, x, y, size, angle, prop });
  for (let x = 50; x < coastWidth - 40; x += 22) {
    const edge = seaLevel(x);
    if (random() < 0.29 + 0.24 * sin(x * 0.016))
      add(
        4 + Math.floor(random() * 4),
        x,
        edge + random() * 32,
        28 + random() * 43,
      );
    if (
      random() < 0.026 &&
      abs(seaLevel(x - 39) - edge) < 52 &&
      abs(seaLevel(x + 39) - edge) < 52
    )
      add(
        16 + Math.floor(random() * 4),
        x,
        edge + 145 + random() * 240,
        52 + random() * 21,
      );
    for (let j = 0; j < 5; j++) {
      const y = random() * edge;
      if (gap(x, y) < 131 || y > edge - 78) continue;
      if (random() < 0.29)
        add(4 + Math.floor(random() * 4), x, y, 36 + random() * 44);
      else if (sin(x * 0.004) + cos(y * 0.011) > -0.45)
        add(3 + Math.floor(random() * 6), x, y, 60 + random() * 53, 0, false);
    }
  }
  // Steel barriers on exposed bends, with open pull-offs between them.
  let previous;
  for (let i = 1; i < N - 1; i++) {
    const [x, y] = pt(i),
      a = direction(i);
    const u = x - sin(a) * 75,
      v = y + cos(a) * 75;
    if (v < seaLevel(u) - 162 || gap(u, v) < 65 || sin(i * 0.028) < -0.78) {
      previous = null;
      continue;
    }
    if (!previous) previous = [u, v];
    const dx = u - previous[0],
      dy = v - previous[1],
      len = hypot(dx, dy);
    if (len >= 34) {
      add(25, u - dx / 2, v - dy / 2, len * 1.14, atan2(dy, dx));
      previous = [u, v];
    }
  }
  for (const [x, y] of [pt(0), pt(N - 1)]) {
    for (const s of [-1, 1])
      for (let n = -3; n <= 4; n++) {
        add(24, x + n * 40, y + s * 79, 45);
        for (let j = 0; j < 3; j++)
          add(
            (s > 0 ? 12 : 8) + Math.floor(random() * 4),
            x + n * 40 + j * 12 - 12,
            y + s * (96 + random() * 12),
            24,
          );
      }
  }
  coastProps.sort((a, b) => a.y - b.y);
}
function seaLevel(x) {
  return shoreY[max(0, min(shoreY.length - 1, round(x / 10)))];
}
function coastTile(index) {
  if (coastTiles.has(index)) return coastTiles.get(index);
  const tile = document.createElement("canvas");
  // Pad the right edge so fractional camera positions cannot reveal seams.
  tile.width = tileWidth + 2;
  tile.height = coastHeight;
  const g = tile.getContext("2d"),
    left = index * tileWidth,
    right = left + tile.width;
  g.translate(-left, 0);
  box(g, coastGrass, left, 0, tile.width, coastHeight);
  g.globalAlpha = 0.45;
  box(g, coastSand, left, 0, tile.width, coastHeight);
  g.globalAlpha = 1;
  for (const [offset, color] of [
    [-43, coastSand],
    [-23, "#bb9067"],
    [-10, "#755344"],
    [0, "#fff4cf"],
    [6, "#85ded2"],
    ...Array.from({ length: 32 }, (_, i) => [
      11 + i * 6,
      "rgba(0,91,137," + (0.1 - i * 0.0019) + ")",
    ]),
  ]) {
    g.beginPath();
    g.moveTo(left - 10, coastHeight);
    for (let x = left - 10; x <= right + 10; x += 10)
      g.lineTo(
        x,
        seaLevel(x) + offset + sin(x * 0.037) * max(0, offset) * 0.17,
      );
    g.lineTo(right + 10, coastHeight);
    g.fillStyle = color;
    g.fill();
  }
  let seed = index + 491;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let j = 0; j < 1700; j++) {
    const x = left + random() * tileWidth,
      y = seaLevel(x) + random() * 800;
    oval(g, "#ffffff38", x, y, random() * 12, 0.4 + random());
  }
  let start = 0,
    end = N - 1;
  while (start < N - 1 && pt(start)[0] < left - 160) start++;
  while (end > 0 && pt(end)[0] > right + 160) end--;
  // Continue the tarmac behind the starter and past the timing beam.
  g.lineCap = "round";
  function stripe(width, fill, offset = 0) {
    line(g, start, end, width, fill, offset);
    for (const [i, edge] of [
      [0, 0],
      [N - 1, coastWidth],
    ]) {
      const [x, y] = pt(i);
      if (x < left - 800 || x > right + 800) continue;
      g.beginPath();
      g.moveTo(x, y + offset);
      g.lineTo(edge, y + offset);
      g.stroke();
    }
  }
  for (const [width, fill] of [
    [137, "#8e7757"],
    [130, coastSand],
    [112, "#4c4540"],
    [109, coastRoad],
  ])
    stripe(width, fill);
  for (const side of [-1, 1]) stripe(2.4, "#fff7dd", 48 * side);
  for (const id of [0, N - 1]) {
    const [x, y] = pt(id);
    for (let j = 0; j < 14; j++)
      for (let k = 0; k < 2; k++)
        box(
          g,
          (j + k) % 2 ? "#fff4d8" : "#212029",
          x + k * 8,
          y - 56 + j * 8,
          8,
          8,
        );
  }
  for (const item of coastProps)
    if (
      item.x > left - 100 &&
      item.x < right + 100 &&
      item.y < seaLevel(item.x)
    ) {
      const w = item.size * (item.prop ? 0.25 : 0.41);
      oval(g, "#322a233b", item.x + 6, item.y, w, w * 0.52);
    }
  if (coastTiles.size >= 4) coastTiles.delete(coastTiles.keys().next().value);
  coastTiles.set(index, tile);
  return tile;
}
function drawCoast(X, Y, halfW, halfH) {
  for (
    let i = Math.floor((X - halfW) / tileWidth);
    i <= Math.floor((X + halfW) / tileWidth);
    i++
  ) {
    c.drawImage(
      coastTile(i),
      0,
      Y - halfH,
      tileWidth + 2,
      2 * halfH,
      240 + i * tileWidth - X,
      135 - halfH * 0.65,
      tileWidth + 2,
      halfH * 1.3,
    );
  }
}
function paceMap() {
  c.save();
  c.beginPath();
  c.rect(376, 6, 98, 72);
  c.clip();
  c.translate(408, 42);
  c.scale(0.063, 0.063);
  c.translate(-x, -y);
  line(c, max(0, player.i - 130), min(N - 1, player.i + 210), 53, "#fff3d4");
  oval(c, "#ffbe39", x, y, 56, 56);
  c.restore();
  const fraction = coastLength[player.i] / coastLength[N - 1];
  box(c, "#fff6", 376, 78, 98, 2);
  box(c, "#ffbf40", 376, 78, 98 * fraction, 2);
}
function chooseRoute(solo) {
  coastal = solo;
  document.title = solo ? "Tornante · Costa Brava" : "Tornante · Passo Verde";
  points = solo ? coastPoints : circuitPoints;
  N = points.length;
  circuitButton.setAttribute("aria-pressed", !solo);
  coastButton.setAttribute("aria-pressed", solo);
  routeLabel.textContent = solo ? "Costa Brava / Spain" : "Passo Verde / Italy";
  splash.classList.toggle("spain", solo);
  routeDetails.textContent = solo
    ? "Solo time trial · Point to point · Asphalt"
    : "3 laps · 4 cars · Asphalt & gravel";
  const pb = Number(localStorage.getItem("tornante.costaBrava.best"));
  if (solo && pb) routeDetails.textContent += " · Best " + timeText(pb);
  mode.textContent = solo ? "Start stage →" : "Start race →";
  again.textContent = solo ? "Retry stage" : "Race again";
  classification.textContent = solo
    ? "Costa Brava · Stage times"
    : "Passo Verde · Classification";
}
function startRoute() {
  if (coastal && !coastLength.length) buildCoast();
  if (!coastal && !scenery.length) paintStage();
  indexObstacles();
  splitUntil = 0;
  if (coastal) {
    bestStage = Number(localStorage.getItem("tornante.costaBrava.best")) || 0;
    Object.assign(player, {
      x: pt(0)[0],
      y: pt(0)[1],
      i: 0,
      progress: 0,
      a: direction(0),
      distance: 0,
    });
  }
}
function checkStage(d, time) {
  const next = d.splits.length + 1;
  if (
    next < 3 &&
    coastLength[d.i] >= (coastLength[N - 1] * next) / 3 &&
    d.distance < 58
  ) {
    d.splits.push(time);
    splitMessage = "S" + next + " · " + timeText(time);
    splitUntil = time + 2.3;
  }
  if (
    next === 3 &&
    d.i === N - 1 &&
    d.x >= pt(N - 1)[0] &&
    d.distance < 58 &&
    d.vx > 0
  ) {
    d.splits.push(time);
    d.finished = time;
  }
}
function stageResults() {
  const record = !bestStage || player.finished < bestStage;
  if (record)
    localStorage.setItem("tornante.costaBrava.best", String(player.finished));
  outcome.textContent =
    record && bestStage ? "Personal best!" : "Stage complete";
  order.replaceChildren();
  player.splits.forEach((time, i) => {
    const row = document.createElement("div");
    row.innerHTML =
      "<span>" +
      stageNames[i] +
      "</span><span>" +
      timeText(time - (player.splits[i - 1] || 0)) +
      "</span>";
    order.append(row);
  });
  const row = document.createElement("div");
  row.className = "you";
  row.innerHTML =
    "<span>Total time</span><span>" + timeText(player.finished) + "</span>";
  order.append(row);
  tip.textContent = bestStage
    ? record
      ? "Improved by " + timeText(bestStage - player.finished)
      : "Personal best · " + timeText(bestStage)
    : "First time recorded";
}
