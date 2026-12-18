// Rendering: turns match state into the candle-lit table. Cards are DOM
// so values stay crisp at thumbnail size; suit art is inline SVG shapes.
import { SUITS, cardTypeById } from "./cards.js";
import { canPlay, legalTargets } from "./state.js";
import { intentLine } from "./ai.js";

const $ = (id) => document.getElementById(id);

// Original suit emblems, told apart by shape and colour, never text alone.
const SUIT_ART = {
  ember: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 3 C30 14 39 19 39 30 a15 13 0 1 1 -30 0 C9 19 18 14 24 3Z" fill="#fff3b0" opacity=".92"/><path d="M24 18 C27 24 32 27 32 33 a8 7 0 1 1 -16 0 C16 27 21 24 24 18Z" fill="#c24e1e"/></svg>`,
  tide: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4 C30 15 38 22 38 31 a14 12 0 1 1 -28 0 C10 22 18 15 24 4Z" fill="#eaf9fd" opacity=".94"/><path d="M14 33 q5 -5 10 0 q5 5 10 0" stroke="#14586e" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`,
  thorn: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M40 6 C22 8 10 20 9 39 C28 38 39 25 40 6Z" fill="#eef9d8" opacity=".94"/><path d="M12 36 C20 26 29 17 38 9" stroke="#2e5a1a" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`,
  star: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 3 L29 18 L45 18 L32 28 L37 44 L24 34 L11 44 L16 28 L3 18 L19 18Z" fill="#fff8d6" opacity=".95" stroke="#8a6420" stroke-width="1.6"/></svg>`,
};

export function cardElement(type, options = {}) {
  const el = document.createElement("article");
  el.className = `card suit-${type.suit}${options.className ? ` ${options.className}` : ""}`;
  const attack = options.attack ?? type.attack;
  const health = options.health ?? type.health;
  const stats = type.kind === "creature"
    ? `<span class="stat atk" title="attack">⚔ ${attack}</span>
       ${type.guard ? `<span class="guard-badge">🛡 GUARD</span>` : ""}
       <span class="stat hp${health < type.health ? " hurt" : ""}" title="health">♥ ${health}</span>`
    : `<span class="guard-badge">✦ SPELL</span>`;
  el.innerHTML = `
    ${options.keyHint ? `<span class="key-hint">${options.keyHint}</span>` : ""}
    ${options.tired ? `<span class="tired-badge" title="tired — attacks next turn">💤</span>` : ""}
    <div class="card-head"><span class="cost-orb" title="energy cost">${type.cost}</span>
      <span class="card-name">${type.name}</span></div>
    <div class="card-art">${SUIT_ART[type.suit]}</div>
    <div class="card-type">${SUITS[type.suit].glyph} ${SUITS[type.suit].label} ${type.kind}</div>
    <p class="card-text">${type.text}</p>
    <div class="card-stats">${stats}</div>`;
  el.title = `${type.name} — ${type.text}`;
  return el;
}

function renderHero(state, who) {
  const side = state[who];
  $(`${who}-hp`).textContent = Math.max(0, side.health);
  $(`${who}-hp-fill`).style.width = `${Math.max(0, Math.min(100, (side.health / 24) * 100))}%`;
  const shield = $(`${who}-shield`);
  shield.hidden = side.shield <= 0;
  shield.textContent = `🛡 ${side.shield}`;
  $(`${who}-deck`).textContent = `Deck ${side.deck.length}`;
}

function renderHand(state, who, handlers) {
  const box = $(`${who}-hand`);
  box.innerHTML = "";
  side(state, who).hand.forEach((card, index) => {
    const type = cardTypeById(card.typeId);
    const playable = who === "player" && canPlay(state, "player", index) && !handlers.busy;
    const el = cardElement(type, {
      className: who === "player" ? (playable ? "playable" : "unplayable") : "",
      keyHint: who === "player" ? index + 1 : null,
    });
    if (who === "player" && state.focusedHand === index) el.classList.add("focused");
    if (who === "player") el.addEventListener("click", () => handlers.onHandCard(index, el));
    box.appendChild(el);
  });
  if (!side(state, who).hand.length) box.innerHTML = `<div class="board-empty">no cards</div>`;
}

const side = (state, who) => state[who];

