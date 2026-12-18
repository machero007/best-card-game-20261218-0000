// All canvas drawing for Ember & Tide: the duelling table, illustrated cards,
// portraits, title and end screens. Pure drawing — game state lives in main.js
// and is only read here. Layout constants are exported for input hit-testing.

import { ELEMENTS, ABILITY_TEXT, effectivePower, laneTotal } from './cards.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const LANE_NAMES = ['HARBOUR LANE', 'MARKET LANE', 'TOWER LANE'];
export const laneRect = (i) => ({ x: 150 + i * 335, y: 104, w: 315, h: 352 });
export const END_TURN_BUTTON = { x: 1062, y: 528, w: 192, h: 74 };
export const RESTART_BUTTON = { x: 490, y: 560, w: 300, h: 66 };
export const DIFFICULTY_BUTTONS = [0, 1, 2].map((i) => ({ x: 240 + i * 280, y: 592, w: 260, h: 76 }));
export const RELIC_BUTTONS = [0, 1, 2].map((i) => ({ x: 190 + i * 310, y: 430, w: 290, h: 150 }));

export function handCardRect(index, count) {
  const w = 148, h = 208, gap = 10;
  const total = count * w + (count - 1) * gap;
  return { x: (VIEW_W - total) / 2 + index * (w + gap), y: 492, w, h };
}

const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, colour, align = 'center', weight = 'bold') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxWidth, lineHeight, size, colour, weight = 'normal') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  lines.slice(0, 3).forEach((l, i) => text(ctx, l, x, y + i * lineHeight, size, colour, 'center', weight));
  return lines.length;
}

// --- little drawn symbols -------------------------------------------------

export function drawElementSymbol(ctx, element, x, y, s, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = colour;
  ctx.beginPath();
  if (element === 'ember') {           // flame teardrop
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.8, -s * 0.1, s * 0.55, s * 0.75, 0, s * 0.85);
    ctx.bezierCurveTo(-s * 0.55, s * 0.75, -s * 0.8, -s * 0.1, 0, -s);
  } else if (element === 'tide') {     // wave crest
    ctx.moveTo(-s, s * 0.5);
    ctx.bezierCurveTo(-s * 0.4, -s * 0.9, s * 0.5, -s * 0.9, s, s * 0.1);
    ctx.bezierCurveTo(s * 0.4, s * 0.75, -s * 0.5, s * 0.9, -s, s * 0.5);
  } else if (element === 'grove') {    // leaf
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.9, -s * 0.4, s * 0.7, s * 0.7, 0, s);
    ctx.bezierCurveTo(-s * 0.7, s * 0.7, -s * 0.9, -s * 0.4, 0, -s);
  } else {                             // stone diamond
    ctx.moveTo(0, -s); ctx.lineTo(s * 0.75, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.75, 0);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

function drawHeart(ctx, x, y, s, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.85);
  ctx.bezierCurveTo(-s * 1.25, -s * 0.1, -s * 0.65, -s * 1.05, 0, -s * 0.4);
  ctx.bezierCurveTo(s * 0.65, -s * 1.05, s * 1.25, -s * 0.1, 0, s * 0.85);
  ctx.fill();
  ctx.restore();
}

// Creature portraits: a body, ears/horns/wings by kind, two bright eyes.
// Silhouette shapes only, so every card reads at contact-sheet size.
const ART_FEATURES = {
  imp: 'horns', fox: 'ears', golem: 'crown', phoenix: 'wings', turtle: 'shell',
  dancer: 'crest', sprite: 'wings', knight: 'helm', serpent: 'fins', whale: 'fins',
  archer: 'hood', oracle: 'crown', pup: 'ears', duelist: 'crest', treant: 'branches',
  witch: 'hood', twins: 'ears', bomber: 'cap', guard: 'helm', smith: 'horns',
  owl: 'ears', mountain: 'crown',
};

