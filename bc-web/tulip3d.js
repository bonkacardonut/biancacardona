// 3D version of the ASCII tulip pot (assets/tulip.svg). Drag to spin and tilt.
//
// At rest it's an exact copy of the original drawing: same characters, same
// grid, drawn from the original glyph outlines. Each part of the drawing
// (tulip heads, stem, leaves, pot, feet) is given depth: the pot is a round
// pot built from the drawing's own outline, the heads are puffed out, the
// leaves are flat ribbons, and the feet stick out.
//
// Which character shows on a bit of surface:
// - the drawing's own character, while that bit of surface faces you no more
//   directly than it did in the drawing (so the face, texture and outlines
//   travel with the pot as it turns);
// - otherwise (backs, sides, anything turned toward you), a shaded character
//   picked by how much light it catches, from the set of characters that part
//   uses in the drawing, so the pot still looks like the pot from behind.
//
// Usage: <img class="about-art" data-tulip3d src="assets/tulip.svg">
//        then tulip3d-data.js, then this script.

(() => {
  const img = document.querySelector("img[data-tulip3d]");
  const D = window.TULIP3D_DATA;
  if (!img || !D) return;

  // ===== SETTINGS =====
  const TURN_SPEED = 0.012;   // radians per pixel dragged sideways
  const TILT_SPEED = 0.006;   // radians per pixel dragged up/down
  const VIEW_TILT = -0.35;    // the resting view looks down on it a little, like the drawing (radians)
  const TILT_MIN = -0.8;      // furthest you can tip it to look down into the pot
  const TILT_MAX = 0.05;      // furthest the other way
  const COLOR = "#000";       // same as the SVG
  const AUTO_SPIN = 0.18;     // radians per second it turns by itself (0 = off)
  const SPIN_AFTER = 2000;    // ms after you let go before it starts turning by itself again
  // legs: a thin leg out from the bottom of the pot, then a rounded stub with the drawing's sole on it
  const LEG_SPREAD = 0.62;     // where the legs leave the pot, as an angle either side of straight ahead
  const LEG_SPLAY = -0.3;      // extra angle the legs point (negative = more straight ahead)
  const LEG_LENGTH = 50;      // px (in the drawing's units)
  const LEG_RADIUS = 6;
  const STUB = [24, 26, 17];  // stub size: across, up/down, along the leg

  const { PX, PY, X0, Y0, W, H, rows, parts, glyphs, chars } = D;
  const ROWS = rows.length;
  const PAD_COLS = 9;                       // room on each side for things that swing out
  const PAD = PAD_COLS * PX;
  const LW = W + 2 * PAD;                   // logical drawing width (original px)

  const cell = (r, c) => (rows[r] && rows[r][c] !== undefined && rows[r][c] !== " " ? rows[r].charCodeAt(c) - 35 : -1);
  const partAt = (r, c) => (parts[r] && parts[r][c]) || " ";
  const cx = (c) => X0 + (c + 0.5) * PX;    // cell centre in original px
  const cy = (r) => Y0 + (r + 0.5) * PY;

  // ---------- how much ink each glyph has (for shading) ----------
  const paths = glyphs.map((d) => new Path2D(d));
  const ink = (() => {
    const s = 4, cv = document.createElement("canvas");
    cv.width = Math.ceil(PX * 3 * s); cv.height = Math.ceil(PY * 2 * s);
    const c2 = cv.getContext("2d", { willReadFrequently: true });
    return paths.map((p) => {
      c2.setTransform(1, 0, 0, 1, 0, 0); c2.clearRect(0, 0, cv.width, cv.height);
      c2.setTransform(s, 0, 0, s, PX * s, PY * 0.5 * s); c2.fill(p);
      const a = c2.getImageData(0, 0, cv.width, cv.height).data;
      let t = 0; for (let i = 3; i < a.length; i += 4) t += a[i];
      return t;
    });
  })();
  const maxInk = Math.max(...ink);

  // ---------- the pot's axis, from its outline ----------
  const potRun = (r) => {
    let a = -1, b = -1;
    for (let c = 0; c < (parts[r] || "").length; c++) {
      const p = partAt(r, c);
      if (p === "P" || p === "f") { if (a < 0) a = c; b = c; }
    }
    return a < 0 ? null : [a, b];
  };
  let sum = 0, n = 0;
  for (let r = 50; r <= 62; r++) { const run = potRun(r); if (run) { sum += (cx(run[0]) + cx(run[1])) / 2; n++; } }
  const AX = sum / n;                       // vertical spin axis, in original px
  const YC = cy(40);                        // tilt around the top of the pot
  const POT_TOP = 41, POT_BOTTOM = 72;

  // The face (eyes and smile): anything on the pot's front around there that
  // isn't the plain ! / i pot texture.
  const isFace = (r, c) => r >= 58 && r <= 64 && c >= 38 && c <= 68 && partAt(r, c) === "P" && cell(r, c) >= 0 && !"!i".includes(chars[cell(r, c)]);

  // ---------- shading palettes: each part's own characters, light to dark ----------
  const palettes = [], palIndex = {};
  function palette(key, cells) {
    if (key in palIndex) return palIndex[key];
    const count = new Map();
    for (const [r, c] of cells) {
      const g = cell(r, c);
      if (g >= 0 && !isFace(r, c)) count.set(g, (count.get(g) || 0) + 1);
    }
    // Lit surfaces get the part's main texture character (the one it uses most:
    // ! on the pot, t on the middle leaf, ) on the heads); shadows get that part's
    // heavier characters. Nothing lighter than the main one, so nothing looks see-through.
    let base = -1;
    for (const [g, k] of count) if (ink[g] > maxInk * 0.25 && (base < 0 || k > count.get(base))) base = g;
    const list = base < 0 ? [] : [...count.keys()].filter((g) => g === base || (count.get(g) >= 2 && ink[g] > ink[base]));
    list.sort((a, b) => ink[a] - ink[b]);
    palIndex[key] = palettes.length;
    palettes.push(list);
    return palIndex[key];
  }
  const cellsOf = (pred) => {
    const out = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < (parts[r] || "").length; c++) if (pred(r, c)) out.push([r, c]);
    return out;
  };
  const partPalette = (code) => palette(code, cellsOf((r, c) => partAt(r, c) === code));
  // pot rows keep their own banding (cuff, folds, body) when seen from behind
  const potPalette = (r) => palette("P" + r, cellsOf((rr, c) => Math.abs(rr - r) <= 1 && partAt(rr, c) === "P"));

  // ---------- build the 3D points ----------
  // position (x relative to the axis), outward normal, original glyph (-1 = none),
  // palette, and whether the point was on the visible front in the drawing.
  const X = [], Y = [], Z = [], NX = [], NY = [], NZ = [], G = [], PAL = [], FACE = [];
  function add(x, y, z, nx, ny, nz, g, pal, face = 0) {
    const l = Math.hypot(nx, ny, nz) || 1;
    X.push(x - AX); Y.push(y); Z.push(z); NX.push(nx / l); NY.push(ny / l); NZ.push(nz / l); G.push(g); PAL.push(pal); FACE.push(face);
  }
  const SUBX = [0.25, 0.75], SUBY = [1 / 6, 0.5, 5 / 6];

  // Puffed-out parts: each row of a part gets an oval cross-section.
  // z0(r) = how far in front of the pot's axis the part sits, a = how round (1) or flat (0.3) it is.
  const lerpRows = (r0, z0, r1, z1) => (r) => z0 + (z1 - z0) * Math.min(1, Math.max(0, (r - r0) / (r1 - r0)));
  const PUFFED = {
    H: { z0: () => -20, a: 0.7 },                     // left tulip head
    s: { z0: lerpRows(18, -18, 28, -6), a: 1 },       // its stem
    L: { z0: lerpRows(18, 12, 41, 20), a: 0.3 },      // left leaf
    M: { z0: lerpRows(14, 34, 41, 30), a: 0.3 },      // middle leaf, in front of the right tulip
    h: { z0: () => -12, a: 0.7 },                     // right tulip head
    R: { z0: lerpRows(17, -10, 41, 4), a: 0.3 },      // right leaf
    F: { z0: () => 0, a: 0.45 },                      // flap of the pot's cuff on the right
  };
  for (let r = 0; r < ROWS; r++) {
    const line = parts[r] || "";
    for (let c = 0; c < line.length; ) {
      const p = line[c], cfg = PUFFED[p];
      let e = c; while (e + 1 < line.length && line[e + 1] === p) e++;
      if (cfg) {
        const pal = partPalette(p);
        const m = (cx(c) + cx(e)) / 2, w = ((e - c + 1) / 2) * PX, z0 = cfg.z0(r);
        for (let k = c; k <= e; k++) {
          const g = cell(r, k);
          const up = partAt(r - 1, k) !== p, down = partAt(r + 1, k) !== p;
          const edge = k === c || k === e || up || down;
          const wn = k === c ? [-1, 0, 0] : k === e ? [1, 0, 0] : up ? [0, -1, 0] : [0, 1, 0];
          for (const sx of SUBX) for (const sy of SUBY) {
            const x = X0 + (k + sx) * PX, y = Y0 + (r + sy) * PY;
            const u = (x - m) / w, root = Math.sqrt(Math.max(0.02, 1 - u * u));
            const zh = cfg.a * w * Math.sqrt(Math.max(0, 1 - u * u)), slope = (cfg.a * u) / root;
            add(x, y, z0 + zh, slope, 0, 1, g, pal);      // front: wears the drawing
            add(x, y, z0 - zh, slope, 0, -1, -1, pal);    // back: shaded
            if (edge) for (let z = z0 - zh + 1.5; z < z0 + zh; z += 1.5) add(x, y, z, wn[0], wn[1], wn[2], -1, pal);
          }
        }
      }
      c = e + 1;
    }
  }

  // Stems down into the soil. In the drawing the right tulip's stem is hidden
  // behind the middle leaf, and the left one disappears behind the left leaf, so
  // these sit right behind those leaves: invisible from the front, but the
  // tulips aren't floating when you look from the side or back.
  // Path points are [column, row, depth].
  const tube = (pts, radius, pal) => {
    for (let s = 0; s < pts.length - 1; s++) {
      const [c0, r0, z0] = pts[s], [c1, r1, z1] = pts[s + 1];
      tubePx([cx(c0), cy(r0), z0], [cx(c1), cy(r1), z1], radius, pal);
    }
  };
  function tubePx(a, b, radius, pal) {
    {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d);
      const t = d.map((v) => v / len);
      // two directions across the stem
      const u = [t[1], -t[0], 0].map((v, i, arr) => v / (Math.hypot(arr[0], arr[1]) || 1));
      const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
      for (let l = 0; l < len; l += 1) {
        for (let k = 0; k < 20; k++) {
          const ang = (k / 20) * Math.PI * 2, cs = Math.cos(ang), sn = Math.sin(ang);
          const n3 = [u[0] * cs + v[0] * sn, u[1] * cs + v[1] * sn, u[2] * cs + v[2] * sn];
          add(a[0] + t[0] * l + n3[0] * radius, a[1] + t[1] * l + n3[1] * radius, a[2] + t[2] * l + n3[2] * radius, n3[0], n3[1], n3[2], -1, pal);
        }
      }
    }
  }
  const stemPal = partPalette("s");
  tube([[55, 19.2, -12], [49.5, 20.8, -12], [47, 26, -12], [46.5, 42, -12]], 4, stemPal);  // right tulip
  tube([[26.5, 28, -6], [29.5, 35, -6], [32, 42, -6]], 4, stemPal);                          // left tulip

  // The pot: a round pot whose outline in every row matches the drawing.
  let footZ = 0, soilW = 0, bottomW = 0, bottomM = AX;
  const potRows = [];
  for (let r = POT_TOP; r <= POT_BOTTOM; r++) {
    // the top row of the cuff is as wide as the drawing's rim there (leaves included)
    const run = r === POT_TOP ? [(parts[r].search(/[PLMR]/)), parts[r].replace(/[^PLMR]+$/, "").length - 1] : potRun(r);
    if (!run) continue;
    // (a hair narrower than the row so the outermost characters land in the right column)
    const m = (cx(run[0]) + cx(run[1])) / 2, w = ((run[1] - run[0] + 1) / 2) * PX - 0.05;
    potRows.push([r, m, w]);
    if ((parts[r] || "").includes("f")) footZ = Math.max(footZ, w);
    if (r === POT_TOP + 1) soilW = w;
    if (r === POT_BOTTOM) { bottomW = w; bottomM = m; }
    const pal = potPalette(r);
    const steps = Math.ceil((Math.PI * 2 * w) / 1.1);
    for (let i = 0; i < steps; i++) {
      const t = (i / steps) * Math.PI * 2, s = Math.sin(t), co = Math.cos(t);
      const x = m + w * s, z = w * co;
      const col = Math.floor((x - X0) / PX);
      // the front wears the drawing (face and all); anything hidden in the drawing is shaded
      const p = partAt(r, col);
      // the cuff's far rim, where the drawing shows the leaves going into the soil
      if (co > 0 && !"Pfl".includes(p)) continue;
      // (the face itself is drawn separately, as a sticker; underneath it is plain pot)
      const g = co > 0 && p === "P" && !isFace(r, col) ? cell(r, col) : -1;
      for (const sy of SUBY) add(x, Y0 + (r + sy) * PY, z, s, 0, co, g, pal);
    }
  }

  // The face is a sticker: every character of the drawing's eyes and smile is
  // placed exactly once, keeping the drawing's rows intact, so it always reads
  // like the original. It just slides around the pot and narrows as it turns away.
  const FACE_ROW = 61;
  const stickers = [];
  for (const [r, m, w] of potRows) for (let c = 0; c < (parts[r] || "").length; c++) {
    if (!isFace(r, c)) continue;
    const sn = Math.max(-1, Math.min(1, (cx(c) - m) / w)), cs = Math.sqrt(1 - sn * sn);
    stickers.push([cx(c) - AX, cy(r), w * cs, sn, cs, r - FACE_ROW, cell(r, c)]);
  }
  const faceAnchorY = cy(FACE_ROW), faceAnchorZ = potRows.find(([r]) => r === FACE_ROW)[2];
  // soil inside the cuff, and the pot's bottom, so you can't see through it when tilted
  const disk = (yy, m, w, ny, pal) => {
    for (let rr = 1.2; rr < w; rr += 1.4) {
      const steps = Math.ceil((Math.PI * 2 * rr) / 1.4);
      for (let i = 0; i < steps; i++) {
        const t = (i / steps) * Math.PI * 2;
        add(m + rr * Math.sin(t), yy, rr * Math.cos(t), 0, ny, 0, -1, pal);
      }
    }
  };
  disk(Y0 + (POT_TOP + 1.3) * PY, potRows[1][1], soilW * 0.9, -1, palette("soil", cellsOf((r, c) => r >= 39 && r <= 41 && "LMR".includes(partAt(r, c)))));
  disk(Y0 + (POT_BOTTOM + 0.98) * PY, bottomM, bottomW * 0.97, 1, potPalette(POT_BOTTOM));

  // Legs, like the plushie's: a thin leg out from the bottom front of the pot,
  // then a rounded stub of a foot whose end wears the drawing's sole.
  const footCells = cellsOf((r, c) => partAt(r, c) === "f");
  let fr0 = 1e9, fr1 = -1, fc0 = 1e9, fc1 = -1;
  for (const [r, c] of footCells) { fr0 = Math.min(fr0, r); fr1 = Math.max(fr1, r); fc0 = Math.min(fc0, c); fc1 = Math.max(fc1, c); }
  const legPal = partPalette("l"), solePal = partPalette("f");
  const LEG_ROW = 71;
  const [, , legW] = potRows.find(([r]) => r === LEG_ROW);
  // The face sits a little right of the pot's middle, so the legs are centred
  // under the face (each stub under an eye), not under the middle of the pot.
  const faceMidX = stickers.reduce((t, s) => t + s[0], 0) / stickers.length;
  const legTurn = Math.asin(Math.max(-1, Math.min(1, faceMidX / faceAnchorZ)));
  function leg(side) {
    const a = legTurn + side * LEG_SPREAD, b = legTurn + side * (LEG_SPREAD + LEG_SPLAY);
    const start = [AX + legW * 0.85 * Math.sin(a), cy(LEG_ROW), legW * 0.85 * Math.cos(a)];  // starts just inside the pot
    const f = [Math.sin(b), 0, Math.cos(b)];                    // which way the leg points
    const end = [start[0] + f[0] * (legW * 0.15 + LEG_LENGTH), start[1] + 5, start[2] + f[2] * (legW * 0.15 + LEG_LENGTH)];
    tubePx(start, end, LEG_RADIUS, legPal);
    // the stub: a rounded blob, sole facing the way the leg points
    const [rx, ry, rz] = STUB, rt = [f[2], 0, -f[0]];
    const c0 = [end[0] + f[0] * rz * 0.5, end[1], end[2] + f[2] * rz * 0.5];
    const nT = Math.ceil((Math.PI * ry) / 1.1), nP = Math.ceil((2 * Math.PI * rx) / 1.1);
    for (let i = 0; i <= nT; i++) {
      const th = (i / nT) * Math.PI, st = Math.sin(th), ct = Math.cos(th);
      for (let j = 0; j < nP; j++) {
        const ph = (j / nP) * Math.PI * 2;
        const lr = rx * st * Math.cos(ph), ly = ry * ct, lf = rz * st * Math.sin(ph);   // across, up/down, along
        const x = c0[0] + rt[0] * lr + f[0] * lf, y = c0[1] + ly, z = c0[2] + rt[2] * lr + f[2] * lf;
        const nl = [lr / (rx * rx), ly / (ry * ry), lf / (rz * rz)];
        const nx = rt[0] * nl[0] + f[0] * nl[2], ny = nl[1], nz = rt[2] * nl[0] + f[2] * nl[2];
        // the end of the stub wears the drawing's sole
        let g = -1;
        if (lf > rz * 0.45) {
          const col = Math.round((fc0 + fc1) / 2 + side * (lr / rx) * ((fc1 - fc0 + 1) / 2));
          const row = Math.round((fr0 + fr1) / 2 + (ly / ry) * ((fr1 - fr0 + 1) / 2));
          if (partAt(row, col) === "f") g = cell(row, col);
        }
        add(x, y, z, nx, ny, nz, g, solePal, g >= 0 ? 1 : 0);
      }
    }
  }
  leg(-1);
  leg(1);

  const N = X.length;
  const PXs = new Float32Array(X), PYs = new Float32Array(Y), PZs = new Float32Array(Z);
  const PNX = new Float32Array(NX), PNY = new Float32Array(NY), PNZ = new Float32Array(NZ);
  const PG = new Int16Array(G), PPAL = new Int16Array(PAL), PF = new Uint8Array(FACE);

  // The dotted shadow line stays put.
  const ground = cellsOf((r, c) => partAt(r, c) === "G").map(([r, c]) => [r, c, cell(r, c)]);

  // ---------- canvas ----------
  const canvas = document.createElement("canvas");
  canvas.className = "tulip3d";
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "ASCII drawing of a smiling tulip pot. Drag or use the arrow keys to turn and tilt it.");
  img.after(canvas);
  const ctx = canvas.getContext("2d");

  const GCOLS = Math.ceil(LW / PX) + 1;
  const zbuf = new Float32Array(GCOLS * ROWS);
  const ibuf = new Int32Array(GCOLS * ROWS);
  const fzbuf = new Float32Array(GCOLS * ROWS);   // nearest face/sole point per cell
  const fibuf = new Int32Array(GCOLS * ROWS);
  const overG = new Int16Array(GCOLS * ROWS), overZ = new Float32Array(GCOLS * ROWS);  // face sticker
  let scale = 1, dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    scale = w / LW;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(H * scale * dpr);
  }

  // light from the upper left, in front (x right, y down, z toward you)
  const LIGHT = (() => { const l = Math.hypot(-0.5, -0.6, 0.8); return [-0.5 / l, -0.6 / l, 0.8 / l]; })();

  let yaw = 0, pitch = VIEW_TILT, vYaw = 0, dragging = false, drawn = null;

  function draw() {
    const key = yaw.toFixed(4) + "," + pitch.toFixed(4) + "," + canvas.width;
    if (key === drawn) return;
    drawn = key;
    const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    zbuf.fill(-Infinity);
    fzbuf.fill(-Infinity);
    const ox = AX - X0 + PAD;   // grid column 0 sits PAD to the left of the original
    for (let i = 0; i < N; i++) {
      const x = PXs[i], z = PZs[i];
      const x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw;
      const dy = PYs[i] - YC;
      const y2 = YC + dy * cp - z1 * sp, z2 = dy * sp + z1 * cp;
      const c = Math.floor((x1 + ox) / PX), r = Math.floor((y2 - Y0) / PY);
      if (c < 0 || r < 0 || c >= GCOLS || r >= ROWS) continue;
      const idx = r * GCOLS + c;
      if (z2 > zbuf[idx]) { zbuf[idx] = z2; ibuf[idx] = i; }
      if (PF[i] && z2 > fzbuf[idx]) { fzbuf[idx] = z2; fibuf[idx] = i; }
    }
    // place the face sticker: rows stay as in the drawing, columns follow the turn
    overG.fill(-1);
    {
      const ya = faceAnchorY - YC, za = faceAnchorZ;
      const baseRow = Math.floor((YC + ya * cp - za * sp - Y0) / PY);
      for (const [x, y, z, sn, cs, dr, g] of stickers) {
        const x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw;
        const nz1 = -sn * syw + cs * cyw;
        if (nz1 * cp < 0.12) continue;                         // turned away
        const z2 = (y - YC) * sp + z1 * cp;
        const c = Math.floor((x1 + ox) / PX), r = baseRow + dr;
        if (c < 0 || r < 0 || c >= GCOLS || r >= ROWS) continue;
        const idx = r * GCOLS + c;
        if (zbuf[idx] - z2 > 8) continue;                      // something (a leg) is in front
        if (overG[idx] < 0 || z2 > overZ[idx]) { overG[idx] = g; overZ[idx] = z2; }
      }
    }
    const k = scale * dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = COLOR;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < GCOLS; c++) {
      const idx = r * GCOLS + c;
      if (zbuf[idx] === -Infinity) continue;
      // The eyes, smile and soles are painted on: if one is on the visible surface
      // here (not hidden behind something else), it wins over plain texture.
      const i = fzbuf[idx] > zbuf[idx] - 6 ? fibuf[idx] : ibuf[idx];
      // turn the normal the same way as the point
      const nx = PNX[i], nz = PNZ[i];
      const nx1 = nx * cyw + nz * syw, nz1 = -nx * syw + nz * cyw;
      const ny2 = PNY[i] * cp - nz1 * sp, nz2 = PNY[i] * sp + nz1 * cp;
      let g = overG[idx] >= 0 ? overG[idx] : PG[i];
      // drawing's character while this bit faces you no more directly than in the drawing
      // (the eyes and smile: whenever they face you at all); otherwise shaded
      if (overG[idx] < 0 && (g < 0 || (PF[i] ? nz2 < 0.05 : nz2 > PNZ[i] + 0.15))) {
        const pal = palettes[PPAL[i]];
        if (!pal.length) continue;
        const lit = Math.min(1, 0.15 + 1.1 * Math.max(0, nx1 * LIGHT[0] + ny2 * LIGHT[1] + nz2 * LIGHT[2]));
        g = pal[Math.min(pal.length - 1, Math.floor((1 - lit) * pal.length))];
      }
      ctx.setTransform(k, 0, 0, k, (X0 + c * PX) * k, (Y0 + r * PY) * k);
      ctx.fill(paths[g]);
    }
    for (const [r, c, g] of ground) {
      ctx.setTransform(k, 0, 0, k, (X0 + c * PX + PAD) * k, (Y0 + r * PY) * k);
      ctx.fill(paths[g]);
    }
  }

  // ---------- motion + input ----------
  // Grab-and-turn: whatever is under your finger moves the way your finger moves.
  // When you let go it coasts, stays where you left it, then after a moment
  // eases back into a slow spin of its own.
  const clampPitch = (p) => Math.max(TILT_MIN, Math.min(TILT_MAX, p));
  let autoSpin = AUTO_SPIN > 0 && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  let lastInput = -Infinity, visible = true;   // spins from the moment the page opens
  if (autoSpin) vYaw = AUTO_SPIN;
  let prev = performance.now(), running = false;
  function frame(now) {
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (!dragging) {
      yaw += vYaw * dt;
      const target = autoSpin && now - lastInput > SPIN_AFTER ? AUTO_SPIN : 0;
      // flings slow down quickly; the self-spin fades in gently
      vYaw += (target - vYaw) * Math.min(1, dt * (Math.abs(vYaw) > AUTO_SPIN * 1.5 ? 3 : 0.8));
      if (target === 0 && Math.abs(vYaw) < 0.01) vYaw = 0;
    }
    draw();
    const idle = !dragging && vYaw === 0 && !autoSpin;
    if (idle || !visible) { running = false; return; }
    requestAnimationFrame(frame);
  }
  const wake = () => { if (!running && visible) { running = true; prev = performance.now(); requestAnimationFrame(frame); } };
  // only animate while it's on screen
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(canvas);

  let lastX = 0, lastY = 0, lastT = 0;
  canvas.addEventListener("pointerdown", (e) => {
    dragging = true; vYaw = 0; lastInput = performance.now();
    lastX = e.clientX; lastY = e.clientY; lastT = performance.now();
    canvas.setPointerCapture(e.pointerId);
    wake();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const now = performance.now(), dx = e.clientX - lastX, dy = e.clientY - lastY;
    yaw += dx * TURN_SPEED;
    pitch = clampPitch(pitch - dy * TILT_SPEED);
    vYaw = (dx * TURN_SPEED) / Math.max(0.008, (now - lastT) / 1000);
    lastX = e.clientX; lastY = e.clientY; lastT = now; lastInput = now;
  });
  const end = () => { dragging = false; lastInput = performance.now(); };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
  canvas.addEventListener("keydown", (e) => {
    const step = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key];
    if (!step) return;
    e.preventDefault();
    yaw += step[0];
    pitch = clampPitch(pitch + step[1]);
    vYaw = 0; lastInput = performance.now();
    wake();
  });

  new ResizeObserver(() => { resize(); drawn = null; draw(); }).observe(canvas);
  resize();
  draw();
  img.style.display = "none";  // the canvas now shows the same drawing

  // For checking a particular view: tulip-demo.html#yaw=1.2&pitch=-0.3
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.has("yaw") || h.has("pitch")) { autoSpin = false; vYaw = 0; yaw = +h.get("yaw") || 0; pitch = h.has("pitch") ? +h.get("pitch") : VIEW_TILT; drawn = null; draw(); }
})();
