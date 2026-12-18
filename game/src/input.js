// Mouse and keyboard hit-testing against the layout render.js exports.
// main.js owns what a hit means; this file only answers "what is under the
// pointer" and "which command does this key mean".

import {
  laneRect, handCardRect, END_TURN_BUTTON, RESTART_BUTTON,
  DIFFICULTY_BUTTONS, RELIC_BUTTONS, VIEW_W, VIEW_H,
} from './render.js';

export function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

// Convert a browser mouse event into 1280x720 table coordinates.
export function tablePoint(canvas, event) {
  const box = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - box.left) * VIEW_W / box.width,
    y: (event.clientY - box.top) * VIEW_H / box.height,
  };
}

export function handIndexAt(game, x, y) {
  for (let i = game.player.hand.length - 1; i >= 0; i--) {
    const r = handCardRect(i, game.player.hand.length);
    if (pointInRect(x, y, { ...r, y: r.y - 30 })) return i;
  }
  return -1;
}

export function laneIndexAt(x, y) {
  for (let i = 0; i < 3; i++) if (pointInRect(x, y, laneRect(i))) return i;
  return -1;
}

export function buttonIndexAt(buttons, x, y) {
  for (let i = 0; i < buttons.length; i++) if (pointInRect(x, y, buttons[i])) return i;
  return -1;
}

export const hitEndTurn = (x, y) => pointInRect(x, y, END_TURN_BUTTON);
export const hitRestart = (x, y) => pointInRect(x, y, { ...RESTART_BUTTON, y: RESTART_BUTTON.y + 66 });
export const difficultyAt = (x, y) => buttonIndexAt(DIFFICULTY_BUTTONS, x, y);
export const relicAt = (x, y) => buttonIndexAt(RELIC_BUTTONS, x, y);

// Keyboard commands: digits pick hand cards (or relics), Q/W/E pick a lane,
// Space/Enter ends the turn, arrows move the selection, R restarts, M mutes.
export function keyCommand(key) {
  if (/^[1-9]$/.test(key)) return { type: 'pick', index: Number(key) - 1 };
  const lane = { q: 0, w: 1, e: 2 }[key.toLowerCase()];
  if (lane !== undefined) return { type: 'lane', index: lane };
  if (key === ' ' || key === 'Enter') return { type: 'end-turn' };
  if (key === 'ArrowLeft') return { type: 'move', delta: -1 };
  if (key === 'ArrowRight') return { type: 'move', delta: 1 };
  if (key.toLowerCase() === 'r') return { type: 'restart' };
  if (key.toLowerCase() === 'm') return { type: 'mute' };
  if (key === 'Escape') return { type: 'deselect' };
  return null;
}
