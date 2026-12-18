// Keyboard control: number keys play hand cards, arrows move the focus
// ring, Enter ends the turn, R restarts, Esc closes panels/deselects.
export function bindKeyboard(actions) {
  document.addEventListener("keydown", (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key >= "1" && key <= "6") actions.playHandIndex(Number(key) - 1);
    else if (key === "enter" || key === " ") { event.preventDefault(); actions.primary(); }
    else if (key === "arrowright" || key === "d") actions.moveFocus(1);
    else if (key === "arrowleft" || key === "a") actions.moveFocus(-1);
    else if (key === "r") actions.restart();
    else if (key === "escape") actions.escape();
    else if (key === "h" || key === "?") actions.toggleRules();
  });
}
