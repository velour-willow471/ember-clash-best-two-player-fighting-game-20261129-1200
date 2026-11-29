// The fight itself: two fighters, a clock, rounds, and every hit. Pure logic,
// no drawing and no input devices: stepMatch advances the match one 1/60 s
// frame from the two players' input states, so a scripted input list replays
// the exact same fight every time.
import {
  ARENA, FIGHTER, GRAVITY, MAX_HP, MAX_METER, MOVES, PROJECTILE,
  DASH, ROUND_TIME, ROUNDS_TO_WIN, SPECIAL_COST,
} from './config.js';
import { fighterDef } from './fighters.js';
import { mulberry32 } from './random.js';

const INTRO_FRAMES = 70;
const ROUND_END_FRAMES = 150;
const FIGHT_BANNER_FRAMES = 34;

/** A fresh fighter standing on its side of the arena. */
function freshFighter(index, round) {
  const def = fighterDef(index);
  const startX = index === 0 ? ARENA.left + 210 : ARENA.right - 210;
  return {
    def, index,
    x: startX, y: ARENA.ground, vx: 0, vy: 0,
    facing: index === 0 ? 1 : -1,
    hp: MAX_HP, hpGhost: MAX_HP, meter: round === 1 ? 0 : 25,
    state: 'intro', stateFrame: 0,
    attack: null, blocking: false, onGround: true,
    roundsWon: 0, walkCycle: 0,
  };
}

/** A fresh match: round 1, intro banner, both fighters at full health. */
export function createMatch(seed) {
  const rng = mulberry32(seed >>> 0 || 1);
  const match = {
    seed, rng,
    round: 1, phase: 'intro', phaseFrame: 0,
    timeLeft: ROUND_TIME * 60,
    fighters: [freshFighter(0, 1), freshFighter(1, 1)],
    projectiles: [], particles: [], floats: [],
    hitstop: 0, shake: 0, slowmo: 1,
    banner: { text: 'ROUND 1', sub: 'First to 2 rounds takes the match', time: INTRO_FRAMES },
    roundWinner: null, matchWinner: null,
    events: [],
  };
  return match;
}

function setBanner(match, text, sub, time) {
  match.banner = { text, sub, time };
}

function spawnSparks(match, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = match.rng() * Math.PI * 2;
    const v = speed * (0.4 + match.rng() * 0.8);
    match.particles.push({
      kind: 'spark', x, y,
      vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 1,
      life: 14 + Math.floor(match.rng() * 10), maxLife: 24,
      size: 2 + match.rng() * 2.5, color,
    });
  }
}

function spawnDust(match, x, y, count) {
  for (let i = 0; i < count; i += 1) {
    match.particles.push({
      kind: 'dust', x: x + (match.rng() - 0.5) * 30, y: y - match.rng() * 4,
      vx: (match.rng() - 0.5) * 1.6, vy: -0.4 - match.rng() * 0.8,
      life: 18 + Math.floor(match.rng() * 12), maxLife: 30,
      size: 3 + match.rng() * 4, color: '#8d7a9e',
    });
  }
}

function addFloat(match, x, y, text, color) {
  match.floats.push({ x, y, text, life: 42, color });
}

/** Start a round over: positions, health and clock reset, pips kept. */
function resetRound(match) {
  const pips = match.fighters.map((f) => f.roundsWon);
  match.fighters = [freshFighter(0, match.round), freshFighter(1, match.round)];
  match.fighters[0].roundsWon = pips[0];
  match.fighters[1].roundsWon = pips[1];
  match.projectiles = [];
  match.timeLeft = ROUND_TIME * 60;
  match.phase = 'intro';
  match.phaseFrame = 0;
  match.roundWinner = null;
  match.hitstop = 0;
  match.shake = 0;
  match.slowmo = 1;
  setBanner(match, `ROUND ${match.round}`, match.round === 1 ? 'First to 2 rounds takes the match' : '', INTRO_FRAMES);
}

/** End the round in `winner`'s favour (null: a draw, replay the round). */
function endRound(match, winner) {
  match.phase = 'roundEnd';
  match.phaseFrame = 0;
  match.roundWinner = winner;
  match.projectiles = [];
  if (winner !== null) {
    const champ = match.fighters[winner];
    champ.roundsWon += 1;
    champ.state = 'win';
    champ.stateFrame = 0;
    if (champ.roundsWon >= ROUNDS_TO_WIN) match.matchWinner = winner;
  }
  match.slowmo = 0.35;
}

/** The hurtbox of a fighter: a standing, crouching or fallen rectangle. */
function hurtbox(f) {
  const h = f.state === 'ko' ? 34 : f.state === 'block' ? 96 : FIGHTER.height;
  const w = f.state === 'ko' ? 96 : FIGHTER.width;
  return { x: f.x - w / 2, y: f.y - h, w, h };
}

