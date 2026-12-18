// Lantern Ledger boot and turn flow. Hash scenes (#title, #play, #win,
// #lose) stage real positions so screenshots show the game itself.
import { cardTypeById } from "./cards.js";
import {
  attackWith, canPlay, createMatch, endTurn, legalTargets,
  playCard, pushLog, stageShowcase,
} from "./state.js";
import { chooseAttack, chooseCardToPlay } from "./ai.js";
import { renderAll, renderEndScreen, renderTitleFan } from "./render.js";
import { floatText, isSoundOn, playSound, seedEmberMotes, setSoundOn, victoryConfetti } from "./effects.js";
import { bindKeyboard } from "./input.js";

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let state = createMatch(20261218);
let busy = false;
let screen = "title"; // title | playing | ended

const handlers = {
  get busy() { return busy; },
  onHandCard: (index, el) => playFromHand(index, el),
  onCreature: (who, uid, el) => clickCreature(who, uid, el),
};

function draw() { renderAll(state, handlers); }

function announce(events) {
  if (events.length) state.message = events[events.length - 1];
  draw();
}

function checkFinished() {
  if (state.phase === "playing") return false;
  screen = "ended";
  draw();
  renderEndScreen(state);
  if (state.phase === "won") { victoryConfetti(); playSound("win"); }
  else playSound("lose");
  return true;
}

function playFromHand(index, el) {
  if (busy || screen !== "playing" || state.turn !== "player") return;
  if (!canPlay(state, "player", index)) {
    const card = state.player.hand[index];
    if (card) {
      const type = cardTypeById(card.typeId);
      state.message = type.cost > state.player.energy
        ? `${type.name} costs ${type.cost} — your lantern holds ${state.player.energy}.`
        : "Your board is full (4 creatures).";
      el?.classList.add("shake");
      playSound("hurt");
      draw();
    }
    return;
  }
  const beforeHealth = state.opponent.health;
  const resonated = state.suitsPlayedThisTurn.includes(cardTypeById(state.player.hand[index].typeId).suit);
  const events = playCard(state, "player", index);
  state.focusedHand = Math.min(state.focusedHand, Math.max(0, state.player.hand.length - 1));
  playSound(resonated ? "resonance" : "play");
  announce(events);
  if (state.opponent.health < beforeHealth)
    floatText($("opponent-hero"), `−${beforeHealth - state.opponent.health}`, "#ff8a7a");
  checkFinished();
}

function clickCreature(who, uid, el) {
  if (busy || screen !== "playing" || state.turn !== "player") return;
  if (who === "player") {
    const creature = state.player.board.find((c) => c.uid === uid);
    if (!creature?.ready) {
      state.message = creature ? "That creature is tired — it attacks next turn." : state.message;
      draw();
      return;
    }
    state.selectedCreature = state.selectedCreature === uid ? null : uid;
    state.message = state.selectedCreature
      ? `${cardTypeById(creature.typeId).name} readies — choose a glowing target.`
      : "Choose a glowing card.";
    draw();
    return;
  }
  if (!state.selectedCreature) return;
  const targets = legalTargets(state, "player");
  if (!targets.creatures.includes(uid)) {
    state.message = "A Guard blocks that path — answer the Guard first.";
    el?.classList.add("shake");
    draw();
    return;
  }
  resolveAttack(state.selectedCreature, uid);
}

function resolveAttack(attackerUid, targetUid) {
  const attackerEl = document.querySelector(`[data-uid="${attackerUid}"]`);
  attackerEl?.classList.add("lunge");
  const events = attackWith(state, "player", attackerUid, targetUid);
  state.selectedCreature = null;
  playSound("attack");
  announce(events);
  checkFinished();
}

