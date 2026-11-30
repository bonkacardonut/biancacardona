// 3D versions of the hobbies page ASCII drawings. Drag to spin and tilt.
//
// Like the tulip (tulip3d.js), at rest each one is an exact copy of its
// drawing, drawn from the drawing's own glyph outlines. Each drawing becomes a
// solid slab (like a thick slice) with softly rounded edges:
// - the front wears the drawing's characters;
// - the back wears the same drawing, as you'd see it from behind;
// - the edges, and any bit turned toward you more than in the drawing, get
//   shaded characters picked from that drawing's own characters by how much
//   light they catch, so nothing looks see-through.
//
// Usage: <img data-ascii3d="art1" src="assets/blog-art-1.svg" ...>
//        then hobby3d-data-1.js (etc.), then this script.

(() => {
  // ===== SETTINGS =====
  const THICKNESS = 0.07;     // half-thickness of the slab, as a fraction of the drawing's width
  const EDGE = 1.0;           // how rounded the edges are (1 = a full half-round edge)
  const TURN_SPEED = 0.012;   // radians per pixel dragged sideways
  const TILT_SPEED = 0.006;   // radians per pixel dragged up/down
  const TILT_LIMIT = 0.6;     // furthest it can tip forward or back (radians)
  const RETURN_AFTER = 700;   // ms after you let go before it turns back to face the front
  const RETURN_SPEED = 5;     // how quickly it turns back (higher = snappier)
  const PAD = 0.08;           // room around each drawing for edges that swing out, as a fraction of its size
  const COLOR = "#000";       // same as the SVGs

  const ALL = window.ASCII3D_DATA || {};
  const imgs = [...document.querySelectorAll("img[data-ascii3d]")];
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // light from the upper left, in front (x right, y down, z toward you)
  const LIGHT = (() => { const l = Math.hypot(-0.5, -0.6, 0.8); return [-0.5 / l, -0.6 / l, 0.8 / l]; })();

  imgs.forEach((img, n) => {
    const D = ALL[img.dataset.ascii3d];
    if (!D) return;
    const { PX, PY, X0, Y0, W, H, rows, glyphs } = D;
    const ROWS = rows.length;
    const cell = (r, c) => (rows[r] && rows[r][c] !== undefined && rows[r][c] !== " " ? rows[r].charCodeAt(c) - 35 : -1);
    const cx = (c) => X0 + (c + 0.5) * PX;
    const cy = (r) => Y0 + (r + 0.5) * PY;

    // ---------- glyph ink (for shading) ----------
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

    // ---------- the slab's outline: every row filled from its first to last character ----------
    const span = rows.map((line) => {
      const a = line.search(/\S/);
      return a < 0 ? null : [a, line.length - 1];
    });
    const inside = (r, c) => r >= 0 && r < ROWS && span[r] && c >= span[r][0] && c <= span[r][1];

    // palette: lit surfaces get the drawing's most common character, shadows its heavier ones
    const count = new Map();
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < rows[r].length; c++) { const g = cell(r, c); if (g >= 0) count.set(g, (count.get(g) || 0) + 1); }
    let base = -1;
    for (const [g, k] of count) if (ink[g] > maxInk * 0.25 && (base < 0 || k > count.get(base))) base = g;
    const palette = [...count.keys()].filter((g) => g === base || (count.get(g) >= 3 && ink[g] > ink[base])).sort((a, b) => ink[a] - ink[b]);

    // ---------- distance from each cell to the outline (for the rounded edge) ----------
    const T = THICKNESS * W, E = T * EDGE;
    const reachC = Math.ceil(E / PX) + 1, reachR = Math.ceil(E / PY) + 1;
    const AXc = W / 2, AYc = H / 2;   // spin around the middle of the drawing

    const Xs = [], Ys = [], Zs = [], NXs = [], NYs = [], NZs = [], Gs = [], REF = [];
    // nzRef: how directly this bit faced you in the drawing; it keeps the drawing's
    // character until it's turned more toward you than that
    const add = (x, y, z, nx, ny, nz, g, ref) => {
      const l = Math.hypot(nx, ny, nz) || 1;
      Xs.push(x - AXc); Ys.push(y - AYc); Zs.push(z); NXs.push(nx / l); NYs.push(ny / l); NZs.push(nz / l); Gs.push(g); REF.push(ref);
    };
    const SUB = [[0.25, 1 / 6], [0.75, 1 / 6], [0.25, 0.5], [0.75, 0.5], [0.25, 5 / 6], [0.75, 5 / 6]];
    for (let r = 0; r < ROWS; r++) {
      if (!span[r]) continue;
      for (let c = span[r][0]; c <= span[r][1]; c++) {
        // nearest point outside the outline, and which way it is
        let best = Infinity, ox = 0, oy = 0;
        for (let dr = -reachR; dr <= reachR; dr++) for (let dc = -reachC; dc <= reachC; dc++) {
          if (inside(r + dr, c + dc)) continue;
          const dx = dc * PX, dy = dr * PY, dd = Math.hypot(dx, dy);
          if (dd < best) { best = dd; ox = dx; oy = dy; }
        }
        const d = Math.max(0, best - Math.min(PX, PY) / 2);
        const t = Math.min(1, d / E);                     // 0 at the edge, 1 once past the rounded part
        const zh = T * Math.sqrt(1 - (1 - t) * (1 - t));  // quarter-round edge
        const ol = Math.hypot(ox, oy) || 1, tilt = 1 - t;
        const nfx = (ox / ol) * tilt, nfy = (oy / ol) * tilt, nfz = Math.max(0.05, t);
        const nzRef = nfz / Math.hypot(nfx, nfy, nfz);
        const g = cell(r, c);                              // -1: a gap in the drawing (stays blank)
        const edgeCell = !inside(r, c - 1) || !inside(r, c + 1) || !inside(r - 1, c) || !inside(r + 1, c);
        for (const [sx, sy] of SUB) {
          const x = X0 + (c + sx) * PX, y = Y0 + (r + sy) * PY;
          add(x, y, zh, nfx, nfy, nfz, g >= 0 ? g : -2, nzRef);       // front
          add(x, y, -zh, nfx, nfy, -nfz, g >= 0 ? g : -2, nzRef);     // back: same drawing, seen from behind
          if (edgeCell && sx === 0.25) for (let z = -zh + 1.5; z < zh; z += 1.5) add(x, y, z, ox / ol, oy / ol, 0, -1, 0);
        }
      }
    }
    const N = Xs.length;
    const PXs = new Float32Array(Xs), PYs = new Float32Array(Ys), PZs = new Float32Array(Zs);
    const PNX = new Float32Array(NXs), PNY = new Float32Array(NYs), PNZ = new Float32Array(NZs);
    const PG = new Int16Array(Gs), PREF = new Float32Array(REF);

    // ---------- canvas, laid over the image (which keeps its place in the layout) ----------
    const wrap = document.createElement("span");
    // keep the image's own size (the page sizes each drawing by its position in the row)
    wrap.style.cssText = `position:relative;display:block;width:${getComputedStyle(img).width};max-width:100%`;
    img.replaceWith(wrap);
    wrap.appendChild(img);
    img.style.width = "100%";
    img.style.visibility = "hidden";
    const canvas = document.createElement("canvas");
    canvas.className = "ascii3d";
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "ASCII drawing. Drag or use the arrow keys to turn and tilt it.");
    Object.assign(canvas.style, {
      position: "absolute", left: `${-PAD * 100}%`, top: `${-PAD * 100}%`,
      width: `${(1 + 2 * PAD) * 100}%`, height: `${(1 + 2 * PAD) * 100}%`,
      pointerEvents: "auto", cursor: "grab", touchAction: "pan-y", outline: "none",
    });
    wrap.appendChild(canvas);
    const ctx = canvas.getContext("2d");

    const LW = W * (1 + 2 * PAD), LH = H * (1 + 2 * PAD);
    const padX = W * PAD, padY = H * PAD;
    // the character grid, extended over the padding
    const c0 = -Math.ceil((padX - X0) / PX), r0 = -Math.ceil((padY - Y0) / PY);
    const GC = Math.ceil(LW / PX) + 2, GR = Math.ceil(LH / PY) + 2;
    const zbuf = new Float32Array(GC * GR), ibuf = new Int32Array(GC * GR);
    let scale = 1, dpr = 1;
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      scale = w / LW;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(LH * scale * dpr);
    }

    let yaw = 0, pitch = 0, vYaw = 0, dragging = false, drawn = null;
    function draw() {
      const key = yaw.toFixed(4) + "," + pitch.toFixed(4) + "," + canvas.width;
      if (key === drawn) return;
      drawn = key;
      const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      zbuf.fill(-Infinity);
      for (let i = 0; i < N; i++) {
        const x = PXs[i], z = PZs[i], y = PYs[i];
        const x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw;
        const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
        const c = Math.floor((x1 + AXc - X0) / PX) - c0, r = Math.floor((y2 + AYc - Y0) / PY) - r0;
        if (c < 0 || r < 0 || c >= GC || r >= GR) continue;
        const idx = r * GC + c;
        if (z2 > zbuf[idx]) { zbuf[idx] = z2; ibuf[idx] = i; }
      }
      const k = scale * dpr;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = COLOR;
      for (let r = 0; r < GR; r++) for (let c = 0; c < GC; c++) {
        const idx = r * GC + c;
        if (zbuf[idx] === -Infinity) continue;
        const i = ibuf[idx];
        let g = PG[i];
        if (g === -2) continue;   // a gap in the drawing
        const nx = PNX[i], nz = PNZ[i];
        const nx1 = nx * cyw + nz * syw, nz1 = -nx * syw + nz * cyw;
        const ny2 = PNY[i] * cp - nz1 * sp, nz2 = PNY[i] * sp + nz1 * cp;
        if (g < 0 || nz2 > PREF[i] + 0.15) {
          if (!palette.length) continue;
          const lit = Math.min(1, 0.15 + 1.1 * Math.max(0, nx1 * LIGHT[0] + ny2 * LIGHT[1] + nz2 * LIGHT[2]));
          g = palette[Math.min(palette.length - 1, Math.floor((1 - lit) * palette.length))];
        }
        ctx.setTransform(k, 0, 0, k, (X0 + (c + c0) * PX + padX) * k, (Y0 + (r + r0) * PY + padY) * k);
        ctx.fill(paths[g]);
      }
    }

    // ---------- motion + input ----------
    // Still until you drag it. Drag to turn and tilt (it follows your finger like
    // the tulip); let go and it coasts briefly, then turns back to face the front.
    const clampPitch = (p) => Math.max(-TILT_LIMIT, Math.min(TILT_LIMIT, p));
    let lastInput = -Infinity, prev = performance.now(), running = false;
    function frame(now) {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      let settled = false;
      if (!dragging) {
        yaw += vYaw * dt;
        vYaw *= Math.pow(0.02, dt);
        if (now - lastInput > RETURN_AFTER) {
          // back to the front (the nearest full turn, so it never spins the long way round)
          const target = Math.round(yaw / (Math.PI * 2)) * Math.PI * 2;
          const f = reduceMotion ? 1 : Math.min(1, dt * RETURN_SPEED);
          yaw += (target - yaw) * f; pitch += (0 - pitch) * f; vYaw *= 1 - f;
          if (Math.abs(yaw - target) < 1e-3 && Math.abs(pitch) < 1e-3) { yaw = 0; pitch = 0; vYaw = 0; settled = true; }
        }
      }
      draw();
      if (settled) { running = false; return; }
      requestAnimationFrame(frame);
    }
    const wake = () => { if (!running) { running = true; prev = performance.now(); requestAnimationFrame(frame); } };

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
    const end = () => { dragging = false; lastInput = performance.now(); canvas.style.cursor = "grab"; };
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
    canvas.addEventListener("pointerdown", () => { canvas.style.cursor = "grabbing"; });
    canvas.addEventListener("keydown", (e) => {
      const step = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key];
      if (!step) return;
      e.preventDefault();
      yaw += step[0]; pitch = clampPitch(pitch + step[1]);
      vYaw = 0; lastInput = performance.now();
      wake();
    });

    new ResizeObserver(() => { resize(); drawn = null; draw(); }).observe(canvas);
    resize();
    draw();

    // For checking a view: hobbies.html#yaw=1.2&pitch=0.3 (all of them, held there)
    const h = new URLSearchParams(location.hash.slice(1));
    if (h.has("yaw") || h.has("pitch")) { lastInput = Infinity; vYaw = 0; yaw = +h.get("yaw") || 0; pitch = +h.get("pitch") || 0; drawn = null; draw(); }
  });
})();