/** The hitbox of an attack in flight, or null outside its active frames. */
function attackHitbox(f) {
  if (!f.attack) return null;
  const move = MOVES[f.attack.id];
  const frame = f.attack.frame;
  if (frame < move.startup || frame >= move.startup + move.active) return null;
  const reach = move.range;
  const x0 = f.facing === 1 ? f.x + 8 : f.x - 8 - reach;
  const top = f.y - FIGHTER.height + 18;
  return { x: x0, y: top, w: reach, h: move.height + 26 };
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Apply one landed hit to `defender` from `attacker`'s move. */
function landHit(match, attacker, defender, move, isSpecial) {
  const blocked = defender.state === 'block' && defender.facing === -attacker.facing && defender.onGround;
  const hx = defender.x - defender.facing * 10;
  const hy = defender.y - FIGHTER.height + 42;
  if (blocked) {
    const chip = Math.max(1, Math.ceil(move.damage * 0.2));
    defender.hp = Math.max(0, defender.hp - chip);
    defender.state = 'block';
    defender.stateFrame = 0;
    defender.vx = attacker.facing * move.pushback * 0.45;
    defender.meter = Math.min(MAX_METER, defender.meter + 4);
    attacker.meter = Math.min(MAX_METER, attacker.meter + 3);
    spawnSparks(match, hx, hy, '#7fe8d8', 8, 3.5);
    addFloat(match, hx, hy - 14, `-${chip}`, '#9fd8ff');
    match.events.push('block');
    match.hitstop = 2;
    if (defender.hp <= 0) knockOut(match, attacker, defender);
    return;
  }
  defender.hp = Math.max(0, defender.hp - move.damage);
  defender.state = 'hit';
  defender.stateFrame = 0;
  defender.lastHitstun = move.hitstun;
  defender.vx = attacker.facing * move.pushback * defender.def.weight;
  if (isSpecial) defender.vy = -3.2;
  defender.meter = Math.min(MAX_METER, defender.meter + 5);
  attacker.meter = Math.min(MAX_METER, attacker.meter + move.meterGain);
  spawnSparks(match, hx, hy, isSpecial ? '#ffb347' : '#ffe9a8', isSpecial ? 18 : 12, isSpecial ? 6 : 4.5);
  addFloat(match, hx, hy - 14, `-${move.damage}`, '#ffd23e');
  match.events.push(isSpecial ? 'special-hit' : move === MOVES.kick ? 'kick' : 'punch');
  match.hitstop = move.hitstop;
  match.shake = isSpecial ? 9 : move === MOVES.kick ? 6 : 3;
  if (defender.hp <= 0) knockOut(match, attacker, defender);
}

/** A fighter's health hits zero: they fall, the round is over. */
function knockOut(match, attacker, defender) {
  defender.state = 'ko';
  defender.stateFrame = 0;
  defender.vx = attacker.facing * 5;
  defender.vy = -5;
  defender.onGround = false;
  spawnSparks(match, defender.x, defender.y - 60, '#ff7a1a', 26, 7);
  match.events.push('ko');
  match.shake = 12;
  match.hitstop = 10;
  setBanner(match, 'K.O.!', `${attacker.def.name} takes round ${match.round}`, ROUND_END_FRAMES + 60);
  endRound(match, attacker.index);
}

/** Fire Bram's Cinder Bolt, or start Wren's Gale Rush dash. */
function startSpecial(match, f) {
  if (f.meter < SPECIAL_COST) return false;
  f.meter -= SPECIAL_COST;
  f.attack = { id: 'special', frame: 0, hitDone: false };
  f.state = 'attack';
  f.stateFrame = 0;
  if (f.def.special === 'bolt') {
    match.events.push('special');
  } else {
    match.events.push('dash');
  }
  return true;
}

function updateFighter(match, f, foe, input) {
  const move = f.attack ? MOVES[f.attack.id] : null;
  f.stateFrame += 1;

  if (f.state === 'ko') {
    if (!f.onGround) {
      f.vy += GRAVITY;
      f.y += f.vy;
      f.x += f.vx;
      f.vx *= 0.94;
      if (f.y >= ARENA.ground) { f.y = ARENA.ground; f.vy = 0; f.onGround = true; spawnDust(match, f.x, f.y, 6); }
    }
    return;
  }
  if (f.state === 'win') return;
  // Defensive: a fighter still in its opening pose joins the fight as idle.
  if (f.state === 'intro') { f.state = 'idle'; f.stateFrame = 0; }

  if (f.state === 'attack' && move) {
    const a = f.attack;
    a.frame += 1;
    // Bram's bolt leaves his hands partway through the startup.
    if (a.id === 'special' && f.def.special === 'bolt' && a.frame === move.startup && !a.spawned) {
      a.spawned = true;
      match.projectiles.push({
        x: f.x + f.facing * 34, y: f.y - FIGHTER.height + 52,
        vx: f.facing * PROJECTILE.speed, owner: f.index,
        life: PROJECTILE.lifetime, hit: false,
      });
    }
    // Wren's rush carries her forward through the active frames.
    if (a.id === 'special' && f.def.special === 'rush' && a.frame >= move.startup && a.frame < move.startup + move.active) {
      f.x += f.facing * DASH.speed;
    }
    // Strike check: once per swing, on any active frame. Bram's bolt is
    // the exception: its fireball does the hitting, not the throw itself.
    if (!a.hitDone && !(a.id === 'special' && f.def.special === 'bolt')) {
      const box = attackHitbox(f);
      if (box && boxesOverlap(box, hurtbox(foe))) {
        a.hitDone = true;
        landHit(match, f, foe, move, a.id === 'special');
      }
    }
    if (a.frame >= move.startup + move.active + move.recovery) {
      f.attack = null;
      f.state = 'idle';
      f.stateFrame = 0;
    }
    return;
  }

  if (f.state === 'hit') {
    const stun = f.lastHitstun ?? 12;
    if (f.stateFrame > stun) { f.state = 'idle'; f.stateFrame = 0; }
  } else if (f.state === 'block') {
    if (!input.block || !f.onGround) { f.state = 'idle'; f.stateFrame = 0; }
  }

  if (f.state === 'idle' || f.state === 'walk') {
    // Face the foe whenever free to act.
    f.facing = foe.x >= f.x ? 1 : -1;
    if (input.block && f.onGround) {
      f.state = 'block'; f.stateFrame = 0; f.vx = 0;
      return;
    }
    if (input.jumpPressed && f.onGround) {
      f.vy = -f.def.jumpSpeed;
      f.onGround = false;
      f.state = 'jump'; f.stateFrame = 0;
      match.events.push('jump');
      spawnDust(match, f.x, f.y, 4);
      return;
    }
    if (input.jabPressed) {
      f.attack = { id: 'jab', frame: 0, hitDone: false };
      f.state = 'attack'; f.stateFrame = 0;
      match.events.push('swing');
      return;
    }
    if (input.kickPressed) {
      f.attack = { id: 'kick', frame: 0, hitDone: false };
      f.state = 'attack'; f.stateFrame = 0;
      match.events.push('swing');
      return;
    }
    if (input.specialPressed) {
      if (f.meter >= SPECIAL_COST) startSpecial(match, f);
      else match.events.push('denied');
      return;
    }
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir !== 0) {
      f.vx = dir * f.def.walkSpeed;
      f.state = 'walk';
      f.walkCycle += 1;
    } else {
      f.vx = 0;
      f.state = 'idle';
    }
  }

  // Physics: gravity, ground, arena walls.
  if (!f.onGround) {
    f.vy += GRAVITY;
    f.y += f.vy;
    if (f.y >= ARENA.ground) {
      f.y = ARENA.ground; f.vy = 0; f.onGround = true;
      if (f.state === 'jump') { f.state = 'idle'; f.stateFrame = 0; }
      spawnDust(match, f.x, f.y, 5);
    }
  }
  f.x += f.vx;
  if (f.state === 'hit' || f.state === 'block') f.vx *= 0.88;
  f.x = Math.max(ARENA.left + 24, Math.min(ARENA.right - 24, f.x));
}

