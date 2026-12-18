// Match state and rules for Lantern Ledger. Pure logic, no DOM:
// main.js renders this state and ai.js plans the Archivist's turn from it.
import { buildDeck, cardTypeById, mulberry32 } from "./cards.js";

export const HERO_HEALTH = 24;
export const BOARD_LIMIT = 4;
export const HAND_LIMIT = 6;

let uidCounter = 1;
const nextUid = () => uidCounter++;

function makeSide(rng) {
  return {
    health: HERO_HEALTH, shield: 0, energy: 0, maxEnergy: 0,
    deck: buildDeck(rng), hand: [], board: [],
  };
}

export function createMatch(seed = Date.now() % 100000) {
  uidCounter = 1;
  const rng = mulberry32(seed);
  const state = {
    seed, rng, round: 1, turn: "player", phase: "playing",
    player: makeSide(rng), opponent: makeSide(rng),
    suitsPlayedThisTurn: [], selectedCreature: null, focusedHand: 0,
    log: [], stats: { cardsPlayed: 0, resonances: 0, damageDealt: 0 },
    message: "Choose a glowing card, then end your turn.",
  };
  drawCards(state, "player", 5);
  drawCards(state, "opponent", 5);
  beginTurn(state, "player");
  pushLog(state, "The Archivist opens the ledger. Your move, Keeper.", "good");
  return state;
}

export function pushLog(state, text, tone = "") {
  state.log.unshift({ text, tone });
  state.log = state.log.slice(0, 5);
}

export function drawCards(state, who, count) {
  const side = state[who];
  for (let i = 0; i < count; i++) {
    if (side.deck.length === 0) { // empty ledger: fatigue bites
      damageHero(state, who, 1, "The empty ledger bites");
      continue;
    }
    if (side.hand.length >= HAND_LIMIT) { side.deck.pop(); continue; }
    side.hand.push({ uid: nextUid(), typeId: side.deck.pop() });
  }
}

export function beginTurn(state, who) {
  const side = state[who];
  if (who === "player") state.round = Math.min(state.round, 99);
  side.maxEnergy = Math.min(7, side.maxEnergy + 1);
  if (side.maxEnergy < 3) side.maxEnergy = 3; // opening turns must allow real plays
  side.energy = side.maxEnergy;
  for (const creature of side.board) creature.ready = true;
  state.suitsPlayedThisTurn = [];
  state.selectedCreature = null;
  if (state.round > 1 || who === "opponent") drawCards(state, who, 1);
}

export function canPlay(state, who, handIndex) {
  if (state.phase !== "playing" || state.turn !== who) return false;
  const side = state[who];
  const card = side.hand[handIndex];
  if (!card) return false;
  const type = cardTypeById(card.typeId);
  if (type.cost > side.energy) return false;
  if (type.kind === "creature" && side.board.length >= BOARD_LIMIT) return false;
  return true;
}

// Plays a hand card; returns a list of event strings for animation/log.
export function playCard(state, who, handIndex) {
  const side = state[who];
  const foe = who === "player" ? "opponent" : "player";
  const [card] = side.hand.splice(handIndex, 1);
  const type = cardTypeById(card.typeId);
  side.energy -= type.cost;
  const events = [];
  const actor = who === "player" ? "You play" : "Archivist plays";
  events.push(`${actor} ${type.name}.`);
  if (type.kind === "creature") {
    side.board.push({
      uid: card.uid, typeId: type.id, attack: type.attack,
      health: type.health, maxHealth: type.health, ready: false, guard: Boolean(type.guard),
    });
  }
  applyCardEffect(state, who, foe, type, events);
  // Resonance: second card of one suit in a turn strikes and draws.
  if (state.suitsPlayedThisTurn.includes(type.suit)) {
    state.suitsPlayedThisTurn = state.suitsPlayedThisTurn.filter((s) => s !== type.suit);
    damageHero(state, foe, 2, "Resonance");
    drawCards(state, who, 1);
    if (who === "player") state.stats.resonances++;
    events.push(`Resonance! ${type.suit} echoes for 2 and a drawn card.`);
  } else {
    state.suitsPlayedThisTurn.push(type.suit);
  }
  if (who === "player") state.stats.cardsPlayed++;
  sweepDead(state, events);
  checkEnd(state);
  return events;
}

function applyCardEffect(state, who, foe, type, events) {
  const side = state[who];
  switch (type.effect) {
    case "burn1": damageHero(state, foe, 1, type.name); break;
    case "burn3": damageHero(state, foe, 3, type.name); break;
    case "mend2": mendHero(state, who, 2); break;
    case "mend4": mendHero(state, who, 4); break;
    case "mend5": mendHero(state, who, 5); break;
    case "shield2": side.shield += 2; events.push(`${type.name} raises 2 shield.`); break;
    case "draw1": drawCards(state, who, 1); break;
    case "drawMend": drawCards(state, who, 1); mendHero(state, who, 2); break;
    case "kindle": side.energy += 1; drawCards(state, who, 1); break;
    case "nova":
      for (const creature of state[foe].board) creature.health -= 2;
      mendHero(state, who, 3);
      events.push("Nova Bloom scorches the rival board.");
      break;
    default: break;
  }
}

