// The Archivist: a readable opponent. Its hand is face-up and its intent
// line telegraphs the plan, so the player can counter rather than guess.
import { cardTypeById } from "./cards.js";
import { canPlay, legalTargets } from "./state.js";

// Score a card for the Archivist: value, board presence, lethal first.
function scoreCard(state, type) {
  let score = type.cost * 2;
  if (type.kind === "creature") score += type.attack + type.health + (type.guard ? 2 : 0);
  if (type.effect === "burn3") score += state.player.health <= 3 ? 40 : 4;
  if (type.effect === "nova") score += state.player.board.length * 3;
  if (type.effect === "mend5") score += state.opponent.health <= 10 ? 7 : 1;
  if (state.suitsPlayedThisTurn.includes(type.suit)) score += 5; // chase Resonance
  return score;
}

export function chooseCardToPlay(state) {
  let best = -1;
  let bestScore = -Infinity;
  state.opponent.hand.forEach((card, index) => {
    if (!canPlay(state, "opponent", index)) return;
    const score = scoreCard(state, cardTypeById(card.typeId)) + state.rng() * 0.6;
    if (score > bestScore) { bestScore = score; best = index; }
  });
  return best;
}

// Attack plan: answer Guards, take favourable trades, otherwise go face.
// A creature that would die for nothing holds back when behind on board.
export function chooseAttack(state, creature) {
  const targets = legalTargets(state, "opponent");
  const foes = state.player.board.filter((c) => targets.creatures.includes(c.uid));
  const lethal = foes.find((c) => c.health <= creature.attack && c.attack < creature.health);
  if (lethal) return lethal.uid;
  const guard = foes.find((c) => c.guard);
  if (guard) return guard.uid;
  const bigThreat = foes.find((c) => c.attack >= 4 && c.health <= creature.attack + 1);
  if (bigThreat && state.player.board.length > state.opponent.board.length) return bigThreat.uid;
  if (targets.hero) {
    if (state.player.health <= creature.attack) return null; // lethal: face
    if (state.opponent.health < 9 && foes.length) {
      const weakest = [...foes].sort((a, b) => a.health - b.health)[0];
      if (weakest.health <= creature.attack) return weakest.uid;
    }
    return null;
  }
  return foes.length ? foes[0].uid : null;
}

// One honest sentence about what the Archivist is holding.
export function intentLine(state) {
  const hand = state.opponent.hand.map((c) => cardTypeById(c.typeId));
  if (hand.some((c) => c.effect === "burn3") && state.player.health <= 6)
    return "· it is saving a comet for your lantern…";
  if (hand.some((c) => c.effect === "nova") && state.player.board.length >= 2)
    return "· starlight gathers — a Nova Bloom is coming";
  const suits = hand.map((c) => c.suit);
  const pair = suits.find((s, i) => suits.indexOf(s) !== i);
  if (pair) return `· it holds a ${pair} pair and wants Resonance`;
  if (hand.some((c) => c.guard)) return "· thorns are being sharpened";
  if (state.opponent.health <= 8) return "· its lantern gutters — it will mend or burn";
  return "· it studies your board over steepled fingers";
}