function updateProjectiles(match) {
  for (const p of match.projectiles) {
    p.x += p.vx;
    p.life -= 1;
    const foe = match.fighters[1 - p.owner];
    const box = { x: p.x - PROJECTILE.width / 2, y: p.y - PROJECTILE.height / 2, w: PROJECTILE.width, h: PROJECTILE.height };
    if (!p.hit && boxesOverlap(box, hurtbox(foe))) {
      p.hit = true;
      p.life = 0;
      landHit(match, match.fighters[p.owner], foe, MOVES.special, true);
    }
    if (match.rng() < 0.5) {
      match.particles.push({
        kind: 'ember', x: p.x + (match.rng() - 0.5) * 16, y: p.y + (match.rng() - 0.5) * 12,
        vx: (match.rng() - 0.5) * 0.8, vy: -0.6 - match.rng(),
        life: 12, maxLife: 12, size: 2 + match.rng() * 2, color: '#ffb347',
      });
    }
  }
  match.projectiles = match.projectiles.filter((p) => p.life > 0 && p.x > ARENA.left - 80 && p.x < ARENA.right + 80);
}

function updateParticles(match) {
  for (const pt of match.particles) {
    pt.x += pt.vx;
    pt.y += pt.vy;
    if (pt.kind === 'spark') pt.vy += 0.25;
    if (pt.kind === 'ember') pt.vy -= 0.02;
    pt.life -= 1;
  }
  match.particles = match.particles.filter((pt) => pt.life > 0);
  for (const fl of match.floats) {
    fl.y -= 1.1;
    fl.life -= 1;
  }
  match.floats = match.floats.filter((fl) => fl.life > 0);
  // Ambient embers drift up from the lava below the platform.
  if (match.rng() < 0.22) {
    match.particles.push({
      kind: 'ember',
      x: ARENA.left + match.rng() * (ARENA.right - ARENA.left),
      y: ARENA.ground + 46 + match.rng() * 20,
      vx: (match.rng() - 0.5) * 0.3, vy: -0.5 - match.rng() * 0.7,
      life: 50 + Math.floor(match.rng() * 40), maxLife: 90,
      size: 1.5 + match.rng() * 2, color: match.rng() < 0.5 ? '#ff7a1a' : '#ffd23e',
    });
  }
}

