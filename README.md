# Tumbleworks — Build, Break & Launch Physics Sandbox

[![make.fun bounty](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![make.fun rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Djebrix/physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![make.fun reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Djebrix/physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

An original 2D physics sandbox game for the [make.fun bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300): build structures, carts and rockets from planks, blocks, wheels, balls, ropes and rockets, then watch them collapse, drive and fly — and prove your build in three challenges.

## How to play

Serve `game/` with any static server and open `game/index.html` in desktop Chrome. No network requests, no build step.

```sh
node serve.ts
# open http://localhost:8080
```

- **Build toolbar (top bar):** plank, block, ball, motor wheel, rope, rocket, 5-tonne weight, anchor, bomb. Drag on the yard to place; scroll to rotate the ghost preview.
- **Bomb:** drops a heavy ball — stress-test your tower or bridge.
- **Select tool:** drag parts to move them. Right-click or Delete key removes a part.
- **Rockets:** press **F** to fire every rocket on the yard.
- **Space** pause · **G** flip gravity · **W** wind gust · **1–9 / 0** switch tools.

## The three challenges

1. **🌉 Bridge the Gap** — span the 220 px gap and roll a 5-tonne weight across without it falling in the pit. Scored by deck sag.
2. **🗼 Tower Height** — stack as high as you can and hold still for 3 seconds above the height line.
3. **🚀 Launch Distance** — build a launcher or rocket cart and throw a ball as far right as you can (500 px to pass).

## The engine

A custom rigid-body engine written from scratch in plain JavaScript (`game/src/physics.js`): circles and oriented boxes, fixed-timestep integration, impulse collisions (circle–circle, circle–box, box–box via SAT), distance (rope) constraints, motor wheels and rocket thrust. No vendored engine, no library.

Source is split one job per file: `physics.js` (engine), `world.js` (yard, parts, demo scenes), `renderer.js` (canvas drawing), `toolbar.js` (build tools), `input.js` (mouse + keyboard), `audio.js` (synthesised WebAudio sounds), `particles.js` (dust, flame, debris), `challenges.js` (the three tests and their scoring), `main.js` (loop and wiring).

Demo scenes for screenshots run from the game's own code: `?demo=cover`, `?demo=bridge`, `?demo=tower`, `?demo=launch`.

## Hand-in

`main.ts` (Node 22, stdlib only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