async function runArchivistTurn() {
  busy = true;
  state.message = "The Archivist turns a page…";
  draw();
  await sleep(650);
  // Play cards one at a time so each summon lands visibly.
  for (let guard = 0; guard < 8 && state.phase === "playing"; guard++) {
    const index = chooseCardToPlay(state);
    if (index < 0) break;
    const beforeHealth = state.player.health;
    const events = playCard(state, "opponent", index);
    playSound("play");
    announce(events);
    if (state.player.health < beforeHealth) {
      floatText($("player-hero"), `−${beforeHealth - state.player.health}`, "#ff8a7a");
      playSound("hurt");
    }
    await sleep(720);
  }
  // Then attack with every ready creature.
  for (const creature of [...state.opponent.board]) {
    if (state.phase !== "playing" || !creature.ready) continue;
    const targetUid = chooseAttack(state, creature);
    const beforeHealth = state.player.health;
    const events = attackWith(state, "opponent", creature.uid, targetUid);
    playSound("attack");
    announce(events);
    if (state.player.health < beforeHealth)
      floatText($("player-hero"), `−${beforeHealth - state.player.health}`, "#ff8a7a");
    await sleep(680);
  }
  busy = false;
  if (checkFinished()) return;
  endTurn(state);
  state.message = `Round ${state.round}: your lantern refills to ${state.player.energy}. Read its hand, then strike.`;
  pushLog(state, `Round ${state.round} — your turn.`, "good");
  draw();
}

async function playerEndsTurn() {
  if (busy || screen !== "playing" || state.turn !== "player" || state.phase !== "playing") return;
  state.selectedCreature = null;
  endTurn(state);
  draw();
  await runArchivistTurn();
}

function startMatch(scene = "play") {
  state = createMatch(scene === "play" && !location.hash ? Date.now() % 100000 : 20261218);
  busy = false;
  if (scene === "title") {
    screen = "title";
    stageShowcase(state, "play");
    renderTitleFan();
    $("title-screen").hidden = false;
    $("end-screen").hidden = true;
    draw();
    return;
  }
  $("title-screen").hidden = true;
  if (scene === "play" && location.hash.includes("play")) stageShowcase(state, "play");
  if (scene === "win" || scene === "lose") {
    stageShowcase(state, scene);
    screen = "ended";
    draw();
    renderEndScreen(state);
    if (scene === "win") victoryConfetti();
    return;
  }
  screen = "playing";
  $("end-screen").hidden = true;
  draw();
}

function sceneFromHash() {
  const hash = location.hash.replace("#", "");
  if (["title", "play", "win", "lose"].includes(hash)) return hash;
  return "title";
}

$("play-btn").addEventListener("click", () => { playSound("play"); startMatch("play"); });
$("again-btn").addEventListener("click", () => startMatch("play"));
$("restart-btn").addEventListener("click", () => startMatch("play"));
$("end-turn-btn").addEventListener("click", playerEndsTurn);
$("opponent-hero").addEventListener("click", () => {
  if (!state.selectedCreature || busy) return;
  if (!legalTargets(state, "player").hero) {
    state.message = "A Guard blocks the Archivist — answer the Guard first.";
    draw();
    return;
  }
  resolveAttack(state.selectedCreature, null);
});
$("rules-btn").addEventListener("click", () => { $("rules-screen").hidden = false; });
$("rules-close").addEventListener("click", () => { $("rules-screen").hidden = true; });
$("sound-btn").addEventListener("click", (event) => {
  setSoundOn(!isSoundOn());
  event.currentTarget.textContent = isSoundOn() ? "Sound on" : "Sound off";
  event.currentTarget.setAttribute("aria-pressed", String(isSoundOn()));
});

bindKeyboard({
  playHandIndex: (index) => {
    if (screen === "title") { startMatch("play"); return; }
    const el = $("player-hand").children[index];
    playFromHand(index, el);
  },
  primary: () => {
    if (screen === "title" || screen === "ended") startMatch("play");
    else playerEndsTurn();
  },
  moveFocus: (delta) => {
    const count = state.player.hand.length;
    if (count) state.focusedHand = (state.focusedHand + delta + count) % count;
    draw();
  },
  restart: () => startMatch("play"),
  escape: () => {
    $("rules-screen").hidden = true;
    state.selectedCreature = null;
    draw();
  },
  toggleRules: () => { $("rules-screen").hidden = !$("rules-screen").hidden; },
});

window.addEventListener("hashchange", () => startMatch(sceneFromHash()));
seedEmberMotes();
startMatch(sceneFromHash());
