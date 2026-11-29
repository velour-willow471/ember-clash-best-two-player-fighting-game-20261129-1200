// Keyboard and mouse for two players on one keyboard, plus a tiny input
// buffer so a jab pressed a few frames before the fighter is free still
// comes out. P1: A/D move, W jump, S block, F jab, G kick, H special.
// P2: arrows move/jump/block, Comma jab, Period kick, Slash special.
// Mouse: click to start on the title screen, click for a rematch at the end.
export const PLAYER_KEYS = [
  {
    left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
    jab: 'KeyF', kick: 'KeyG', special: 'KeyH',
  },
  {
    left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
    jab: 'Comma', kick: 'Period', special: 'Slash',
  },
];

const BUFFER_FRAMES = 8;

/** Fresh per-player input state, as the engine reads it each frame. */
function freshPlayerInput() {
  return {
    left: false, right: false, block: false,
    jumpPressed: false, jabPressed: false, kickPressed: false, specialPressed: false,
    // Buffered attack presses: { kind, frame } pairs waiting to be spent.
    buffer: [],
  };
}

/** The whole input device: two players, held keys, and mouse clicks. */
export function createInput() {
  const held = new Set();
  const players = [freshPlayerInput(), freshPlayerInput()];
  const clicks = [];
  let frame = 0;

  function codeOf(event) {
    return event.code;
  }

  function onKeyDown(event) {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    held.add(event.code);
    for (let i = 0; i < 2; i += 1) {
      const keys = PLAYER_KEYS[i];
      const p = players[i];
      if (event.code === keys.jump) p.buffer.push({ kind: 'jump', frame });
      if (event.code === keys.jab) p.buffer.push({ kind: 'jab', frame });
      if (event.code === keys.kick) p.buffer.push({ kind: 'kick', frame });
      if (event.code === keys.special) p.buffer.push({ kind: 'special', frame });
    }
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseDown(event) {
    clicks.push({ x: event.clientX, y: event.clientY });
  }

  /** Spend a buffered press of `kind` if one is fresh enough, else false. */
  function spend(player, kind) {
    const at = player.buffer.findIndex((b) => b.kind === kind && frame - b.frame <= BUFFER_FRAMES);
    if (at === -1) return false;
    player.buffer.splice(at, 1);
    return true;
  }

  /** Read this frame's engine input for both players; drains the buffer. */
  function read() {
    frame += 1;
    const out = [];
    for (let i = 0; i < 2; i += 1) {
      const keys = PLAYER_KEYS[i];
      const p = players[i];
      // Drop stale buffered presses.
      p.buffer = p.buffer.filter((b) => frame - b.frame <= BUFFER_FRAMES);
      out.push({
        left: held.has(keys.left),
        right: held.has(keys.right),
        block: held.has(keys.block),
        jumpPressed: spend(p, 'jump'),
        jabPressed: spend(p, 'jab'),
        kickPressed: spend(p, 'kick'),
        specialPressed: spend(p, 'special'),
      });
    }
    return out;
  }

  /** Take and clear the clicks since the last call. */
  function takeClicks() {
    return clicks.splice(0, clicks.length);
  }

  function attach() {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousedown', onMouseDown);
  }

  function detach() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('mousedown', onMouseDown);
  }

  return { read, takeClicks, attach, detach, held, codeOf };
}

/** Is the Enter key (or Space) held down right now? Title/rematch advance. */
export function isConfirmKey(event) {
  return event.code === 'Enter' || event.code === 'Space' || event.code === 'NumpadEnter';
}
