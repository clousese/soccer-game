// shots.js — deterministic staged scenes for screenshots. A URL like
// ?shot=play&seed=1 sets the game to one fixed moment and freezes it, so a
// screenshot is a reproducible render of the game's own code.
// Scenes: kickoff (teams in formation, 0–0), play (a pass travelling
// mid-move, 1–0), goal (the ball in the net, crowd roaring), end
// (the full-time screen, 3–2). The seed only varies the crowd dots.

import { PITCH, MATCH } from './config.js';
import { mulberry32, range } from './rng.js';
import { placeFormation, allPlayers } from './players.js';
import { placeBall, giveBall } from './ball.js';
import { makeConfetti } from './crowd.js';

function scatterPlayers(teams, rng, attackRight) {
  // Start from the formation, then nudge every outfield player into a
  // plausible mid-match spot, seeded so the scene is the same every run.
  placeFormation(teams, attackRight);
  for (const p of allPlayers(teams)) {
    if (p.role === 'GK') continue;
    const fwd = (p.team === 0) === attackRight ? 1 : -1;
    p.x += fwd * range(rng, 60, 260) + range(rng, -40, 40);
    p.y += range(rng, -120, 120);
    p.x = Math.max(PITCH.x0 + 16, Math.min(PITCH.x1 - 16, p.x));
    p.y = Math.max(PITCH.y0 + 16, Math.min(PITCH.y1 - 16, p.y));
    p.facing = fwd > 0 ? 0 : Math.PI;
    p.stamina = range(rng, 45, 100);
  }
}

export function applyShot(state, name, seed) {
  const rng = mulberry32(seed * 7919 + 13);
  state.frozen = true;
  state.banner = null;
  state.particles = [];
  state.scorers = [];

  if (name === 'kickoff') {
    state.phase = 'kickoff';
    state.phaseT = 0;
    state.clock = MATCH.totalSeconds;
    state.half = 1;
    state.score = [0, 0];
    state.attackRight = true;
    placeFormation(state.teams, true);
    placeBall(state.ball, PITCH.cx, PITCH.cy);
    const fw = state.teams[0].find((p) => p.role === 'FW');
    fw.x = PITCH.cx - 26; fw.y = PITCH.cy - 8;
    giveBall(state.ball, fw);
    fw.hasBall = true;
    state.controlled = fw;
    // No banner here: the formation and the ball at the centre spot tell
    // the story, and a banner would hide the ball.
    state.banner = null;
    state.crowd.excitement = 0.5;
    return;
  }

  if (name === 'play') {
    state.phase = 'play';
    state.clock = 48; // 1:12 gone, 48 seconds left, second half
    state.half = 2;
    state.score = [1, 0];
    state.attackRight = false; // teams swapped ends at half time
    state.scorers = ['Kites 9 — 12\''];
    scatterPlayers(state.teams, rng, false);
    // The Kites midfielder has the ball on the right wing, about to pass;
    // the Herons press, the Kites forward makes a run.
    const mf = state.teams[0].find((p) => p.role === 'MF');
    mf.x = 880; mf.y = 250; mf.facing = Math.PI - 0.3; // Kites attack left this half
    giveBall(state.ball, mf);
    mf.hasBall = true;
    state.controlled = mf;
    const fw = state.teams[0].find((p) => p.role === 'FW');
    fw.x = 1030; fw.y = 330; fw.facing = 0;
    const presser = state.teams[1].find((p) => p.role === 'MF');
    presser.x = 905; presser.y = 285;
    const df = state.teams[1].find((p) => p.role === 'DF');
    df.x = 990; df.y = 420;
    state.crowd.excitement = 0.7;
    return;
  }

  if (name === 'goal') {
    state.phase = 'goal';
    state.phaseT = 0;
    state.clock = 71;
    state.half = 2;
    state.score = [2, 1];
    state.attackRight = false;
    state.scorers = ['Kites 9 — 12\'', 'Herons 9 — 31\'', 'Kites 8 — 49\''];
    scatterPlayers(state.teams, rng, false);
    // The ball is in the back of the Herons' net (right-hand goal this half).
    const fw = state.teams[0].find((p) => p.role === 'FW');
    fw.x = PITCH.x1 - 90; fw.y = PITCH.cy + 10; fw.facing = 0;
    state.controlled = fw;
    placeBall(state.ball, PITCH.x1 + 8, PITCH.cy + 6);
    state.ball.vx = 0; state.ball.vy = 0;
    state.banner = { title: 'GOAL!', sub: 'Kites 8 — a rising shot into the top corner', alpha: 1 };
    state.crowd.excitement = 1;
    state.crowd.roar = 1;
    state.particles = makeConfetti(PITCH.x1 - 60, PITCH.cy, 90);
    return;
  }

  if (name === 'end') {
    state.phase = 'fulltime';
    state.clock = 0;
    state.half = 2;
    state.score = [3, 2];
    state.scorers = ['Kites 9 — 12\'', 'Herons 9 — 31\'', 'Kites 8 — 49\'', 'Herons 8 — 66\'', 'Kites 9 — 88\''];
    placeFormation(state.teams, false);
    placeBall(state.ball, PITCH.cx, PITCH.cy);
    state.crowd.excitement = 0.6;
    return;
  }

  // Unknown shot name: fall back to kickoff.
  applyShot(state, 'kickoff', seed);
}
