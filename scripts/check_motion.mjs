// Measure every stick-figure option in a round folder: node check_motion.mjs <round-folder>
import fs from "node:fs";
import path from "node:path";

const dir = process.argv[2];
if (!dir) { console.error("Usage: node check_motion.mjs <round-folder>"); process.exit(1); }
const read = f => fs.readFileSync(f, "utf8").replace(/\r/g, "");
const board = read(new URL("../assets/board.html", import.meta.url));
// Use the board's own easing, so the numbers match what the user sees.
const at = new Function(board.match(/const EASE[^\n]*/)[0] + board.match(/function mix[\s\S]*?\n}\n/)[0] + board.match(/function at\([\s\S]*?\n}\n/)[0] + "return at")();
const flow = new Function(board.match(/function flow\([\s\S]*?\n}\n/)[0] + "return flow")();
const shared = fs.existsSync(path.join(dir, "shared.js")) ? read(path.join(dir, "shared.js")) + "\n" : "";
const { loop } = JSON.parse(read(path.join(dir, "stage.json")));
const ignore = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : ignore, apply: () => ignore, set: () => true });
const N = 480, DOWN = 1e-4, LEG = 0.88 * 1.01;

function ankleGap([hx, hy], [x, y, tilt]) {
  const a = tilt * Math.PI / 180, pivot = tilt > 0 ? 0 : 0.17, px = 0.05 - pivot;
  return Math.hypot(x + pivot + px * Math.cos(a) - 0.09 * Math.sin(a) - hx, y + px * Math.sin(a) + 0.09 * Math.cos(a) - hy);
}

for (const key of ["now", "a", "b", "c"]) {
  if (!fs.existsSync(path.join(dir, key + ".js"))) continue;
  const length = JSON.parse(read(path.join(dir, key + ".json"))).duration;
  let frame;
  const S = { ctx: ignore, at, flow, near: "", far: "", accent: "", front() {}, ground: s => { frame.scroll = s || 0; }, figure: p => { frame.pose = p; return ignore; } };
  const draw = new Function(shared + read(path.join(dir, key + ".js")) + "\nreturn draw")();
  const sample = t => { frame = { scroll: 0 }; draw(S, t); return frame; };
  const frames = Array.from({ length: N }, (_, i) => sample(i * length / N));
  if (!frames[0].pose) { console.log(`${key}: S.figure was not called, so there is nothing to measure`); continue; }
  const hips = frames.map(f => f.pose.hip[1]);
  console.log(`${key}: hip height ${Math.min(...hips).toFixed(3)} to ${Math.max(...hips).toFixed(3)} m`);
  const steps = loop ? 2 * N : N - 1;
  for (const [foot, name] of [["footN", "near foot"], ["footF", "far foot"]]) {
    let slid = 0, slide = 0, landing = null, liftoff = null, stretched = 0;
    for (let j = 0; j < steps; j++) {
      const i = j % N, a = frames[i], b = frames[(i + 1) % N], from = a.pose[foot], to = b.pose[foot];
      const scroll = i + 1 < N ? b.scroll - a.scroll : frames[1].scroll - frames[0].scroll;
      if (from[1] < DOWN && to[1] < DOWN) { slid += to[0] - from[0] + scroll; slide = Math.max(slide, Math.abs(slid)); } else slid = 0;
      if (from[1] >= DOWN && to[1] < DOWN) landing = to[2];
      if (from[1] < DOWN && to[1] >= DOWN) liftoff = from[2];
      if (j < N && ankleGap(a.pose.hip, from) > LEG) stretched++;
    }
    const deg = v => v === null ? "none" : v.toFixed(0) + " deg";
    console.log(`  ${name}: slides ${(slide * 1000).toFixed(0)} mm, tilt at landing ${deg(landing)}, at lift-off ${deg(liftoff)}, too far to reach ${(stretched / N * 100).toFixed(0)}% of the time`);
  }
}
