// main.js — Tumbleworks entry point: wires the world, engine, renderer,
// toolbar, input, audio, particles and challenges together, runs the fixed
// timestep loop, and stages the demo/attract scenes for screenshots.
import { createWorld, buildStarterScene, buildDemoScene, spawnPart } from './world.js';
import { stepWorld } from './physics.js';
import { drawWorld } from './renderer.js';
import { createParticleSystem, spawnBurst, spawnFlame, spawnDust, stepParticles } from './particles.js';
import { createAudio } from './audio.js';
import { buildToolbar, TOOLS } from './toolbar.js';
import { createInput, toolForKey } from './input.js';
import { CHALLENGES, createChallengeState, startChallengeTest, updateChallengeTest, cancelChallengeTest } from './challenges.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const demo = params.get('demo') || params.get('shot') || null;
const seedParam = Number(params.get('seed') || 1);

const world = createWorld();
const particles = createParticleSystem();
const audio = createAudio();
const challenges = createChallengeState();
let selectedBody = null;
let tool = 'select';
let frameCount = 0;
let lastFpsTime = performance.now();
let fps = 60;

// deterministic-ish demo scatter: seed the random source used by particles
let seed = seedParam * 2654435761 >>> 0;
function seededRandom() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
if (demo) Math.random = seededRandom;

// ---- world hooks: flame + impact feedback ----
world.spawnFlame = (body, dir) => {
  spawnFlame(particles, body.x - dir.x * 34, body.y - dir.y * 34, dir.x, dir.y);
};
world.onImpact = (body, speed) => {
  audio.impact(speed);
  spawnDust(particles, body.x, body.y + (body.kind === 'circle' ? body.radius : body.hh));
};

// ---- demo / attract mode ----
if (demo) {
  buildDemoScene(world, demo);
  // let the scene settle/collapse a little before the screenshot lands
  world.paused = false;
} else {
  buildStarterScene(world);
}

// ---- toolbar ----
const toolbar = buildToolbar(document.getElementById('toolbar'), (id) => selectTool(id));
function selectTool(id) {
  tool = id;
  input.setTool(id);
  toolbar.setActive(id);
  showToast(`${toolName(id)} — ${toolHint(id)}`);
}
function toolName(id) { return (TOOLS.find((t) => t.id === id) || {}).name || id; }
function toolHint(id) { return (TOOLS.find((t) => t.id === id) || {}).hint || ''; }
toolbar.setActive('select');

// ---- input ----
const input = createInput(canvas, world, {
  audio,
  onPlace(body) { audio.place(); updateStats(); if (body) showToast(`${body.label} placed`); },
  onDelete() { audio.delete(); updateStats(); },
  onSelectBody(body) { selectedBody = body; if (body) audio.select(); },
  selectedBody: () => selectedBody,
  onTogglePause() { togglePause(); },
  onToggleGravity() { toggleGravity(); },
  onWindGust() { windGust(); },
  onFireRockets() { fireRockets(); },
});
window.addEventListener('keydown', (event) => {
  const id = toolForKey(event.key);
  if (id) selectTool(id);
});

// ---- sim controls ----
const btnPlay = document.getElementById('btnPlay');
btnPlay.addEventListener('click', togglePause);
document.getElementById('btnClear').addEventListener('click', () => {
  cancelChallengeTest(world, challenges);
  world.bodies = []; world.ropes = []; selectedBody = null;
  updateStats(); showToast('Yard cleared');
});
document.getElementById('btnReset').addEventListener('click', () => {
  cancelChallengeTest(world, challenges);
  world.bodies = []; world.ropes = []; selectedBody = null;
  buildStarterScene(world);
  updateStats(); showToast('Starter scene restored');
});

function togglePause() {
  world.paused = !world.paused;
  btnPlay.textContent = world.paused ? '▶ Play' : '⏸ Pause';
}
function toggleGravity() {
  world.gravityFlip = !world.gravityFlip;
  document.getElementById('statusGravity').textContent = world.gravityFlip ? 'Gravity 9.8 ↑ (flipped!)' : 'Gravity 9.8 ↓';
  showToast(world.gravityFlip ? 'Gravity flipped — everything falls UP!' : 'Gravity back to normal');
}
function windGust() {
  world.windTarget = world.windTarget === 0 ? 500 : 0;
  document.getElementById('statusWind').textContent = world.windTarget ? 'Wind → strong gust' : 'Wind calm';
  showToast(world.windTarget ? 'Wind gust! Hold onto your tower.' : 'Wind died down');
}
function fireRockets() {
  let fired = 0;
  for (const b of world.bodies) {
    if (b.label === 'rocket') { b.thrustOn = !b.thrustOn; fired++; }
  }
  if (fired) { audio.rocket(); showToast(fired + (fired === 1 ? ' rocket firing!' : ' rockets firing!')); }
  else showToast('No rockets on the yard — place one first (key 7)');
}

