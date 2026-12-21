"use strict";
/*
 * Frost Tower Booth — an original 60-second stacking mini-game
 * designed for an event booth: one tap, big score, instant restart.
 * Built by paulllli for the Cloud9 x JetBrains hackathon (Event Mini Game).
 */

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;

const BLOCK_H = 34;
const BASE_W = 220;
const PERFECT_TOLERANCE = 6; // px
const GAME_SECONDS = 60;

const scoreEl = document.getElementById("score");
const heightEl = document.getElementById("height");
const timeEl = document.getElementById("time");
const bestEl = document.getElementById("best");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayText = document.getElementById("overlay-text");
const startBtn = document.getElementById("start-btn");
const leaderboardEl = document.getElementById("leaderboard");

let state = "ready"; // ready | playing | over
let tower = [];      // placed blocks, bottom first: {x, w, hue}
let current = null;  // moving block: {x, w, dir, speed, hue}
let falling = [];    // trimmed pieces falling away
let score = 0;
let combo = 0;
let timeLeft = GAME_SECONDS;
let lastTick = 0;
let cameraY = 0;     // smooth vertical scroll as the tower grows
let flash = null;    // {text, until}

// localStorage can be unavailable (private mode, some booth tablets):
// never let saving a score break the game.
const storage = {
  get(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, value); } catch { /* score just won't persist */ }
  },
};

function readScores() {
  try {
    const list = JSON.parse(storage.get("frostTowerScores") || "[]");
    return Array.isArray(list) ? list.filter((e) => e && Number.isFinite(e.score)) : [];
  } catch {
    return [];
  }
}

bestEl.textContent = Number(storage.get("frostTowerBest") || 0) || 0;

function hueFor(level) {
  return 195 + (level % 8) * 7; // icy blues shifting toward violet
}

function reset() {
  tower = [{ x: (W - BASE_W) / 2, w: BASE_W, hue: hueFor(0) }];
  score = 0;
  combo = 0;
  timeLeft = GAME_SECONDS;
  falling = [];
  cameraY = 0;
  flash = null;
  spawnBlock();
  updateHud();
}

function spawnBlock() {
  const top = tower[tower.length - 1];
  const level = tower.length;
  const speed = Math.min(2.2 + level * 0.16, 6.5);
  const fromLeft = level % 2 === 1;
  current = {
    x: fromLeft ? 0 : W - top.w,
    w: top.w,
    dir: fromLeft ? 1 : -1,
    speed,
    hue: hueFor(level),
  };
}

function updateHud() {
  scoreEl.textContent = score;
  heightEl.textContent = Math.max(0, tower.length - 1);
  timeEl.textContent = Math.ceil(timeLeft);
  // Last 10 seconds: warn the player at a glance.
  timeEl.parentElement.classList.toggle("low-time", state === "playing" && timeLeft <= 10);
}

function drop() {
  if (state !== "playing" || !current) return;
  const top = tower[tower.length - 1];
  const left = Math.max(current.x, top.x);
  const right = Math.min(current.x + current.w, top.x + top.w);
  const overlap = right - left;

  if (overlap <= 0) {
    falling.push({ x: current.x, w: current.w, y: blockY(tower.length), vy: 0, hue: current.hue });
    current = null;
    updateHud();
    endGame("The block missed the tower!");
    return;
  }

  const offset = Math.abs(current.x - top.x);
  if (offset <= PERFECT_TOLERANCE) {
    // Perfect landing: keep full width, bonus points, combo grows.
    combo += 1;
    const bonus = 25 * combo;
    score += 10 + bonus;
    tower.push({ x: top.x, w: top.w, hue: current.hue });
    flash = { text: combo > 1 ? `PERFECT x${combo} +${10 + bonus}` : `PERFECT +${10 + bonus}`, until: performance.now() + 900 };
  } else {
    combo = 0;
    score += 10;
    // The overhanging part breaks off and falls.
    if (current.x < top.x) {
      falling.push({ x: current.x, w: top.x - current.x, y: blockY(tower.length), vy: 0, hue: current.hue });
    } else {
      falling.push({ x: right, w: current.x + current.w - right, y: blockY(tower.length), vy: 0, hue: current.hue });
    }
    tower.push({ x: left, w: overlap, hue: current.hue });
  }

  if (tower[tower.length - 1].w < 14) {
    current = null;
    updateHud();
    endGame("The tower got too thin!");
    return;
  }
  spawnBlock();
  updateHud();
}

function blockY(level) {
  // Screen Y of a block at the given level (0 = base), before camera offset.
  return H - 60 - (level + 1) * BLOCK_H;
}

function endGame(reason) {
  if (state === "over") return; // timer + drop in the same frame: save once
  state = "over";
  const height = tower.length - 1;
  if (score > (Number(storage.get("frostTowerBest") || 0) || 0)) {
    storage.set("frostTowerBest", String(score));
    bestEl.textContent = score;
  }
  timeEl.parentElement.classList.remove("low-time");
  saveScore(score, height);
  overlayTitle.textContent = "🏆 Game over!";
  overlayText.innerHTML =
    `${reason}<br><strong>Score: ${score}</strong> · Height: ${height} blocks<br>Tap Start to play again!`;
  startBtn.textContent = "↻ Play again";
  renderLeaderboard();
  overlay.classList.remove("hidden");
}

