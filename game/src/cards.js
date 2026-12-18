// Card catalogue for Ember & Tide: three elements in a cycle
// (Ember burns Grove, Grove drinks Tide, Tide quenches Ember), each card with
// an energy cost, a power value, one ability, and art directions the renderer
// turns into a little canvas illustration. All names and creatures are original.

export const ELEMENTS = {
  ember: { label: 'EMBER', beats: 'grove', deep: '#7c1d12', mid: '#c2410c', bright: '#fb923c', pale: '#ffedd5', ink: '#431407' },
  tide:  { label: 'TIDE',  beats: 'ember', deep: '#0c3550', mid: '#0369a1', bright: '#38bdf8', pale: '#e0f2fe', ink: '#082f49' },
  grove: { label: 'GROVE', beats: 'tide',  deep: '#14532d', mid: '#15803d', bright: '#4ade80', pale: '#dcfce7', ink: '#052e16' },
  stone: { label: 'STONE', beats: null,    deep: '#3f3f46', mid: '#71717a', bright: '#d4d4d8', pale: '#f4f4f5', ink: '#18181b' },
};

export const ABILITY_TEXT = {
  none:   '',
  shield: 'Shield: block 3 heart damage this round',
  draw:   'Draw a card when played',
  burn:   'Burn: 2 damage to the rival heart',
  heal:   'Heal your heart for 3',
  surge:  'Surge: +3 power if this lane is losing',
  echo:   'Echo: +1 power for each ally in this lane',
};

// id, name, element, cost, power, ability, art kind, flavour line
const ROWS = [
  ['cinder-imp',    'Cinder Imp',    'ember', 1, 2, 'burn',   'imp',     'It giggles before it bites.'],
  ['spark-fox',     'Spark Fox',     'ember', 2, 3, 'none',   'fox',     'Nine tails, all of them lit.'],
  ['kiln-golem',    'Kiln Golem',    'ember', 4, 6, 'shield', 'golem',   'Fired once. Never cooled.'],
  ['ash-phoenix',   'Ash Phoenix',   'ember', 6, 8, 'heal',   'phoenix', 'Every ending is a warm-up.'],
  ['magma-turtle',  'Magma Turtle',  'ember', 3, 4, 'shield', 'turtle',  'Slow, patient, molten.'],
  ['flare-dancer',  'Flare Dancer',  'ember', 3, 3, 'surge',  'dancer',  'She only shines when behind.'],
  ['puddle-sprite', 'Puddle Sprite', 'tide',  1, 2, 'draw',   'sprite',  'Knows every shortcut home.'],
  ['reef-knight',   'Reef Knight',   'tide',  3, 5, 'shield', 'knight',  'His shield is a living reef.'],
  ['mist-serpent',  'Mist Serpent',  'tide',  4, 6, 'echo',   'serpent', 'It is never quite alone.'],
  ['tide-whale',    'Tide Whale',    'tide',  7, 10, 'heal',  'whale',   'The harbour moves for her.'],
  ['rain-archer',   'Rain Archer',   'tide',  2, 3, 'burn',   'archer',  'Arrows fall like weather.'],
  ['pearl-oracle',  'Pearl Oracle',  'tide',  2, 2, 'draw',   'oracle',  'She reads tomorrow in foam.'],
  ['moss-pup',      'Moss Pup',      'grove', 1, 3, 'none',   'pup',     'Good boy. Photosynthetic.'],
  ['thorn-duelist', 'Thorn Duelist', 'grove', 3, 5, 'surge',  'duelist', 'Polite until the third touch.'],
  ['elder-treant',  'Elder Treant',  'grove', 6, 9, 'shield', 'treant',  'Older than the road.'],
  ['bloom-witch',   'Bloom Witch',   'grove', 4, 5, 'heal',   'witch',   'Her garden argues back.'],
  ['vine-twins',    'Vine Twins',    'grove', 2, 2, 'echo',   'twins',   'One vine, two opinions.'],
  ['acorn-bomber',  'Acorn Bomber',  'grove', 2, 4, 'burn',   'bomber',  'Handle with extreme respect.'],
  ['pebble-guard',  'Pebble Guard',  'stone', 1, 1, 'shield', 'guard',   'Small rock. Big promise.'],
  ['rune-smith',    'Rune Smith',    'stone', 3, 4, 'draw',   'smith',   'Every hammer-strike a word.'],
  ['obsidian-owl',  'Obsidian Owl',  'stone', 4, 6, 'none',   'owl',     'It has seen your hand.'],
  ['mountain-heart','Mountain Heart','stone', 8, 12,'shield', 'mountain','The duel ends. It remains.'],
];

export const CARD_TYPES = ROWS.map(([id, name, element, cost, power, ability, art, flavour]) =>
  ({ id, name, element, cost, power, ability, art, flavour }));

export function cardTypeById(id) {
  return CARD_TYPES.find((c) => c.id === id);
}

export function elementBeats(attacker, defender) {
  return ELEMENTS[attacker] && ELEMENTS[attacker].beats === defender;
}

// Effective power of one played card inside a lane, given both sides' cards.
// Element advantage: +1 if this card's element beats any rival card here.
// Surge: +3 while its side trails in raw power. Echo: +1 per ally beside it.
export function effectivePower(card, allies, rivals) {
  let power = card.power;
  if (rivals.some((r) => elementBeats(card.element, r.element))) power += 1;
  if (card.ability === 'echo') power += Math.max(0, allies.length - 1);
  if (card.ability === 'surge') {
    const mine = allies.reduce((s, c) => s + c.power, 0);
    const theirs = rivals.reduce((s, c) => s + c.power, 0);
    if (mine < theirs) power += 3;
  }
  return power;
}

export function laneTotal(mine, theirs) {
  return mine.reduce((sum, card) => sum + effectivePower(card, mine, theirs), 0);
}

// Which side wins a lane and by how much heart damage (0 for a tie).
export function resolveLane(playerCards, rivalCards) {
  const playerTotal = laneTotal(playerCards, rivalCards);
  const rivalTotal = laneTotal(rivalCards, playerCards);
  return {
    playerTotal,
    rivalTotal,
    winner: playerTotal === rivalTotal ? 'tie' : playerTotal > rivalTotal ? 'player' : 'rival',
    damage: Math.abs(playerTotal - rivalTotal),
  };
}