// ---- challenges panel ----
const challengeList = document.getElementById('challengeList');
const challengeCards = new Map();
for (const ch of CHALLENGES) {
  const card = document.createElement('div');
  card.className = 'challenge';
  card.innerHTML = `<h3>${ch.name}</h3><p>${ch.text}</p><button>${ch.testLabel}</button><div class="result"></div>`;
  card.querySelector('button').addEventListener('click', () => {
    startChallengeTest(world, challenges, ch.id, (t, x, y) => spawnPart(world, t, x, y));
    showToast(`Testing: ${ch.name} — watch the yard!`);
    announce(`${ch.name} test started`);
  });
  challengeList.appendChild(card);
  challengeCards.set(ch.id, card);
}

// ---- status / toast / banner ----
const toastEl = document.getElementById('toast');
let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.style.opacity = '1';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; }, 2200);
}
const bannerEl = document.getElementById('banner');
function showBanner(msg) {
  bannerEl.textContent = msg;
  bannerEl.style.opacity = '1';
  setTimeout(() => { bannerEl.style.opacity = '0'; }, 2600);
}
function announce(msg) {
  document.getElementById('srStatus').textContent = msg;
}

function updateStats() {
  const parts = world.bodies.length;
  document.getElementById('statusParts').textContent = `${parts} parts · ${world.ropes.length} ropes`;
  const rows = [
    `Parts on the yard: ${parts}`,
    `Ropes: ${world.ropes.length}`,
    `Spawned this session: ${world.stats.spawned}`,
    `Hardest impact: ${Math.round(world.stats.maxImpact)} px/s`,
  ];
  document.getElementById('statsList').innerHTML = rows.map((r) => `<li>${r}</li>`).join('');
}

// ---- fixed-timestep loop ----
const STEP = 1 / 120;
let accumulator = 0;
let lastTime = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  frameCount++;
  if (now - lastFpsTime > 500) {
    fps = Math.round(frameCount * 1000 / (now - lastFpsTime));
    frameCount = 0; lastFpsTime = now;
    document.getElementById('statusFps').textContent = `${fps} fps`;
  }
  // ease wind toward its target
  world.wind += (world.windTarget - world.wind) * Math.min(1, dt * 2);
  if (!world.paused) {
    accumulator += dt;
    let steps = 0;
    while (accumulator >= STEP && steps < 10) {
      stepWorld(world, STEP);
      world.time += STEP;
      accumulator -= STEP;
      steps++;
    }
    // impact feedback once per frame, from the step's peak speeds
    for (const b of world.bodies) {
      if (b.impact > 240) {
        world.stats.impacts++;
        world.stats.maxImpact = Math.max(world.stats.maxImpact, b.impact);
        world.onImpact?.(b, b.impact);
        if (b.impact > 500) spawnBurst(particles, b.x, b.y, 8, '#d8c49a', 200, 3);
        b.impact = 0;
      }
    }
    stepParticles(particles, dt);
    const result = updateChallengeTest(world, challenges);
    if (result) {
      const card = challengeCards.get(result.challengeId);
      if (card) {
        card.querySelector('.result').textContent = result.text;
        card.classList.toggle('done', result.passed);
      }
      document.getElementById('scoreBoard').innerHTML =
        `<b>${result.passed ? '✅ PASSED' : '❌ Not yet'}</b> — ${result.text}`;
      if (result.passed) { audio.success(); showBanner('🏆 CHALLENGE PASSED!'); }
      else { audio.fail(); showBanner('💥 It broke — rebuild it!'); }
      announce(result.text);
    }
  }
  drawWorld(ctx, world, {
    width: canvas.width, height: canvas.height,
    ghost: input.ghost(), dragLine: input.dragLine(), selected: selectedBody,
  }, particles.list);
  if (frameCount === 1) updateStats();
}

updateStats();
showToast(demo ? `Demo scene: ${demo} — the yard runs itself` : 'Welcome to Tumbleworks! Pick a tool and build.');
// debug handle for the screenshot runner: live world state, no secrets
window.__tumbleworks = { world, challenges, particles };
requestAnimationFrame(frame);
