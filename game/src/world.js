// world.js — the yard: ground, cliffs and gap, part factory, starter scene,
// demo scenes, and the world state the engine steps.
import { createBody, createRope } from './physics.js';

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const GROUND_Y = 640;

// The yard: a flat floor with a 220 px gap between two cliffs (the bridge site),
// a low shelf on the left and a launch ramp on the right.
export function buildGround() {
  return [
    { x1: 0, y1: GROUND_Y, x2: 430, y2: GROUND_Y },       // left cliff top
    { x1: 650, y1: GROUND_Y, x2: 1280, y2: GROUND_Y },   // right cliff top
    { x1: 430, y1: GROUND_Y, x2: 430, y2: 720 },         // left cliff face
    { x1: 650, y1: GROUND_Y, x2: 650, y2: 720 },         // right cliff face
    { x1: 0, y1: 720, x2: 1280, y2: 720 },               // pit floor
    { x1: 60, y1: 520, x2: 220, y2: 520 },               // left shelf
    { x1: 1060, y1: 560, x2: 1240, y2: 500 },            // launch ramp
  ];
}

export function createWorld() {
  return {
    bodies: [],
    ropes: [],
    ground: buildGround(),
    bounds: { width: WORLD_WIDTH, height: WORLD_HEIGHT },
    gravityScale: 1,
    gravityFlip: false,
    wind: 0,            // px/s^2 sideways push, eased toward a target
    windTarget: 0,
    time: 0,
    paused: false,
    spawnFlame: null,  // set by main.js: (body, dir) => particles
    onImpact: null,    // set by main.js: (body, speed) => sound + particles
    stats: { spawned: 0, impacts: 0, maxImpact: 0 },
  };
}

const MATERIALS = {
  plank:  { color: '#b07a35', mass: 1.2, friction: 0.55, restitution: 0.15 },
  block:  { color: '#8a97a8', mass: 2.2, friction: 0.6, restitution: 0.1 },
  ball:   { color: '#d84a4a', mass: 1.0, friction: 0.35, restitution: 0.55 },
  wheel:  { color: '#2e2e38', mass: 1.6, friction: 0.9, restitution: 0.2 },
  rocket: { color: '#e8e4da', mass: 1.4, friction: 0.4, restitution: 0.2 },
  weight: { color: '#3f4a5a', mass: 4.5, friction: 0.5, restitution: 0.05 },
  bomb:   { color: '#1c1c22', mass: 6.0, friction: 0.4, restitution: 0.1 },
  anchor: { color: '#6b5a3e', mass: 99, friction: 0.8, restitution: 0.1 },
};

/** Spawn one part by tool name. Returns the body (or bodies) created. */
export function spawnPart(world, tool, x, y, angle = 0) {
  const m = MATERIALS[tool] || MATERIALS.block;
  let body = null;
  if (tool === 'plank') body = createBody('box', { x, y, angle, hw: 55, hh: 7, ...m, label: 'plank' });
  else if (tool === 'block') body = createBody('box', { x, y, angle, hw: 26, hh: 26, ...m, label: 'block' });
  else if (tool === 'ball') body = createBody('circle', { x, y, radius: 20, ...m, label: 'ball' });
  else if (tool === 'wheel') body = createBody('circle', { x, y, radius: 24, ...m, motor: 5, motorPower: 14, label: 'wheel' });
  else if (tool === 'rocket') body = createBody('box', { x, y, angle, hw: 12, hh: 26, ...m, thrust: 1500, label: 'rocket' });
  else if (tool === 'weight') body = createBody('circle', { x, y, radius: 26, ...m, label: 'weight' });
  else if (tool === 'bomb') body = createBody('circle', { x, y, radius: 22, ...m, label: 'bomb' });
  else if (tool === 'anchor') { body = createBody('box', { x, y, angle, hw: 10, hh: 10, ...m, fixed: true, label: 'anchor' }); }
  if (!body) return null;
  world.bodies.push(body);
  world.stats.spawned++;
  return body;
}

/** A rope between two points; endpoints snap to the nearest body within 40 px. */
export function spawnRope(world, x1, y1, x2, y2) {
  const a = nearestBody(world, x1, y1, 60);
  const b = nearestBody(world, x2, y2, 60);
  const rope = createRope(a, b, { x: x1, y: y1 }, { x: x2, y: y2 });
  world.ropes.push(rope);
  return rope;
}

export function nearestBody(world, x, y, maxDist = 60) {
  let best = null, bestD = maxDist;
  for (const body of world.bodies) {
    if (body.fixed && body.label !== 'anchor') continue;
    const d = Math.hypot(body.x - x, body.y - y);
    if (d < bestD) { bestD = d; best = body; }
  }
  return best;
}

