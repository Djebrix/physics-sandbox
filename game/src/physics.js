// physics.js — Tumbleworks' own rigid-body engine. Circles and oriented boxes,
// fixed-timestep integration, impulse collisions (circle-circle, circle-box,
// box-box via SAT), distance (rope) constraints and motor wheels. No library.
export const GRAVITY = 980; // px / s^2, world scale ~100 px per metre

export function makeVec(x = 0, y = 0) { return { x, y }; }
export function vecAdd(a, b) { return { x: a.x + b.x, y: a.y + b.y }; }
export function vecSub(a, b) { return { x: a.x - b.x, y: a.y - b.y }; }
export function vecScale(a, s) { return { x: a.x * s, y: a.y * s }; }
export function vecDot(a, b) { return a.x * b.x + a.y * b.y; }
export function vecLength(a) { return Math.hypot(a.x, a.y); }
export function vecRotate(a, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { x: a.x * c - a.y * s, y: a.x * s + a.y * c };
}
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

let nextBodyId = 1;

/** Create a dynamic rigid body. kind: 'circle' | 'box'. */
export function createBody(kind, opts) {
  const body = {
    id: nextBodyId++,
    kind,
    x: opts.x, y: opts.y,
    angle: opts.angle || 0,
    vx: 0, vy: 0, angularVelocity: 0,
    mass: opts.mass || 1,
    restitution: opts.restitution ?? 0.25,
    friction: opts.friction ?? 0.45,
    material: opts.material || 'wood',
    label: opts.label || kind,
    // circle
    radius: opts.radius || 0,
    // box (half extents)
    hw: opts.hw || 0, hh: opts.hh || 0,
    // wheel motor
    motor: opts.motor || 0, // target angular velocity, 0 = free
    motorPower: opts.motorPower || 0,
    // rocket
    thrust: opts.thrust || 0, thrustOn: false,
    // bookkeeping
    sleeping: false, sleepTimer: 0,
    broken: false, impact: 0, // peak impact speed this step, for particles/sound
    color: opts.color || '#c98a2e',
    fixed: !!opts.fixed,
  };
  body.invMass = body.fixed ? 0 : 1 / body.mass;
  // moment of inertia (circle: 1/2 m r^2; box: m (w^2+h^2)/12)
  const inertia = kind === 'circle'
    ? 0.5 * body.mass * body.radius * body.radius
    : (body.mass * ((2 * body.hw) ** 2 + (2 * body.hh) ** 2)) / 12;
  body.invInertia = body.fixed || inertia === 0 ? 0 : 1 / inertia;
  return body;
}

export function bodyCorners(body) {
  const c = Math.cos(body.angle), s = Math.sin(body.angle);
  const pts = [
    { x: -body.hw, y: -body.hh }, { x: body.hw, y: -body.hh },
    { x: body.hw, y: body.hh }, { x: -body.hw, y: body.hh },
  ];
  return pts.map((p) => ({ x: body.x + p.x * c - p.y * s, y: body.y + p.x * s + p.y * c }));
}

export function applyImpulseAt(body, impulse, point) {
  if (body.invMass === 0) return;
  body.vx += impulse.x * body.invMass;
  body.vy += impulse.y * body.invMass;
  const r = { x: point.x - body.x, y: point.y - body.y };
  body.angularVelocity += body.invInertia * (r.x * impulse.y - r.y * impulse.x);
}

