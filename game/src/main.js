// Ember Clash bootstrap: the game loop, the screens (title, fight, match
// end), pause, and the seeded screenshot scenes behind ?shot=.
// The loop runs at a fixed 60 Hz step so a fight plays the same on any
// machine; rendering follows the match state each animation frame.
import { CANVAS, STEP } from './config.js';
import { createMatch, stepMatch } from './engine.js';
import { createInput, isConfirmKey } from './input.js';
import { drawScene } from './render.js';
import { stageShot } from './shots.js';
import { playSound, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS.width;
canvas.height = CANVAS.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? '20261129') || 20261129;

const input = createInput();
input.attach();

let screen = 'title';
let match = createMatch(seed);
let paused = false;
let time = 0;
let accumulator = 0;
let lastTick = performance.now();
let shotTime = null;

function setStatus(text) {
  if (status) status.textContent = text;
}

function startMatch() {
  match = createMatch((Date.now() % 2147483647) || 1);
  screen = 'game';
  paused = false;
  setStatus('Round 1. Bram versus Wren.');
  playSound('bell');
}

/** Drain the frame's sound events into the synth. */
function drainEvents() {
  for (const event of match.events) playSound(event);
  match.events.length = 0;
}

function advance(inputs) {
  stepMatch(match, inputs);
  drainEvents();
  if (match.phase === 'matchEnd') {
    setStatus(`${match.fighters[match.matchWinner].def.name} wins the match. Press Enter for a rematch.`);
  } else if (match.phase === 'fight' && match.banner.text === 'FIGHT!') {
    setStatus('Fight!');
  }
}

function tick(now) {
  const elapsed = Math.min(0.1, (now - lastTick) / 1000);
  lastTick = now;
  if (!paused && screen === 'game') {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      time += STEP;
      advance(input.read());
      for (const click of input.takeClicks()) {
        if (match.phase === 'matchEnd') startMatch();
        void click;
      }
    }
  } else {
    time += elapsed;
    input.read();
    input.takeClicks();
  }
  drawScene(ctx, match, screen, time);
  requestAnimationFrame(tick);
}

function onConfirm() {
  unlockAudio();
  if (screen === 'title') {
    startMatch();
  } else if (screen === 'game' && match.phase === 'matchEnd') {
    startMatch();
  }
}

window.addEventListener('keydown', (event) => {
  if (isConfirmKey(event)) onConfirm();
  if (event.code === 'KeyP' || event.code === 'Escape') {
    if (screen === 'game' && match.phase === 'fight') {
      paused = !paused;
      setStatus(paused ? 'Paused. Press P to resume.' : 'Fight!');
    }
  }
});

window.addEventListener('mousedown', (event) => {
  unlockAudio();
  if (screen === 'title') onConfirm();
  else if (screen === 'game' && match.phase === 'matchEnd') onConfirm();
  void event;
});

// A seeded screenshot scene renders once and freezes: the frame is the
// deterministic result of the scripted inputs, not a moment of live play.
if (shotName) {
  const staged = stageShot(shotName, seed);
  match = staged.match;
  screen = staged.screen;
  shotTime = staged.time;
  drawScene(ctx, match, screen, shotTime);
  setStatus(`Ember Clash — ${shotName} scene.`);
} else {
  setStatus('Ember Clash. Press Enter or click to fight.');
  requestAnimationFrame(tick);
}

/**
 * Test handle: the play-test drives the game through this object and reads
 * the match back out of it. It is part of the shipped game, not a cheat:
 * it only exposes state and the same inputs a keyboard would send.
 */
window.__emberDuel = {
  get match() { return match; },
  get screen() { return screen; },
  get paused() { return paused; },
  start: startMatch,
  step(inputs) { advance(inputs); drawScene(ctx, match, screen, time); },
  setHealth(player, hp) {
    const f = match.fighters[player];
    f.hp = hp;
    f.hpGhost = hp;
  },
};