function saveScore(s, h) {
  if (s <= 0) return;
  const list = readScores();
  list.push({ score: s, height: h, date: new Date().toLocaleDateString() });
  list.sort((a, b) => b.score - a.score);
  storage.set("frostTowerScores", JSON.stringify(list.slice(0, 5)));
}

function renderLeaderboard() {
  const list = readScores();
  if (!list.length) { leaderboardEl.innerHTML = ""; return; }
  leaderboardEl.innerHTML =
    "<h3>Booth leaderboard (this device)</h3><ol>" +
    list.map((e) => `<li>${e.score} pts — ${e.height} blocks <small>(${e.date})</small></li>`).join("") +
    "</ol>";
}

function drawBlock(x, y, w, hue, alpha = 1) {
  const grad = ctx.createLinearGradient(x, y, x, y + BLOCK_H);
  grad.addColorStop(0, `hsla(${hue}, 85%, 82%, ${alpha})`);
  grad.addColorStop(0.5, `hsla(${hue}, 80%, 62%, ${alpha})`);
  grad.addColorStop(1, `hsla(${hue}, 75%, 45%, ${alpha})`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, BLOCK_H - 3, 6);
  else ctx.rect(x, y, w, BLOCK_H - 3); // older booth browsers
  ctx.fill();
  ctx.strokeStyle = `hsla(${hue}, 90%, 92%, ${0.85 * alpha})`;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // sparkle
  ctx.fillStyle = `hsla(0, 0%, 100%, ${0.55 * alpha})`;
  ctx.fillRect(x + 8, y + 5, Math.min(26, w * 0.25), 3);
}

function drawSnow(now) {
  ctx.fillStyle = "rgba(255,255,255,.75)";
  for (let i = 0; i < 45; i++) {
    const sx = (i * 97 + now * 0.012 * (1 + (i % 3))) % W;
    const sy = (i * 61 + now * 0.03 * (1 + (i % 4) * 0.4)) % H;
    ctx.beginPath();
    ctx.arc(sx, sy, 1 + (i % 3) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function frame(now) {
  const dt = Math.min(50, now - lastTick || 16);
  lastTick = now;

  if (state === "playing") {
    timeLeft -= dt / 1000;
    if (timeLeft <= 0) {
      timeLeft = 0;
      updateHud();
      endGame("Time is up!");
    } else {
      updateHud();
    }
    if (state === "playing" && current) {
      current.x += current.dir * current.speed * (dt / 16.7);
      if (current.x <= 0) { current.x = 0; current.dir = 1; }
      if (current.x + current.w >= W) { current.x = W - current.w; current.dir = -1; }
    }
  }

  // Camera follows the top of the tower smoothly.
  const targetCamera = Math.max(0, (tower.length - 9) * BLOCK_H);
  cameraY += (targetCamera - cameraY) * 0.08;

  ctx.clearRect(0, 0, W, H);
  drawSnow(now);

  // Ground
  ctx.fillStyle = "rgba(224,242,254,.9)";
  ctx.fillRect(0, H - 60 + cameraY, W, 4);

  tower.forEach((b, i) => drawBlock(b.x, blockY(i) + cameraY, b.w, b.hue));
  if (current && state === "playing") {
    drawBlock(current.x, blockY(tower.length) + cameraY, current.w, current.hue);
  }

  falling = falling.filter((f) => f.y < H + 60);
  falling.forEach((f) => {
    f.vy += 0.45;
    f.y += f.vy;
    drawBlock(f.x, f.y + cameraY, f.w, f.hue, 0.75);
  });

  if (flash && now < flash.until) {
    ctx.font = "bold 26px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fde68a";
    ctx.shadowColor = "rgba(0,0,0,.5)";
    ctx.shadowBlur = 6;
    ctx.fillText(flash.text, W / 2, 70);
    ctx.shadowBlur = 0;
  }

  requestAnimationFrame(frame);
}

function start() {
  reset();
  state = "playing";
  overlay.classList.add("hidden");
}

startBtn.addEventListener("click", (e) => { e.stopPropagation(); start(); });
// Booth-friendly: tapping anywhere on the start/game-over card restarts.
overlay.addEventListener("pointerdown", (e) => {
  if (state !== "playing" && e.target !== startBtn) start();
});
canvas.addEventListener("pointerdown", drop);
document.addEventListener("keydown", (e) => {
  if (e.repeat) return; // holding Space must not drop several blocks
  if (e.code === "Space" || e.code === "Enter") {
    e.preventDefault();
    if (state === "playing") drop();
    else start();
  }
});

reset();
renderLeaderboard();
requestAnimationFrame(frame);
