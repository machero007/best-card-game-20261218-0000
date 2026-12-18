// The rival duellist, Captain Vex. She plays after seeing your lanes, so her
// strength is tuned by difficulty: how much energy she gets, how greedily she
// values winning lanes, and how often she makes a careless play.

import { laneTotal } from './cards.js';

export const DIFFICULTIES = {
  apprentice: { label: 'APPRENTICE', heart: 16, energyBonus: 0, blunder: 0.35, blurb: 'A friendly first duel. Vex holds back.' },
  adept:      { label: 'ADEPT',      heart: 20, energyBonus: 0, blunder: 0.12, blurb: 'A fair fight, heart for heart.' },
  archmage:   { label: 'ARCHMAGE',   heart: 22, energyBonus: 1, blunder: 0.0,  blurb: 'Vex brings a bigger heart and extra energy.' },
};

// Score one candidate play: swinging a lane from losing to winning is worth
// the damage swing; piling onto a won lane is worth little; abilities that
// touch hearts or hands add a flat bonus.
function scorePlay(game, card, laneIndex) {
  const rival = game.rival, player = game.player;
  const before = laneTotal(rival.lanes[laneIndex], player.lanes[laneIndex])
               - laneTotal(player.lanes[laneIndex], rival.lanes[laneIndex]);
  const after = laneTotal(rival.lanes[laneIndex].concat(card), player.lanes[laneIndex])
              - laneTotal(player.lanes[laneIndex], rival.lanes[laneIndex].concat(card));
  let score = (after - before) * 2;
  if (before <= 0 && after > 0) score += 6;          // flipping a lane
  if (before > 0) score -= 3;                        // already winning it
  if (card.ability === 'burn') score += 4;
  if (card.ability === 'heal' && rival.heart < rival.maxHeart - 2) score += 3;
  if (card.ability === 'shield') score += 2;
  if (card.ability === 'draw') score += 2;
  score -= card.cost * 0.4;
  return score;
}

// Returns a list of {card, lane} plays Vex makes this round, spending energy.
export function chooseRivalPlays(game, difficulty, rng) {
  const plays = [];
  const rival = game.rival;
  let guard = 0;
  while (guard++ < 12) {
    const affordable = rival.hand.filter((c) => c.cost <= rival.energy);
    if (affordable.length === 0) break;
    let best = null;
    for (const card of affordable) {
      for (let lane = 0; lane < 3; lane++) {
        if (rival.lanes[lane].length >= 2) continue;
        const score = scorePlay(game, card, lane) + rng() * 1.5;
        if (!best || score > best.score) best = { card, lane, score };
      }
    }
    if (!best || best.score < 1) break;
    let chosen = best;
    if (rng() < difficulty.blunder) {
      const card = affordable[Math.floor(rng() * affordable.length)];
      const open = [0, 1, 2].filter((l) => rival.lanes[l].length < 2);
      if (open.length) chosen = { card, lane: open[Math.floor(rng() * open.length)] };
    }
    rival.hand = rival.hand.filter((c) => c.uid !== chosen.card.uid);
    rival.energy -= chosen.card.cost;
    rival.lanes[chosen.lane].push(chosen.card);
    plays.push(chosen);
  }
  return plays;
}