export function damageHero(state, who, amount, source) {
  const side = state[who];
  const absorbed = Math.min(side.shield, amount);
  side.shield -= absorbed;
  const dealt = amount - absorbed;
  side.health -= dealt;
  if (who === "opponent") state.stats.damageDealt += dealt;
  if (source) pushLog(state, `${source}: ${who === "player" ? "your" : "Archivist"} lantern −${dealt}${absorbed ? ` (shield −${absorbed})` : ""}.`, who === "player" ? "bad" : "good");
  checkEnd(state);
  return dealt;
}

export function mendHero(state, who, amount) {
  const side = state[who];
  side.health = Math.min(HERO_HEALTH, side.health + amount);
}

// Legal attack targets for a ready creature: Guards first, else anything.
export function legalTargets(state, who) {
  const foe = who === "player" ? "opponent" : "player";
  const guards = state[foe].board.filter((c) => c.guard);
  const creatures = (guards.length ? guards : state[foe].board).map((c) => c.uid);
  return { creatures, hero: guards.length === 0 };
}

export function attackWith(state, who, attackerUid, targetUid /* null = rival hero */) {
  const foe = who === "player" ? "opponent" : "player";
  const attacker = state[who].board.find((c) => c.uid === attackerUid);
  if (!attacker || !attacker.ready) return [];
  const events = [];
  attacker.ready = false;
  const attackerName = cardTypeById(attacker.typeId).name;
  if (targetUid === null) {
    damageHero(state, foe, attacker.attack, attackerName);
    events.push(`${attackerName} strikes the rival lantern for ${attacker.attack}.`);
  } else {
    const defender = state[foe].board.find((c) => c.uid === targetUid);
    if (!defender) return events;
    const defenderName = cardTypeById(defender.typeId).name;
    defender.health -= attacker.attack;
    attacker.health -= defender.attack;
    events.push(`${attackerName} trades blows with ${defenderName}.`);
    pushLog(state, `${attackerName} ⚔ ${defenderName}: ${attacker.attack} dealt, ${defender.attack} taken.`);
  }
  sweepDead(state, events);
  checkEnd(state);
  return events;
}

function sweepDead(state, events) {
  for (const who of ["player", "opponent"]) {
    const dead = state[who].board.filter((c) => c.health <= 0);
    for (const creature of dead) {
      events.push(`${cardTypeById(creature.typeId).name} is snuffed out.`);
      pushLog(state, `${cardTypeById(creature.typeId).name} is snuffed out.`, who === "player" ? "bad" : "good");
    }
    state[who].board = state[who].board.filter((c) => c.health > 0);
  }
}

export function checkEnd(state) {
  if (state.phase !== "playing") return;
  if (state.opponent.health <= 0) state.phase = "won";
  else if (state.player.health <= 0) state.phase = "lost";
}

export function endTurn(state) {
  if (state.turn === "player") {
    state.turn = "opponent";
    beginTurn(state, "opponent");
  } else {
    state.turn = "player";
    state.round++;
    beginTurn(state, "player");
  }
  state.selectedCreature = null;
}

// Curated mid-duel tableau for screenshots: a real, legal position.
export function stageShowcase(state, scene) {
  const put = (who, typeId, ready, health) => {
    const type = cardTypeById(typeId);
    const creature = {
      uid: nextUid(), typeId, attack: type.attack,
      health: health ?? type.health, maxHealth: type.health,
      ready, guard: Boolean(type.guard),
    };
    state[who].board.push(creature);
    return creature;
  };
  state.round = 5;
  state.player.health = 18; state.player.shield = 2;
  state.opponent.health = 14; state.opponent.shield = 0;
  state.player.maxEnergy = 5; state.player.energy = 3;
  state.opponent.maxEnergy = 5; state.opponent.energy = 5;
  state.player.hand = ["comet-archer", "lantern-fox", "mist-oracle", "thorn-cub", "nova-bloom"]
    .map((typeId) => ({ uid: nextUid(), typeId }));
  state.opponent.hand = ["ash-golem", "star-moth", "mendlight", "bramble-knight"]
    .map((typeId) => ({ uid: nextUid(), typeId }));
  state.player.board = []; state.opponent.board = [];
  put("player", "bramble-knight", true, 3);
  const fox = put("player", "lantern-fox", true);
  state.selectedCreature = fox.uid; // mid-decision: its legal targets glow
  put("player", "tide-sprite", false);
  put("opponent", "rootbound-elder", true, 6);
  put("opponent", "cinder-imp", true);
  state.suitsPlayedThisTurn = ["ember"];
  state.stats = { cardsPlayed: 9, resonances: 2, damageDealt: 10 };
  state.log = [
    { text: "Resonance! ember echoes for 2 and a drawn card.", tone: "good" },
    { text: "Lantern Fox ⚔ Rootbound Elder: 3 dealt, 4 taken.", tone: "" },
    { text: "Archivist plays Cinder Imp.", tone: "bad" },
  ];
  state.message = "Your Lantern Fox is ready — click it, then strike. One more Ember card resonates!";
  if (scene === "win") {
    state.opponent.health = 0; state.player.health = 11; state.phase = "won";
  }
  if (scene === "lose") {
    state.player.health = 0; state.opponent.health = 7; state.phase = "lost";
  }
  return state;
}