export function removeBody(world, body) {
  world.bodies = world.bodies.filter((b) => b !== body);
  world.ropes = world.ropes.filter((r) => r.bodyA !== body && r.bodyB !== body);
}

/** The starter scene: a small tower, a cart and a ball — something alive on load. */
export function buildStarterScene(world) {
  const plank = (x, y, a = 0) => spawnPart(world, 'plank', x, y, a);
  const block = (x, y) => spawnPart(world, 'block', x, y);
  block(180, 614); block(232, 614);
  plank(206, 580, 0);
  block(180, 548); block(232, 548);
  plank(206, 514, 0.06);
  spawnPart(world, 'ball', 206, 480);
  // a little cart: plank deck on two motor wheels
  const w1 = spawnPart(world, 'wheel', 760, 616);
  const w2 = spawnPart(world, 'wheel', 830, 616);
  const deck = spawnPart(world, 'plank', 795, 585);
  void w1; void w2; void deck;
  spawnPart(world, 'ball', 980, 600);
  spawnPart(world, 'rocket', 1150, 600, -0.4);
}

/** Demo scenes for screenshots (?demo=cover|bridge|tower|launch). Built with the
 *  same spawn functions the player uses, then the sim runs on its own. */
export function buildDemoScene(world, demo) {
  if (demo === 'bridge') {
    // plank bridge across the gap: planks chained end-to-end with ropes and
    // tied to fixed anchors at both cliffs, weight rolling across mid-span
    // pier columns in the pit hold the deck up: fixed steel piers, two
    // stacked blocks each, bottom block resting on the pit floor
    const pier = (x, y) => {
      const b = createBody('box', { x, y, hw: 26, hh: 26, mass: 99, friction: 0.6, restitution: 0.1, color: '#8a97a8', label: 'block', fixed: true });
      world.bodies.push(b);
      return b;
    };
    pier(500, 694); pier(500, 642);
    pier(580, 694); pier(580, 642);
    // one long rigid deck plank spanning the gap, resting on both piers
    const deck = createBody('box', { x: 540, y: 609, hw: 115, hh: 7, mass: 2.5, friction: 0.55, restitution: 0.15, color: '#b07a35', label: 'plank' });
    world.bodies.push(deck);
    const weight = spawnPart(world, 'weight', 540, 566);
    if (weight) weight.vx = 80;
    spawnPart(world, 'ball', 380, 600);
    spawnPart(world, 'ball', 700, 600);
  } else if (demo === 'tower') {
    // a tall wobbling tower, one plank already tipping off the top
    let y = 614;
    for (let i = 0; i < 7; i++) {
      spawnPart(world, 'block', 300 + (i % 2 ? 8 : -8), y);
      if (i % 2 === 0) spawnPart(world, 'plank', 300, y - 32, 0);
      y -= 52;
    }
    spawnPart(world, 'plank', 340, 260, 0.7);
    spawnPart(world, 'ball', 300, 210);
    spawnPart(world, 'wheel', 520, 616);
    spawnPart(world, 'plank', 560, 580, 0.2);
  } else if (demo === 'launch') {
    // rocket cart on the ramp, mid-flight rocket, balls scattering
    const w1 = spawnPart(world, 'wheel', 1080, 540);
    const w2 = spawnPart(world, 'wheel', 1150, 530);
    void w1; void w2;
    spawnPart(world, 'plank', 1115, 505, -0.25);
    const rocket = spawnPart(world, 'rocket', 1150, 470, -0.7);
    if (rocket) rocket.thrustOn = true;
    const rocket2 = spawnPart(world, 'rocket', 950, 380, -0.9);
    if (rocket2) rocket2.thrustOn = true;
    spawnPart(world, 'ball', 700, 500);
    spawnPart(world, 'ball', 760, 460);
    spawnPart(world, 'ball', 640, 560);
    spawnPart(world, 'plank', 500, 600, 0.5);
  } else {
    // cover: a busy yard — tower, cart, bridge planks, rocket, balls everywhere
    buildStarterScene(world);
    spawnPart(world, 'plank', 480, 622, 0.1);
    spawnPart(world, 'plank', 540, 618, -0.08);
    spawnPart(world, 'ball', 470, 580);
    spawnPart(world, 'ball', 560, 570);
    const rocket = spawnPart(world, 'rocket', 1000, 480, -0.6);
    if (rocket) rocket.thrustOn = true;
    spawnPart(world, 'weight', 880, 600);
    spawnPart(world, 'wheel', 180, 616);
  }
  return world;
}