function drawCreature(ctx, card, x, y, w, h) {
  const el = ELEMENTS[card.element];
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, el.bright);
  grad.addColorStop(1, el.deep);
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  // distant hills / waves
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.quadraticCurveTo(x + w * 0.3, y + h * 0.55, x + w * 0.55, y + h * 0.8);
  ctx.quadraticCurveTo(x + w * 0.8, y + h * 0.6, x + w, y + h * 0.85);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();
  drawElementSymbol(ctx, card.element, x + w * 0.82, y + h * 0.2, h * 0.13, 'rgba(255,255,255,0.85)');

  const cx = x + w / 2, cy = y + h * 0.58, r = Math.min(w, h) * 0.3;
  const feature = ART_FEATURES[card.art] || 'ears';
  ctx.fillStyle = feature === 'wings' ? 'rgba(255,255,255,0.45)' : el.deep;
  if (feature === 'wings') {
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * r * 0.5, cy);
      ctx.quadraticCurveTo(cx + dir * r * 2.1, cy - r * 1.5, cx + dir * r * 1.9, cy + r * 0.5);
      ctx.quadraticCurveTo(cx + dir * r * 1.1, cy + r * 0.3, cx + dir * r * 0.6, cy + r * 0.8);
      ctx.closePath(); ctx.fill();
    }
  } else if (feature === 'branches' || feature === 'crest') {
    ctx.strokeStyle = el.deep;
    ctx.lineWidth = r * 0.22;
    ctx.lineCap = 'round';
    for (const dir of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * r * 0.4, cy - r * 0.7);
      ctx.lineTo(cx + dir * r * 1.15, cy - r * 1.75);
      ctx.stroke();
    }
  } else if (feature === 'shell') {
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.25, r * 1.45, Math.PI, 0);
    ctx.closePath(); ctx.fill();
  }
  // body
  ctx.fillStyle = el.deep;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.95, r * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();
  // headgear / ears / horns
  ctx.fillStyle = el.deep;
  if (feature === 'ears' || feature === 'horns') {
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * r * 0.45, cy - r * 0.8);
      ctx.lineTo(cx + dir * r * 1.05, cy - r * 1.8);
      ctx.lineTo(cx + dir * r * 0.95, cy - r * 0.35);
      ctx.closePath(); ctx.fill();
    }
  } else if (feature === 'hood' || feature === 'cap' || feature === 'helm') {
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.35, r * 1.02, Math.PI * 1.02, Math.PI * 1.98);
    ctx.closePath(); ctx.fill();
    if (feature === 'hood') {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 1.35); ctx.lineTo(cx + r * 0.55, cy - r * 2.0); ctx.lineTo(cx + r * 0.2, cy - r * 1.2);
      ctx.closePath(); ctx.fill();
    }
  } else if (feature === 'crown') {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    const top = cy - r * 1.05;
    ctx.moveTo(cx - r * 0.8, top);
    for (let i = 0; i <= 4; i++) ctx.lineTo(cx - r * 0.8 + i * r * 0.4, top - (i % 2 ? r * 0.15 : r * 0.55));
    ctx.lineTo(cx + r * 0.8, top + r * 0.3);
    ctx.lineTo(cx - r * 0.8, top + r * 0.3);
    ctx.closePath(); ctx.fill();
  } else if (feature === 'fins') {
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * r * 0.8, cy - r * 0.2);
      ctx.quadraticCurveTo(cx + dir * r * 1.8, cy - r * 0.9, cx + dir * r * 1.6, cy + r * 0.5);
      ctx.closePath(); ctx.fill();
    }
  }
  // belly + eyes
  ctx.fillStyle = el.pale;
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.48, r * 0.42, r * 0.46, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const dir of [-1, 1]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx + dir * r * 0.36, cy - r * 0.28, r * 0.19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.arc(cx + dir * r * 0.36, cy - r * 0.28, r * 0.1, 0, Math.PI * 2); ctx.fill();
  }
}

// --- cards ------------------------------------------------------------------

