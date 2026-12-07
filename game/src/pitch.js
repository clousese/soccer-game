// pitch.js — draws the pitch: mowing stripes, white markings, the two
// goals with their nets, and the stands that frame the field.

import { PITCH, GOAL, PALETTE } from './config.js';

export function drawPitch(ctx, time) {
  const { x0, y0, x1, y1, cx, cy, w, h } = PITCH;

  // Mowing stripes, alternating light and dark green.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(x0 + (w / stripes) * i, y0, w / stripes + 1, h);
  }

  // The stands: dark banks above and below the pitch.
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(0, 0, ctx.canvas.width, y0 - 8);
  ctx.fillRect(0, y1 + 8, ctx.canvas.width, ctx.canvas.height - y1 - 8);

  // Pitch surround shadow.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(x0 - 2, y0 - 2, w + 4, h + 4);

  // White markings.
  ctx.strokeStyle = PALETTE.line;
  ctx.fillStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(x0, y0, w, h);                       // boundary
  ctx.beginPath(); ctx.moveTo(cx, y0); ctx.lineTo(cx, y1); ctx.stroke(); // halfway line
  ctx.beginPath(); ctx.arc(cx, cy, 78, 0, Math.PI * 2); ctx.stroke();    // centre circle
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();       // centre spot

  // Penalty boxes, six-yard boxes, spots and arcs, both ends.
  for (const dir of [-1, 1]) {
    const gx = dir === -1 ? x0 : x1;                    // goal-line x
    const bx = dir === -1 ? x0 : x1 - 150;              // box outer edge
    ctx.strokeRect(Math.min(bx, gx), cy - 105, 150, 210);
    const sx = dir === -1 ? x0 : x1 - 62;
    ctx.strokeRect(Math.min(sx, gx), cy - 58, 62, 116);
    const px = dir === -1 ? x0 + 108 : x1 - 108;        // penalty spot
    ctx.beginPath(); ctx.arc(px, cy, 4, 0, Math.PI * 2); ctx.fill();
    // Penalty arc, on the side away from the goal.
    ctx.beginPath();
    ctx.arc(px, cy, 62, dir === -1 ? -0.93 : Math.PI - 0.93, dir === -1 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    // Corner arcs.
    for (const cy2 of [y0, y1]) {
      ctx.beginPath();
      ctx.arc(gx, cy2, 14, dir === -1 ? (cy2 === y0 ? 0 : -Math.PI / 2) : (cy2 === y0 ? Math.PI / 2 : Math.PI), dir === -1 ? (cy2 === y0 ? Math.PI / 2 : 0) : (cy2 === y0 ? Math.PI : Math.PI * 1.5));
      ctx.stroke();
    }
  }

  drawGoals(ctx, time);
}

function drawGoals(ctx, time) {
  const { x0, y0, x1, y1, cy } = PITCH;
  for (const dir of [-1, 1]) {
    const gx = dir === -1 ? x0 : x1;
    const netX = dir === -1 ? gx - GOAL.depth : gx;
    // Net: pale hatch inside the goal frame.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(netX, cy - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const yy = cy - GOAL.halfHeight + (GOAL.halfHeight * 2 * i) / 4;
      ctx.beginPath(); ctx.moveTo(netX, yy); ctx.lineTo(netX + GOAL.depth, yy); ctx.stroke();
    }
    for (let i = 0; i <= 2; i++) {
      const xx = netX + (GOAL.depth * i) / 2;
      ctx.beginPath(); ctx.moveTo(xx, cy - GOAL.halfHeight); ctx.lineTo(xx, cy + GOAL.halfHeight); ctx.stroke();
    }
    // Posts and crossbar: thick white, with a soft glow.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(gx, cy - GOAL.halfHeight - 2); ctx.lineTo(gx, cy + GOAL.halfHeight + 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gx, cy - GOAL.halfHeight - 2); ctx.lineTo(gx + dir * -GOAL.depth, cy - GOAL.halfHeight - 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gx, cy + GOAL.halfHeight + 2); ctx.lineTo(gx + dir * -GOAL.depth, cy + GOAL.halfHeight + 2); ctx.stroke();
  }
}

// Where a team's goal mouth is: the line to attack and the centre to aim at.
export function goalMouth(teamIndex) {
  const { x0, x1, cy } = PITCH;
  const attackRight = teamIndex === 0; // Kites attack right in the first half
  const gx = attackRight ? x1 : x0;
  return { x: gx, y: cy, dir: attackRight ? 1 : -1 };
}

export function ownGoalMouth(teamIndex) {
  const { x0, x1, cy } = PITCH;
  const attackRight = teamIndex === 0;
  const gx = attackRight ? x0 : x1;
  return { x: gx, y: cy, dir: attackRight ? -1 : 1 };
}
