// Ember & Tide — game state and turn engine, plus the browser bootstrap.
// The engine functions (createGame, playPlayerCard, rivalTurn, resolveClash)
// are DOM-free so a headless test can play whole duels in Node; the canvas
// wiring at the bottom only runs in a browser.

import { cardTypeById, resolveLane } from './cards.js';
import { makeRng, freshSide, drawCards } from './deck.js';
import { DIFFICULTIES, chooseRivalPlays } from './ai.js';
import { drawTable, drawTitle, drawRelicDraft, drawEndScreen, RELICS } from './render.js';
import { tablePoint, handIndexAt, laneIndexAt, hitEndTurn, hitRestart, difficultyAt, relicAt, keyCommand } from './input.js';
import { unlockAudio, toggleMute, playSound } from './audio.js';

export const MAX_LANE_CARDS = 2;
export const MAX_HAND = 8;

// --- engine -------------------------------------------------------------------

export function createGame(seed, difficultyKey = 'adept', relicId = null) {
  const difficulty = DIFFICULTIES[difficultyKey];
  const rng = makeRng(seed);
  const playerHeart = 20 + (relicId === 'heart' ? 6 : 0);
  const game = {
    seed, difficultyKey, difficulty, difficultyLabel: difficulty.label,
    relicId, relicName: (RELICS.find((r) => r.id === relicId) || {}).name || '',
    rng, round: 1, phase: 'play', log: '', banner: '', winner: null,
    player: freshSide(makeRng(seed ^ 0x9e3779b9), playerHeart),
    rival: freshSide(makeRng(seed ^ 0x85ebca6b), difficulty.heart),
  };
  startRound(game, true);
  game.log = 'Round 1 — play cards into the lanes, then End Turn.';
  return game;
}

export function startRound(game, first = false) {
  const base = Math.min(2 + game.round, 8);
  game.player.maxEnergy = base + (game.relicId === 'energy' ? 1 : 0);
  game.rival.maxEnergy = base + game.difficulty.energyBonus;
  game.player.energy = game.player.maxEnergy;
  game.rival.energy = game.rival.maxEnergy;
  game.player.shield = 0;
  game.rival.shield = 0;
  game.phase = 'play';
  if (!first) {
    drawUpTo(game.player, 2 + (game.relicId === 'draw' ? 1 : 0));
    drawUpTo(game.rival, 2);
  }
}

function drawUpTo(side, count) {
  const room = Math.max(0, MAX_HAND - side.hand.length);
  return drawCards(side, Math.min(count, room));
}

// Heart damage through shield. Returns the heart damage actually dealt.
export function applyDamage(attacker, defender, amount) {
  const blocked = Math.min(defender.shield, amount);
  defender.shield -= blocked;
  const dealt = amount - blocked;
  defender.heart -= dealt;
  if (attacker) attacker.damageDealt += dealt;
  return dealt;
}

function triggerAbility(game, side, foe, card, events) {
  if (card.ability === 'shield') { side.shield += 3; events.push({ kind: 'shield', side, card }); }
  else if (card.ability === 'draw') { drawUpTo(side, 1); events.push({ kind: 'draw', side, card }); }
  else if (card.ability === 'burn') {
    const dealt = applyDamage(side, foe, 2);
    events.push({ kind: 'burn', side, card, dealt });
  } else if (card.ability === 'heal') {
    const healed = Math.min(3, side.maxHeart - side.heart);
    side.heart += healed;
    events.push({ kind: 'heal', side, card, healed });
  }
}

function checkWinner(game) {
  if (game.rival.heart <= 0 && game.player.heart <= 0) game.winner = game.player.heart >= game.rival.heart ? 'player' : 'rival';
  else if (game.rival.heart <= 0) game.winner = 'player';
  else if (game.player.heart <= 0) game.winner = 'rival';
  if (game.winner) game.phase = 'over';
  return game.winner;
}

