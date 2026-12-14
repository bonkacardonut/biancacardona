// Home page tagline: types a phrase out, pauses, backspaces it, and moves on to
// another one picked at random, forever, with a blinking caret.
// The first phrase stays in the page as plain text (for screen readers and if
// JavaScript is off); the typing is drawn on top, and space is kept for the
// longest phrase so nothing below jumps around.

(() => {
  // ===== SETTINGS =====
  // The phrases it picks from, in random order (never the same one twice in a row).
  // Add, remove or reword freely.
  const PHRASES = [
    ">> working at the intersection of data, ML, and design",
    ">> (b)rainstorming. (c)reating. it's in my name!",
    ">> i write on certain occasions",
  ];
  const START_DELAY = 500;   // ms before the first phrase starts typing
  const TYPE_SPEED = 55;     // ms per character typed
  const DELETE_SPEED = 25;   // ms per character erased
  const HOLD = 2200;         // ms a finished phrase stays up before it's erased
  const GAP = 400;           // ms of empty line before the next phrase starts

  const el = document.querySelector(".typewriter");
  if (!el) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;  // just shows the first phrase

  // keeps room for the longest phrase (at whatever width the page is)
  const sizer = document.createElement("span");
  sizer.className = "tw-sizer";
  sizer.setAttribute("aria-hidden", "true");
  sizer.textContent = PHRASES.reduce((a, b) => (b.length > a.length ? b : a), "");

  const typed = document.createElement("span");
  typed.className = "tw-typed";
  typed.setAttribute("aria-hidden", "true");
  const out = document.createElement("span");
  const caret = document.createElement("span");
  caret.className = "tw-caret";
  typed.append(out, caret);
  el.append(sizer, typed);
  el.classList.add("is-typing");

  // a random phrase, but never the one just shown
  const pick = (not) => {
    if (PHRASES.length < 2) return 0;
    let n;
    do n = Math.floor(Math.random() * PHRASES.length); while (n === not);
    return n;
  };
  let p = pick(-1), i = 0;
  const type = () => {
    out.textContent = PHRASES[p].slice(0, ++i);
    if (i < PHRASES[p].length) setTimeout(type, TYPE_SPEED);
    else setTimeout(erase, HOLD);
  };
  const erase = () => {
    out.textContent = PHRASES[p].slice(0, --i);
    if (i > 0) setTimeout(erase, DELETE_SPEED);
    else { p = pick(p); setTimeout(type, GAP); }
  };
  setTimeout(type, START_DELAY);
})();