function renderBoard(state, who, handlers) {
  const box = $(`${who}-board`);
  box.innerHTML = "";
  const targets = state.selectedCreature ? legalTargets(state, "player") : { creatures: [], hero: false };
  if (!state[who].board.length) {
    box.innerHTML = `<div class="board-empty">${who === "player" ? "your creatures gather here" : "the Archivist has summoned nothing… yet"}</div>`;
    return;
  }
  for (const creature of state[who].board) {
    const type = cardTypeById(creature.typeId);
    const classes = ["creature"];
    if (who === "player" && creature.ready && state.turn === "player" && !handlers.busy) classes.push("ready");
    if (who === "player" && !creature.ready) classes.push("tired");
    if (state.selectedCreature === creature.uid) classes.push("selected");
    if (who === "opponent" && targets.creatures.includes(creature.uid)) classes.push("targetable");
    const el = cardElement(type, {
      className: classes.join(" "), attack: creature.attack,
      health: creature.health, tired: who === "player" && !creature.ready,
    });
    el.dataset.uid = creature.uid;
    el.addEventListener("click", () => handlers.onCreature(who, creature.uid, el));
    box.appendChild(el);
  }
}

function renderResonance(state) {
  const pips = $("resonance-pips");
  pips.innerHTML = "";
  for (const suit of ["ember", "tide", "thorn", "star"]) {
    const pip = document.createElement("span");
    const lit = state.suitsPlayedThisTurn.includes(suit);
    pip.className = `res-pip${lit ? ` lit-${suit}` : ""}`;
    pip.textContent = SUITS[suit].glyph;
    pip.title = lit ? `${SUITS[suit].label} played — one more resonates` : SUITS[suit].label;
    pips.appendChild(pip);
  }
  const primed = state.suitsPlayedThisTurn[0];
  $("resonance-text").textContent = primed
    ? `one more ${SUITS[primed].label} card resonates!`
    : "two of a suit = +2 damage and a card";
}

function renderEnergy(state) {
  const pips = $("energy-pips");
  pips.innerHTML = "";
  for (let i = 0; i < state.player.maxEnergy; i++) {
    const pip = document.createElement("span");
    pip.className = `energy-pip${i < state.player.energy ? " full" : ""}`;
    pips.appendChild(pip);
  }
  $("energy-text").textContent = `${state.player.energy} / ${state.player.maxEnergy}`;
}

export function renderAll(state, handlers) {
  renderHero(state, "player");
  renderHero(state, "opponent");
  renderHand(state, "player", handlers);
  renderHand(state, "opponent", handlers);
  renderBoard(state, "player", handlers);
  renderBoard(state, "opponent", handlers);
  renderResonance(state);
  renderEnergy(state);
  $("opponent-intent").textContent = intentLine(state);
  $("turn-banner").textContent = state.phase !== "playing"
    ? "The ledger closes"
    : `Round ${state.round} · ${state.turn === "player" ? "Your turn" : "Archivist's turn"}`;
  $("message").textContent = state.message;
  $("end-turn-btn").disabled = state.turn !== "player" || state.phase !== "playing" || handlers.busy;
  const targets = state.selectedCreature ? legalTargets(state, "player") : { hero: false };
  $("opponent-hero").classList.toggle("targetable", Boolean(targets.hero));
  $("log").innerHTML = state.log
    .map((line) => `<div class="log-line ${line.tone}">${line.text}</div>`).join("");
}

export function renderTitleFan() {
  const fan = $("title-fan");
  fan.innerHTML = "";
  for (const id of ["ash-golem", "moonpool-serpent", "lantern-fox", "rootbound-elder"]) {
    fan.appendChild(cardElement(cardTypeById(id)));
  }
}

export function renderEndScreen(state) {
  const won = state.phase === "won";
  const panel = document.querySelector(".end-panel");
  panel.classList.toggle("lost", !won);
  $("end-title").textContent = won ? "✦ Victory ✦" : "The lantern dies";
  $("end-text").textContent = won
    ? "The Archivist bows over a closed ledger. Your lantern burns on, and every suit sings your name."
    : "The Archivist shelves your lantern among the drowned stacks. Shuffle, Keeper — the ledger opens again.";
  $("end-stats").innerHTML = [
    `♥ Your lantern: ${Math.max(0, state.player.health)} / 24`,
    `♥ Archivist: ${Math.max(0, state.opponent.health)} / 24`,
    `Rounds: ${state.round}`,
    `Cards played: ${state.stats.cardsPlayed}`,
    `Resonances: ${state.stats.resonances}`,
    `Damage dealt: ${state.stats.damageDealt}`,
  ].map((s) => `<span>${s}</span>`).join("");
  $("end-screen").hidden = false;
}