// Play one of the player's hand cards into a lane. Returns an error string,
// or null on success (ability events are appended to `events`).
export function playPlayerCard(game, handIndex, lane, events = []) {
  if (game.phase !== 'play') return 'Wait for the clash.';
  const card = game.player.hand[handIndex];
  if (!card) return 'No such card.';
  if (card.cost > game.player.energy) return 'Not enough energy for ' + card.name + '.';
  if (game.player.lanes[lane].length >= MAX_LANE_CARDS) return 'That lane is full (2 cards).';
  game.player.hand.splice(handIndex, 1);
  game.player.energy -= card.cost;
  game.player.lanes[lane].push(card);
  game.player.cardsPlayed++;
  triggerAbility(game, game.player, game.rival, card, events);
  checkWinner(game);
  return null;
}

// Captain Vex answers with her whole turn; abilities trigger as she plays.
export function rivalTurn(game, events = []) {
  const plays = chooseRivalPlays(game, game.difficulty, game.rng);
  for (const play of plays) {
    game.rival.cardsPlayed++;
    triggerAbility(game, game.rival, game.player, play.card, events);
  }
  checkWinner(game);
  return plays;
}

// All three lanes clash at once; the stronger side deals the difference to
// the rival heart. Lane cards then go to their owners' discard piles.
export function resolveClash(game) {
  const results = [];
  for (let lane = 0; lane < 3; lane++) {
    const result = resolveLane(game.player.lanes[lane], game.rival.lanes[lane]);
    let dealt = 0;
    if (result.winner === 'player') dealt = applyDamage(game.player, game.rival, result.damage);
    else if (result.winner === 'rival') dealt = applyDamage(game.rival, game.player, result.damage);
    results.push({ lane, ...result, dealt });
    game.player.discard.push(...game.player.lanes[lane]);
    game.rival.discard.push(...game.rival.lanes[lane]);
    game.player.lanes[lane] = [];
    game.rival.lanes[lane] = [];
  }
  if (!checkWinner(game)) {
    game.round++;
    startRound(game);
  }
  return results;
}

// --- screenshot states ----------------------------------------------------------
// Deterministic composed boards for ?shot=title|table|win|loss&seed=N, so the
// entry screenshots are real renders of exactly the states they claim to show.

let shotUid = 900000;
const shotCard = (id) => ({ ...cardTypeById(id), uid: ++shotUid });

export function composeShotState(shot, seed) {
  const game = createGame(seed, 'adept', 'energy');
  if (shot === 'table') {
    game.round = 4;
    game.player.heart = 14; game.rival.heart = 11;
    game.player.energy = 2; game.player.maxEnergy = 7;
    game.rival.energy = 6; game.rival.maxEnergy = 6;
    game.player.shield = 3;
    game.player.hand = ['ash-phoenix', 'reef-knight', 'moss-pup', 'rain-archer', 'elder-treant'].map(shotCard);
    game.rival.hand = ['cinder-imp', 'mist-serpent', 'bloom-witch', 'obsidian-owl'].map(shotCard);
    game.player.lanes = [[shotCard('spark-fox')], [shotCard('vine-twins'), shotCard('puddle-sprite')], [shotCard('kiln-golem')]];
    game.rival.lanes = [[shotCard('thorn-duelist')], [shotCard('magma-turtle')], [shotCard('mist-serpent')]];
    game.player.discard = [shotCard('cinder-imp'), shotCard('moss-pup'), shotCard('pearl-oracle')];
    game.rival.discard = [shotCard('acorn-bomber'), shotCard('pebble-guard')];
    game.log = 'Round 4 — Grove drinks Tide in the Market Lane. Your move!';
  } else if (shot === 'win' || shot === 'loss') {
    game.round = 9;
    game.player.cardsPlayed = 17;
    game.player.damageDealt = shot === 'win' ? 23 : 12;
    game.player.heart = shot === 'win' ? 9 : 0;
    game.rival.heart = shot === 'win' ? 0 : 7;
    game.winner = shot === 'win' ? 'player' : 'rival';
    game.phase = 'over';
    game.log = '';
    game.player.hand = ['spark-fox', 'reef-knight', 'moss-pup'].map(shotCard);
    game.rival.hand = ['cinder-imp', 'mist-serpent'].map(shotCard);
  }
  return game;
}

