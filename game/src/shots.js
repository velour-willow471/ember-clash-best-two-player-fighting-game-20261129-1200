// The screenshot scenes behind ?shot=title|fight|special|ko. Each one plays
// the real rules forward from a fresh match for a fixed number of steps,
// steered by scripted inputs, so the frame is what a real game looks like
// and the same seed always gives the same frame.
import { createMatch, stepMatch } from './engine.js';

const EMPTY = {
  left: false, right: false, block: false,
  jumpPressed: false, jabPressed: false, kickPressed: false, specialPressed: false,
};

function input(overrides) {
  return { ...EMPTY, ...overrides };
}

function gap(match) {
  return Math.abs(match.fighters[1].x - match.fighters[0].x);
}

function freeToAct(f) {
  return f.state === 'idle' || f.state === 'walk';
}

/** Walk toward the foe, or stand and trade blows on a fixed rhythm. */
function brawlInputs(match, frame) {
  const out = [];
  for (let i = 0; i < 2; i += 1) {
    const f = match.fighters[i];
    const foe = match.fighters[1 - i];
    const toward = foe.x > f.x ? 'right' : 'left';
    if (!freeToAct(f)) { out.push(input({})); continue; }
    if (gap(match) > 74) {
      out.push(input({ [toward]: true }));
      continue;
    }
    // In range: trade on a staggered rhythm, P2 half a cycle behind P1,
    // so the two build meter at the same pace and neither runs away with it.
    const beat = (frame + i * 24) % 48;
    if (beat === 0) {
      out.push(input({ jabPressed: true }));
    } else if (beat === 20) {
      out.push(input({ kickPressed: true }));
    } else {
      out.push(input({}));
    }
  }
  return out;
}

/** P1 hunts P2 down; P2 walks in but never attacks or blocks. */
function huntInputs(match, frame) {
  const out = [];
  for (let i = 0; i < 2; i += 1) {
    const f = match.fighters[i];
    const foe = match.fighters[1 - i];
    const toward = foe.x > f.x ? 'right' : 'left';
    if (!freeToAct(f)) { out.push(input({})); continue; }
    if (i === 0) {
      if (gap(match) > 70) out.push(input({ [toward]: true }));
      else out.push(input({ [frame % 2 === 0 ? 'jabPressed' : 'kickPressed']: true }));
    } else if (gap(match) > 90) {
      out.push(input({ [toward]: true }));
    } else {
      out.push(input({}));
    }
  }
  return out;
}

/** A fixed script of presses for the mid-fight shot, keyed by frame. */
const FIGHT_SCRIPT = [
  { at: 126, player: 0, press: 'jabPressed' },
  { at: 140, player: 1, press: 'jabPressed' },
  { at: 158, player: 0, press: 'kickPressed' },
  { at: 176, player: 1, press: 'kickPressed' },
  { at: 194, player: 0, press: 'jabPressed' },
  { at: 220, player: 0, press: 'kickPressed' },
  { at: 244, player: 1, press: 'jabPressed' },
  { at: 258, player: 0, press: 'jabPressed' },
];

function scriptInputs(match, frame) {
  const out = [input({}), input({})];
  // Both close the distance until they are in range.
  if (frame >= 70 && gap(match) > 66) {
    out[0] = input({ right: true });
    out[1] = input({ left: true });
  }
  // P2 holds a block while Bram's kick at frame 220 comes in.
  if (frame >= 212 && frame < 242) out[1] = input({ block: true });
  for (const s of FIGHT_SCRIPT) {
    if (s.at === frame) out[s.player] = input({ [s.press]: true });
  }
  return out;
}

/**
 * Set a fresh seeded match to the named scene and return the screen to draw
 * and the frozen animation clock for it.
 */
export function stageShot(name, seed) {
  const match = createMatch(seed);
  if (name === 'title') {
    return { match, screen: 'title', time: 3.2 };
  }
  if (name === 'fight') {
    for (let frame = 0; frame < 268; frame += 1) {
      stepMatch(match, scriptInputs(match, frame));
    }
    return { match, screen: 'game', time: 268 / 60 };
  }
  if (name === 'special') {
    let frame = 0;
    // Brawl until both fighters can afford their special.
    while (frame < 3000) {
      stepMatch(match, brawlInputs(match, frame));
      frame += 1;
      if (match.phase === 'roundEnd' || match.phase === 'matchEnd') break;
      if (match.phase === 'fight' && match.fighters[0].meter >= 50 && match.fighters[1].meter >= 50) break;
    }
    // Both specials, Wren's a beat after Bram's, then freeze mid-flight.
    // First both fighters step apart until the gap is wide, so the fireball
    // has open air to cross and Wren's dash does not swallow it at once.
    if (match.phase === 'fight') {
      let sep = 0;
      while (gap(match) < 260 && sep < 90) {
        stepMatch(match, [input({ left: true }), input({ right: true })]);
        frame += 1;
        sep += 1;
      }
      stepMatch(match, [input({ specialPressed: true }), input({})]);
      frame += 1;
      for (let i = 0; i < 7; i += 1) { stepMatch(match, [input({}), input({})]); frame += 1; }
      stepMatch(match, [input({}), input({ specialPressed: true })]);
      frame += 1;
      for (let i = 0; i < 15; i += 1) { stepMatch(match, [input({}), input({})]); frame += 1; }
    }
    return { match, screen: 'game', time: frame / 60 };
  }
  // 'ko' (and anything else): hunt until someone falls, then hold the frame.
  let frame = 0;
  while (frame < 3600) {
    stepMatch(match, huntInputs(match, frame));
    frame += 1;
    if (match.phase === 'roundEnd') break;
  }
  for (let i = 0; i < 45 && match.phase === 'roundEnd'; i += 1) {
    stepMatch(match, [input({}), input({})]);
    frame += 1;
  }
  return { match, screen: 'game', time: frame / 60 };
}
