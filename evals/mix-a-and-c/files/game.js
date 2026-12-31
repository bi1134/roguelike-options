// Slime Smack: press SPACE to hit the slime.
const cv = document.getElementById("c"), ctx = cv.getContext("2d");
const hero = { x: 300, y: 330, swing: 0 };
const slime = { x: 440, y: 330, hp: 10, flash: 0 };
let sparks = [], shake = 0, last = performance.now();
let freeze = 0;
addEventListener("keydown", e => { if (e.code === "Space" && hero.swing <= 0) { hero.swing = 0.25; setTimeout(hit, 90); } });

// TEMP: 3 hit options for the user to choose from. Press 1/2/3 to switch.
let variant = "a";
addEventListener("keydown", e => { const v = { Digit1: "a", Digit2: "b", Digit3: "c" }[e.code]; if (v) variant = v; });

function hit() {
  slime.hp--; slime.flash = 0.08;
  if (variant === "a") hitA();
  if (variant === "b") hitB();
  if (variant === "c") hitC();
}

// A "Bone Crunch": the world freezes on contact
function hitA() {
  freeze = 0.09; shake = 4;
  burst(14, 80, 240, 9);
}

// B "Launch": the slime flies back
function hitB() {
  slime.vx = 420; shake = 6;
  burst(14, 80, 240, 9);
}

// C "Firework": a wide directional cone of long sparks
function hitC() {
  shake = 10;
  for (let i = 0; i < 36; i++) {
    const a = -0.7 + Math.random() * 1.4, v = 250 + Math.random() * 350;
    sparks.push({ x: slime.x, y: slime.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.45, size: 10, color: i % 3 ? "#ffd75e" : "#ff7a3c" });
  }
}

function burst(n, lo, hi, size) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, v = lo + Math.random() * (hi - lo);
    sparks.push({ x: slime.x, y: slime.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.3, size });
  }
}

function update(dt) {
  if (freeze > 0) { freeze -= dt; return; }
  slime.x += (slime.vx || 0) * dt; slime.vx = (slime.vx || 0) * 0.9;
  slime.x += (440 - slime.x) * Math.min(1, dt * 3);
  hero.swing = Math.max(0, hero.swing - dt);
  slime.flash = Math.max(0, slime.flash - dt);
  shake = Math.max(0, shake - dt * 40);
  for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; }
  sparks = sparks.filter(s => s.life > 0);
}

function draw() {
  ctx.setTransform(1, 0, 0, 1, (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  ctx.fillStyle = "#1b2030"; ctx.fillRect(-20, -20, 840, 490);
  ctx.fillStyle = "#2e3650"; ctx.fillRect(-20, 360, 840, 110);
  ctx.fillStyle = "#e8d5b0"; ctx.fillRect(hero.x - 15, hero.y - 50, 30, 80);
  ctx.save(); ctx.translate(hero.x + 15, hero.y - 15); ctx.rotate(hero.swing > 0 ? 1.4 - hero.swing * 8 : -0.6);
  ctx.fillStyle = "#cfd8e6"; ctx.fillRect(0, -4, 90, 8); ctx.restore();
  ctx.fillStyle = slime.flash > 0 ? "#ffffff" : "#5fd36a";
  ctx.beginPath(); ctx.ellipse(slime.x, slime.y + 8, 40, 26, 0, 0, 7); ctx.fill();
  for (const s of sparks) { ctx.fillStyle = s.color || "#ffd75e"; ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size); }
}

function loop(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; update(dt); draw(); requestAnimationFrame(loop); }
requestAnimationFrame(loop);