function resolveCollision(a, b, normal, penetration, point) {
  // normal points from a to b
  const ra = { x: point.x - a.x, y: point.y - a.y };
  const rb = { x: point.x - b.x, y: point.y - b.y };
  const va = { x: a.vx - a.angularVelocity * ra.y, y: a.vy + a.angularVelocity * ra.x };
  const vb = { x: b.vx - b.angularVelocity * rb.y, y: b.vy + b.angularVelocity * rb.x };
  const rel = { x: vb.x - va.x, y: vb.y - va.y };
  const velAlong = vecDot(rel, normal);
  const invMassSum = a.invMass + b.invMass
    + a.invInertia * (ra.x * normal.y - ra.y * normal.x) ** 2
    + b.invInertia * (rb.x * normal.y - rb.y * normal.x) ** 2;
  if (invMassSum === 0) return;
  const speed = Math.abs(velAlong);
  if (speed > 60) { a.impact = Math.max(a.impact, speed); b.impact = Math.max(b.impact, speed); }
  if (velAlong < 0) {
    const e = Math.min(a.restitution, b.restitution);
    const j = -(1 + e) * velAlong / invMassSum;
    const impulse = vecScale(normal, j);
    applyImpulseAt(a, vecScale(impulse, -1), point);
    applyImpulseAt(b, impulse, point);
    // Coulomb friction along the tangent
    const tangent = { x: -normal.y, y: normal.x };
    const velT = vecDot(rel, tangent);
    const mu = Math.sqrt(a.friction * b.friction);
    const jt = clamp(-velT / invMassSum, -j * mu, j * mu);
    const fImpulse = vecScale(tangent, jt);
    applyImpulseAt(a, vecScale(fImpulse, -1), point);
    applyImpulseAt(b, fImpulse, point);
  }
  // positional correction (Baumgarte-lite)
  const percent = 0.6, slop = 0.5;
  const corr = Math.max(penetration - slop, 0) * percent / (a.invMass + b.invMass || 1);
  a.x -= normal.x * corr * a.invMass; a.y -= normal.y * corr * a.invMass;
  b.x += normal.x * corr * b.invMass; b.y += normal.y * corr * b.invMass;
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy), min = a.radius + b.radius;
  if (dist >= min || dist === 0) return;
  const n = { x: dx / dist, y: dy / dist };
  resolveCollision(a, b, n, min - dist, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
}

function collideCircleBox(circle, box) {
  // closest point on the box to the circle centre, in box-local space
  const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
  const dx = circle.x - box.x, dy = circle.y - box.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  const cx = clamp(lx, -box.hw, box.hw), cy = clamp(ly, -box.hh, box.hh);
  let px = lx - cx, py = ly - cy;
  let dist = Math.hypot(px, py);
  let inside = false;
  if (dist === 0) { // centre inside the box: push out along the shallowest axis
    inside = true;
    const ex = box.hw - Math.abs(lx), ey = box.hh - Math.abs(ly);
    if (ex < ey) { px = ex * Math.sign(lx || 1); py = 0; }
    else { px = 0; py = ey * Math.sign(ly || 1); }
    dist = Math.hypot(px, py);
  }
  if (dist >= circle.radius) return;
  const nl = { x: px / dist, y: py / dist };
  const wc = Math.cos(box.angle), ws = Math.sin(box.angle);
  const normal = { x: nl.x * wc - nl.y * ws, y: nl.x * ws + nl.y * wc };
  const point = { x: circle.x - normal.x * circle.radius, y: circle.y - normal.y * circle.radius };
  const penetration = inside ? circle.radius + dist : circle.radius - dist;
  resolveCollision(box, circle, normal, penetration, point);
}

function projectBoxOntoAxis(box, axis) {
  const corners = bodyCorners(box);
  let lo = Infinity, hi = -Infinity;
  for (const p of corners) { const d = p.x * axis.x + p.y * axis.y; lo = Math.min(lo, d); hi = Math.max(hi, d); }
  return { lo, hi };
}

function collideBoxBox(a, b) {
  const axes = [];
  for (const body of [a, b]) {
    const c = Math.cos(body.angle), s = Math.sin(body.angle);
    axes.push({ x: c, y: s }, { x: -s, y: c });
  }
  let minOverlap = Infinity, bestAxis = null;
  for (const axis of axes) {
    const pa = projectBoxOntoAxis(a, axis), pb = projectBoxOntoAxis(b, axis);
    const overlap = Math.min(pa.hi, pb.hi) - Math.max(pa.lo, pb.lo);
    if (overlap <= 0) return;
    if (overlap < minOverlap) { minOverlap = overlap; bestAxis = axis; }
  }
  const centre = { x: (b.x - a.x), y: (b.y - a.y) };
  if (vecDot(centre, bestAxis) < 0) bestAxis = vecScale(bestAxis, -1);
  // contact manifold: corners of each box that lie inside the other box.
  // Two points give a plank two legs to stand on; one point lets it tip.
  const points = [];
  const inside = (p, box) => {
    const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
    const dx = p.x - box.x, dy = p.y - box.y;
    const lx = dx * c - dy * s, ly = dx * s + dy * c;
    return Math.abs(lx) <= box.hw + 1 && Math.abs(ly) <= box.hh + 1;
  };
  for (const p of bodyCorners(a)) if (inside(p, b)) points.push(p);
  for (const p of bodyCorners(b)) if (inside(p, a)) points.push(p);
  if (points.length === 0) points.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  // keep the two most separated points so the support is as wide as possible
  const kept = points.length <= 2 ? points : (() => {
    let far = [points[0], points[1]], best = -1;
    for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
      const d = (points[i].x - points[j].x) ** 2 + (points[i].y - points[j].y) ** 2;
      if (d > best) { best = d; far = [points[i], points[j]]; }
    }
    return far;
  })();
  for (const point of kept) resolveCollision(a, b, bestAxis, minOverlap, point);
}

