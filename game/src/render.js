// Everything Ember Clash shows: the Skyforge stage at dusk, two vector
// fighters posed by their state, hit sparks, and the HUD (health, meter,
// timer, round pips, banners). All art is drawn from code — no images.
import { ARENA, CANVAS, FIGHTER, MAX_HP, MAX_METER, SPECIAL_COST, STAGE } from './config.js';
import { MOVES } from './config.js';

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function disc(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function rr(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

/** The Skyforge: dusk sky, far peaks, a floating forge platform, lava glow. */
function drawStage(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS.height);
  sky.addColorStop(0, STAGE.skyTop);
  sky.addColorStop(0.45, STAGE.skyMid);
  sky.addColorStop(0.72, STAGE.skyLow);
  sky.addColorStop(1, STAGE.horizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

  // Low sun, half sunk behind the peaks.
  const sunGlow = ctx.createRadialGradient(700, 330, 10, 700, 330, 190);
  sunGlow.addColorStop(0, 'rgba(255, 210, 62, 0.85)');
  sunGlow.addColorStop(0.35, 'rgba(255, 122, 26, 0.45)');
  sunGlow.addColorStop(1, 'rgba(255, 122, 26, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(480, 120, 440, 340);
  disc(ctx, 700, 336, 46, '#ffd23e');

  // Far and near mountain ridges.
  ctx.fillStyle = STAGE.mountainFar;
  ctx.beginPath();
  ctx.moveTo(0, 400);
  ctx.lineTo(120, 300); ctx.lineTo(260, 380); ctx.lineTo(400, 290);
  ctx.lineTo(560, 390); ctx.lineTo(700, 310); ctx.lineTo(840, 385);
  ctx.lineTo(960, 320); ctx.lineTo(960, 540); ctx.lineTo(0, 540);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = STAGE.mountainNear;
  ctx.beginPath();
  ctx.moveTo(0, 430);
  ctx.lineTo(90, 360); ctx.lineTo(210, 425); ctx.lineTo(330, 350);
  ctx.lineTo(480, 430); ctx.lineTo(620, 365); ctx.lineTo(770, 430);
  ctx.lineTo(890, 370); ctx.lineTo(960, 420); ctx.lineTo(960, 540); ctx.lineTo(0, 540);
  ctx.closePath(); ctx.fill();

  // Lava glow under the platform, with a slow breathing pulse.
  const pulse = 0.55 + 0.18 * Math.sin(time * 0.9);
  const lava = ctx.createLinearGradient(0, ARENA.ground + 20, 0, CANVAS.height);
  lava.addColorStop(0, `rgba(255, 122, 26, ${pulse})`);
  lava.addColorStop(1, 'rgba(60, 10, 30, 0)');
  ctx.fillStyle = lava;
  ctx.fillRect(0, ARENA.ground + 20, CANVAS.width, CANVAS.height - ARENA.ground - 20);

  // The platform: stone top, dark face, molten cracks.
  ctx.fillStyle = STAGE.platformFace;
  ctx.beginPath();
  ctx.moveTo(ARENA.left - 26, ARENA.ground);
  ctx.lineTo(ARENA.right + 26, ARENA.ground);
  ctx.lineTo(ARENA.right - 40, CANVAS.height);
  ctx.lineTo(ARENA.left + 40, CANVAS.height);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = STAGE.platformTop;
  ctx.fillRect(ARENA.left - 26, ARENA.ground - 12, ARENA.right - ARENA.left + 52, 14);
  ctx.fillStyle = STAGE.platformEdge;
  ctx.fillRect(ARENA.left - 26, ARENA.ground - 12, ARENA.right - ARENA.left + 52, 3);
  // Molten cracks in the face.
  ctx.strokeStyle = STAGE.lava;
  ctx.lineWidth = 2;
  for (const [x, y, dx, dy] of [[180, 492, 26, 18], [430, 500, -20, 22], [690, 490, 30, 14], [820, 505, -26, 16]]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.stroke();
  }
  // Torches at both ends, flames flickering on a sine.
  for (const x of [ARENA.left + 8, ARENA.right - 8]) {
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(x - 3, ARENA.ground - 52, 6, 52);
    const fl = 1 + 0.25 * Math.sin(time * 7 + x);
    const flame = ctx.createRadialGradient(x, ARENA.ground - 62, 2, x, ARENA.ground - 62, 22 * fl);
    flame.addColorStop(0, '#fff3b0');
    flame.addColorStop(0.5, STAGE.torch);
    flame.addColorStop(1, 'rgba(255, 122, 26, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.arc(x, ARENA.ground - 62, 22 * fl, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Pose numbers for a fighter's body, from its state and animation clock.
 * Returns hip/shoulder/head heights, lean, limb targets and whether the
 * front arm or leg is extended for a strike.
 */
function poseFor(f, time) {
  const p = {
    crouch: 0, lean: 0, armReach: 0, armRaise: 0, legReach: 0, legRaise: 0,
    bob: Math.sin(time * 2.4 + f.index * 2) * 1.6, armSwing: 0, jumpTuck: 0,
  };
  const t = f.stateFrame;
  if (f.state === 'walk') {
    p.armSwing = Math.sin(f.walkCycle * 0.55) * 8;
    p.bob = Math.abs(Math.sin(f.walkCycle * 0.55)) * -2;
  } else if (f.state === 'jump') {
    p.jumpTuck = 1;
    p.lean = 0.12 * f.facing;
  } else if (f.state === 'block') {
    p.crouch = 12;
    p.lean = -0.08 * f.facing;
  } else if (f.state === 'hit') {
    p.lean = -0.28 * f.facing;
    p.armRaise = -14;
    p.crouch = 4;
  } else if (f.state === 'win') {
    p.armRaise = -34;
    p.bob = -Math.abs(Math.sin(time * 5)) * 5;
    p.lean = 0.06 * f.facing;
  } else if (f.state === 'attack' && f.attack) {
    const move = MOVES[f.attack.id];
    const fr = f.attack.frame;
    const active = fr >= move.startup && fr < move.startup + move.active;
    const windup = fr < move.startup ? fr / move.startup : 1;
    if (f.attack.id === 'jab') {
      p.armReach = active ? 34 : 12 * windup;
      p.lean = 0.14 * f.facing;
    } else if (f.attack.id === 'kick') {
      p.legReach = active ? 44 : 16 * windup;
      p.legRaise = active ? -34 : -10 * windup;
      p.lean = -0.1 * f.facing;
      p.armSwing = -10;
    } else {
      // Special: Bram throws with both arms, Wren lunges low.
      p.armReach = active ? 26 : 10 * windup;
      p.lean = 0.18 * f.facing;
      if (f.def.special === 'rush') { p.legReach = active ? 20 : 0; p.crouch = 6; }
    }
  }
  return p;
}

/** One fighter, drawn as posed vector shapes in its own colours. */
function drawFighter(ctx, f, time) {
  const c = f.def.colors;
  const bulk = f.def.build.bulk;
  const dir = f.facing;
  const p = poseFor(f, time);
  const feetY = f.y;
  const hipY = feetY - 56 + p.crouch - p.bob * 0.4;
  const shoulderY = hipY - 34 + p.crouch * 0.4;
  const headY = shoulderY - 16;
  const cx = f.x;

  ctx.save();
  // Soft shadow on the platform.
  const shadowW = 34 * bulk * (f.onGround ? 1 : 0.7);
  const shadowY = ARENA.ground + 4;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, shadowY, shadowW, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (f.state === 'ko') {
    // Lying flat: torso along the ground, head to one side, stars circling.
    const ly = ARENA.ground - 8;
    ctx.translate(cx, ly);
    ctx.rotate(dir * 0.06);
    rr(ctx, -46, -14, 92, 26, 12, c.main);
    rr(ctx, -46, -14, 92, 10, 8, c.dark);
    disc(ctx, 52 * dir, -6, 13, c.skin);
    disc(ctx, 52 * dir, -6, 13, 'rgba(0,0,0,0)');
    limb(ctx, -40, 4, -62, 12, 9, c.boots);
    limb(ctx, -36, 6, -58, 18, 9, c.boots);
    limb(ctx, 30 * dir, -2, 52 * dir, -14, 8, c.skin);
    for (let i = 0; i < 3; i += 1) {
      const a = time * 2 + (i * Math.PI * 2) / 3;
      disc(ctx, 52 * dir + Math.cos(a) * 24, -26 + Math.sin(a) * 8, 2.5, '#ffd23e');
    }
    ctx.restore();
    return;
  }

  const hipX = cx - p.lean * 30;
  const shoulderX = cx + p.lean * 26;
  const headX = shoulderX + p.lean * 18;

  // Back leg, then torso, then front leg, so the limbs layer correctly.
  const step = f.state === 'walk' ? Math.sin(f.walkCycle * 0.55) * 12 : 0;
  limb(ctx, hipX, hipY, cx - dir * 10 - step, feetY, 10 * bulk, c.dark);
  limb(ctx, cx - dir * 10 - step, feetY, cx - dir * 16 - step, feetY, 9 * bulk, c.boots);
  // Torso: a broad rounded slab, leaning with the pose.
  ctx.save();
  ctx.translate((hipX + shoulderX) / 2, (hipY + shoulderY) / 2);
  ctx.rotate(p.lean * 0.7);
  rr(ctx, -15 * bulk, -24, 30 * bulk, 48, 10, c.main);
  rr(ctx, -15 * bulk, -24, 30 * bulk, 14, 8, c.dark);
  // Molten / gale trim across the chest.
  ctx.fillStyle = c.accent;
  ctx.fillRect(-15 * bulk, 2, 30 * bulk, 3);
  ctx.restore();
  // Front leg: extended for a kick, tucked for a jump.
  const frontFootX = cx + dir * (12 + p.legReach) + step;
  const frontFootY = feetY + p.legRaise * (p.jumpTuck ? 0.7 : 1) - (p.jumpTuck ? 18 : 0);
  limb(ctx, hipX, hipY, cx + dir * 8, (hipY + feetY) / 2, 10 * bulk, c.main);
  limb(ctx, cx + dir * 8, (hipY + feetY) / 2, frontFootX, frontFootY, 9 * bulk, c.boots);
  // Back arm, swinging with the walk.
  limb(ctx, shoulderX, shoulderY + 4, shoulderX - dir * 16, shoulderY + 26 + p.armSwing, 8 * bulk, c.dark);
  limb(ctx, shoulderX - dir * 16, shoulderY + 26 + p.armSwing, shoulderX - dir * 20, shoulderY + 40 + p.armSwing, 7 * bulk, c.skin);
  // Front arm: extended for a punch, raised in victory, crossed in a block.
  const fistX = f.state === 'block'
    ? shoulderX + dir * 14
    : shoulderX + dir * (16 + p.armReach);
  const fistY = shoulderY + 10 + p.armRaise + (f.state === 'block' ? -4 : p.armReach * 0.12);
  limb(ctx, shoulderX, shoulderY + 4, (shoulderX + fistX) / 2, (shoulderY + fistY) / 2 + 4, 8 * bulk, c.main);
  limb(ctx, (shoulderX + fistX) / 2, (shoulderY + fistY) / 2 + 4, fistX, fistY, 7 * bulk, c.skin);
  disc(ctx, fistX, fistY, 7.5 * bulk, c.skin);
  if (f.def.build.pads) disc(ctx, shoulderX + dir * 4, shoulderY + 2, 9 * bulk, c.accent);
  // Head with each fighter's silhouette: horns for Bram, braid for Wren.
  disc(ctx, headX, headY, 12 * bulk, c.skin);
  if (f.def.build.horns) {
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.moveTo(headX - 10 * bulk, headY - 6);
    ctx.lineTo(headX - 20 * bulk, headY - 20);
    ctx.lineTo(headX - 4 * bulk, headY - 12);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(headX + 10 * bulk, headY - 6);
    ctx.lineTo(headX + 20 * bulk, headY - 20);
    ctx.lineTo(headX + 4 * bulk, headY - 12);
    ctx.closePath(); ctx.fill();
    rr(ctx, headX - 12 * bulk, headY - 14, 24 * bulk, 7, 3, c.dark);
  }
  if (f.def.build.scarf) {
    // A teal scarf streaming behind, waving on a sine.
    const wave = Math.sin(time * 6 + f.index) * 5;
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.moveTo(headX - dir * 8, headY + 2);
    ctx.lineTo(headX - dir * 34, headY - 2 + wave);
    ctx.lineTo(headX - dir * 30, headY + 10 + wave);
    ctx.lineTo(headX - dir * 6, headY + 10);
    ctx.closePath(); ctx.fill();
    // Braid down the back.
    limb(ctx, headX - dir * 6, headY + 8, headX - dir * 14, headY + 30, 5, c.hair);
    disc(ctx, headX - dir * 14, headY + 32, 4, c.accent);
  }
  // Eyes: two dots looking toward the foe.
  disc(ctx, headX + dir * 4, headY - 2, 1.8, '#1a1a1a');
  disc(ctx, headX + dir * 8, headY - 2, 1.8, '#1a1a1a');
  ctx.restore();
}

function drawProjectile(ctx, p, time) {
  const flicker = 1 + 0.2 * Math.sin(time * 18 + p.x);
  const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 26 * flicker);
  glow.addColorStop(0, '#fff3b0');
  glow.addColorStop(0.45, '#ffb347');
  glow.addColorStop(1, 'rgba(255, 122, 26, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 26 * flicker, 0, Math.PI * 2);
  ctx.fill();
  disc(ctx, p.x, p.y, 9, '#ffd23e');
  disc(ctx, p.x - Math.sign(p.vx) * 8, p.y + 3, 5, '#ff7a1a');
}

function drawParticles(ctx, match) {
  for (const pt of match.particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    if (pt.kind === 'spark') {
      ctx.strokeStyle = pt.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = pt.size * 0.7;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x - pt.vx * 1.6, pt.y - pt.vy * 1.6);
      ctx.stroke();
    } else if (pt.kind === 'ember') {
      ctx.globalAlpha = alpha * 0.9;
      disc(ctx, pt.x, pt.y, pt.size, pt.color);
    } else {
      ctx.globalAlpha = alpha * 0.4;
      disc(ctx, pt.x, pt.y, pt.size, pt.color);
    }
  }
  ctx.globalAlpha = 1;
}

function drawFloats(ctx, match) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px system-ui, sans-serif';
  for (const fl of match.floats) {
    ctx.globalAlpha = Math.min(1, fl.life / 20);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, fl.x, fl.y);
  }
  ctx.globalAlpha = 1;
}

function drawBar(ctx, x, y, w, h, frac, ghostFrac, color, flip) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  rr(ctx, x - 2, y - 2, w + 4, h + 4, 4, 'rgba(0, 0, 0, 0.55)');
  const gw = w * Math.max(0, Math.min(1, ghostFrac));
  const fw = w * Math.max(0, Math.min(1, frac));
  if (flip) {
    ctx.fillStyle = '#f5f5f5';
    ctx.fillRect(x + w - gw, y, gw, h);
    ctx.fillStyle = color;
    ctx.fillRect(x + w - fw, y, fw, h);
  } else {
    ctx.fillStyle = '#f5f5f5';
    ctx.fillRect(x, y, gw, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, fw, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}

function drawPips(ctx, x, y, won, color) {
  for (let i = 0; i < 2; i += 1) {
    ctx.beginPath();
    ctx.arc(x + i * 18, y, 6, 0, Math.PI * 2);
    ctx.fillStyle = i < won ? color : 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawHud(ctx, match) {
  const [a, b] = match.fighters;
  const barW = 330;
  const barY = 26;
  // Bram, left.
  ctx.textAlign = 'left';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(a.def.name, 40, barY - 6);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText(a.def.title, 40, barY + 44);
  drawBar(ctx, 40, barY, barW, 18, a.hp / MAX_HP, a.hpGhost / MAX_HP, a.hp <= 25 ? '#ff453a' : '#ffb347', false);
  drawBar(ctx, 40, barY + 24, barW, 7, a.meter / MAX_METER, a.meter / MAX_METER, a.meter >= SPECIAL_COST ? '#7fe8d8' : '#4d8f8a', false);
  drawPips(ctx, 40, barY + 52, a.roundsWon, '#ffb347');
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = a.meter >= SPECIAL_COST ? '#7fe8d8' : 'rgba(255,255,255,0.45)';
  ctx.fillText(a.meter >= SPECIAL_COST ? `${a.def.specialName.toUpperCase()} READY — H` : 'METER', 40, barY + 68);

  // Wren, right.
  ctx.textAlign = 'right';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(b.def.name, CANVAS.width - 40, barY - 6);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText(b.def.title, CANVAS.width - 40, barY + 44);
  drawBar(ctx, CANVAS.width - 40 - barW, barY, barW, 18, b.hp / MAX_HP, b.hpGhost / MAX_HP, b.hp <= 25 ? '#ff453a' : '#7fe8d8', true);
  drawBar(ctx, CANVAS.width - 40 - barW, barY + 24, barW, 7, b.meter / MAX_METER, b.meter / MAX_METER, b.meter >= SPECIAL_COST ? '#ffb347' : '#4d8f8a', true);
  drawPips(ctx, CANVAS.width - 40 - 30, barY + 52, b.roundsWon, '#7fe8d8');
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = b.meter >= SPECIAL_COST ? '#ffb347' : 'rgba(255,255,255,0.45)';
  ctx.fillText(b.meter >= SPECIAL_COST ? `${b.def.specialName.toUpperCase()} READY — /` : 'METER', CANVAS.width - 40, barY + 68);

  // Timer medallion.
  const cx = CANVAS.width / 2;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.arc(cx, 44, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(match.timeLeft / 60)), cx, 53);
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText(`ROUND ${match.round}`, cx, 88);
}

function drawBanner(ctx, match) {
  if (!match.banner || match.banner.time <= 0) return;
  const { text, sub } = match.banner;
  const cx = CANVAS.width / 2;
  const cy = 200;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#fff';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText(text, cx, cy);
  ctx.shadowBlur = 0;
  if (sub) {
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(sub, cx, cy + 34);
  }
  ctx.restore();
}

/** The title screen: logo, both fighters on the stage, controls, prompt. */
function drawTitle(ctx, match, time) {
  drawStage(ctx, time);
  const [a, b] = match.fighters;
  drawFighter(ctx, { ...a, x: 150, y: ARENA.ground, state: 'idle', stateFrame: 0, facing: 1, walkCycle: 0, onGround: true }, time);
  drawFighter(ctx, { ...b, x: 810, y: ARENA.ground, state: 'idle', stateFrame: 0, facing: -1, walkCycle: 0, onGround: true }, time);
  ctx.fillStyle = 'rgba(10, 6, 20, 0.45)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

  ctx.textAlign = 'center';
  const grad = ctx.createLinearGradient(0, 70, 0, 150);
  grad.addColorStop(0, '#ffd23e');
  grad.addColorStop(1, '#ff7a1a');
  ctx.fillStyle = grad;
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 24;
  ctx.fillText('EMBER CLASH', CANVAS.width / 2, 140);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('A two-player fighting game on one keyboard', CANVAS.width / 2, 172);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('BRAM — the Forge-Brawler', 150, 330);
  ctx.fillStyle = '#7fe8d8';
  ctx.fillText('WREN — the Gale-Dancer', 810, 330);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('VS', CANVAS.width / 2, 336);

  // Controls, centred in the clear middle of the stage.
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('P1 — BRAM · A / D move · W jump · S block · F jab · G kick · H special', CANVAS.width / 2, 396);
  ctx.fillStyle = '#7fe8d8';
  ctx.fillText('P2 — WREN · ← / → move · ↑ jump · ↓ block · , jab · . kick · / special', CANVAS.width / 2, 422);
  ctx.textAlign = 'center';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText('Best of 3 rounds · 60 seconds a round · land hits to charge your special', CANVAS.width / 2, 470);
  const blink = Math.sin(time * 4) > -0.2;
  if (blink) {
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('PRESS ENTER OR CLICK TO FIGHT', CANVAS.width / 2, 510);
  }
}

/** The match-end screen: winner posed, rematch prompt. */
function drawMatchEnd(ctx, match, time) {
  const w = match.fighters[match.matchWinner];
  ctx.fillStyle = 'rgba(10, 6, 20, 0.45)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('The Skyforge has a champion.', CANVAS.width / 2, 120);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText(`${match.fighters[0].def.name} ${match.fighters[0].roundsWon} — ${match.fighters[1].roundsWon} ${match.fighters[1].def.name}`, CANVAS.width / 2, 420);
  const blink = Math.sin(time * 4) > -0.2;
  if (blink) {
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('PRESS ENTER OR CLICK FOR A REMATCH', CANVAS.width / 2, 460);
  }
}

/**
 * Draw one frame. `screen` is 'title' or 'game'; `time` is seconds of
 * animation clock (frozen for a staged screenshot, running in live play).
 */
export function drawScene(ctx, match, screen, time) {
  ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
  if (screen === 'title') {
    drawTitle(ctx, match, time);
    return;
  }
  ctx.save();
  if (match.shake > 0.4) {
    ctx.translate(Math.sin(time * 91) * match.shake, Math.cos(time * 113) * match.shake * 0.7);
  }
  drawStage(ctx, time);
  for (const p of match.projectiles) drawProjectile(ctx, p, time);
  for (const f of match.fighters) drawFighter(ctx, f, time);
  drawParticles(ctx, match);
  drawFloats(ctx, match);
  ctx.restore();
  drawHud(ctx, match);
  drawBanner(ctx, match);
  if (match.phase === 'matchEnd') drawMatchEnd(ctx, match, time);
}