export function drawCardBack(ctx, x, y, w, h) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#312e81');
  grad.addColorStop(1, '#581c87');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.5;
  roundRect(ctx, x + 5, y + 5, w - 10, h - 10, 7);
  ctx.stroke();
  drawElementSymbol(ctx, 'ember', x + w * 0.34, y + h / 2, w * 0.17, '#fb923c');
  drawElementSymbol(ctx, 'tide', x + w * 0.66, y + h / 2, w * 0.17, '#38bdf8');
  ctx.restore();
}

export function drawCard(ctx, card, x, y, w, h, opts = {}) {
  const el = ELEMENTS[card.element];
  const s = w / 148;
  ctx.save();
  if (opts.dim) ctx.globalAlpha = 0.66;
  ctx.shadowColor = opts.selected ? 'rgba(251,191,36,0.95)' : 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = opts.selected ? 22 : 9;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = el.pale;
  roundRect(ctx, x, y, w, h, 12 * s);
  ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = opts.selected ? '#fbbf24' : el.deep;
  ctx.lineWidth = opts.selected ? 4 : 3;
  roundRect(ctx, x + 1.5, y + 1.5, w - 3, h - 3, 11 * s);
  ctx.stroke();
  // name banner
  ctx.fillStyle = el.deep;
  roundRect(ctx, x + 6 * s, y + 6 * s, w - 12 * s, 30 * s, 7 * s);
  ctx.fill();
  let nameSize = 17 * s;
  ctx.font = `bold ${nameSize}px ${FONT}`;
  while (ctx.measureText(card.name).width > w - 52 * s && nameSize > 10 * s) {
    nameSize -= 1;
    ctx.font = `bold ${nameSize}px ${FONT}`;
  }
  text(ctx, card.name, x + w / 2 + 8 * s, y + 22 * s, nameSize, '#ffffff');
  // art
  drawCreature(ctx, card, x + 8 * s, y + 42 * s, w - 16 * s, h * 0.36);
  // element strip
  ctx.fillStyle = el.mid;
  roundRect(ctx, x + 8 * s, y + 48 * s + h * 0.36, w - 16 * s, 20 * s, 6 * s);
  ctx.fill();
  text(ctx, el.label + (card.ability !== 'none' ? ' · ' + card.ability.toUpperCase() : ''),
    x + w / 2, y + 58 * s + h * 0.36, 12.5 * s, '#ffffff');
  if (h > 170) {
    const ability = ABILITY_TEXT[card.ability];
    if (ability) wrapText(ctx, ability, x + w / 2 - 12 * s, y + 82 * s + h * 0.36, w - 58 * s, 15 * s, 12.5 * s, el.ink, 'bold');
    else wrapText(ctx, card.flavour, x + w / 2 - 12 * s, y + 82 * s + h * 0.36, w - 58 * s, 15 * s, 12 * s, '#57534e', 'italic');
  }
  // cost gem, top-left
  ctx.fillStyle = '#2563eb';
  ctx.beginPath(); ctx.arc(x + 19 * s, y + 21 * s, 15 * s, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#bfdbfe'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, String(card.cost), x + 19 * s, y + 22 * s, 19 * s, '#ffffff');
  // power shield, bottom-right
  const px = x + w - 24 * s, py = y + h - 24 * s;
  ctx.fillStyle = '#b45309';
  ctx.beginPath();
  ctx.moveTo(px, py - 19 * s);
  ctx.lineTo(px + 16 * s, py - 12 * s);
  ctx.lineTo(px + 16 * s, py + 4 * s);
  ctx.quadraticCurveTo(px + 16 * s, py + 16 * s, px, py + 21 * s);
  ctx.quadraticCurveTo(px - 16 * s, py + 16 * s, px - 16 * s, py + 4 * s);
  ctx.lineTo(px - 16 * s, py - 12 * s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2.5; ctx.stroke();
  const shownPower = opts.effPower !== undefined ? opts.effPower : card.power;
  text(ctx, String(shownPower), px, py, 20 * s, shownPower > card.power ? '#fef08a' : '#ffffff');
  ctx.restore();
}

// --- table pieces -------------------------------------------------------------

function drawBackground(ctx) {
  const grad = ctx.createRadialGradient(640, 340, 120, 640, 380, 820);
  grad.addColorStop(0, '#1e3a4c');
  grad.addColorStop(0.55, '#14263b');
  grad.addColorStop(1, '#0b1020');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.strokeStyle = 'rgba(251,191,36,0.16)';
  ctx.lineWidth = 2;
  for (const r of [150, 235, 320]) {
    ctx.beginPath(); ctx.arc(640, 285, r, 0, Math.PI * 2); ctx.stroke();
  }
  drawElementSymbol(ctx, 'ember', 70, 640, 26, 'rgba(251,146,60,0.25)');
  drawElementSymbol(ctx, 'tide', 1212, 120, 26, 'rgba(56,189,248,0.25)');
  drawElementSymbol(ctx, 'grove', 1212, 640, 26, 'rgba(74,222,128,0.22)');
}

function drawPortrait(ctx, x, y, r, who) {
  const rival = who === 'rival';
  ctx.save();
  ctx.fillStyle = rival ? '#581c87' : '#115e59';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = rival ? '#e9d5ff' : '#ccfbf1';
  ctx.beginPath(); ctx.arc(x, y + r * 0.08, r * 0.52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = rival ? '#3b0764' : '#042f2e';
  ctx.beginPath(); ctx.arc(x, y - r * 0.28, r * 0.58, Math.PI, 0); ctx.fill();
  if (rival) { // Vex's horned circlet
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + dir * r * 0.5, y - r * 0.55);
      ctx.quadraticCurveTo(x + dir * r * 1.05, y - r * 0.95, x + dir * r * 0.9, y - r * 0.25);
      ctx.stroke();
    }
  }
  for (const dir of [-1, 1]) {
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.arc(x + dir * r * 0.2, y + r * 0.05, r * 0.07, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#111827'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (rival) ctx.arc(x, y + r * 0.42, r * 0.2, Math.PI * 1.15, Math.PI * 1.85);
  else ctx.arc(x, y + r * 0.22, r * 0.22, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  ctx.restore();
}

function drawHeartTotal(ctx, x, y, side, label) {
  drawHeart(ctx, x, y, 20, '#f43f5e');
  text(ctx, String(Math.max(0, side.heart)), x + 44, y + 1, 34, '#ffffff', 'left');
  text(ctx, label, x + 44, y + 30, 13, '#cbd5e1', 'left');
  if (side.shield > 0) {
    ctx.fillStyle = '#2563eb';
    ctx.beginPath(); ctx.arc(x - 36, y + 30, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#bfdbfe'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, '🛡' + side.shield, x - 36, y + 31, 14, '#ffffff');
  }
}

function drawEnergyOrbs(ctx, x, y, energy, maxEnergy) {
  for (let i = 0; i < Math.max(maxEnergy, energy); i++) {
    ctx.fillStyle = i < energy ? '#38bdf8' : 'rgba(148,163,184,0.35)';
    ctx.beginPath(); ctx.arc(x + i * 26, y, 10, 0, Math.PI * 2); ctx.fill();
    if (i < energy) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.arc(x + i * 26 - 3, y - 3, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  text(ctx, `ENERGY ${energy}/${maxEnergy}`, x - 12, y + 26, 14, '#bae6fd', 'left');
}

function drawDeckPile(ctx, x, y, side, label) {
  drawCardBack(ctx, x, y, 52, 72);
  text(ctx, String(side.deck.length), x + 26, y + 86, 17, '#ffffff');
  text(ctx, label, x + 26, y + 104, 11, '#cbd5e1');
  text(ctx, 'discard ' + side.discard.length, x + 26, y - 12, 12, '#94a3b8');
}

export function drawTable(ctx, game, ui) {
  drawBackground(ctx);
  const { player, rival } = game;

  // rival header: portrait, heart, hand backs, deck
  drawPortrait(ctx, 62, 52, 40, 'rival');
  text(ctx, 'CAPTAIN VEX', 116, 30, 21, '#e9d5ff', 'left');
  drawHeartTotal(ctx, 128, 64, rival, 'RIVAL HEART');
  const backW = 54, backGap = 8;
  const backsTotal = rival.hand.length * backW + (rival.hand.length - 1) * backGap;
  rival.hand.forEach((_, i) => drawCardBack(ctx, 640 - backsTotal / 2 + i * (backW + backGap), 10, backW, 76));
  text(ctx, `ROUND ${game.round}`, 1058, 30, 24, '#fde68a');
  text(ctx, game.difficultyLabel, 1058, 58, 14, '#cbd5e1');
  drawDeckPile(ctx, 1188, 8, rival, 'VEX DECK');

  // lanes
  for (let lane = 0; lane < 3; lane++) {
    const r = laneRect(lane);
    const hovered = ui.selected !== null && ui.hoverLane === lane;
    ctx.fillStyle = hovered ? 'rgba(251,191,36,0.20)' : 'rgba(15,23,42,0.55)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 16);
    ctx.fill();
    ctx.strokeStyle = hovered ? '#fbbf24' : 'rgba(148,163,184,0.45)';
    ctx.lineWidth = hovered ? 3.5 : 2;
    roundRect(ctx, r.x, r.y, r.w, r.h, 16);
    ctx.stroke();
    text(ctx, LANE_NAMES[lane], r.x + r.w / 2, r.y + 20, 17, '#e2e8f0');
    text(ctx, ['Q', 'W', 'E'][lane], r.x + 24, r.y + 20, 15, '#fbbf24');

    const drawLaneCards = (cards, foes, topY) => {
      const w = 104, h = 140, gap = 12;
      const total = cards.length * w + (cards.length - 1) * gap;
      cards.forEach((card, i) => {
        const cx = r.x + (r.w - total) / 2 + i * (w + gap);
        drawCard(ctx, card, cx, topY, w, h, { effPower: effectivePower(card, cards, foes) });
      });
      if (cards.length === 0) {
        ctx.strokeStyle = 'rgba(148,163,184,0.35)';
        ctx.setLineDash([6, 6]);
        roundRect(ctx, r.x + r.w / 2 - 52, topY, 104, 140, 10);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    };
    drawLaneCards(rival.lanes[lane], player.lanes[lane], r.y + 32);
    drawLaneCards(player.lanes[lane], rival.lanes[lane], r.y + 204);

    // lane totals badge between the two rows
    const pTotal = laneTotal(player.lanes[lane], rival.lanes[lane]);
    const rTotal = laneTotal(rival.lanes[lane], player.lanes[lane]);
    const badgeY = r.y + 188;
    ctx.fillStyle = '#0f172a';
    roundRect(ctx, r.x + r.w / 2 - 74, badgeY - 15, 148, 30, 15);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
    roundRect(ctx, r.x + r.w / 2 - 74, badgeY - 15, 148, 30, 15);
    ctx.stroke();
    text(ctx, String(rTotal), r.x + r.w / 2 - 42, badgeY, 24, rTotal > pTotal ? '#fda4af' : '#e2e8f0');
    text(ctx, '⚔', r.x + r.w / 2, badgeY, 20, '#fbbf24');
    text(ctx, String(pTotal), r.x + r.w / 2 + 42, badgeY, 24, pTotal > rTotal ? '#86efac' : '#e2e8f0');
  }

  // event log line
  if (game.log) text(ctx, game.log, 640, 466, 18, '#fde68a');

  // player corner: portrait, heart, energy, deck
  drawPortrait(ctx, 58, 560, 38, 'player');
  text(ctx, 'YOU', 108, 532, 20, '#99f6e4', 'left');
  drawHeartTotal(ctx, 120, 562, player, 'YOUR HEART');
  drawEnergyOrbs(ctx, 34, 632, player.energy, player.maxEnergy);
  drawDeckPile(ctx, 1178, 292, player, 'YOUR DECK');

  // player hand
  player.hand.forEach((card, i) => {
    const r = handCardRect(i, player.hand.length);
    const lift = ui.selected === i ? -16 : ui.hoverHand === i ? -10 : 0;
    drawCard(ctx, card, r.x, r.y + lift, r.w, r.h, {
      selected: ui.selected === i,
      dim: card.cost > player.energy && game.phase === 'play',
    });
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(r.x + r.w - 13, r.y + lift + 13, 11, 0, Math.PI * 2); ctx.fill();
    text(ctx, String(i + 1), r.x + r.w - 13, r.y + lift + 14, 14, '#fbbf24');
  });

  // end turn button
  const b = END_TURN_BUTTON;
  const active = game.phase === 'play';
  ctx.fillStyle = active ? '#b45309' : '#475569';
  roundRect(ctx, b.x, b.y, b.w, b.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 3;
  roundRect(ctx, b.x, b.y, b.w, b.h, 14);
  ctx.stroke();
  text(ctx, game.phase === 'reveal' ? 'CLASHING…' : 'END TURN', b.x + b.w / 2, b.y + 26, 25, '#ffffff');
  text(ctx, 'Space / Enter', b.x + b.w / 2, b.y + 54, 14, '#fde68a');
  text(ctx, 'Click a card, then a lane · M mute · R restart', 640, 710, 14, 'rgba(203,213,225,0.85)');

  // floating damage / heal numbers
  for (const f of ui.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.age / 1.4);
    text(ctx, f.label, f.x, f.y - f.age * 46, 34, f.colour);
    ctx.globalAlpha = 1;
  }
  if (game.banner) {
    ctx.fillStyle = 'rgba(2,6,23,0.72)';
    ctx.fillRect(0, 296, VIEW_W, 104);
    text(ctx, game.banner, 640, 348, 52, '#fde68a');
  }
}

// --- title, relic draft, end screens -----------------------------------------

export function drawTitle(ctx, game, showcase, hoverButton) {
  drawBackground(ctx);
  text(ctx, 'EMBER & TIDE', 640, 84, 84, '#fde68a');
  text(ctx, 'A three-lane card duel against Captain Vex', 640, 140, 26, '#e2e8f0', 'center', 'normal');
  showcase.forEach((card, i) => {
    ctx.save();
    ctx.translate(195 + i * 175, 356);
    ctx.rotate((i - 1.5) * 0.07);
    drawCard(ctx, card, -80, -112, 160, 224, {});
    ctx.restore();
  });
  // rules panel
  ctx.fillStyle = 'rgba(15,23,42,0.78)';
  roundRect(ctx, 800, 196, 430, 322, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(251,191,36,0.6)'; ctx.lineWidth = 2;
  roundRect(ctx, 800, 196, 430, 322, 16);
  ctx.stroke();
  text(ctx, 'HOW TO PLAY', 1015, 228, 24, '#fde68a');
  const rules = [
    'Play cards into 3 lanes with your energy.',
    'Energy grows by 1 every round (max 8).',
    'Then Vex answers, and lanes clash:',
    'the stronger lane deals the difference',
    'straight to the rival heart. First heart',
    'to fall loses the duel.',
    '',
    'Ember burns Grove · Grove drinks Tide',
    'Tide quenches Ember  (+1 power)',
    'Shield, burn, heal, draw, surge & echo',
    'abilities trigger as cards land.',
  ];
  rules.forEach((line, i) => text(ctx, line, 1015, 262 + i * 24, 18.5, '#e2e8f0', 'center', 'normal'));
  text(ctx, 'CHOOSE YOUR DUEL', 640, 562, 20, '#cbd5e1');
  const labels = [
    ['APPRENTICE', 'Vex heart 16 · gentle'],
    ['ADEPT', 'Vex heart 20 · fair fight'],
    ['ARCHMAGE', 'Vex heart 22 · +1 energy'],
  ];
  DIFFICULTY_BUTTONS.forEach((b, i) => {
    ctx.fillStyle = hoverButton === i ? '#92400e' : '#1e293b';
    roundRect(ctx, b.x, b.y, b.w, b.h, 14);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = hoverButton === i ? 4 : 2.5;
    roundRect(ctx, b.x, b.y, b.w, b.h, 14);
    ctx.stroke();
    text(ctx, labels[i][0], b.x + b.w / 2, b.y + 26, 25, '#ffffff');
    text(ctx, labels[i][1], b.x + b.w / 2, b.y + 56, 16, '#fde68a', 'center', 'normal');
  });
}

export const RELICS = [
  { id: 'heart', name: 'Emberheart Charm', text: 'Start with +6 heart (26 total).', symbol: 'ember' },
  { id: 'energy', name: 'Tideglass Phial', text: '+1 energy every round.', symbol: 'tide' },
  { id: 'draw', name: 'Grovebound Tome', text: 'Draw 1 extra card each round.', symbol: 'grove' },
];

export function drawRelicDraft(ctx, hoverButton) {
  drawBackground(ctx);
  text(ctx, 'CHOOSE A RELIC', 640, 150, 58, '#fde68a');
  text(ctx, 'One charm sails with you into the duel. Click, or press 1 · 2 · 3.', 640, 204, 24, '#e2e8f0', 'center', 'normal');
  RELIC_BUTTONS.forEach((b, i) => {
    const relic = RELICS[i];
    ctx.fillStyle = hoverButton === i ? 'rgba(146,64,14,0.9)' : 'rgba(15,23,42,0.85)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 16);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = hoverButton === i ? 4 : 2.5;
    roundRect(ctx, b.x, b.y, b.w, b.h, 16);
    ctx.stroke();
    drawElementSymbol(ctx, relic.symbol, b.x + b.w / 2, b.y + 42, 26, ELEMENTS[relic.symbol].bright);
    text(ctx, relic.name, b.x + b.w / 2, b.y + 88, 23, '#ffffff');
    wrapText(ctx, relic.text, b.x + b.w / 2, b.y + 120, b.w - 36, 20, 17, '#fde68a');
  });
}

export function drawEndScreen(ctx, game, won, showcase) {
  drawTable(ctx, game, { selected: null, hoverHand: -1, hoverLane: -1, floaters: [] });
  ctx.fillStyle = 'rgba(2,6,23,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (won) drawHeart(ctx, 640, 150, 52, '#f43f5e');
  else drawHeart(ctx, 640, 150, 52, '#475569');
  text(ctx, won ? 'VICTORY!' : 'DEFEAT', 640, 248, 76, won ? '#fde68a' : '#fda4af');
  text(ctx, won ? 'Captain Vex strikes her colours. The harbour is yours.'
                : 'Captain Vex takes the harbour… this time.',
    640, 302, 25, '#e2e8f0', 'center', 'normal');
  const stats = [
    `Final hearts — You ${Math.max(0, game.player.heart)} · Vex ${Math.max(0, game.rival.heart)}`,
    `Rounds fought ${game.round} · Cards played ${game.player.cardsPlayed} · Damage dealt ${game.player.damageDealt}`,
    `Difficulty ${game.difficultyLabel}${game.relicName ? ' · Relic: ' + game.relicName : ''}`,
  ];
  stats.forEach((line, i) => text(ctx, line, 640, 352 + i * 36, 24, '#ffffff'));
  showcase.forEach((card, i) => {
    ctx.save();
    ctx.translate(430 + i * 210, 508);
    ctx.rotate((i - 1) * 0.08);
    drawCard(ctx, card, -62, -44, 124, 88 + 62, {});
    ctx.restore();
  });
  const b = RESTART_BUTTON;
  ctx.fillStyle = '#b45309';
  roundRect(ctx, b.x, b.y + 66, b.w, b.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 3;
  roundRect(ctx, b.x, b.y + 66, b.w, b.h, 14);
  ctx.stroke();
  text(ctx, 'DUEL AGAIN  (R)', b.x + b.w / 2, b.y + 66 + b.h / 2, 26, '#ffffff');
}
