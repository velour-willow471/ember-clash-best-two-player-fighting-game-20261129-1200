# ember-clash-best-two-player-fighting-game-20261129-1200

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/velour-willow471/ember-clash-best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/velour-willow471/ember-clash-best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Ember Clash — Bram the Forge-Brawler vs Wren the Gale-Dancer on the Skyforge, a floating forge platform at dusk. A complete two-player fighting game in vanilla JavaScript + canvas: health and meter bars, jabs, kicks, blocks, jumps, two distinct specials (Bram's Cinder Bolt fireball, Wren's Gale Rush dash-slash), best-of-3 rounds with a 60-second timer, hitstop, knockback, hit sparks, damage numbers and K.O. finishes. Two players share one keyboard; click or press Enter to start.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
```

No build step, no network requests: `game/` is plain static files.

## How to play

| | Player 1 — Bram | Player 2 — Wren |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Jab | F | , |
| Kick | G | . |
| Special | H | / |

Land hits to charge your meter. At 50 meter your special is ready: Bram throws a Cinder Bolt fireball, Wren dashes across the arena in a Gale Rush slash. Blocking cuts damage to a chip. First to 2 rounds takes the match; if the timer runs out, the healthier fighter takes the round. P pauses.

## What is inside

- `game/index.html` — the page, canvas only, no external files
- `game/src/config.js` — arena, clock and every move's frame data
- `game/src/fighters.js` — Bram and Wren: looks, speed, weight, specials
- `game/src/engine.js` — the fight: physics, hit resolution, rounds, timer
- `game/src/input.js` — keyboard + mouse, with a small input buffer
- `game/src/render.js` — the Skyforge stage, posed vector fighters, HUD
- `game/src/shots.js` — the deterministic screenshot scenes (`?shot=title|fight|special|ko&seed=1`)
- `game/src/audio.js` — synthesised sound effects, no audio files
- `game/src/main.js` — bootstrap, game loop, screens
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — four real renders of the game's own code

---

<sub>Entered on [make.fun](https://make.fun/?ref=caarkdy3&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
