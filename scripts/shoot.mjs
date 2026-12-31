// One picture of web pages at exact times: a column per page, a row per time. Prints page errors.
// node shoot.mjs OUT.png TIMES KEY PAGE... for example: node shoot.mjs hit.png 0.02,0.1,0.3 Space now.html a.html b.html
// Times are seconds after the key press. KEY is a KeyboardEvent code, or - for no key.
// board.html runs on the real clock with a real key press, so its times are not exact.
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const [out, times, key, ...pages] = process.argv.slice(2);
if (!pages.length) { console.error("Use: node shoot.mjs OUT.png TIMES KEY PAGE..."); process.exit(1); }
const here = path.dirname(fileURLToPath(import.meta.url)), profile = fs.mkdtempSync(path.join(os.tmpdir(), "shoot-"));
const [exe, ...flags] = JSON.parse(execFileSync(process.platform === "win32" ? "python" : "python3", ["-B", "-c",
  "import sys, json; sys.path.insert(0, sys.argv[1]); import build_board as b; e = b.find_browser(); print(json.dumps(b.browser_args(e, sys.argv[2]) if e else ['']))", here, profile], { encoding: "utf8" }));
if (!exe) { console.error("Needs Chrome, Edge, Brave or Chromium."); process.exit(1); }
const browser = spawn(exe, [...flags, "--headless", "--hide-scrollbars", "--allow-file-access-from-files", "--remote-debugging-port=0", "about:blank"]);
const address = await new Promise(r => { let text = ""; browser.stderr.on("data", d => { const m = /ws:\/\/\S+/.exec(text += d); if (m) r(m[0]); }); });

const ws = new WebSocket(address), waiting = {};
await new Promise(r => ws.onopen = r);
let id = 0, errors = 0;
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id) waiting[m.id](m.result || {});
  else if (m.method === "Runtime.exceptionThrown") { errors++; console.log("PAGE ERROR", (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 400)); }
};
const send = (method, params = {}, sessionId) => new Promise(r => { waiting[++id] = r; ws.send(JSON.stringify({ id, method, params, sessionId })); });

// The page's clock moves only when told to, 60 frames a second, so every page is caught at the same moment.
const CLOCK = `(() => {
  let now = 0, n = 0, frames = [], timers = [], seed = 7;
  Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  performance.now = () => now; const day = Date.now(); Date.now = () => day + now;
  requestAnimationFrame = f => (frames.push([++n, f]), n); cancelAnimationFrame = i => { frames = frames.filter(x => x[0] !== i); };
  setTimeout = (f, ms = 0, ...a) => (timers.push([++n, now + ms, () => f(...a)]), n);
  setInterval = (f, ms = 0, ...a) => { const i = ++n, again = t => timers.push([i, t, () => { again(t + Math.max(1, ms)); f(...a); }]); again(now + ms); return i; };
  clearTimeout = clearInterval = i => { timers = timers.filter(x => x[0] !== i); };
  window.__step = ms => { now += ms; const due = timers.filter(x => x[1] <= now); timers = timers.filter(x => x[1] > now); due.forEach(x => x[2]());
    const run = frames; frames = []; run.forEach(x => x[1](now)); };
})()`;
const open = async (url, clock) => {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const tab = (method, params) => send(method, params, sessionId);
  await tab("Page.enable"); await tab("Runtime.enable");
  if (clock) await tab("Page.addScriptToEvaluateOnNewDocument", { source: CLOCK });
  await tab("Page.navigate", { url });
  await new Promise(r => setTimeout(r, 600));
  return tab;
};
const picture = async (tab, w, h) => {
  await tab("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  return (await tab("Page.captureScreenshot")).data;
};
const address_of = p => /^https?:/.test(p) ? p : pathToFileURL(path.resolve(p.split("?")[0])).href + (p.includes("?") ? "?" + p.split("?")[1] : "");

const KEYS = { Space: [" ", 32], Enter: ["Enter", 13], ArrowLeft: ["ArrowLeft", 37], ArrowUp: ["ArrowUp", 38], ArrowRight: ["ArrowRight", 39], ArrowDown: ["ArrowDown", 40] };
const live = async page => {
  const tab = await open(address_of(page), false), shots = [], [name, number] = KEYS[key] || [key.replace(/^Key|^Digit/, "").toLowerCase(), key.charCodeAt(key.length - 1)];
  await picture(tab, 1200, 560);
  await new Promise(r => setTimeout(r, 600));
  const start = Date.now();
  if (key !== "-") for (const type of ["keyDown", "keyUp"]) await tab("Input.dispatchKeyEvent", { type, key: name, code: key, windowsVirtualKeyCode: number });
  for (const t of times.split(",").map(Number)) {
    await new Promise(r => setTimeout(r, Math.max(0, start + t * 1000 - Date.now())));
    shots.push([t, await picture(tab, 1200, 560)]);
  }
  return { page, shots };
};
const columns = await Promise.all(pages.map(async page => {
  if (/board\.html$/.test(page)) return live(page);
  const tab = await open(address_of(page), true), step = n => tab("Runtime.evaluate", { expression: `for (let i = 0; i < ${n}; i++) __step(1000 / 60)` });
  await step(10);
  if (key !== "-") await tab("Runtime.evaluate", { expression: `for (const t of ["keydown", "keyup"]) (document.body || document).dispatchEvent(new KeyboardEvent(t, { code: "${key}", key: "${key}" === "Space" ? " " : "${key}", bubbles: true }))` });
  const shots = []; let frame = 0;
  for (const t of times.split(",").map(Number)) { const to = Math.round(t * 60); await step(to - frame); frame = to; shots.push([t, await picture(tab, 800, 600)]); }
  return { page, shots };
}));
const cell = Math.min(pages.length > 1 ? 480 : 1200, Math.floor(1900 / pages.length)), rows = columns[0].shots.length, high = Math.round(cell * Math.max(...pages.map(p => /board\.html$/.test(p) ? 560 / 1200 : 0.75))) + 20;
const html = `<body style="margin:0;background:#16181d;color:#ffb454;font:13px system-ui;display:grid;grid-template-columns:repeat(${pages.length},${cell}px)">`
  + columns[0].shots.map((_, r) => columns.map(c => `<div style="height:${high}px;overflow:hidden">${c.page} ${c.shots[r][0]} s<br><img width="${cell}" src="data:image/png;base64,${c.shots[r][1]}"></div>`).join("")).join("");
const sheet = path.join(profile, "sheet.html");
fs.writeFileSync(sheet, html);
fs.writeFileSync(out, Buffer.from(await picture(await open(pathToFileURL(sheet).href), cell * pages.length, high * rows), "base64"));
console.log(`${out} (${errors} page errors)`);
await send("Browser.close");
browser.on("exit", () => { try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch {} process.exit(); });
