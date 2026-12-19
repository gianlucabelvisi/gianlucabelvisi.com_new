// Run from the blog root with Playwright and three@0.170.0. All requests stay local.
import { chromium } from "playwright-core";
import { createRequire } from "node:module";
import path from "node:path";
const require = createRequire(import.meta.url);
const three = path.resolve(path.dirname(require.resolve("three")), "..");
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const errors = [];
try {
  const phone = process.argv.includes("--phone");
  const p = await b.newPage({
    viewport: phone ? { width: 390, height: 760 } : { width: 840, height: 500 },
    hasTouch: phone,
    isMobile: phone,
  });
  p.setDefaultTimeout(120000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (/Shader Error|VALIDATE_STATUS|GL_INVALID/.test(m.text()))
      errors.push(m.text());
  });
  await p.route("**/*", (r) => {
    const u = new URL(r.request().url()),
      pathname = u.pathname;
    if (
      u.host === "cdn.jsdelivr.net" &&
      pathname.startsWith("/npm/three@0.170.0/")
    )
      return r.fulfill({
        path: path.join(three, pathname.split("0.170.0/")[1]),
        headers: { "Access-Control-Allow-Origin": "*" },
      });
    if (u.hostname === "localhost" && pathname.startsWith("/pantelleria-3d/"))
      return r.fulfill({ path: "public" + pathname });
    return r.abort();
  });
  await p.goto("http://localhost/pantelleria-3d/index.html?nowelcome");
  await p.waitForFunction(() => window.__ready);
  const result = await p.evaluate(() => {
    const P = __pan,
      { stepCar, resetRide } = __dbg,
      V = P.VEH;
    P.setView({ x: -2115, y: 3436, dist: 110, heading: 80, tilt: 55 });
    P.setMode("car");
    const rows = [];
    for (const type of ["panda", "rally", "vespa", "kart"]) {
      P.makeCar(type, true);
      const c = V.car;
      function start(speed) {
        resetRide(c);
        const h = Math.atan2(407, 1688);
        Object.assign(c, {
          x: -2115,
          y: 3436,
          h,
          phi: h,
          steer: 0,
          v: speed,
          gas: 0,
          brk: 0,
          air: false,
          z: undefined,
          vz: 0,
          drift: 0,
          tumble: null,
        });
        V.keys.clear();
      }
      for (const surface of ["asphalt", "dirt"]) {
        V.forceSurf = surface;
        start(0);
        V.keys.add("w");
        for (let i = 0; i < 150; i++) stepCar(c, 0.02);
        const speed = c.v * 3.6;
        start(12);
        V.keys.add("s");
        let distance = 0;
        for (let i = 0; i < 300 && c.v > 0.4; i++) {
          stepCar(c, 0.02);
          distance += c.v * 0.02;
        }
        start(12);
        V.keys.add("a");
        const h0 = c.h;
        for (let i = 0; i < 40; i++) stepCar(c, 0.02);
        const yaw = c.h - h0;
        if (
          ![speed, distance, yaw, c.bp, c.bz, c.br, c.slip].every(
            Number.isFinite,
          ) ||
          c.hit
        )
          throw Error(type + " " + surface + " invalid");
        rows.push({ type, surface, speed, distance, yaw, slip: c.slip });
      }
    }
    V.forceSurf = null;
    V.keys.clear();
    P.setMode("map");
    __dbg.placesInit();
    const drive = (name) =>
      P.goPlace(
        __dbg.PLACES.list.find((p) => p.name === "Campobello · " + name),
      );
    drive("Asphalt");
    stepCar(V.car, 0.02);
    if (V.car.surface !== "asphalt") throw Error("asphalt shortcut");
    for (let i = 0; i < 164; i++) {
      V.car.v = 8;
      stepCar(V.car, 0.02);
      if (
        V.car.hit ||
        V.car.surface !== "asphalt" ||
        V.car.contacts.some((t) => t.bump !== 0)
      )
        throw Error("asphalt run " + i);
    }
    P.setMode("map");
    P.startPlacing();
    P.PLACE.pt = { x: -1574.25, y: 4771.25 };
    const marked = __dbg.carSpawnPoint();
    P.setMode("car");
    if (Math.hypot(V.car.x - marked.px, V.car.y - marked.py) > 0.1)
      throw Error("marker ignored");
    P.setMode("map");
    drive("Dirt track");
    stepCar(V.car, 0.02);
    if (V.car.surface !== "dirt") throw Error("dirt shortcut");
    const { x, y, h } = V.car;
    const best = { x, y, h };
    const bumps = [];
    for (const type of ["panda", "rally", "vespa", "kart"]) {
      P.makeCar(type, true);
      const c = V.car;
      resetRide(c);
      Object.assign(c, { ...best, v: 8, phi: best.h, z: undefined });
      let high = 0,
        low = 1,
        swing = 0,
        pitch = 0,
        peak = 0;
      for (let i = 0; i < 164; i++) {
        c.v = 8;
        stepCar(c, 0.02);
        if (c.hit || c.surface !== "dirt")
          throw Error("track collision " + type + " at " + i);
        for (const tyre of c.contacts) {
          high = Math.max(high, tyre.bump);
          low = Math.min(low, tyre.bump);
        }
        swing = Math.max(swing, Math.abs(c.br));
        pitch = Math.max(pitch, Math.abs(c.bp));
        peak = Math.max(peak, c.rough);
      }
      if (!(high - low > 0.03 && pitch > 0.001 && peak > 0.05))
        throw Error("missing suspension " + type);
      bumps.push({ type, high, low, swing, pitch, peak });
    }
    P.updateFx(8);
    P.setMode("map");
    P.makeCar("rally", true);
    drive("Dirt track");
    P.STYLE.date = "2026-06-15";
    P.updateSun(15);
    V.snap = true;
    return { rows, best, bumps };
  });
  console.table(result.rows);
  console.table(result.bumps);
  console.log(result.best);
  for (let i = 0; i < result.rows.length; i += 2) {
    const a = result.rows[i],
      d = result.rows[i + 1];
    if (!(
      a.speed > d.speed &&
      a.distance < d.distance &&
      a.yaw > d.yaw &&
      Math.abs(d.slip) > Math.abs(a.slip)
    ))
      throw Error(a.type + " loose handling");
  }
  await p.waitForTimeout(12500);
  await p.screenshot({ path: phone ? "/tmp/dirt-phone.jpg" : "/tmp/dirt.jpg" });
  await p.evaluate(() => {
    __pan.setMode("map");
    __pan.goPlace(
      __dbg.PLACES.list.find((p) => p.name === "Campobello · Asphalt"),
    );
  });
  await p.waitForTimeout(10000);
  await p.screenshot({
    path: phone ? "/tmp/asphalt-phone.jpg" : "/tmp/asphalt.jpg",
  });
  if (phone) {
    const button = await p.locator("#tGas").boundingBox();
    if (!button) throw Error("phone throttle missing");
    const session = await p.context().newCDPSession(p);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [
        { x: button.x + button.width / 2, y: button.y + button.height / 2 },
      ],
    });
    await p.waitForFunction(() => __pan.VEH.car.v > 0.2);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await p.waitForFunction(() => !__pan.VEH.keys.has("w"));
  }
  if (errors.length) throw Error(errors.join("\n"));
} finally {
  await b.close();
}
