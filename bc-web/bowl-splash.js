// Matcha bowl and whisk. The lines are traced from the drawings (bowl-splash-data.js).
//
// It is animated the way you would on paper: every movement is a list of separate drawings
// (see "the drawings" further down), each held for a frame or two. Nothing glides, grows or fades.
//
// Intro: the whisk whisks faster and faster, the matcha swirls round, then it bursts out with the
// greeting and the whisk lands beside the bowl.
// Projects / blog / graphics: the matcha drops back in, the whisk lands in the bowl, the bowl moves to the left
// and is whisked again into that page's name. The real page (projects.html, blog/, graphics.html) shows beside it.

(() => {
  // ===== SETTINGS =====
  const INK = "#231516";
  const ARROW_HOVER = "#75595a";   // the arrows while the cursor is on them: the ink, a bit lighter
  const TEXTURES = { bowl: "assets/about-cup.jpg", matcha: "assets/about-matcha.jpg", paper: "assets/about-paper.jpg" };
  const FRAME_MS = 280;      // how long each of the two wobble frames stays up
  const WOBBLE = 2.6;        // how far lines shift in the second frame (drawing is 1920 wide)
  const LETTER_TILT = 0.028; // how much each greeting letter tilts in the second frame
  const CAPTION = ["working at the intersection", "of data, ML, and design"];   // about page; splits here when it needs two lines
  const BLOG_CAPTION = "i write on certain occasions";   // the projects and graphics ones are in their own pages
  const ZOOM = 0.86;         // size of the cup, splash and greeting on wide screens (1 = fills the width)
  // caption lettering: font-style, weight, letter spacing, size (compared with the menu's)
  const CAPTION_TYPE = ["normal", 400, "0", 1.3];
  const FLOAT = true;        // the lettering bobs when the cursor stirs the matcha (false = off)
  const FPS = 15;            // drawings are held for 1 or more of these frames; lower = slower and choppier
  const SPLASH_DOWN = 0, TEXT_DOWN = 0;   // how far the splash / greeting sit below the concept drawing

  // where the whisk lands: middle x, y (in drawing pixels) and tilt
  const PARKED = { about: [1615, 713, 0], projects: [1240, 738, 0.1], blog: [498, 738, -0.1], graphics: [1240, 738, 0.1] };
  const BAMBOO = ["#efd09a", "#d5a867", "#a87843"];   // the whisk: light side and tines, shaded side, band
  const GRAIN = [0.68, 0.85];      // how strong its wood grain is, on the handle and on the bristles (0 = none)
  const IN_BOWL = [858, 640];   // the tips of the whisk while it is in the matcha
  const SURFACE = 603;          // the matcha hides the whisk below this line
  const HOLE = [868, 590];      // the middle of the bowl's opening
  const BASE = [860, 905];      // the middle of its foot: it tilts and slides around this point
  const PAGES = ["about", "projects", "blog", "graphics"];   // the order the arrows go in
  const STACKED = ["graphics"];   // on desktop these pages have the bowl on top and the page underneath (the others: side by side)

  const canvas = document.getElementById("scene"), ctx = canvas.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const span = (t, a, b) => clamp((t - a) / (b - a));
  const out3 = (k) => 1 - (1 - k) ** 3;
  const back = (k, s = 1.7) => 1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2;

  // ---------- art: frame 0 is the drawing itself, frame 1 is the same lines nudged ----------
  const nudge = (x, y, seed) => [
    WOBBLE * (Math.sin(x / 47 + y / 71 + seed) + 0.6 * Math.sin(y / 23 - x / 61 + seed * 2)) / 1.3,
    WOBBLE * (Math.cos(y / 43 - x / 67 + seed) + 0.6 * Math.sin(x / 26 + y / 59 + seed * 3)) / 1.3,
  ];
  function build(contours, f) {
    const p = new Path2D();
    for (const c of contours) {
      for (let i = 0; i < c.length; i += 2) {
        const [x, y] = f(c[i] / 10, c[i + 1] / 10);
        i ? p.lineTo(x, y) : p.moveTo(x, y);
      }
      p.closePath();
    }
    return p;
  }
  function bounds(contours) {
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
    for (const k of contours) for (let i = 0; i < k.length; i += 2) {
      a = Math.min(a, k[i]); c = Math.max(c, k[i]); b = Math.min(b, k[i + 1]); d = Math.max(d, k[i + 1]);
    }
    return { x: a / 10, y: b / 10, w: (c - a) / 10, h: (d - b) / 10, cx: (a + c) / 20, cy: (b + d) / 20 };
  }
  // amount < 1 keeps small lettering readable; tilt rocks a piece around its own middle
  function piece(contours, seed = 0, amount = 1, tilt = 0) {
    const box = bounds(contours), co = Math.cos(tilt), si = Math.sin(tilt);
    return {
      box, contours,
      frames: [
        build(contours, (x, y) => [x, y]),
        build(contours, (x, y) => {
          const n = nudge(x, y, seed), dx = x - box.cx, dy = y - box.cy;
          return [box.cx + dx * co - dy * si + n[0] * amount, box.cy + dx * si + dy * co + n[1] * amount];
        }),
        build(contours, (x, y) => { const n = nudge(x, y, seed + 2.4); return [x + n[0] * amount, y + n[1] * amount]; }),
      ],
    };
  }
  const down = (c, by) => c.map((k) => k.map((v, i) => (i % 2 ? v + by * 10 : v)));
  const A = { ...SPLASH_ART, splash: BOWL_ART.splash, splashFill: BOWL_ART.splashFill };
  A.splash = down(A.splash, SPLASH_DOWN); A.splashFill = down(A.splashFill, SPLASH_DOWN);
  A.letters = A.letters.map((c) => down(c, TEXT_DOWN));
  const each = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v], i) => [k, f(v, i)]));
  const art = {
    splash: piece(A.splash, 1, 1.5), splashFill: piece(A.splashFill, 1, 1.5),
    bowl: piece(BOWL_ART.bowl), bowlFill: piece(BOWL_ART.bowlFill), tea: piece(BOWL_ART.tea), swirl: BOWL_ART.swirl.map((c) => piece(c)),
    labels: each(A.labels, (c) => piece(c, 4, 0.7)),
    letters: A.letters.map((c, i) => piece(c, i * 1.7, 0.8, i % 2 ? LETTER_TILT : -LETTER_TILT)),
    arrowL: piece(A.arrowL, 2, 1, 0.05), arrowR: piece(A.arrowR, 5, 1, -0.05),
  };

  // ---------- the brush: a stroke along any line, with the real edge of the drawn splash line ----------
  const [EDGE_A, EDGE_B] = A.brush, EDGES = EDGE_A.length;
  const edge = (side, i) => { const k = i % (2 * EDGES - 2); return side[k < EDGES ? k : 2 * EDGES - 2 - k]; };
  const pressure = ([a, b, c], t) => { const k = Math.abs(t * 2 - 1) ** 2.2; return b + ((t < 0.5 ? a : c) - b) * k; };
  function brush(pts, size = 1, seed = 0, taper = 0, press = null, color = INK) {   // press: thickness at the start, middle and end   // taper: how much of each end thins out, 0..0.5
    const line = [], step = 2;
    for (let i = 1, carry = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], d = Math.hypot(x1 - x0, y1 - y0) || 1e-6;
      for (; carry < d; carry += step) line.push([x0 + (x1 - x0) * carry / d, y0 + (y1 - y0) * carry / d]);
      carry -= d;
    }
    const n = line.length, a = [], b = [];
    if (n < 3) return;
    for (let i = 0; i < n; i++) {
      const p = line[Math.max(0, i - 2)], q = line[Math.min(n - 1, i + 2)];
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / d, ny = (q[0] - p[0]) / d;
      const end = Math.min(i, n - 1 - i) * step / (6 * size), thin = taper ? Math.min(1, 0.18 + Math.min(i, n - 1 - i) / (n * taper)) : 1;
      const round = (end < 1 ? Math.sqrt(1 - (1 - end) ** 2) : 1) * thin * (press ? pressure(press, i / (n - 1)) : 1);
      const u = edge(EDGE_A, i + seed) * size * round, v = edge(EDGE_B, i + seed) * size * round;
      a.push([line[i][0] - nx * u, line[i][1] - ny * u]); b.push([line[i][0] + nx * v, line[i][1] + ny * v]);
    }
    ctx.beginPath();
    for (const p of a.concat(b.reverse())) ctx.lineTo(p[0], p[1]);
    ctx.fillStyle = color; ctx.fill();
  }
  // ---------- layout: the original composition on wide screens, stacked on tall ones ----------
  let view, dpr;
  // the captions' highlight: written once here, used on this page and inside the projects and blog pages
  const CORAL = "220 129 107", CORAL_OPACITY = 0.4;   // lower = paler
  const HIGHLIGHT = `
    .hl { position: relative; isolation: isolate; color: #4a3434; font-style: ${CAPTION_TYPE[0]}; font-weight: ${CAPTION_TYPE[1]}; letter-spacing: ${CAPTION_TYPE[2]}; }
    .hl::before { content: ""; position: absolute; z-index: -1; inset: -0.06em -0.4em -0.08em; border-radius: 0.14em; background: rgb(${CORAL} / ${CORAL_OPACITY}); }`;
  document.head.append(Object.assign(document.createElement("style"), { textContent: HIGHLIGHT }));
  const frame = document.getElementById("page"), caption = document.getElementById("caption"), now = document.getElementById("now");
  function layout() {
    const W = innerWidth, H = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const place = (s, x, y) => ({ s, x, y });
    // About page, at every size: greeting, cup, then the caption centred underneath. The caption is
    // measured first (one line if it fits, otherwise two even ones) and the drawing fits around it.
    const box = (el) => { const was = el.hidden; el.hidden = false; const b = el.getBoundingClientRect(); el.hidden = was; return b; };
    const tall = (el) => { const was = el.hidden; el.hidden = false; const h = el.offsetHeight; el.hidden = was; return h; };   // height before any tilt
    const wide = W / H > 1.15, nav = box(document.querySelector("nav")), contact = box(document.querySelector("footer"));
    const write = (lines) => caption.replaceChildren(...lines.map((t) => Object.assign(document.createElement("span"), { className: "hl", textContent: t })));
    caption.style.fontSize = wide ? `calc(clamp(15px, 1.25vw, 22px) * ${CAPTION_TYPE[3]})` : "clamp(18px, 2.6vw, 28px)";
    write([CAPTION.join(" ")]);
    if (box(caption).width > W - 56) write(CAPTION);
    const cap = box(caption), s0 = wide ? W / 1920 * ZOOM : W / 1530, artTop = 40, art0 = 925 - artTop;
    const top0 = wide && nav.left > W / 2 + 560 * s0 ? 18 : nav.bottom + 10;
    // the caption always stays above "contact me!", close under the cup
    // stacked: greeting, cup, caption, then the "what i'm up to" label (wide windows are redone below)
    const gap = Math.max(24, 46 * s0);
    caption.style.justifyItems = "";
    now.style.fontSize = H < 620 && W < 700 ? "13px" : "clamp(14px, 1.9vw, 17px)"; now.classList.toggle("snug", H < 620 && W < 900); now.style.width = Math.min(W - 36, 560) + "px";
    const noteW = parseFloat(now.style.width);
    const noteH = tall(now), below = noteH + cap.height / caption.children.length * 0.75 + Math.min(noteW / 1524, 0.31) * 55;   // the lettering stands above the frame
    const floor = contact.top - 14 - below - cap.height;
    const sc = Math.min(s0, (floor - gap - top0) / art0), y0 = top0 + (floor - gap - top0 - art0 * sc) / 2;
    view = { stage: place(sc, W / 2 - 961 * sc, y0 - artTop * sc) };   // bubble to whisk spans 227 to 1695
    caption.style.top = y0 + art0 * sc + gap + "px";
    caption.style.left = wide ? view.stage.x + 870 * sc + "px" : "50%";   // centred on the cup
    view.note = { x: (wide ? view.stage.x + 870 * sc : W / 2) - noteW / 2, y: y0 + art0 * sc + gap + cap.height + below - noteH, w: noteW, h: noteH };
    const twoLines = (size) => {   // the caption on two lines
      write(CAPTION); caption.style.fontSize = size;
      return box(caption);
    };
    if (wide && W >= 900) {   // desktop: drawing on the left, words on the right, like the projects and blog pages
      const ART = 1500, k = Math.min(W * 0.612 / ART, (contact.top - 24) / 885), space = W * 0.033, w = Math.min(W * 0.93 - ART * k - space, Math.max(540, W * 0.27));
      const left = (W - ART * k - space - w) / 2, col = left + ART * k + space;
      view.stage = place(k, left - 211 * k, Math.max((contact.top + 6 - 870 * k) / 2, nav.bottom * 0.6) - 45 * k);
      now.style.width = w + "px"; now.style.fontSize = "clamp(14px, 1.22vw, 30px)";
      caption.style.justifyItems = "start";
      const c = twoLines(`calc(clamp(13px, 1.38vw, 32px) * ${CAPTION_TYPE[3]})`), h = tall(now), air = c.height * 0.62;
      const y = Math.max(nav.bottom + 18, view.stage.y + 480 * k - (c.height + air + h) / 2);   // level with the middle of the drawing
      caption.style.left = col + W * 0.008 + parseFloat(getComputedStyle(now).paddingLeft) + c.width / 2 + "px"; caption.style.top = y + "px";
      view.note = { x: col + W * 0.008, y: y + c.height + air, w, h };
    }
    if (wide && W < 900 && H < 520) {   // a phone on its side: drawing on the left, words on the right
      const k = Math.min(W * 0.485 / 1500, (contact.top - 20) / 885), mid = W * 0.76;
      view.stage = place(k, W * 0.265 + 4 - 961 * k, (contact.top - 870 * k) / 2 - 45 * k);
      now.style.fontSize = "13px"; now.style.width = W * 0.43 + "px";
      const words = twoLines("15.5px").height, w = W * 0.43, h = tall(now), y = nav.bottom + Math.max(14, (H - nav.bottom - words - h - 22) / 2);
      caption.style.left = mid + "px"; caption.style.top = y + "px";
      view.note = { x: mid - w / 2, y: y + words + 26, w, h };
    }
    view.note.tilt = wide ? 1.3 : 0.6;
    now.style.setProperty("--tilt", view.note.tilt + "deg");
    now.style.left = view.note.x + "px"; now.style.top = view.note.y + "px";
    // the parked cup is the page's title: big and to the left, or on top of the page on phones
    const navEnd = nav.bottom + 6, beside = W >= 900;
    // bowl + splash + whisk are about 840 x 690 drawing pixels together
    const s = beside ? Math.min((H - navEnd - 150) / 720, W * 0.35 / 840) : Math.min(H * 0.28 / 690, 0.4, (W - 30) / 880);
    const mid = beside ? W * 0.02 + 420 * s : W / 2, top = navEnd + (beside ? Math.max(6, (H - navEnd - 110 - 700 * s) / 2) : 22);
    view.corner = place(s, mid - 870 * s, top - 225 * s);
    const base = view.corner.y + 925 * s;
    view.cornerArrows = beside ? [[mid - 95 * s, base + 40], [mid + 95 * s, base + 40]] : [[mid - Math.max(44, 130 * s), base + 18], [mid + Math.max(44, 130 * s), base + 18]];
    view.cornerArrowSize = beside ? Math.max(0.45, s * 0.8) : 0.37;
    view.beside = beside;
    // the STACKED pages on desktop: a smaller bowl in the middle at the top, the page underneath it
    const ss = beside ? Math.min((H - navEnd) * 0.31 / 700, 0.42) : s, smid = beside ? W / 2 : mid;
    view.cornerS = beside ? place(ss, smid - 870 * ss, navEnd + 4 - 225 * ss) : view.corner;
    const sbase = view.cornerS.y + 925 * ss;
    view.cornerArrowsS = beside ? [[smid - Math.max(44, 130 * ss), sbase + 18], [smid + Math.max(44, 130 * ss), sbase + 18]] : view.cornerArrows;
    view.cornerArrowSizeS = beside ? Math.max(0.37, ss * 0.8) : view.cornerArrowSize;
    view.frameTop = [beside ? navEnd + 8 : base + 36, beside ? sbase + 30 : base + 36];
    placeFrame(next ?? here);
    view.gutter = beside ? Math.round(mid + 420 * s + W * 0.014) : 0;
    view.groupLeft = mid - 420 * s;   // left edge of bowl + splash + whisk
    for (const f of frame.children) dress(f);
    if (scene.away && !busy) { scene.slide = slideFor(here); scene.stack = stackFor(here); }   // e.g. a window made narrower: no sliding when stacked
    placeLinks();
  }
  const mix = (a, b, k) => a + (b - a) * k;
  const corner = () => { const a = view.corner, b = view.cornerS, k = scene.stack; return { s: mix(a.s, b.s, k), x: mix(a.x, b.x, k) + scene.slide, y: mix(a.y, b.y, k) }; };
  const stackFor = (name) => (view.beside && STACKED.includes(name) ? 1 : 0);
  const placeFrame = (name) => { frame.style.top = view.frameTop[stackFor(name)] + "px"; };
  const CUP = { x: 640, y: 516, w: 416, h: 392 };   // the bowl in the drawing (its clickable area)
  const arrowSpot = (i) => {
    const p = i ? art.arrowR : art.arrowL, v = view.stage;
    if (scene.away) { const a = view.cornerArrows[i], b = view.cornerArrowsS[i], k = scene.stack; return { x: mix(a[0], b[0], k) + scene.slide, y: mix(a[1], b[1], k), s: mix(view.cornerArrowSize, view.cornerArrowSizeS, k) }; }
    return { x: v.x + p.box.cx * v.s, y: v.y + p.box.cy * v.s, s: v.s };
  };
  function placeLinks() {
    const put = (el, x, y, w, h) => Object.assign(el.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
    for (const el of document.querySelectorAll("[data-hit]")) {
      const a = el.dataset.hit;
      if (a === "cup") {
        const v = scene.away ? corner() : view.stage;
        put(el, v.x + CUP.x * v.s, v.y + CUP.y * v.s, CUP.w * v.s, CUP.h * v.s);
      } else if (a.startsWith("arrow")) {
        const i = a === "arrowR" ? 1 : 0, p = arrowSpot(i), w = Math.max(40, art[a].box.w * p.s + 16), h = Math.max(40, art[a].box.h * p.s + 16);
        put(el, p.x - w / 2, p.y - h / 2, w, h);
        el.hidden = scene.arrows < 1;
      }
    }
    document.querySelector("footer").hidden = scene.away > 0 && !view.beside;   // no room for it on phones
  }

  // ---------- the splash, drawing by drawing ----------
  // Each one is its own drawing, made like the concept art: points, joined by scooped-in curves.
  // Positions are measured from the middle of the cup's opening.
  // text: [size, x, y] of the lettering inside it. "full" is the concept drawing itself.
  const SPLASHES = {
    blip: { tips: [[-188, 44], [-150, -52], [-62, -104], [18, -168], [84, -92], [146, -70], [176, 44]], sag: 0.3 },
    up: { tips: [[-188, 44], [-236, 4], [-262, -170], [-176, -342], [30, -486], [196, -356], [322, -232], [268, -20], [176, 44]], sag: 0.28, text: [0.4, 18, -182] },
    over: { tips: [[-188, 44], [-388, 44], [-640, -196], [-470, -388], [-6, -548], [618, -492], [838, -262], [772, -34], [540, 18], [176, 44]], sag: 0.4, text: [1.03, 62, -250] },
    sag: { tips: [[-188, 44], [-432, 138], [-596, -18], [-392, -282], [34, -372], [540, -326], [694, -152], [716, 44], [566, 122], [176, 44]], sag: 0.34, text: [0.9, 66, -134] },
    low: { tips: [[-188, 44], [-262, 72], [-346, -46], [-206, -196], [28, -262], [246, -212], [372, -70], [296, 66], [176, 44]], sag: 0.27, text: [0.5, 14, -92] },
    last: { tips: [[-188, 44], [-104, -40], [8, -92], [112, -34], [176, 44]], sag: 0.22 },
  };
  const shiver = (x, y, n) => {   // how far off this drawing's line lands
    const k = n * 2.1;
    return [2.6 * Math.sin(x / 61 + y / 83 + k) + 1.7 * Math.sin(y / 27 - x / 39 + k * 3), 2.6 * Math.cos(y / 57 - x / 77 + k) + 1.7 * Math.sin(x / 31 + y / 43 + k * 2)];
  };
  // Inks a splash the way the concept drawing is inked: every scoop is its own pen stroke with its
  // own pressure, some corners don't quite meet, and the green stops short of those.
  // strokes go clockwise: { pts, press, open }, open = there's a gap between it and the next one
  function inkStrokes(strokes, n) {
    const shape = new Path2D(), count = strokes.length;
    const back = (pts, by) => {   // drops the last `by` pixels of a line
      let i = pts.length - 1;
      for (let d = 0; i > 1 && d < by; i--) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      return pts.slice(0, i + 1);
    };
    const moved = strokes.map((k) => ({ ...k, pts: k.pts.map(([x, y]) => { const o = shiver(x, y, n); return [x + o[0], y + o[1]]; }) }));
    moved.forEach((k, i) => {
      let p = back(k.pts, k.open ? 30 : 5).reverse();
      p = back(p, moved[(i + count - 1) % count].open ? 24 : 5).reverse();
      for (const q of p) shape.lineTo(q[0], q[1]);
      if (k.into) {   // from here the matcha goes down into the bowl, to come up again at the next stroke
        const [x0] = k.pts[k.pts.length - 1], [x1] = moved[(i + 1) % count].pts[0];
        shape.lineTo(x0 + (x1 - x0) * 0.2, 695); shape.lineTo(x0 + (x1 - x0) * 0.8, 695);
      }
    });
    shape.closePath();
    fillMatcha(shape);
    moved.forEach((k, i) => brush(k.pts, 1, (n * 53 + i * 97) % 290, 0, k.press));
  }
  const PRESS = [[1, 1, 1], [0.5, 1, 0.75], [1, 1.1, 0.45], [0.35, 0.85, 0.3], [0.9, 1, 1]];
  function drawSplash(name, n) {
    const { tips, sag, text } = SPLASHES[name], strokes = [], rnd = random(name.length * 7 + tips.length);
    for (let i = 0; i < tips.length - 1; i++) {
      const a = tips[i], b = tips[i + 1], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, c = [mx - mx * sag, my + (-130 - my) * sag], pts = [];
      const open = i < tips.length - 2 && rnd(i) < 0.5, from = i && strokes[i - 1].open ? 0.035 : 0, to = open ? 0.965 : 1;
      for (let j = 0; j <= 28; j++) {
        const q = from + (to - from) * j / 28;
        pts.push([HOLE[0] + (1 - q) ** 2 * a[0] + 2 * q * (1 - q) * c[0] + q * q * b[0], HOLE[1] + (1 - q) ** 2 * a[1] + 2 * q * (1 - q) * c[1] + q * q * b[1]]);
      }
      strokes.push({ pts, open, press: PRESS[Math.floor(rnd(i + 20) * PRESS.length)] });
    }
    strokes[strokes.length - 1].into = true;
    inkStrokes(strokes, n);
    if (text) {
      ctx.save();
      ctx.translate(HOLE[0] + text[1], HOLE[1] + text[2]); ctx.rotate(n % 2 ? 0.012 : -0.012); ctx.scale(text[0], text[0]); ctx.translate(-932, -312);
      for (const p of art.letters) ink(p, n % 2);
      ctx.restore();
    }
  }
  // The splash on the left-hand cup: the concept drawing's strokes, one by one, in its own
  // coordinates (its two sides, down to the bowl, are added below). Same pressure, same corners left open. The blog one is flipped so they aren't twins.
  const STROKES = [
    [[430, 165, 470, 190, 530, 199, 660, 178, 780, 125, 895, 53], [0.7, 1, 1.05], 0],
    [[895, 53, 915, 110, 960, 165, 1030, 194, 1120, 195, 1300, 158, 1400, 125, 1465, 98], [1, 1, 1.05], 0],
    [[1465, 98, 1467, 165, 1500, 210, 1560, 240, 1642, 258], [1, 1.05, 1.1], 1],
    [[1650, 284, 1628, 318, 1625, 370, 1635, 420, 1657, 455], [0.7, 1, 1.05], 0],
    [[1657, 456, 1590, 460, 1530, 480, 1485, 525, 1468, 562], [1.05, 1, 0.85], 1],
    [[226, 408, 290, 392, 340, 360, 395, 290, 422, 215, 418, 172], [0.6, 1, 0.45], 1],
  ];
  const through = (p) => {   // a smooth line through the points
    const at = (i) => { const k = Math.max(0, Math.min(p.length / 2 - 1, i)); return [p[k * 2], p[k * 2 + 1]]; }, out = [];
    for (let i = 0; i < p.length / 2 - 1; i++) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      for (let t = 0; t < 1; t += 0.1) out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
    }
    return [...out, at(p.length / 2 - 1)];
  };
  const TILT = 0.17;   // how far the splash on projects and blog leans over, away from the whisk
  const lean = ([x, y]) => [x * Math.cos(TILT) + y * Math.sin(TILT), y * Math.cos(TILT) - x * Math.sin(TILT)];
  const TITLE = STROKES.map(([p, press, open]) => ({ pts: through(p).map(([x, y]) => lean([(x - 872) * 0.5, (y - 525) * (y < 525 ? 0.66 : 0.8) - 45])), press, open: !!open }));
  // its two sides: one sweep each, from the outer points down into the corners of the bowl
  TITLE.splice(5, 0,
    { pts: through([287, -38, 262, -62, 232, -62, 206, -38, 188, 0, 170, 66]), press: [0.35, 1.1, 1], open: false, into: true },
    { pts: through([-166, 66, -186, 2, -206, -34, -244, -54, -290, -58, -338, -52]), press: [1, 1, 0.35], open: true });
  function drawTitleSplash(name, n, wide = 1, tall = 1) {
    const way = name === "blog" ? -1 : 1;
    inkStrokes(TITLE.map((k) => ({ ...k, pts: k.pts.map(([x, y]) => [HOLE[0] + (way < 0 ? -14 : 0) + x * wide * way, HOLE[1] + y * tall]) })), n);
  }
  // the page's name inside it
  function drawTitle(name, n) {
    const p = art.labels[name], [k, x, y] = { projects: [430 / p.box.w, 14, -186], blog: [138 / p.box.h, -6, -172], graphics: [420 / p.box.w, 14, -192] }[name];
    ctx.save();
    const [dx, dy] = bob(HOLE[0] + x, HOLE[1] + y);
    ctx.translate(HOLE[0] + x + dx, HOLE[1] + y + dy); ctx.rotate((name === "blog" ? 0.6 : -0.9) * TILT + (n % 2 ? -0.014 : 0)); ctx.scale(k, k); ctx.translate(-p.box.cx, -p.box.cy);
    ink(p, n % 2);
    ctx.restore();
  }

  // Droplets. No two alike, and built from marks that are already in the concept drawing: the
  // comma, the apostrophe, the dots, tapered flicks, and loose loops whose ends don't quite meet.
  // They fly off in uneven clumps (a fat one with a few bits around it), not evenly all round.
  const random = (i) => (n) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
  const mark = (c) => {   // one of the drawn marks, centred, about 1 unit tall
    const b = bounds([c]), pts = [];
    for (let i = 0; i < c.length; i += 2) pts.push([(c[i] / 10 - b.cx) / b.h, (c[i + 1] / 10 - b.cy) / b.h]);
    return pts;
  };
  const longest = (c) => c.reduce((a, b) => (b.length > a.length ? b : a));
  const MARKS = { comma: mark(longest(A.letters[2])), tick: mark(longest(A.letters[4])), dot: mark(A.letters[1].reduce((a, b) => (b.length < a.length ? b : a))) };
  // [from x, y (from the cup's opening), heading, speed, what flies: [kind, size]...]
  const CLUMPS = [
    [[-400, -330], -2.35, 620, [["loop", 40], ["comma", 34], ["dot", 13], ["flick", 46], ["dot", 7]]],
    [[60, -440], -1.35, 700, [["comma", 62], ["dot", 16], ["dot", 8]]],
    [[560, -410], -0.95, 760, [["loop", 25], ["tick", 40], ["flick", 64], ["dot", 10], ["comma", 24]]],
    [[740, -180], -0.3, 820, [["loop", 50], ["flick", 38], ["comma", 30], ["dot", 18], ["dot", 9], ["tick", 26]]],
    [[560, 40], 0.35, 480, [["tick", 34], ["dot", 8]]],
    [[-600, -100], 3.0, 640, [["tick", 54], ["loop", 22], ["dot", 12], ["flick", 34]]],
    [[-400, 80], 2.6, 380, [["comma", 22], ["dot", 7]]],
  ];
  const DROP_SIZE = 1.5;   // makes every droplet bigger or smaller
  const DROPS = CLUMPS.flatMap(([[x, y], heading, speed, bits], c) => bits.map(([kind, size], i) => {
    const rnd = random(c * 17 + i * 5 + 3), a = heading + (rnd(1) - 0.5) * 0.75, v = speed * (0.55 + rnd(2) * 0.75) * (size > 38 ? 0.8 : 1);
    return {
      kind, size: size * DROP_SIZE, id: c * 10 + i, spin: (rnd(5) - 0.5) * 2, at: rnd(6) * 0.12,
      x: HOLE[0] + x + (rnd(3) - 0.5) * 90, y: HOLE[1] + y + (rnd(4) - 0.5) * 90, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120,
    };
  }));
  function drawDrops(t) {   // t: seconds since they left
    const step = Math.round(t * FPS);
    for (const d of DROPS) {
      const u = t - d.at;
      if (u < 0) continue;
      const rnd = random(d.id * 31 + step * 7), off = (n, by) => (rnd(n) - 0.5) * 2 * by, own = random(d.id + 90);
      const slow = (1 - Math.exp(-1.1 * u)) / 1.1, x = d.x + d.vx * slow + off(1, 5), y = d.y + d.vy * slow + 950 * u * u + off(2, 5);
      if (y > 1700) continue;
      const way = Math.atan2(d.vy * Math.exp(-1.1 * u) + 1900 * u, d.vx * Math.exp(-1.1 * u));   // where it's heading
      const turn = d.kind === "flick" ? way : way - Math.PI * 0.62 + d.spin * 0.35 + off(3, 0.12), c = Math.cos(turn), q = Math.sin(turn);
      const put = ([px, py], k = d.size) => [x + (px * c - py * q) * k, y + (px * q + py * c) * k];
      const seed = Math.floor(rnd(9) * 200);

      if (d.kind === "flick") {   // a quick tapered stroke, slightly bent
        const bend = (own(1) - 0.5) * 0.5;
        brush([-0.5, -0.25, 0, 0.25, 0.5].map((k) => put([k, bend * (0.25 - k * k)])), 0.75 + own(2) * 0.4, seed, 0.45);
        continue;
      }
      if (d.kind === "loop") {   // a fat drip: one loose line round it, ends crossing or falling short
        const pts = [], stretch = 1.1 + own(3) * 0.35, gap = own(4) < 0.5 ? -0.35 : 0.3, from = own(5) * 6;
        for (let i = 0; i <= 40; i++) {
          const a = from + (i / 40) * (Math.PI * 2 + gap), tail = Math.max(0, -Math.sin(a)) ** 4;
          const k = 0.5 * (1 + 0.11 * Math.sin(2 * a + own(6) * 6) + 0.07 * Math.sin(3 * a + own(7) * 6) + tail * 0.55) + (i / 40) * 0.04;
          pts.push(put([Math.cos(a) * k, Math.sin(a) * k * stretch]));
        }
        ctx.beginPath(); for (const p of pts) ctx.lineTo(p[0], p[1]);
        ctx.fillStyle = paint.matcha; ctx.fill();
        brush(pts, 0.95, seed, 0.16);
        continue;
      }
      const pts = MARKS[d.kind].map((p) => put(p));
      ctx.beginPath(); for (const p of pts) ctx.lineTo(p[0], p[1]); ctx.closePath();
      const solid = d.kind === "dot" || (d.kind === "tick" && d.size < 45);   // small marks are just ink, like a dotted i
      ctx.fillStyle = solid ? INK : paint.matcha; ctx.fill();
      if (!solid) brush([...pts, pts[0], pts[1]], d.size > 48 ? 0.95 : 0.75, seed);
    }
  }

  // ---------- drawing ----------
  const ink = (p, f) => { ctx.fillStyle = INK; ctx.fill(p.frames[f], "evenodd"); };
  const use = (v) => ctx.setTransform(v.s * dpr, 0, 0, v.s * dpr, v.x * dpr, v.y * dpr);
  // scale/rotate whatever fn draws around a point
  function around(x, y, sx, sy, rot, fn) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sx, sy); ctx.translate(-x, -y); fn(); ctx.restore();
  }

  const paint = {};
  let loaded = false;   // nothing is drawn until every texture is in
  function load() {
    return Promise.all(Object.entries(TEXTURES).map(([k, src]) => new Promise((done) => {
      const img = new Image();
      img.onload = () => {
        paint[k] = ctx.createPattern(img, "repeat");
        if (k === "bowl") (paint.inside = ctx.createPattern(img, "repeat")).setTransform(new DOMMatrix([0.58, 0, 0, 0.58, 634, 420]));
        if (k === "bowl") paint.bowl.setTransform(new DOMMatrix([0.58, 0, 0, 0.58, 634, 580]));   // the red-to-yellow top of the gradient
        if (k === "matcha") stirred = stir(img);
        done();
      };
      img.onerror = () => { paint[k] = { bowl: "#f6b98a", matcha: "#b7cd86", paper: "#efeae2" }[k]; done(); };
      img.src = src;
    })));
  }
  const color = (p, style, f = 0) => { ctx.fillStyle = style; ctx.fill(p.frames[f], "evenodd"); };

  // ---------- the matcha in the bowl ----------
  // The same texture, stirred: its light and dark patches are pulled round into a spiral. It is made
  // once, as a flat disc, then turned and squashed to lie in the bowl.
  let stirred = null;
  function stir(img) {
    const S = 480, flat = document.createElement("canvas"), disc = document.createElement("canvas");
    flat.width = flat.height = disc.width = disc.height = S;
    const f = flat.getContext("2d", { willReadFrequently: true }), d = disc.getContext("2d");
    f.drawImage(img, 0, 0, 1080, 1080, 0, 0, S, S);
    const from = f.getImageData(0, 0, S, S).data, to = d.createImageData(S, S), mid = [0, 0, 0];
    for (let i = 0; i < from.length; i += 4) for (let c = 0; c < 3; c++) mid[c] += from[i + c] * 4 / from.length;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x - S / 2, v = y - S / 2, r = Math.hypot(u, v), a = Math.atan2(v, u), turn = a + 2.6 * Math.log(1 + r / 40);
      const sx = Math.round(S / 2 + Math.cos(turn) * r * 0.98) % S, sy = Math.round(S / 2 + Math.sin(turn) * r * 0.98) % S;
      const i = (y * S + x) * 4, j = (clamp(sy, 0, S - 1) * S + clamp(sx, 0, S - 1)) * 4;
      const arm = 15 * Math.sin(2 * turn + 0.6) + 8 * Math.sin(3 * turn + r / 60);   // paler and darker streaks
      for (let c = 0; c < 3; c++) to.data[i + c] = mid[c] + (from[j + c] - mid[c]) * 1.25 + arm;
      to.data[i + 3] = 255;
    }
    d.putImageData(to, 0, 0);
    return disc;
  }
  // the front of the bowl: everything below the near edge of its opening
  const FRONT = new Path2D();
  for (const [x, y] of [[600, 594], ...BOWL_ART.lip.slice(1), [1042, 606], [1100, 606], [1100, 960], [600, 960]]) FRONT.lineTo(x, y);
  const LIP = [[664, 578], [669, 589], ...BOWL_ART.lip.slice(2, -1).filter((_, i) => i % 3 === 1).map(([x, y]) => [x, y + 7]), [1036, 609], [1049, 601]];   // its rim, as one brush line
  const FLAT = 0.36;   // how squashed the round surface looks from here
  const DARK = "rgba(62, 96, 30, 0.34)";
  const round = ([x, y], a) => {   // turns a point of the drawing around the middle of the surface
    const u = x - 855, v = (y - 590) / FLAT, c = Math.cos(a), s = Math.sin(a);
    return [855 + u * c - v * s, 590 + (u * s + v * c) * FLAT];
  };
  // the inside of the empty bowl: the same gradient, in shade, deepest toward the bottom
  function drawInside(f) {
    color(art.tea, paint.inside || paint.bowl, f);
    ctx.save(); ctx.clip(art.tea.frames[f]); ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = "rgb(236, 200, 180)"; ctx.fillRect(600, 480, 520, 220);
    const deep = ctx.createRadialGradient(0, 0, 20, 0, 0, 190);
    deep.addColorStop(0, "rgb(176, 116, 92)"); deep.addColorStop(0.5, "rgb(208, 156, 132)"); deep.addColorStop(1, "rgb(255, 255, 255)");
    ctx.translate(858, 652); ctx.scale(1, 0.55); ctx.fillStyle = deep; ctx.fillRect(-300, -400, 600, 800);
    ctx.restore();
  }
  function drawTea(n, f) {
    const { swirl, full } = scene;
    if (full < 1) drawInside(f);
    if (full <= 0) return;
    ctx.save(); ctx.clip(art.tea.frames[f]);
    if (full < 1) {   // part way down: a smaller, lower surface with its own inked edge
      const k = 0.45 + 0.5 * full, low = new Path2D(), edge = [];
      for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, o = shiver(a * 90, a * 40, n); edge.push([855 + Math.cos(a) * 178 * k + o[0], 590 + 60 * (1 - full) + Math.sin(a) * 60 * k + o[1]]); }
      for (const q of edge) low.lineTo(q[0], q[1]);
      low.closePath(); brush(edge, 0.9, n * 23); ctx.clip(low); ctx.translate(0, 60 * (1 - full));
    }
    if (stirred) {
      ctx.save(); ctx.translate(855, 590); ctx.scale(1, FLAT); ctx.rotate(swirl); ctx.drawImage(stirred, -225, -225, 450, 450); ctx.restore();
    } else color(art.tea, paint.matcha, f);
    // the bowl's far wall throws a bit of shade, as drawn
    const wall = new Path2D(); wall.rect(600, 450, 520, 300); wall.addPath(art.tea.frames[f], new DOMMatrix([0.97, 0, 0, 0.94, 22, 50]));
    ctx.fillStyle = DARK; ctx.fill(wall, "evenodd");
    BOWL_ART.swirlMid.forEach((line, i) => {   // the two drawn lines; whisking sends them round
      const pts = swirl ? line.map((p) => round(p, swirl)) : line, o = swirl ? 0 : 6;
      brush(pts.map(([x, y]) => [x + o, y + 8]), 1.35, 40 + i * 60, 0, [1.1, 1, 0.5], DARK);
      if (swirl) brush(pts, 1.35, 40 + i * 60 + n * 17, 0, [1.1, 1, 0.25]); else ink(art.swirl[i], f);
    });
    ctx.restore();
  }

  // ---------- the whisk ----------
  // Its wood grain is drawn, not pasted on: every fibre follows the lines of the drawing. On the handle
  // they run down between its two sides, closer together where it curves away, and the joint bows like
  // the band does. Below it they run along the bristles. They bend with the rest of the whisk.
  const BRISTLES = [   // where the seven drawn bristles are, every 18 px down from y = 706
    [1568, 1566, 1564, 1560, 1555, 1550, 1546, 1544, 1542, 1545, 1550, 1562, 1570],
    [1588, 1583, 1578, 1575, 1572, 1570, 1568, 1567, 1568, 1570, 1573, 1580, 1586],
    [1600, 1598, 1595, 1592, 1590, 1589, 1588, 1588, 1588, 1590, 1592, 1596, 1599],
    [1612, 1612, 1613, 1614, 1614, 1613, 1613, 1613, 1614, 1614, 1614, 1614, 1614],
    [1628, 1632, 1633, 1632, 1633, 1633, 1634, 1634, 1634, 1632, 1629, 1626, 1624],
    [1640, 1648, 1650, 1652, 1654, 1656, 1656, 1656, 1654, 1652, 1649, 1642, 1638],
    [1664, 1670, 1675, 1678, 1680, 1682, 1683, 1684, 1683, 1682, 1678, 1668, 1660],
  ];
  const FIBRES = (() => {
    const arch = (u) => 11 * u * u + 2 * u;   // how the top, the band and the joint bow, u: -1 left side .. 1 right side
    const side = (u, y) => { const l = 1566 - (y - 530) * 0.018, r = 1677 - (y - 530) * 0.035; return (l + r) / 2 + u * (r - l) / 2; };
    const between = (c, y) => {   // c: 0 = first bristle .. 6 = last, and everything between and just outside them
      const i = clamp(Math.floor(c), 0, 5), k = clamp((y - 706) / 18, 0, 11.99), j = Math.floor(k), at = (b) => BRISTLES[b][j] + (BRISTLES[b][j + 1] - BRISTLES[b][j]) * (k - j);
      return at(i) + (at(i + 1) - at(i)) * (c - i);
    };
    // one fibre: a thin sliver along a line, pointed at both ends, as an outline in the same units as the art
    const sliver = (at, wide, rnd, steps = 16) => {
      const a = [], b = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, [x, y] = at(t), w = wide * Math.sin(Math.PI * clamp(t, 0.03, 0.97)) ** 0.5 * (0.75 + 0.5 * rnd(i + 40));
        a.push([x - w / 2, y]); b.unshift([x + w / 2, y]);
      }
      return a.concat(b).flatMap(([x, y]) => [x * 10, y * 10]);
    };
    const groups = { deep: [], pale: [], wash: [], strand: [], glow: [], band: [] };
    for (let i = 0; i < 44; i++) {   // the handle
      const rnd = random(i * 3 + 11), u = Math.sin((-1 + 2 * (i + rnd(1)) / 44) * 1.42), from = rnd(2) * 0.45, to = clamp(from + 0.35 + rnd(3) * 0.6), sway = (rnd(4) - 0.5) * 0.05;
      const kind = i % 3 === 0 ? "pale" : "deep";
      groups[kind].push(sliver((t) => { const y = 508 + (from + (to - from) * t) * 172; return [side(u + sway * Math.sin(t * 4 + i), y), y + arch(u)]; }, 1.1 + rnd(5) * 1.5, rnd));
      if (i % 4 === 1) groups.wash.push(sliver((t) => { const y = 506 + t * 176; return [side(u, y), y + arch(u)]; }, 6 + rnd(6) * 6, rnd));
      if (i % 2) groups.band.push(sliver((t) => { const y = 674 + t * 24; return [side(u, y), y + arch(u)]; }, 1.4 + rnd(7), rnd, 5));
    }
    const across = (y, thick, seed) => {   // the joint: bows round the handle
      const rnd = random(seed), a = [], b = [];
      for (let i = 0; i <= 24; i++) { const u = -1 + i / 12, yy = y + arch(u) + (rnd(i) - 0.5) * 0.9, w = thick * (0.7 + 0.5 * rnd(i + 50)); a.push([side(u, yy), yy - w / 2]); b.unshift([side(u, yy), yy + w / 2]); }
      return a.concat(b).flatMap(([x, y]) => [x * 10, y * 10]);
    };
    const joint = [across(634, 2.6, 5)], lip = [across(639, 5, 6)], shade = [across(628, 8, 7), across(523, 10, 8)];
    for (let i = 0; i < 38; i++) {   // the bristles
      const rnd = random(i * 7 + 5), c = -0.75 + 7.5 * (i + rnd(1)) / 38, from = rnd(2) * 0.35, to = clamp(from + 0.4 + rnd(3) * 0.6);
      groups[i % 3 ? "strand" : "glow"].push(sliver((t) => { const y = 706 + (from + (to - from) * t) * 208; return [between(c, y), y]; }, 1.5 + rnd(4) * 1.4, rnd, 20));
    }
    return [
      [groups.wash, "#b97a35", 0.1, 0], [groups.deep, "#9a6128", 0.3, 0], [groups.pale, "#fff3cf", 0.5, 0], [groups.band, "#5f3a17", 0.28, 0],
      [shade, "#a86c2e", 0.18, 0], [lip, "#fff0c8", 0.4, 0], [joint, "#80501f", 0.5, 0],
      [groups.strand, "#a96c2c", 0.42, 1], [groups.glow, "#fff3cf", 0.5, 1],
    ];
  })();
  // bend: how far the tines are dragged to one side (they give, the handle doesn't)
  const bent = (contours, bend, n) => build(contours, (x, y) => {
    const t = Math.max(0, (y - 700) / 210), o = n ? nudge(x, y, n * 2.4) : [0, 0];
    return [x + bend * t * t + o[0], y - Math.abs(bend) * 0.16 * t * t + o[1]];
  });
  function drawWhisk(f) {
    const [k, x, y, tilt, bend] = scene.whisk, [px, py, landed] = PARKED[scene.away ? scene.label : "about"] || PARKED.about;
    const dipped = !k && y < 70, tip = [IN_BOWL[0] + x, IN_BOWL[1] - y];
    ctx.save();
    if (dipped) {   // only what is above the matcha shows
      const cut = new Path2D(); cut.rect(0, -900, 1920, 900 + SURFACE); cut.ellipse(tip[0], SURFACE, 125, 15, 0, 0, Math.PI);
      const line = (r, drop, from, to) => Array.from({ length: 25 }, (_, i) => { const a = from + (to - from) * i / 24; return [tip[0] + Math.cos(a) * r, SURFACE + drop + Math.sin(a) * r * 0.2]; });
      ctx.save(); ctx.clip(art.tea.frames[0]);
      ctx.beginPath(); ctx.ellipse(tip[0], SURFACE + 5, 100, 20, 0, 0, 7); ctx.fillStyle = DARK; ctx.fill();
      ctx.restore();
      ctx.save(); ctx.clip(cut);
      put(); ctx.restore();
      ctx.save(); ctx.clip(art.tea.frames[0]);
      brush(line(96, -2, 0.12, Math.PI - 0.12), 0.8, 30 + f * 50, 0.3);   // the ring where it goes in
      ctx.restore();
    } else put();
    ctx.restore();
    function put() {
      ctx.save();
      if (!k) { ctx.translate(tip[0], tip[1]); ctx.rotate(tilt); ctx.translate(-1615, -905); }
      else {
        ctx.translate(IN_BOWL[0] + (px - IN_BOWL[0]) * k + x, IN_BOWL[1] - 192 + (py - IN_BOWL[1] + 192) * k - y);
        ctx.rotate(landed * k + tilt); ctx.translate(-1615, -713);
      }
      BOWL_ART.whiskFill.forEach((c, i) => { ctx.fillStyle = BAMBOO[i]; ctx.fill(bent(c, bend, f), "evenodd"); });
      ctx.save(); ctx.clip(bent(BOWL_ART.whiskFill[0], bend, f), "evenodd");
      for (const [lines, tone, strength, part] of FIBRES) { ctx.globalAlpha = strength * GRAIN[part]; ctx.fillStyle = tone; ctx.fill(bent(lines, bend, f)); }
      ctx.restore();
      ctx.fillStyle = INK; ctx.fill(bent(BOWL_ART.whisk, bend, f), "evenodd");
      ctx.restore();
    }
  }
  // matcha, pooling darker toward the edge in one smooth fade
  function fillMatcha(shape) {
    ctx.save();
    ctx.fillStyle = paint.matcha; ctx.fill(shape, "evenodd");
    ctx.clip(shape, "evenodd");
    ctx.lineJoin = "round"; ctx.strokeStyle = "rgba(84, 122, 44, 0.016)";
    for (let w = 6; w <= 150; w += 6) { ctx.lineWidth = w; ctx.stroke(shape); }
    if (!scene.moving) surface = { shape, at: ctx.getTransform() };
    ctx.restore();
  }

  // ---------- floating letters: stir the matcha with the cursor, or tap it, and the lettering bobs ----------
  // Waves spread out from the cursor. They are never drawn; they only push the letters around.
  let surface = null, ripples = [], rippling = false, lastDip = null;
  const ringsOf = (r, now) => {   // the rings of one wave right now: [radius, strength 0..1]
    const t = (now - r.born) / 1000, out = [];
    for (let i = 0; i < r.rings; i++) {
      const k = (t - i * 0.17) / r.life;
      if (k > 0 && k < 1) out.push([10 + r.reach * (1 - (1 - k) ** 1.7) * (1 - i * 0.14), (1 - k) ** 0.8 * (1 - i * 0.2), i]);
    }
    return out;
  };
  // how far something floating at x, y gets pushed as the rings go by
  function bob(x, y) {
    let dx = 0, dy = 0;
    const now = performance.now();
    if (!scene.moving) for (const r of ripples) for (const [size, strong] of ringsOf(r, now)) {
      const d = Math.hypot(x - r.x, (y - r.y) / 0.8) || 1, push = 11 * r.weight * strong * Math.exp(-(((d - size) / 42) ** 2));
      dx += (x - r.x) / d * push; dy += (y - r.y) / d * push;
    }
    const far = Math.hypot(dx, dy), most = Math.min(1, 14 / (far || 1));
    return [dx * most, dy * most];
  }
  const floating = (p, f, [dx, dy]) => { ctx.save(); ctx.translate(dx, dy); ink(p, f); ctx.restore(); };
  function dip(e, big) {
    if (!FLOAT || still.matches || scene.moving || !surface || !["full", "title"].includes(scene.splash)) return;
    const { shape, at } = surface, px = e.clientX * dpr, py = e.clientY * dpr;
    ctx.save(); ctx.setTransform(at);
    const wet = ctx.isPointInPath(shape, px, py, "evenodd");
    ctx.restore();
    if (!wet) { lastDip = null; return; }
    const { x, y } = new DOMPoint(px, py).matrixTransform(at.inverse());
    if (!big && lastDip && Math.hypot(x - lastDip[0], y - lastDip[1]) < 95 + 75 * random(dips)(1)) return;
    lastDip = [x, y];
    ripples.push({ x, y, id: ++dips, born: performance.now() - 60, rings: big ? 4 : 2, reach: big ? 270 : 85 + 90 * random(dips)(2), life: big ? 1.5 : 0.85 + 0.4 * random(dips)(2), weight: big ? 1.25 : 0.75 + 0.3 * random(dips)(3) });
    if (ripples.length > 9) ripples.shift();
    if (!rippling) { rippling = true; requestAnimationFrame(ripple); }
  }
  let dips = 0, lastRipple = 0;
  function ripple(now) {
    if (now - lastRipple >= 1000 / FPS - 4) {
      lastRipple = now;
      ripples = scene.moving ? [] : ripples.filter((r) => performance.now() - r.born < (r.life + r.rings * 0.17) * 1000);
      if (!scene.moving) draw();   // while the cup is moving, show() does the drawing
    }
    if (ripples.length) requestAnimationFrame(ripple); else rippling = false;
  }
  // the sparkles around the rim when the lid lands: a traced petal-shaped dab, filled
  // in, its edge inked with the brush. Along x: 0 = pointed end (toward the cup), 1 = fat end.
  const DAB = [[1.048,-0.078],[1.023,-0.104],[1.001,-0.137],[0.968,-0.157],[0.929,-0.17],[0.89,-0.175],[0.852,-0.177],[0.814,-0.177],[0.775,-0.176],[0.737,-0.181],[0.702,-0.167],[0.664,-0.162],[0.626,-0.154],[0.588,-0.15],[0.55,-0.142],[0.512,-0.135],[0.474,-0.129],[0.437,-0.121],[0.399,-0.115],[0.361,-0.109],[0.323,-0.104],[0.285,-0.095],[0.247,-0.091],[0.209,-0.086],[0.17,-0.092],[0.132,-0.087],[0.1,-0.069],[0.062,-0.06],[0.025,-0.047],[-0.002,-0.02],[0.008,0.016],[0.036,0.041],[0.075,0.056],[0.114,0.069],[0.153,0.079],[0.192,0.088],[0.23,0.096],[0.269,0.105],[0.308,0.11],[0.346,0.115],[0.385,0.122],[0.423,0.124],[0.462,0.126],[0.5,0.124],[0.538,0.125],[0.576,0.121],[0.614,0.118],[0.652,0.112],[0.69,0.107],[0.728,0.1],[0.766,0.092],[0.804,0.092],[0.842,0.093],[0.881,0.096],[0.919,0.092],[0.957,0.085],[0.99,0.066],[1.01,0.033],[1.019,-0.006],[1.029,-0.045]];
  // angle around the rim, length, how fat, which way it bows, how far out
  const DABS = [[-2.82, 78, 1, 1, 1.04], [-2.2, 96, 0.9, -1, 0.98], [-1.0, 102, 0.95, 1, 1], [-0.36, 74, 1.1, -1, 1.06]];
  function drawFlicks(far, n) {
    for (const [i, [a, size, fat, way, out]] of DABS.entries()) {
      const reach = out + far * 0.2, x = 860 + Math.cos(a) * 262 * reach, y = 600 + Math.sin(a) * 150 * reach;
      const turn = Math.atan2(Math.sin(a) * 0.9, Math.cos(a)) + way * 0.08, c = Math.cos(turn), s = Math.sin(turn);
      const pts = DAB.map(([u, v]) => {
        const p = u * size, q = v * size * fat * way, at = [x + p * c - q * s, y + p * s + q * c], o = shiver(at[0] * 2, at[1] * 2, n + i);
        return [at[0] + o[0] * 0.5, at[1] + o[1] * 0.5];
      });
      ctx.beginPath(); for (const p of pts) ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.fillStyle = INK; ctx.fill();
      brush([...pts, pts[0], pts[1]], 0.32, i * 41 + n * 17);
    }
  }

  // ---------- one drawing of the whole scene ----------
  const scene = {
    n: 0,            // counts drawings, so no two in a row are inked the same
    cup: [0, 0, 0],  // the cup: how far sideways, how tilted, how squashed
    smear: 0,        // stretched sideways mid-move
    whisk: [0, 0, 0, 0, 0],   // the whisk: 0 = in the bowl, 1 = landed beside it; sideways; extra height; tilt; how bent its tines are
    full: 1,         // how much matcha is in the bowl: 1 = to the top, 0 = none
    swirl: 0,        // how far round the matcha has been stirred
    splash: null,    // which drawing of the splash
    f: 0,            // wobble frame while it rests
    drops: -1,       // seconds since the droplets flew off
    flicks: -1,
    away: 0,         // 0 = cup in the middle, 1 = on the left
    arrows: 0,
    label: "about",
    slide: 0,        // pixels the parked bowl moves right (graphics page: bowl and poster centred together)
    stack: 0,        // 0 = parked bowl beside the page, 1 = on top of it (the STACKED pages on desktop)
    moving: false,
  };
  // The "what i'm up to" label: its frame and lettering are one drawing (NOTE_ART). It is scaled to the
  // label's width, then only the straight runs of the sides are lengthened or shortened to fit the
  // words, so the corners, the line and the lettering keep their shape.
  function drawNote() {
    const { x, y, w, h, tilt } = view.note, { box: [bx, by, bw, bh], frame: rim, title, paper } = NOTE_ART;
    const k = Math.min(w / bw, 0.31), moreX = w / k - bw, moreY = h / k - bh;   // k: one size for the whole drawing
    const at = (px, py) => [(px / 10 - bx + moreX * span(px / 10, 1180, 1500)) * k, (py / 10 - by + moreY * span(py / 10, 340, 1040)) * k];
    const trace = (lines) => {
      ctx.beginPath();
      for (const c of lines) { for (let i = 0; i < c.length; i += 2) { const p = at(c[i], c[i + 1]); i ? ctx.lineTo(...p) : ctx.moveTo(...p); } ctx.closePath(); }
    };
    use({ s: 1, x, y });
    ctx.translate(w / 2, h / 2); ctx.rotate(tilt * Math.PI / 180); ctx.translate(-w / 2, -h / 2);
    trace([paper]); ctx.fillStyle = "#fffdf8"; ctx.fill();
    ctx.fillStyle = ctx.strokeStyle = INK; ctx.lineJoin = "round"; ctx.lineWidth = Math.max(0.7, view.stage.s * 2.6);   // a touch heavier, to sit with the cup's line
    for (const lines of [rim, title]) { trace(lines); ctx.fill("evenodd"); ctx.stroke(); }
  }
  let hovered = -1;   // which arrow the cursor (or keyboard focus) is on: 0 left, 1 right
  function draw() {
    const { n, cup: [dx, rot, squash], away, smear } = scene, ink2 = scene.moving ? 1 + (n % 2) : 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);


    const a = view.stage, b = corner(), s = a.s * (b.s / a.s) ** away;
    const bx = (v) => v.x + BASE[0] * v.s, by = (v) => v.y + BASE[1] * v.s;   // moves by the middle of its base
    use({ s, x: bx(a) + (bx(b) - bx(a)) * away - BASE[0] * s, y: by(a) + (by(b) - by(a)) * away - BASE[1] * s });
    const onCup = (fn) => {
      ctx.save(); ctx.translate(BASE[0] + dx, BASE[1]); ctx.rotate(rot); ctx.transform(1 + squash + Math.abs(smear), 0, -smear * 0.7, 1 - squash, 0, 0); ctx.translate(-BASE[0], -BASE[1]);
      fn(); ctx.restore();
    };

    if (scene.drops >= 0) drawDrops(scene.drops);
    onCup(() => { color(art.bowlFill, paint.bowl, ink2); drawTea(n, ink2); ink(art.bowl, ink2); });
    if (scene.splash) {
      ctx.save(); ctx.translate(BASE[0] + dx, BASE[1]); ctx.rotate(rot * 0.5); ctx.translate(-BASE[0], -BASE[1]);
      if (scene.splash === "full") {
        fillMatcha(art.splashFill.frames[scene.f]); ink(art.splash, scene.f);
        for (const p of art.letters) floating(p, scene.f, bob(p.box.cx, p.box.cy));
      } else {
        if (scene.splash === "title") { drawTitleSplash(scene.label, n + scene.f); drawTitle(scene.label, n + scene.f); }
        else if (scene.splash === "titleUp") drawTitleSplash(scene.label, n, 0.96, 0.7);   // still bunched up, on its way out
        else drawSplash(scene.splash, n);
      }
      ctx.restore();
    }
    onCup(() => {
      if (scene.splash) {   // the matcha comes up out of the bowl, so the front of the bowl goes over it again
        ctx.save(); ctx.clip(FRONT); color(art.bowlFill, paint.bowl, ink2); ink(art.bowl, ink2); ctx.restore();
        brush(LIP, 1.45, 90 + ink2 * 40);
      }
      if (!scene.whisk[0]) drawWhisk(ink2);
    });
    if (scene.whisk[0]) drawWhisk(ink2);
    if (scene.flicks >= 0) drawFlicks(scene.flicks, n);

    if (!now.hidden) drawNote();
    if (scene.arrows) [art.arrowL, art.arrowR].forEach((p, i) => {
      const at = arrowSpot(i);
      use({ s: at.s, x: at.x - p.box.cx * at.s, y: at.y - p.box.cy * at.s });
      color(p, i === hovered ? ARROW_HOVER : INK);
    });
  }

  // ---------- the drawings ----------
  // Each row is one drawing: how many frames to hold it, and what changed since the last one.
  const still0 = { cup: [0, 0, 0], smear: 0, whisk: [0, 0, 0, 0, 0], swirl: 0, full: 1, splash: null, drops: -1, flicks: -1 };
  // Back and forth through the matcha, wider and quicker each time. The handle leads, the tines drag
  // behind it. go: how hard, from the first stroke to the last (0..1)
  const WHISKING = (strokes, go = [0.35, 1]) => Array.from({ length: strokes * 2 }, (_, i) => {
    const hard = go[0] + (go[1] - go[0]) * i / (strokes * 2 - 1), way = i % 4 < 2 ? 1 : -1, end = i % 2;   // each stroke: one drawing on the way, one at its end
    const x = way * (end ? 68 : -14) * (0.5 + hard * 0.5), near = i % 8 < 4 ? 0 : 9;
    return [hard < 0.55 ? 2 : 1, {
      cup: [end ? way * 5 * hard : 0, way * 0.008 * hard, 0], spin: 0.5 + hard,
      whisk: [0, x, near, way * (end ? 0.17 : 0.05) * (0.4 + hard * 0.6), -way * (end ? 12 : 44) * hard],
    }];
  });
  // `spin` says how much each drawing turns the matcha. The turns are scaled so the last one always
  // lands exactly on the two lines as they were drawn.
  const spun = (rows) => {
    const all = rows.reduce((a, [, c]) => a + (c.spin || 0), 0), whole = Math.max(1, Math.round(all * 0.5 / (Math.PI * 2))) * Math.PI * 2;
    let at = 0;
    return rows.map(([hold, { spin, ...c }]) => { if (spin) at += spin; const left = all - at; return [hold, { ...c, swirl: !at || left < 1e-6 ? 0 : at / all * whole }]; });
  };
  const CROUCH = [[2, { cup: [0, 0, 0.07], whisk: [0, 0, -4, 0, 0], spin: 0.9 }]];   // holds its breath
  const INTRO = spun([
    [8, still0],
    ...WHISKING(13), ...CROUCH,
    [1, { cup: [0, 0, -0.05], whisk: [0.04, 0, 150, 0.3, 20], splash: "blip", spin: 1.4 }],
    [2, { cup: [12, 0.035, -0.03], whisk: [0.36, 0, 270, 2.2, -26], full: 0.75, splash: "up", flicks: -1, spin: 1.4 }],
    [2, { cup: [-13, -0.04, 0.03], whisk: [0.8, 0, 190, 5, 18], full: 0.35, splash: "over", flicks: -1, drops: 0, spin: 1.3 }],
    [2, { cup: [9, 0.025, 0], whisk: [1, 0, -10, 6.44, -22], full: 0, splash: "full", f: 1, drops: 0.17, spin: 1.2 }],
    [2, { cup: [-4, -0.01, 0], whisk: [1, 0, 12, 6.2, 12], f: 0, drops: 0.33, spin: 1.1 }],
    [2, { cup: [0, 0, 0], whisk: [1, 0, 0, 0, 0], f: 1, drops: 0.5, spin: 1 }],
    ...[0, 1, 0, 1].map((f, i) => [2, { f, drops: 0.67 + i / 6, spin: 0.85 - i * 0.2 }]),
    [2, { arrows: 1, f: 0, drops: 1.34, spin: 0.2 }],
    [2, { drops: -1, spin: 0.1 }],
  ]);
  // matcha flops back in, whisk drops in after it
  const CLOSE = spun([
    [2, { splash: "over", whisk: [1, 0, 0, 0, 0] }],
    [2, { splash: "sag", cup: [0, 0, 0.03] }],
    [2, { splash: "low", full: 0.35, cup: [0, 0, 0.05], whisk: [1, 0, 30, 0.2, 14], spin: 0.8 }],
    [1, { splash: "last", full: 0.75, cup: [0, 0, 0.02], whisk: [0.8, 0, 150, -1.6, 16], spin: 0.8 }],
    [1, { splash: null, full: 1, cup: [0, 0, 0], whisk: [0.4, 0, 250, -4.4, -16], spin: 0.8 }],
    [1, { whisk: [0.03, 0, 130, -6.2, 0], spin: 0.7 }],
    [3, { whisk: [0, 0, -8, 0.05, 26], cup: [0, 0, 0.05], flicks: 0.3, spin: 0.6 }],
    [2, { whisk: [0, 0, 0, -0.04, -12], cup: [0, 0, 0], flicks: -1, spin: 0.4 }],
    [2, { whisk: [0, 0, 0, 0, 0], spin: 0.2 }],
  ]);
  // leans back, streaks across, tips forward, stands up
  const MOVE = (to, label) => {
    const at = (k) => (to ? Math.max(k, 0.001) : 1 - k), way = to ? -1 : 1;
    return [
      [2, { away: at(0), cup: [0, -way * 0.07, 0.03], smear: 0 }],
      [1, { away: at(0.14), cup: [0, way * 0.05, 0], smear: way * 0.14 }],
      [1, { away: at(0.56), cup: [0, way * 0.07, 0.04], smear: way * 0.28, label }],
      [1, { away: at(0.93), cup: [0, way * 0.02, 0], smear: way * 0.12 }],
      [2, { away: at(1), cup: [0, way * 0.07, 0], smear: 0 }],
      [3, { cup: [0, 0, 0] }],
    ];
  };
  const POP_TITLE = spun([
    ...WHISKING(7, [0.6, 1]), ...CROUCH,
    [1, { cup: [0, 0, -0.05], whisk: [0.3, 0, 180, 1.4, 20], full: 0.6, splash: "titleUp", spin: 1.3 }],
    [2, { cup: [8, 0.03, 0], whisk: [0.85, 0, 170, 4.6, -22], full: 0, splash: "title", flicks: -1, spin: 1.2 }],
    [2, { cup: [-6, -0.02, 0], whisk: [1, 0, -8, 6.4, 16], flicks: -1, spin: 1 }],
    [2, { cup: [0, 0, 0], whisk: [1, 0, 0, 0, 0], spin: 0.7 }],
    [2, { spin: 0.4 }], [2, { spin: 0.2 }],
  ]);
  const CLOSE_TITLE = spun([
    [1, { whisk: [1, 0, 24, 0.2, 12] }],
    [2, { splash: "titleUp", full: 0.4, whisk: [0.7, 0, 130, -1.8, 16], cup: [0, 0, 0.03], spin: 0.8 }],
    [1, { splash: "last", full: 0.8, whisk: [0.25, 0, 190, -4.8, -14], spin: 0.8 }],
    [3, { splash: null, full: 1, whisk: [0, 0, -8, 0.05, 24], cup: [0, 0, 0.05], flicks: 0.3, spin: 0.6 }],
    [2, { cup: [0, 0, 0], whisk: [0, 0, 0, 0, 0], flicks: -1, spin: 0.3 }],
  ]);

  // ---------- the projects, blog and graphics pages: the real ones, shown without their own nav ----------
  const SITE = { projects: "projects.html", blog: "blog/", graphics: "graphics.html" };
  const pages = {};
  function dress(f) {
    const d = f.contentDocument;
    if (!d || !d.head || !f.dataset.ready) return;
    let css = d.getElementById("in-cup");
    if (!css) { css = d.createElement("style"); css.id = "in-cup"; d.head.append(css); }
    const list = d.querySelector("main.blog > .post-list");
    if (list && !d.querySelector(".blog-intro")) list.before(Object.assign(d.createElement("p"), { className: "blog-intro", textContent: BLOG_CAPTION }));
    for (const p of d.querySelectorAll("main > .projects-intro, main > .blog-intro, main > .graphics-intro")) if (!p.querySelector(".hl")) {
      const hl = d.createElement("span"); hl.className = "hl"; hl.append(...p.childNodes); p.append(hl);
    }
    const bs = view.beside && !STACKED.includes(f.title);   // this page beside the bowl (or underneath it)
    if (!d.getElementById("caption-font")) d.head.append(Object.assign(d.createElement("link"), { id: "caption-font", rel: "stylesheet", href: document.getElementById("site-font").href }));
    css.textContent = `
      ${HIGHLIGHT}
      html, body { background: transparent !important; }
      header.nav, footer, .contact { display: none !important; }
      body { padding: 0 ${bs ? view.gutter + (f.title === "graphics" ? slideFor("graphics") : 0) : 0}px; }
      body { padding-right: ${bs ? Math.round(innerWidth * 0.045) : 0}px; }
      body main { padding-top: 26px !important; }
      /* the cup is the title now (still there for screen readers) */
      main:is(.projects, .blog, .graphics) > h1 { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
      /* the caption sits at the top left of the content, lined up with its edge */
      main[class] > :is(.projects-intro, .blog-intro, .graphics-intro) { font-size: ${view.beside ? `calc(clamp(13px, ${innerWidth * 0.0138}px, 32px) * ${CAPTION_TYPE[3]})` : `clamp(18px, ${innerWidth * 0.026}px, 28px)`}; line-height: 1.35; text-align: ${bs ? "left" : "center"}; margin: 0 0 ${bs ? 30 : view.beside ? 16 : 34}px ${bs ? "0.6em" : 0}; }
      ${!bs && view.beside ? "body main { padding-top: 4px !important; }" : ""}
      ${!bs && view.beside && f.title === "graphics" ? ".graphic { width: max(150px, min(380px, calc((100vh - 200px) / var(--ratio)))); }" : ""}
      ${bs ? "main.blog { padding-top: 20vh !important; } .post-list { margin-top: 0; }" : ""}
      @keyframes place { 0% { visibility: visible; transform: rotate(-2.2deg) translate(-9px, 7px); } 50% { visibility: visible; transform: rotate(1deg) translate(3px, -2px); } 100% { visibility: visible; transform: none; } }
      .wait :is(main > h1, main > p, .project-card, .graphic, .post-list li), .arrive :is(main > h1, main > p, .project-card, .graphic, .post-list li) { visibility: hidden; }
      .arrive :is(main > h1, main > p, .project-card, .graphic, .post-list li) { animation: place .34s step-end forwards; }
      .leave main { visibility: hidden; }
      ${Array.from({ length: 12 }, (_, i) => `.arrive :is(.project-card, .graphic, .post-list li):nth-child(${i + 1}) { animation-delay: ${0.17 + i * 0.17}s; }`).join("")}
      @media (prefers-reduced-motion: reduce) { * { animation: none !important; visibility: visible !important; } }`;
    for (const a of d.querySelectorAll('a[href^="http"]')) if (a.host !== location.host) { a.target = "_blank"; a.rel = "noopener"; }
    if (f.title === "graphics" && bs) {   // how wide the caption and poster are, then centre them with the bowl
      const m = d.querySelector("main"), was = slides.graphics;
      if (m) {   // the caption on one line, the poster and its title, and the clothesline (as long as all its graphics, so it gets the whole width): the widest of them, measured so that sliding (which narrows the page) can't feed back into it
        const hid = f.hidden, vis = f.style.visibility;   // still hidden while it loads: show it for this moment only, invisibly
        if (hid) { f.style.visibility = "hidden"; f.hidden = false; }
        const cap = m.querySelector(".graphics-intro"), keep = cap ? cap.style.whiteSpace : "";
        if (cap) cap.style.whiteSpace = "nowrap";
        const wide = (el) => Math.max(el.getBoundingClientRect().width, el.scrollWidth);
        const parts = [...m.querySelectorAll(".graphics-intro .hl, .graphic, .graphic figcaption, .graphics-line")].map(wide);
        if (cap) cap.style.whiteSpace = keep;
        if (hid) { f.hidden = true; f.style.visibility = vis; }
        const w = Math.max(0, ...parts) + parseFloat(d.defaultView.getComputedStyle(m).paddingLeft) + 20;
        slides.graphics = Math.round(Math.max(0, (innerWidth - (view.gutter + w + innerWidth * 0.01) - view.groupLeft) / 2));
      }
      if (slides.graphics !== was) {
        css.textContent = css.textContent.replace(/body \{ padding: 0 \d+px; \}/, `body { padding: 0 ${view.gutter + slides.graphics}px; }`);
        if (here === "graphics" && !busy) { scene.slide = slides.graphics; placeLinks(); if (loaded) draw(); }
      }
    }
  }
  const slides = {};   // graphics: measured in dress()
  const slideFor = (name) => (view.beside && !STACKED.includes(name) && slides[name]) || 0;
  function page(name) {
    if (pages[name]) return pages[name];
    const f = document.createElement("iframe");
    f.title = name; f.hidden = true;
    const ready = new Promise((ok) => f.addEventListener("load", () => {
      f.dataset.ready = "1"; dress(f); f.style.visibility = "";
      // following a link inside (a blog post, say): stay hidden until the next page is dressed too
      f.contentWindow.addEventListener("pagehide", () => { f.style.visibility = "hidden"; });
      ok();
    }));
    f.src = SITE[name];
    frame.append(f);
    return (pages[name] = { f, ready });
  }
  const pageClass = (f, c) => { f.contentDocument.documentElement.className = c; };
  async function bringIn(name) {
    const { f, ready } = page(name);
    await ready;
    placeFrame(name); dress(f);
    pageClass(f, "wait"); f.hidden = false;
    await new Promise(requestAnimationFrame);
    pageClass(f, "arrive");
  }
  async function sendBack(name) {
    const { f } = page(name);
    pageClass(f, "leave");
    f.hidden = true; pageClass(f, "");
    if (!f.contentWindow.location.pathname.replace(/\.html$/, "").endsWith(SITE[name].replace(/\.html$/, ""))) f.src = SITE[name];   // was reading a post: back to the list
  }

  // ---------- moving ----------
  // shows drawings one after another; starting something new stops whatever was playing
  let run = 0;
  function show(rows) {
    const mine = run;
    if (still.matches) { for (const [, change] of rows) Object.assign(scene, change); scene.moving = false; draw(); return Promise.resolve(); }
    return new Promise((ok, stop) => {
      let i = -1, until = 0;
      const tick = (now) => {
        if (mine !== run) return stop("interrupted");
        until ||= now;
        if (now >= until - 4) {
          if (++i >= rows.length) return ok();
          const [hold, change] = rows[i];
          scene.n++; Object.assign(scene, change); draw();
          until = Math.max(until + hold * 1000 / FPS, now);
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }
  const hideArrows = () => { scene.arrows = 0; hovered = -1; caption.hidden = now.hidden = true; placeLinks(); };
  // at rest only the splash and its lettering change, back and forth between two drawings
  async function rest() {
    scene.moving = false; scene.f = 0; scene.n = 0;
    caption.hidden = now.hidden = !!scene.away;
    draw(); placeLinks();
    if (still.matches) return;
    const mine = run;
    for (;;) {
      await new Promise((ok) => setTimeout(ok, FRAME_MS));
      if (mine !== run) return;
      scene.f = 1 - scene.f; draw();
    }
  }
  async function intro() {
    Object.assign(scene, still0, { away: 0, arrows: 0, label: "about", moving: true });
    await show(INTRO);
    rest();
  }

  let here = "about", next = null, busy = false;
  function announce(name) {   // tab title, nav and screen reader labels
    document.title = name + " | bianca cardona";
    for (const n of PAGES) {
      const link = document.querySelector(`[data-hit="nav.${n}"]`);
      n === name ? link.setAttribute("aria-current", "page") : link.removeAttribute("aria-current");
    }
    cup.setAttribute("aria-label", name === "about" ? "splash the matcha again" : "back to hi, i’m bianca");
  }
  async function go(to, record = true) {
    if (record && to !== here) history.pushState(null, "", to === "about" ? location.pathname : "#" + to);
    next = to;
    if (busy) return;   // finish this move first, then carry on to wherever was asked for last
    busy = true;
    try {
      while (next !== here) {
        const want = next;
        run++;
        hideArrows();
        if (want !== "about") page(want);   // starts loading while the cup is on its way
        scene.moving = true; scene.drops = -1; scene.flicks = -1;
        if (here === "about") {
          if (scene.splash) await show(CLOSE); else Object.assign(scene, still0);
          scene.slide = slideFor(want); scene.stack = stackFor(want);
          await show(MOVE(1, want));
        } else {
          sendBack(here);
          await show(CLOSE_TITLE);
          if (want === "about") { await show(MOVE(0, want)); scene.slide = 0; scene.stack = 0; }
          else {
            const from = scene.slide, to = slideFor(want), up = scene.stack, down = stackFor(want);
            await show([[2, { label: want, cup: [0, 0, 0.04], slide: mix(from, to, 0.55), stack: mix(up, down, 0.55) }], [2, { cup: [0, 0, 0], slide: to, stack: down }]]);
          }
        }
        here = want;
        announce(want);
        if (want !== "about") { const shown = bringIn(want); await show(POP_TITLE); await shown; }
        placeLinks();
      }
      if (here !== "about") { scene.arrows = 1; rest(); }
    } finally { busy = false; }
    if (next !== here) go(next, false);
    else if (here === "about") intro().catch(() => {});
  }

  const cup = document.querySelector('[data-hit="cup"]');
  cup.onclick = () => {
    if (here !== "about") return go("about");
    if (busy) return;
    run++; hideArrows(); intro().catch(() => {});
  };
  const turn = (by) => go(PAGES[(PAGES.indexOf(here) + by + PAGES.length) % PAGES.length]);
  document.querySelector('[data-hit="arrowL"]').onclick = () => turn(-1);
  document.querySelector('[data-hit="arrowR"]').onclick = () => turn(1);
  ["arrowL", "arrowR"].forEach((name, i) => {
    const el = document.querySelector(`[data-hit="${name}"]`), set = (on) => {
      hovered = on ? i : hovered === i ? -1 : hovered;
      if (loaded) draw();
    };
    el.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") set(true); });   // no stuck color after a tap
    el.addEventListener("pointerleave", () => set(false));
    el.addEventListener("focus", () => { if (el.matches(":focus-visible")) set(true); });
    el.addEventListener("blur", () => set(false));
  });
  for (const name of PAGES) document.querySelector(`[data-hit="nav.${name}"]`).addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;   // open-in-new-tab still works
    e.preventDefault(); go(name);
  });
  addEventListener("pointermove", (e) => dip(e, false));
  addEventListener("pointerdown", (e) => dip(e, true));
  const fromUrl = () => (SITE[location.hash.slice(1)] ? location.hash.slice(1) : "about");
  addEventListener("popstate", () => go(fromUrl(), false));
  addEventListener("resize", () => { layout(); if (loaded) draw(); });

  layout();
  document.fonts.ready.then(() => { layout(); if (loaded) draw(); });   // measure again once the font is in
  // index.html#board lays every drawing out on one page, like an animator's contact sheet
  function board() {
    const rows = [...INTRO, ...CLOSE, ...MOVE(1, "projects"), ...POP_TITLE], cols = 8, w = Math.floor(innerWidth / cols), h = Math.round(w * innerHeight / innerWidth);
    const sheet = document.createElement("canvas");
    sheet.width = innerWidth; sheet.height = h * Math.ceil(rows.length / cols);
    const c = sheet.getContext("2d");
    scene.moving = true;
    rows.forEach(([hold, change], i) => {
      scene.n++; Object.assign(scene, change); draw();
      const x = (i % cols) * w, y = Math.floor(i / cols) * h;
      c.drawImage(canvas, x, y, w, h); c.strokeStyle = INK; c.strokeRect(x, y, w, h); c.fillStyle = INK; c.font = "11px monospace"; c.fillText(`${i + 1}  x${hold}`, x + 6, y + 14);
    });
    canvas.remove(); document.body.append(sheet); document.documentElement.style.overflow = document.body.style.overflow = "auto";
  }
  load().then(() => {
    loaded = true;
    if (location.hash === "#board") return board();
    const first = fromUrl();
    if (first === "about") return intro().catch(() => {});
    // came straight to a page: skip the show
    here = next = first;
    Object.assign(scene, { away: 1, label: first, whisk: [1, 0, 0, 0, 0], full: 0, splash: "title", arrows: 1, slide: slideFor(first), stack: stackFor(first) });
    layout(); announce(first); rest(); bringIn(first);
  });
})();
