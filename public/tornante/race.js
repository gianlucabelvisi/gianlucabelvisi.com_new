// Fixed-step simulation. Progress is an unwrapped position on the centreline.
const laps = 3;
function direction(i) {
  const p = pt(i - 2),
    q = pt(i + 2);
  return atan2(q[1] - p[1], q[0] - p[0]);
}
function wrapAngle(angle) {
  return atan2(sin(angle), cos(angle));
}
function driver(model, grid) {
  const x = 915 - 69 * Math.floor(grid / 2),
    y = 2450 + (grid % 2 ? 32 : -32);
  const i = nearest(x, y)[0];
  return {
    model,
    grid,
    x,
    y,
    a: 0,
    yaw: 0,
    vx: 0,
    vy: 0,
    i,
    progress: i - N,
    finished: 0,
    splits: [],
    slip: 0,
    mix: 0,
    lane: [-34, 34, -12, 12][grid],
    pace: [0.99, 0.965, 0.935, 0.8][grid],
    trail: null,
  };
}
function locate(d) {
  // A local search prevents shortcuts between adjacent switchbacks.
  let best = Infinity,
    index = d.i;
  for (let k = -12; k <= 12; k++) {
    const i = coastal ? max(0, min(N - 1, d.i + k)) : (d.i + k + N) % N,
      [px, py] = points[i],
      dist = (px - d.x) ** 2 + (py - d.y) ** 2;
    if (dist < best) {
      best = dist;
      index = i;
    }
  }
  const delta = ((index - d.i + 1.5 * N) % N) - N / 2;
  d.progress += delta;
  d.i = index;
  d.mix = gravelAmount(index);
  d.distance = Math.sqrt(best);
}
function recover(d) {
  const [px, py] = pt(d.i);
  d.x = px;
  d.y = py;
  d.a = direction(d.i);
  d.yaw = d.vx = d.vy = 0;
  d.trail = null;
}
function drive(d, dt, controls, field) {
  const { i, mix } = d;
  const speed = hypot(d.vx, d.vy);
  const grass = d.distance > (coastal ? 55 : 92);
  const limit = 340 - 66 * mix;
  const longitudinal = d.vx * cos(d.a) + d.vy * sin(d.a);
  let throttle = 0,
    slide = false,
    grip = 10 - 5.3 * mix;
  if (controls) {
    const steer = Number(!!controls.d) - Number(!!controls.a);
    slide = !!controls[" "];
    const power = controls.w && !controls.s;
    const rolling = grass && power ? 1 : min(1, speed / 45);
    const slip = (d.vx * sin(d.a) - d.vy * cos(d.a)) / max(65, speed);
    // A loaded rear axle keeps rotating after turn-in. Opposite lock catches it.
    const counter = steer * slip < -0.08 && longitudinal > 0;
    const response = counter ? 0.075 : 0.105 + 0.095 * mix;
    const turn = 3.15 - 1.15 * min(1, speed / limit);
    const oversteer =
      longitudinal > 0 ? slip * (0.32 + mix * (power ? 1.45 : 0.65)) : 0;
    const targetYaw =
      rolling *
      (steer * (longitudinal < -5 ? -1 : 1) * (turn + (slide ? 1.05 : 0)) +
        oversteer);
    d.yaw += (targetYaw - d.yaw) * -Math.expm1(-dt / response);
    d.a += d.yaw * dt;
    // Lifting the throttle or countersteering restores lateral grip.
    grip = slide
      ? 1.65 - 0.55 * mix
      : 8.6 - 5.25 * mix + (power ? 0 : 1.4) + (counter ? 1.2 : 0);
    throttle = controls.s
      ? longitudinal > 5
        ? -445
        : -145
      : power
        ? 285 - 42 * mix
        : 0;
  } else {
    const look = 6 + round(speed / 45),
      j = i + look;
    const [px, py] = pt(j),
      angle = direction(j);
    const turn = wrapAngle(direction(i + 14) - direction(i - 4)),
      bend = abs(turn);
    // Favour the inside at the apex but keep separate lines on the straights.
    const apex = min(1, bend * 1.6);
    let lane = d.lane * (1 - 0.65 * apex) + Math.sign(turn) * apex * 30;
    for (const other of field) {
      if (other === d || other.finished) continue;
      const dx = other.x - d.x,
        dy = other.y - d.y;
      const ahead = dx * cos(d.a) + dy * sin(d.a),
        side = dy * cos(d.a) - dx * sin(d.a);
      if (ahead > 0 && ahead < 110 && abs(side) < 31)
        lane = side > 0 ? -45 : 45;
    }
    const target = atan2(
      py + lane * cos(angle) - d.y,
      px - lane * sin(angle) - d.x,
    );
    d.a += wrapAngle(target - d.a) * min(1, dt * 7);
    const desired = limit * d.pace * max(0.61, 1 - 0.32 * bend);
    throttle = max(-405, min(275, (desired - speed) * 6 + speed * 0.22));
  }
  let forward = d.vx * cos(d.a) + d.vy * sin(d.a);
  let lateral = d.vy * cos(d.a) - d.vx * sin(d.a);
  forward += dt * throttle;
  forward *= Math.exp(-dt * (slide ? 1.12 : throttle ? 0.22 : 0.52));
  forward = max(-85, forward);
  lateral *= Math.exp(-dt * grip);
  // Limit total velocity so sideways motion cannot add extra top speed.
  const cap = max(grass ? 95 : limit, speed - 440 * dt);
  const ratio = min(1, cap / max(1, hypot(forward, lateral)));
  forward *= ratio;
  lateral *= ratio;
  d.vx = forward * cos(d.a) - lateral * sin(d.a);
  d.vy = forward * sin(d.a) + lateral * cos(d.a);
  const oldX = d.x,
    oldY = d.y;
  d.x += d.vx * dt;
  d.y += d.vy * dt;
  d.slip = max(abs(lateral) / 70, slide ? 1 : 0, throttle < -200 ? 0.75 : 0);
  locate(d);
  if (d.distance > (coastal ? 45 : 70)) {
    terrainContact(d, oldX, oldY);
    locate(d);
  }
}
// Resolve contact with two small circles along each chassis.
function contact(a, b) {
  if (abs(a.x - b.x) > 62 || abs(a.y - b.y) > 62) return;
  for (const u of [-12, 12])
    for (const v of [-12, 12]) {
      const dx = b.x + v * cos(b.a) - a.x - u * cos(a.a),
        dy = b.y + v * sin(b.a) - a.y - u * sin(a.a);
      const distance = hypot(dx, dy);
      if (distance >= 26) continue;
      const nx = distance ? dx / distance : 0,
        ny = distance ? dy / distance : 1;
      const push = (26 - distance) * 0.5;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
      const impulse = max(0, (a.vx - b.vx) * nx + (a.vy - b.vy) * ny) * 0.55;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
    }
}
function standings(field) {
  return [...field].sort((a, b) =>
    a.finished || b.finished
      ? (a.finished || Infinity) - (b.finished || Infinity)
      : b.progress - a.progress,
  );
}
function advance(field, dt, time, controls) {
  for (const d of field) {
    if (d.finished) continue;
    const before = d.x;
    drive(d, dt, d === field[0] ? controls : null, field);
    if (coastal) {
      checkStage(d, time);
      continue;
    }
    if (
      before < 950 &&
      d.x >= 950 &&
      d.distance < 106 &&
      d.progress >= (d.splits.length + 1) * N
    ) {
      d.splits.push(time);
      if (d.splits.length === laps) d.finished = time;
    }
  }
  for (let i = 0; i < field.length; i++)
    for (let j = i + 1; j < field.length; j++) {
      if (!field[i].finished && !field[j].finished) contact(field[i], field[j]);
    }
}
