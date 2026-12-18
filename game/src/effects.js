// Juice: floating damage numbers, ember motes, victory confetti and
// tiny WebAudio chimes (synthesised, no audio files, no network).

const stage = () => document.getElementById("stage");

export function floatText(anchorEl, text, color = "#ffd95e") {
  if (!anchorEl) return;
  const stageRect = stage().getBoundingClientRect();
  const rect = anchorEl.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "float-text";
  el.textContent = text;
  el.style.color = color;
  el.style.left = `${rect.left - stageRect.left + rect.width / 2 - 18}px`;
  el.style.top = `${rect.top - stageRect.top - 6}px`;
  stage().appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

export function seedEmberMotes(count = 26) {
  const box = document.getElementById("embers");
  for (let i = 0; i < count; i++) {
    const dot = document.createElement("span");
    dot.className = "ember-dot";
    const size = 2 + Math.random() * 3.5;
    dot.style.width = dot.style.height = `${size}px`;
    dot.style.left = `${Math.random() * 100}%`;
    dot.style.top = `${55 + Math.random() * 45}%`;
    dot.style.animationDelay = `${-Math.random() * 9}s`;
    dot.style.animationDuration = `${7 + Math.random() * 6}s`;
    box.appendChild(dot);
  }
}

export function victoryConfetti() {
  const colors = ["#ff7a3c", "#38b6d3", "#7fc24f", "#ffd95e", "#ffe9a8"];
  for (let i = 0; i < 70; i++) {
    const piece = document.createElement("span");
    piece.className = "confetti";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.top = `${-20 - Math.random() * 120}px`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${Math.random() * 0.9}s`;
    piece.style.borderRadius = i % 3 ? "2px" : "50%";
    stage().appendChild(piece);
    setTimeout(() => piece.remove(), 4200);
  }
}

let audioCtx = null;
let soundOn = true;
export const setSoundOn = (on) => { soundOn = on; };
export const isSoundOn = () => soundOn;

function tone(freq, when, dur, type = "sine", gain = 0.08) {
  const osc = audioCtx.createOscillator();
  const amp = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(gain, when);
  amp.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  osc.connect(amp).connect(audioCtx.destination);
  osc.start(when);
  osc.stop(when + dur);
}

export function playSound(kind) {
  if (!soundOn) return;
  try {
    audioCtx ??= new (window.AudioContext || window.webkitAudioContext)();
    const t = audioCtx.currentTime;
    if (kind === "play") { tone(520, t, 0.16, "triangle"); tone(780, t + 0.07, 0.2, "triangle"); }
    if (kind === "attack") { tone(180, t, 0.18, "sawtooth", 0.05); tone(90, t + 0.05, 0.22, "square", 0.04); }
    if (kind === "resonance") [660, 880, 1320].forEach((f, i) => tone(f, t + i * 0.09, 0.3, "sine", 0.07));
    if (kind === "hurt") tone(140, t, 0.3, "sawtooth", 0.06);
    if (kind === "win") [523, 659, 784, 1046].forEach((f, i) => tone(f, t + i * 0.14, 0.45, "triangle", 0.09));
    if (kind === "lose") [392, 330, 262, 196].forEach((f, i) => tone(f, t + i * 0.18, 0.5, "sine", 0.08));
  } catch { /* sound is decoration; never break the game for it */ }
}