/** Keep the fighters from walking through each other. */
function separateFighters(match) {
  const [a, b] = match.fighters;
  if (a.state === 'ko' || b.state === 'ko') return;
  const minGap = FIGHTER.width * 0.86;
  const gap = b.x - a.x;
  if (Math.abs(gap) < minGap && Math.abs(a.y - b.y) < 80) {
    const push = (minGap - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    a.x = Math.max(ARENA.left + 24, a.x - dir * push);
    b.x = Math.min(ARENA.right - 24, b.x + dir * push);
  }
}

const EMPTY_INPUT = { left: false, right: false, block: false, jumpPressed: false, jabPressed: false, kickPressed: false, specialPressed: false };

/**
 * Advance the match one 1/60 s frame. `inputs` is [p1, p2], each shaped like
 * EMPTY_INPUT. Sounds the frame caused land in match.events (the caller
 * drains them); match.hitstop freezes the fighters for a few frames.
 */
export function stepMatch(match, inputs) {
  match.events.length = 0;
  const [p1, p2] = inputs;
  const in1 = p1 ?? EMPTY_INPUT;
  const in2 = p2 ?? EMPTY_INPUT;

  if (match.banner.time > 0) match.banner.time -= 1;
  if (match.shake > 0) match.shake *= 0.86;
  if (match.slowmo < 1) match.slowmo = Math.min(1, match.slowmo + 0.02);

  if (match.hitstop > 0) {
    match.hitstop -= 1;
    updateParticles(match);
    return;
  }

  match.phaseFrame += 1;
  if (match.phase === 'intro') {
    if (match.phaseFrame >= INTRO_FRAMES) {
      match.phase = 'fight';
      match.phaseFrame = 0;
      for (const f of match.fighters) {
        if (f.state === 'intro') { f.state = 'idle'; f.stateFrame = 0; }
      }
      setBanner(match, 'FIGHT!', '', FIGHT_BANNER_FRAMES);
      match.events.push('bell');
    }
    updateParticles(match);
    return;
  }
  if (match.phase === 'roundEnd') {
    if (match.phaseFrame >= ROUND_END_FRAMES) {
      if (match.matchWinner !== null) {
        match.phase = 'matchEnd';
        match.phaseFrame = 0;
        const w = match.fighters[match.matchWinner];
        setBanner(match, `${w.def.name} WINS!`, 'Press ENTER or click for a rematch', 100000);
        match.events.push('match-win');
      } else {
        match.round += 1;
        resetRound(match);
      }
    }
    updateParticles(match);
    updateFighter(match, match.fighters[0], match.fighters[1], EMPTY_INPUT);
    updateFighter(match, match.fighters[1], match.fighters[0], EMPTY_INPUT);
    return;
  }
  if (match.phase === 'matchEnd') {
    updateParticles(match);
    return;
  }

  // Fight phase.
  match.timeLeft -= 1;
  if (match.timeLeft <= 0) {
    match.timeLeft = 0;
    const [a, b] = match.fighters;
    const winner = a.hp === b.hp ? null : a.hp > b.hp ? 0 : 1;
    setBanner(match, 'TIME UP!', winner === null ? 'A draw — the round is replayed' : `${match.fighters[winner].def.name} takes round ${match.round}`, ROUND_END_FRAMES + 60);
    match.events.push('time-up');
    endRound(match, winner);
    updateParticles(match);
    return;
  }

  updateFighter(match, match.fighters[0], match.fighters[1], in1);
  updateFighter(match, match.fighters[1], match.fighters[0], in2);
  separateFighters(match);
  updateProjectiles(match);
  updateParticles(match);

  // The ghost health bar chases the real one.
  for (const f of match.fighters) {
    if (f.hpGhost > f.hp) f.hpGhost = Math.max(f.hp, f.hpGhost - 0.35);
    else f.hpGhost = f.hp;
  }
}
