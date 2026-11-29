// challenges.js — the three build challenges: what counts as a pass, how the
// test runs, and how the result is scored. The yard's gap, height line and
// launch ramp are the measuring tools.
export const CHALLENGES = [
  {
    id: 'bridge',
    name: '🌉 Bridge the Gap',
    text: 'Span the 220 px gap (x 430–650) so a 5-tonne weight can roll across without falling in the pit.',
    testLabel: 'Test bridge',
  },
  {
    id: 'tower',
    name: '🗼 Tower Height',
    text: 'Stack parts as high as you can. The tower must stand still for 3 seconds above the height line.',
    testLabel: 'Test tower',
  },
  {
    id: 'launch',
    name: '🚀 Launch Distance',
    text: 'Build a launcher or rocket cart and throw a ball as far right as you can. Distance is measured from x = 60.',
    testLabel: 'Test launch',
  },
];

export function createChallengeState() {
  return {
    active: null,        // challenge id currently being tested
    running: false,
    startedAt: 0,
    results: {},         // id -> { score, text, passed, when }
    testBodies: [],      // bodies the test itself spawned (weight, ball)
    measured: { topY: null, maxX: null },
  };
}

/** Begin a test: spawn the test weight/ball and freeze building. */
export function startChallengeTest(world, state, challengeId, spawnPart) {
  state.active = challengeId;
  state.running = true;
  state.startedAt = world.time;
  state.testBodies = [];
  state.measured = { topY: null, maxX: null };
  if (challengeId === 'bridge') {
    const weight = spawnPart(world, 'weight', 380, 560);
    if (weight) { weight.vx = 130; state.testBodies.push(weight); }
  } else if (challengeId === 'launch') {
    const ball = spawnPart(world, 'ball', 120, 560);
    if (ball) { ball.vx = 60; ball.vy = -120; state.testBodies.push(ball); }
  }
  return state;
}

/** Called every frame while a test runs; returns a finished result or null. */
export function updateChallengeTest(world, state) {
  if (!state.running || !state.active) return null;
  const elapsed = world.time - state.startedAt;
  if (state.active === 'bridge') {
    const weight = state.testBodies[0];
    if (!weight) return finish(state, false, 'The test weight vanished.');
    if (weight.y > 700) return finish(state, false, 'The weight fell into the pit — the bridge gave way.');
    if (weight.x > 700 && Math.abs(weight.vy) < 120) {
      const sag = bridgeSag(world);
      return finish(state, true, `Bridge held! Weight crossed at x=${Math.round(weight.x)}. Sag ${sag} px. Score ${scoreBridge(sag)}.`);
    }
    if (elapsed > 12) return finish(state, false, 'The weight never crossed in 12 s — add a deck or supports.');
  } else if (state.active === 'tower') {
    const top = highestBuiltTop(world);
    state.measured.topY = top;
    const height = 640 - top;
    // stillness counts only player-built bodies, not the test ball (none here)
    const still = world.bodies.every((b) => b.fixed || Math.hypot(b.vx, b.vy) < 25);
    if (height >= 180 && still && elapsed > 3) {
      return finish(state, true, `Tower stands ${Math.round(height)} px tall and still! Score ${Math.round(height)}.`);
    }
    if (elapsed > 15) {
      if (height >= 120) return finish(state, true, `Tower reached ${Math.round(height)} px but wobbled — partial credit ${Math.round(height / 2)}.`);
      return finish(state, false, `Tower only reached ${Math.round(height)} px. Stack higher and let it settle.`);
    }
  } else if (state.active === 'launch') {
    const ball = state.testBodies[0];
    if (ball) state.measured.maxX = Math.max(state.measured.maxX ?? ball.x, ball.x);
    const settled = !ball || (Math.abs(ball.vx) < 12 && Math.abs(ball.vy) < 12 && ball.y > 600);
    if (settled || elapsed > 12) {
      const dist = Math.round((state.measured.maxX ?? 60) - 60);
      const passed = dist >= 500;
      return finish(state, passed,
        passed ? `Launch flew ${dist} px! Score ${dist}.` : `Ball flew ${dist} px — under 500 px. More thrust or a better ramp!`);
    }
  }
  return null;
}

function finish(state, passed, text) {
  state.running = false;
  const result = { passed, text, when: new Date().toISOString() };
  state.results[state.active] = result;
  const done = state.active;
  state.active = null;
  return { challengeId: done, ...result };
}

/** Lowest plank/box top over the gap: how far the deck sags below ground level. */
function bridgeSag(world) {
  let lowest = 640;
  for (const b of world.bodies) {
    if (b.x > 430 && b.x < 650 && b.label !== 'weight') lowest = Math.max(lowest, b.y + (b.kind === 'circle' ? b.radius : b.hh));
  }
  return Math.max(0, Math.round(lowest - 640));
}

function scoreBridge(sag) {
  return Math.max(0, 1000 - sag * 12);
}

/** Highest top edge of any player-built body (ignores rockets in flight). */
function highestBuiltTop(world) {
  let top = 640;
  for (const b of world.bodies) {
    if (b.fixed) continue;
    const half = b.kind === 'circle' ? b.radius : Math.hypot(b.hw, b.hh);
    top = Math.min(top, b.y - half);
  }
  return top;
}

/** Abort a running test (player cleared the yard, etc.). */
export function cancelChallengeTest(world, state) {
  for (const b of state.testBodies) {
    world.bodies = world.bodies.filter((x) => x !== b);
  }
  state.testBodies = [];
  state.running = false;
  state.active = null;
}
