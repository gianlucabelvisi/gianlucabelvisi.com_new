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
  await p.evaluate(() => {
    __pan.setDebug(1);
    const report = __pan.reportAt(-1468, 4709);
    console.log(report);
    if (!report.includes("crossfall") || report.includes("NaN"))
      throw Error(report);
    __pan.setDebug(0);
  });
  await p.evaluate(() => {
    const P = __pan;
    P.STYLE.date = "2026-06-15";
    P.updateSun(15);
  });
  if (!phone) {
    await p.evaluate(() => {
      __pan.STYLE.labels = false;
      __pan.setView({ x: -1468, y: 4689, heading: 260, dist: 40, tilt: 70 });
    });
    await p.waitForTimeout(11000);
    await p.screenshot({ path: "/tmp/detail.jpg" });
  }
  await p.locator("#qMenu").click();
  await p.locator("#visitCasa").click();
  await p.waitForFunction(
    () => !document.getElementById("casaDoor").hidden,
    null,
    { timeout: 90000 },
  );
  await p.waitForTimeout(6000);
  await p.screenshot({
    path: phone ? "/tmp/veranda-phone.jpg" : "/tmp/veranda.jpg",
  });
  console.log(
    await p.evaluate(() => {
      const { stepWalk, CASA, HOME } = __dbg,
        { WALK: w, VEH: v } = __pan;
      const move = (key, n) => {
        v.keys.add(key);
        for (let i = 0; i < n; i++) stepWalk(0.02);
        v.keys.clear();
      };
      const t = () =>
        (w.x - HOME.c[0]) * HOME.n[0] + (w.y - HOME.c[1]) * HOME.n[1];
      move("w", 45);
      const closed = t();
      document.querySelector("#casaDoor").click();
      move("w", 32);
      const entered = t();
      if (closed < 3.19 || entered >= 2 || !CASA.open)
        throw Error("door collision " + [closed, entered]);
      w.pitch = -0.27;
      w.yaw -= 0.21;
      return {
        closed,
        entered,
        triangles: CASA.mesh.geometry.attributes.position.count / 3,
      };
    }),
  );
  await p.waitForFunction(() => document.body.classList.contains("inStudio"));
  await p.screenshot({
    path: phone ? "/tmp/studio-phone.jpg" : "/tmp/studio.jpg",
  });
  console.log(
    await p.evaluate(() => {
      const { stepWalk, HOME } = __dbg,
        { WALK: w, VEH: v } = __pan;
      w.yaw += 0.21;
      v.keys.add("s");
      for (let i = 0; i < 53; i++) stepWalk(0.02);
      v.keys.clear();
      if (w.x < HOME.c[0] + 4) throw Error("exit blocked");
      __pan.setMode("map");
      __pan.setView({ x: -4045, y: 5235, dist: 90, heading: 40, tilt: 60 });
      __pan.setMode("car");
      const { x, y } = v.car;
      document.getElementById("hudExitCar").click();
      if (v.mode !== "walk" || v.car.riderMesh?.visible)
        throw Error("exit car");
      return { x, y, d: Math.hypot(w.x - x, w.y - y) };
    }),
  );
  await p.waitForFunction(
    () => document.querySelector("#casaDoor").textContent === "Get in",
    null,
    { timeout: 90000 },
  );
  await p.evaluate(() => {
    const c = __pan.VEH.car,
      { x, y } = c;
    document.querySelector("#casaDoor").click();
    if (__pan.VEH.mode !== "car" || x !== c.x || y !== c.y)
      throw Error("parking");
  });
  if (errors.length) throw Error(errors.join("\n"));
} finally {
  await b.close();
}