export function collidePair(a, b) {
  if (a.invMass === 0 && b.invMass === 0) return;
  if (a.kind === 'circle' && b.kind === 'circle') collideCircleCircle(a, b);
  else if (a.kind === 'circle' && b.kind === 'box') collideCircleBox(a, b);
  else if (a.kind === 'box' && b.kind === 'circle') collideCircleBox(b, a);
  else collideBoxBox(a, b);
}

/** A rope: distance constraint between two bodies (or a body and a fixed anchor point). */
export function createRope(bodyA, bodyB, anchorA, anchorB) {
  const pa = anchorA || { x: bodyA.x, y: bodyA.y };
  const pb = anchorB || { x: bodyB.x, y: bodyB.y };
  return {
    kind: 'rope', bodyA, bodyB,
    localA: bodyA ? vecRotate(vecSub(pa, { x: bodyA.x, y: bodyA.y }), -bodyA.angle) : null,
    localB: bodyB ? vecRotate(vecSub(pb, { x: bodyB.x, y: bodyB.y }), -bodyB.angle) : null,
    anchorA: bodyA ? null : pa, anchorB: bodyB ? null : pb,
    restLength: Math.hypot(pb.x - pa.x, pb.y - pa.y),
    slack: 0.02,
  };
}

function ropeWorldPoint(rope, which) {
  const body = which === 'A' ? rope.bodyA : rope.bodyB;
  const local = which === 'A' ? rope.localA : rope.localB;
  const anchor = which === 'A' ? rope.anchorA : rope.anchorB;
  if (!body) return anchor;
  const r = vecRotate(local, body.angle);
  return { x: body.x + r.x, y: body.y + r.y };
}

export function solveRope(rope) {
  const pa = ropeWorldPoint(rope, 'A'), pb = ropeWorldPoint(rope, 'B');
  const delta = vecSub(pb, pa);
  const dist = vecLength(delta);
  if (dist <= rope.restLength * (1 + rope.slack) || dist === 0) return;
  const n = vecScale(delta, 1 / dist);
  const correction = (dist - rope.restLength) * 0.5;
  const a = rope.bodyA, b = rope.bodyB;
  const invSum = (a ? a.invMass : 0) + (b ? b.invMass : 0);
  if (invSum === 0) return;
  // pull both ends toward each other, weighted by inverse mass
  if (a) { a.x += n.x * correction * (a.invMass / invSum); a.y += n.y * correction * (a.invMass / invSum); }
  if (b) { b.x -= n.x * correction * (b.invMass / invSum); b.y -= n.y * correction * (b.invMass / invSum); }
  // damp the stretching velocity so the rope holds like a cable, not a spring
  const va = a ? { x: a.vx, y: a.vy } : { x: 0, y: 0 };
  const vb = b ? { x: b.vx, y: b.vy } : { x: 0, y: 0 };
  const stretchVel = vecDot(vecSub(vb, va), n);
  if (stretchVel > 0) {
    const damp = stretchVel * 0.5;
    if (a) { a.vx += n.x * damp * (a.invMass / invSum); a.vy += n.y * damp * (a.invMass / invSum); }
    if (b) { b.vx -= n.x * damp * (b.invMass / invSum); b.vy -= n.y * damp * (b.invMass / invSum); }
  }
}

