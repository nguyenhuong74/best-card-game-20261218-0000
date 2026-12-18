// Card catalogue for Lantern Ledger: four suits, each with its own verb.
// Ember burns, Tide draws and mends, Thorn shields and guards, Star strikes afar.

export const SUITS = {
  ember: { label: "Ember", glyph: "♨", color: "#ff7a3c" },
  tide: { label: "Tide", glyph: "≋", color: "#38b6d3" },
  thorn: { label: "Thorn", glyph: "❧", color: "#7fc24f" },
  star: { label: "Star", glyph: "✦", color: "#ffd95e" },
};

// kind: "creature" stays on the board; "spell" resolves at once.
// effect names are interpreted by state.js (applyCardEffect).
export const CARD_TYPES = [
  { id: "cinder-imp", name: "Cinder Imp", suit: "ember", kind: "creature", cost: 1, attack: 2, health: 1,
    text: "On play: deal 1 damage to the rival lantern.", effect: "burn1" },
  { id: "lantern-fox", name: "Lantern Fox", suit: "ember", kind: "creature", cost: 2, attack: 3, health: 2,
    text: "Quick paws. A fine Resonance partner.", effect: null },
  { id: "ash-golem", name: "Ash Golem", suit: "ember", kind: "creature", cost: 4, attack: 5, health: 5,
    text: "It remembers every fire the library ever lost.", effect: null },
  { id: "tide-sprite", name: "Tide Sprite", suit: "tide", kind: "creature", cost: 1, attack: 1, health: 3,
    text: "On play: mend your lantern for 2.", effect: "mend2" },
  { id: "mist-oracle", name: "Mist Oracle", suit: "tide", kind: "creature", cost: 2, attack: 2, health: 2,
    text: "On play: draw a card.", effect: "draw1" },
  { id: "moonpool-serpent", name: "Moonpool Serpent", suit: "tide", kind: "creature", cost: 5, attack: 4, health: 7,
    text: "On play: draw a card and mend 2.", effect: "drawMend" },
  { id: "thorn-cub", name: "Thorn Cub", suit: "thorn", kind: "creature", cost: 1, attack: 2, health: 2,
    text: "On play: gain 2 shield.", effect: "shield2" },
  { id: "bramble-knight", name: "Bramble Knight", suit: "thorn", kind: "creature", cost: 3, attack: 3, health: 4,
    text: "Guard — answer it first.", effect: null, guard: true },
  { id: "rootbound-elder", name: "Rootbound Elder", suit: "thorn", kind: "creature", cost: 5, attack: 4, health: 8,
    text: "Guard. Mend 4 on play.", effect: "mend4", guard: true },
  { id: "star-moth", name: "Star Moth", suit: "star", kind: "creature", cost: 2, attack: 2, health: 1,
    text: "On play: deal 1 damage to the rival lantern.", effect: "burn1" },
  { id: "comet-archer", name: "Comet Archer", suit: "star", kind: "spell", cost: 3,
    text: "Deal 3 damage to the rival lantern.", effect: "burn3" },
  { id: "nova-bloom", name: "Nova Bloom", suit: "star", kind: "spell", cost: 4,
    text: "Deal 2 damage to every rival creature. Mend 3.", effect: "nova" },
  { id: "kindle", name: "Kindle", suit: "ember", kind: "spell", cost: 0,
    text: "Gain 1 energy this turn. Draw a card.", effect: "kindle" },
  { id: "mendlight", name: "Mendlight", suit: "tide", kind: "spell", cost: 1,
    text: "Mend your lantern for 5.", effect: "mend5" },
];

export const cardTypeById = (id) => CARD_TYPES.find((c) => c.id === id);

// Two copies of every design: a 28-card deck with real draw variance.
export function buildDeck(rng) {
  const deck = [];
  for (const type of CARD_TYPES) deck.push(type.id, type.id);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// Small deterministic RNG so seeded screenshots and replays match.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
