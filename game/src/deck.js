// Decks and deterministic randomness. A seeded generator keeps screenshot
// states and headless play-tests reproducible; live games seed from the clock
// once, at the moment the player presses start.

import { CARD_TYPES, cardTypeById } from './cards.js';

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
}

export function shuffled(list, rng) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// A 24-card duelling deck: every creature once, plus a second copy of the
// cheap openers so early rounds always have a play.
let instanceCounter = 0;
export function buildDeck(rng) {
  const ids = CARD_TYPES.map((c) => c.id);
  const extraOpeners = CARD_TYPES.filter((c) => c.cost <= 2).map((c) => c.id).slice(0, 2);
  const deck = shuffled(ids.concat(extraOpeners), rng)
    .map((id) => ({ ...cardTypeById(id), uid: ++instanceCounter }));
  return deck;
}

export function drawCards(side, count) {
  const drawn = [];
  for (let i = 0; i < count; i++) {
    if (side.deck.length === 0 && side.discard.length > 0) {
      side.deck = shuffled(side.discard, side.rng);
      side.discard = [];
    }
    if (side.deck.length === 0) break;
    const card = side.deck.pop();
    side.hand.push(card);
    drawn.push(card);
  }
  return drawn;
}

export function freshSide(rng, heart) {
  const side = {
    heart, maxHeart: heart, shield: 0, energy: 0, maxEnergy: 0,
    hand: [], deck: buildDeck(rng), discard: [], rng,
    lanes: [[], [], []], cardsPlayed: 0, damageDealt: 0,
  };
  drawCards(side, 5);
  return side;
}