/** One fixed step of the world: gravity, motors, thrust, integrate, collide, ropes. */
export function stepWorld(world, dt) {
  const gravity = world.gravityFlip ? -GRAVITY * world.gravityScale : GRAVITY * world.gravityScale;
  for (const body of world.bodies) {
    if (body.fixed || body.broken) continue;
    body.impact = 0;
    body.vy += gravity * dt;
    body.vx += world.wind * dt * 0.35;
    // wheel motor drives the body toward its target spin
    if (body.motor !== 0 && body.motorPower > 0) {
      const diff = body.motor - body.angularVelocity;
      body.angularVelocity += clamp(diff, -body.motorPower * dt, body.motorPower * dt);
    }
    // rocket thrust along the body's nose (local -y)
    if (body.thrustOn && body.thrust > 0) {
      const dir = vecRotate({ x: 0, y: -1 }, body.angle);
      body.vx += dir.x * body.thrust * dt;
      body.vy += dir.y * body.thrust * dt;
      world.spawnFlame?.(body, dir);
    }
    body.vx *= (1 - 0.02 * dt); body.vy *= (1 - 0.005 * dt);
    body.angularVelocity *= (1 - 0.6 * dt);
    body.x += body.vx * dt; body.y += body.vy * dt;
    body.angle += body.angularVelocity * dt;
  }
  // collide against static ground segments (treated as thick lines)
  for (const body of world.bodies) {
    if (body.fixed) continue;
    for (const seg of world.ground) collideBodyWithSegment(body, seg);
  }
  // broad phase: simple O(n^2) with a cheap bounding-radius reject.
  // Solved in several passes: one pass leaves a long plank spinning when
  // two contacts push on it in turn, later passes cancel that spin.
  // Fixed bodies stay in the list: a deck resting on a fixed pier is a
  // live pair, only fixed-fixed pairs are dead weight (collidePair skips them).
  const bodies = world.bodies.filter((b) => !b.broken);
  for (let iter = 0; iter < 4; iter++) {
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i], b = bodies[j];
        const ra = a.kind === 'circle' ? a.radius : Math.hypot(a.hw, a.hh);
        const rb = b.kind === 'circle' ? b.radius : Math.hypot(b.hw, b.hh);
        const dx = b.x - a.x, dy = b.y - a.y;
        if (dx * dx + dy * dy > (ra + rb) * (ra + rb)) continue;
        collidePair(a, b);
      }
    }
  }
  for (let k = 0; k < 8; k++) for (const rope of world.ropes) solveRope(rope);
  // sleep: bodies barely moving for a while stop jittering
  for (const body of bodies) {
    const speed = Math.hypot(body.vx, body.vy) + Math.abs(body.angularVelocity) * 20;
    if (speed < 8) { body.sleepTimer += dt; if (body.sleepTimer > 1.2) { body.vx = 0; body.vy = 0; body.angularVelocity = 0; } }
    else body.sleepTimer = 0;
  }
  // cull anything that fell out of the world
  world.bodies = world.bodies.filter((b) => b.y < world.bounds.height + 600 && b.y > -800);
  world.ropes = world.ropes.filter((r) => (r.bodyA ? !r.bodyA.broken : true) && (r.bodyB ? !r.bodyB.broken : true));
}

function collideBodyWithSegment(body, seg) {
  const ax = seg.x1, ay = seg.y1, bx = seg.x2, by = seg.y2;
  const abx = bx - ax, aby = by - ay;
  const len2 = abx * abx + aby * aby;
  const t = len2 === 0 ? 0 : clamp(((body.x - ax) * abx + (body.y - ay) * aby) / len2, 0, 1);
  const closest = { x: ax + abx * t, y: ay + aby * t };
  // segment normal (pointing up out of the ground)
  const n = { x: -aby, y: abx };
  const nl = vecLength(n) || 1;
  const normal = { x: n.x / nl, y: n.y / nl };
  if (normal.y > 0) { normal.x = -normal.x; normal.y = -normal.y; }
  const radius = body.kind === 'circle' ? body.radius : Math.min(body.hw, body.hh) * 0.9;
  const d = { x: body.x - closest.x, y: body.y - closest.y };
  const dist = vecDot(d, normal);
  if (dist >= radius || dist < -radius) return;
  const penetration = radius - dist;
  const point = { x: body.x - normal.x * radius, y: body.y - normal.y * radius };
  // ground is an infinite-mass body: resolve against a phantom static body
  const phantom = { x: closest.x, y: closest.y, vx: 0, vy: 0, angularVelocity: 0,
    invMass: 0, invInertia: 0, restitution: 0.3, friction: 0.6, impact: 0 };
  resolveCollision(phantom, body, normal, penetration, point);
  // keep the body from sinking through thin ground on big steps
  if (body.y > closest.y - 2 && Math.abs(body.x - closest.x) < Math.abs(abx) + radius) {
    // no-op guard: positional correction above already handles it
  }
}