const SHOWCASE = ['ash-phoenix', 'tide-whale', 'elder-treant', 'obsidian-owl'].map(shotCard);
const END_SHOWCASE = ['spark-fox', 'reef-knight', 'bloom-witch'].map(shotCard);

// --- browser wiring ---------------------------------------------------------------

if (typeof document !== 'undefined') {
  const canvas = document.getElementById('table');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || 1);

  let screen = 'title';            // title | relic | table | end
  let pendingDifficulty = 'adept';
  let game = composeShotState('table', seed);
  const ui = { selected: null, hoverHand: -1, hoverLane: -1, hoverButton: -1, floaters: [] };
  let turnToken = 0;
  let lastTime = performance.now();

  if (shot === 'title') screen = 'title';
  else if (shot === 'table') { screen = 'table'; ui.selected = 1; }
  else if (shot === 'win' || shot === 'loss') { game = composeShotState(shot, seed); screen = 'end'; }

  function addFloater(label, x, y, colour) {
    ui.floaters.push({ label, x, y, colour, age: 0 });
  }

  function announceAbilityEvents(events, who) {
    for (const event of events) {
      if (event.kind === 'burn') addFloater('-' + event.dealt + ' ♥', who === 'player' ? 210 : 210, who === 'player' ? 66 : 566, '#fb923c');
      if (event.kind === 'heal' && event.healed > 0) addFloater('+' + event.healed + ' ♥', 210, who === 'player' ? 566 : 66, '#4ade80');
      if (event.kind === 'shield') addFloater('🛡 +3', 210, who === 'player' ? 566 : 66, '#93c5fd');
    }
  }

  function beginDuel(relicId) {
    turnToken++;
    game = createGame((Date.now() % 2147483647) || 1, pendingDifficulty, relicId);
    ui.selected = null;
    ui.floaters = [];
    screen = 'table';
    playSound('play');
  }

  function finishIfOver() {
    if (!game.winner) return false;
    screen = 'end';
    playSound(game.winner === 'player' ? 'win' : 'loss');
    return true;
  }

  function tryPlay(handIndex, lane) {
    const events = [];
    const error = playPlayerCard(game, handIndex, lane, events);
    if (error) { game.log = error; playSound('deny'); return; }
    ui.selected = null;
    announceAbilityEvents(events, 'player');
    playSound(events.some((e) => e.kind === 'heal') ? 'heal' : 'play');
    game.log = 'Played into the ' + ['Harbour', 'Market', 'Tower'][lane] + ' Lane. Energy left: ' + game.player.energy + '.';
    finishIfOver();
  }

  function endTurn() {
    if (screen !== 'table' || game.phase !== 'play') return;
    const token = ++turnToken;
    game.phase = 'reveal';
    ui.selected = null;
    game.banner = 'CAPTAIN VEX ANSWERS…';
    game.log = '';
    setTimeout(() => {
      if (token !== turnToken) return;
      const events = [];
      const plays = rivalTurn(game, events);
      announceAbilityEvents(events, 'rival');
      game.banner = plays.length ? 'VEX PLAYS ' + plays.length + (plays.length === 1 ? ' CARD' : ' CARDS') : 'VEX HOLDS BACK';
      playSound('play');
      if (finishIfOver()) { game.banner = ''; return; }
      setTimeout(() => {
        if (token !== turnToken) return;
        game.banner = 'THE LANES CLASH!';
        const results = resolveClash(game);
        for (const r of results) {
          if (r.dealt > 0) {
            addFloater('-' + r.dealt + ' ♥', 307 + r.lane * 335, r.winner === 'player' ? 120 : 440,
              r.winner === 'player' ? '#86efac' : '#fda4af');
          }
        }
        playSound(results.some((r) => r.dealt > 0) ? 'hit' : 'pick');
        setTimeout(() => {
          if (token !== turnToken) return;
          game.banner = '';
          if (finishIfOver()) return;
          const won = results.filter((r) => r.winner === 'player').length;
          game.log = `Round ${game.round} — you took ${won} of 3 lanes last clash. Energy refilled.`;
        }, 950);
      }, 850);
    }, 750);
  }

  function restart() {
    turnToken++;
    screen = 'title';
    ui.selected = null;
    ui.floaters = [];
    game = composeShotState('table', seed);
  }

  canvas.addEventListener('mousemove', (event) => {
    const { x, y } = tablePoint(canvas, event);
    ui.hoverHand = screen === 'table' ? handIndexAt(game, x, y) : -1;
    ui.hoverLane = screen === 'table' ? laneIndexAt(x, y) : -1;
    ui.hoverButton = screen === 'title' ? difficultyAt(x, y) : screen === 'relic' ? relicAt(x, y) : -1;
    canvas.style.cursor = (ui.hoverHand >= 0 || ui.hoverButton >= 0) ? 'pointer' : 'default';
  });

  canvas.addEventListener('click', (event) => {
    unlockAudio();
    const { x, y } = tablePoint(canvas, event);
    if (screen === 'title') {
      const i = difficultyAt(x, y);
      if (i >= 0) { pendingDifficulty = ['apprentice', 'adept', 'archmage'][i]; screen = 'relic'; playSound('pick'); }
      return;
    }
    if (screen === 'relic') {
      const i = relicAt(x, y);
      if (i >= 0) beginDuel(RELICS[i].id);
      return;
    }
    if (screen === 'end') { if (hitRestart(x, y)) restart(); return; }
    if (game.phase !== 'play') return;
    if (hitEndTurn(x, y)) { endTurn(); return; }
    const hand = handIndexAt(game, x, y);
    if (hand >= 0) {
      ui.selected = ui.selected === hand ? null : hand;
      playSound('pick');
      return;
    }
    const lane = laneIndexAt(x, y);
    if (lane >= 0 && ui.selected !== null) tryPlay(ui.selected, lane);
  });

  window.addEventListener('keydown', (event) => {
    unlockAudio();
    const command = keyCommand(event.key);
    if (!command) return;
    if (command.type === 'mute') { game.log = toggleMute() ? 'Sound muted.' : 'Sound on.'; return; }
    if (command.type === 'restart') { restart(); return; }
    if (screen === 'title' && command.type === 'pick' && command.index < 3) {
      pendingDifficulty = ['apprentice', 'adept', 'archmage'][command.index];
      screen = 'relic';
      return;
    }
    if (screen === 'relic' && command.type === 'pick' && command.index < 3) { beginDuel(RELICS[command.index].id); return; }
    if (screen === 'end' && command.type === 'end-turn') { restart(); return; }
    if (screen !== 'table' || game.phase !== 'play') return;
    if (command.type === 'pick' && command.index < game.player.hand.length) {
      ui.selected = ui.selected === command.index ? null : command.index;
      playSound('pick');
    } else if (command.type === 'move' && game.player.hand.length) {
      const current = ui.selected === null ? 0 : ui.selected;
      ui.selected = (current + command.delta + game.player.hand.length) % game.player.hand.length;
    } else if (command.type === 'lane' && ui.selected !== null) tryPlay(ui.selected, command.index);
    else if (command.type === 'end-turn') endTurn();
    else if (command.type === 'deselect') ui.selected = null;
    if (command.type === 'end-turn' || event.key === ' ') event.preventDefault();
  });

  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    for (const f of ui.floaters) f.age += dt;
    ui.floaters = ui.floaters.filter((f) => f.age < 1.4);
    if (screen === 'title') drawTitle(ctx, game, SHOWCASE, ui.hoverButton);
    else if (screen === 'relic') drawRelicDraft(ctx, ui.hoverButton);
    else if (screen === 'end') drawEndScreen(ctx, game, game.winner === 'player', END_SHOWCASE);
    else drawTable(ctx, game, ui);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
