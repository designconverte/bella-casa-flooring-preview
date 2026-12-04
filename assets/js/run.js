/* The run: the 11 lines of the Bella Casa B, laid with a floor.
   Geometry comes from the monogram of the brand kit (1000-unit drawing): 11 rows 17.57 thick on a 38.13 pitch, the
   straight runs end at the spine of the B (x 349.75) and the bowls turn around two centers. Each job lays the rows the
   way the work is done: LVP slides in and clicks (then the new trim runs along the edge), hardwood boards drop and get
   nailed, refinishing sands row by row and the stain coat follows, stairs go up tread by tread from the bottom.
   The bowls of the B are laid last, as one bent piece with no seam.
   Textures are rows cut from real job photos (../img/run/*.webp). LVP (V2): the client has no photo of a finished LVP job
   yet, so its rows come from an ILLUSTRATIVE generated photo (lvp.webp), said in the caption; the amber drawing is only the
   fallback if that file fails.
   Canvas 2D only; the loop runs only while something moves. Without JS the static SVG of the B stays. */
(function () {
  'use strict';

  var script = document.currentScript;
  var here = script && script.src ? script.src : window.location.href;

  var ROWS = [300.61, 338.72, 376.85, 414.97, 453.08, 491.21, 529.34, 567.46, 605.58, 643.70, 681.81];
  var T = 17.57, SPINE = 349.75, TOP = 300.61, BOTTOM = 699.38, RIGHT = 650.5;
  var UP = { x: 492.0, y: 423.75 }, LO = { x: 527.35, y: 576.24 };
  var ROW_END = [492, 492, 492, 492, 527.35, 527.35, 527.35, 527.35, 527.35, 527.35, 527.35];
  var RINGS = [[105.57, 123.14], [67.46, 85.03], [29.33, 46.9], [0, 8.8]];
  var MONO = [
    'M536.14,582.46c1.58-1.58,2.57-3.79,2.57-6.21,0-4.84-3.94-8.79-8.79-8.79h-180.42v17.57h180.42c2.42,0,4.62-.98,6.21-2.57Z',
    'M574.25,576.24c0-18.75-11.06-34.97-27-42.46-6.05-2.85-12.8-4.44-19.9-4.44h-177.85v17.57h177.85c16.18,0,29.33,13.15,29.33,29.33s-13.15,29.34-29.33,29.34h-177.85v17.57h177.85c25.87,0,46.9-21.05,46.9-46.91Z',
    'M500.78,429.97c1.58-1.58,2.57-3.79,2.57-6.21,0-4.84-3.94-8.79-8.79-8.79h-145.07v17.57h145.07c2.42,0,4.62-.98,6.21-2.57Z',
    'M602.25,478.56c8.25-16.52,12.89-35.13,12.89-54.81,0-67.9-55.25-123.14-123.14-123.14h-142.5v17.57h142.5c58.21,0,105.57,47.36,105.57,105.57,0,16.1-3.63,31.38-10.1,45.04-5.95-3.34-12.2-6.2-18.7-8.52,5.3-11.07,8.26-23.46,8.26-36.52,0-46.89-38.15-85.03-85.03-85.03h-142.5v17.57h142.5c37.2,0,67.46,30.26,67.46,67.46,0,11.46-2.87,22.26-7.94,31.73-7.44-1.49-15.11-2.31-22.97-2.37,6.48-8.04,10.35-18.25,10.35-29.36,0-25.87-21.03-46.9-46.9-46.9h-142.5v17.57h142.5c16.18,0,29.33,13.15,29.33,29.33s-13.15,29.34-29.33,29.34h-142.5v17.57h177.85c4.18,0,8.31.24,12.36.73,6.75.78,13.32,2.21,19.62,4.23,6.75,2.15,13.23,4.96,19.31,8.37,5.13,2.86,10,6.14,14.57,9.81,24.18,19.34,39.71,49.11,39.71,82.43,0,58.22-47.36,105.57-105.57,105.57h-177.85v17.57h177.85c67.9,0,123.14-55.23,123.14-123.14,0-39.75-18.93-75.15-48.24-97.68Z',
    'M612.38,576.24c0-26.95-12.6-51.02-32.23-66.59-4.69-3.74-9.78-6.98-15.2-9.65-7.14-3.55-14.85-6.11-22.94-7.52-4.77-.83-9.66-1.27-14.66-1.27h-177.85v17.57h177.85c7.66,0,15.01,1.28,21.88,3.64,6.33,2.17,12.22,5.26,17.55,9.11,16.97,12.25,28.04,32.22,28.04,54.71,0,37.2-30.26,67.46-67.46,67.46h-177.85v17.57h177.85c46.88,0,85.03-38.14,85.03-85.03Z'
  ];
  var AMBER = '#F4A71D', INK = '#101010', WHITE = '#FFFEFB';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var easeTurn = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var backOut = function (t) { var c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

  /* seeded random: the same job lays the same floor every time (no flicker between replays) */
  function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  var ATLAS = { bare: 'bare.webp', finish: 'finish.webp', hardwood: 'hardwood.webp', lvp: 'lvp.webp' };
  var atlas = {}, loading = null;
  function loadAtlases() {
    if (loading) return loading;
    loading = Promise.all(Object.keys(ATLAS).map(function (k) {
      return new Promise(function (res) {
        var im = new Image();
        im.decoding = 'async';
        im.onload = function () { atlas[k] = { img: im, rows: Math.max(1, Math.floor(im.naturalHeight / 44)) }; res(); };
        im.onerror = function () { res(); };
        im.src = new URL('../img/run/' + ATLAS[k], here).href;
      });
    }));
    return loading;
  }

  /* LVP: no photo of an LVP job is confirmed yet, so the planks are drawn in the brand amber (a drawing, labeled) */
  var lvpAtlas = null;
  function makeLvp() {
    if (lvpAtlas) return lvpAtlas;
    var c = document.createElement('canvas'); c.width = 900; c.height = 44 * 8;
    var g = c.getContext('2d'), r = rng(7);
    for (var k = 0; k < 8; k++) {
      var y = k * 44;
      g.fillStyle = AMBER; g.fillRect(0, y, 900, 44);
      for (var l = 0; l < 26; l++) {
        var yy = y + 3 + r() * 38, a = 0.05 + r() * 0.09;
        g.strokeStyle = r() > 0.5 ? 'rgba(16,16,16,' + a + ')' : 'rgba(255,254,251,' + (a * 1.4) + ')';
        g.lineWidth = 0.6 + r() * 1.4;
        g.beginPath(); g.moveTo(0, yy);
        for (var x = 0; x <= 900; x += 60) g.lineTo(x, yy + Math.sin(x / (90 + r() * 80) + l) * (1 + r() * 1.6));
        g.stroke();
      }
    }
    lvpAtlas = { img: c, rows: 8 };
    return lvpAtlas;
  }

  function Run(el) {
    this.el = el;
    this.box = el.querySelector('[data-run-area]') || el;   // the 11 lines fill this box
    this.cv = el.querySelector('canvas');
    this.ctx = this.cv.getContext('2d');
    this.laid = document.createElement('canvas');
    this.lctx = this.laid.getContext('2d');
    this.paths = MONO.map(function (d) { return new Path2D(d); });
    this.mono = new Path2D(); var mono = this.mono; this.paths.forEach(function (q) { mono.addPath(q); });
    this.job = null; this.pieces = []; this.raf = 0; this.t0 = 0; this.version = 0;
    this.resize();
    var self = this, box = this.box, lastW = box.clientWidth, lastH = box.clientHeight;
    if ('ResizeObserver' in window) new ResizeObserver(function () {
      if (Math.abs(box.clientWidth - lastW) < 2 && Math.abs(box.clientHeight - lastH) < 2) return;
      lastW = box.clientWidth; lastH = box.clientHeight;
      self.resize(); if (!self.raf) self.paintStatic(self.job);
    }).observe(box);
  }

  Run.prototype.resize = function () {
    var w = this.box.clientWidth, h = this.box.clientHeight, ah = h;
    var dpr = Math.min(1.5, window.devicePixelRatio || 1);
    if (w * h * dpr * dpr > 4e6) dpr = Math.sqrt(4e6 / (w * h));
    this.w = w; this.h = h; this.dpr = dpr;
    [this.cv, this.laid].forEach(function (c) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); });
    this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
    // units → px: the 11 rows fill the run area (bottom of the stage); the B ends at the right edge
    var s = ah / (BOTTOM - TOP);
    this.s = s;
    this.ox = w - RIGHT * s;
    this.oy = h - ah - TOP * s;
    this.left = -this.ox / s;          // leftmost unit on screen
    this.bandPx = T * s;
  };

  Run.prototype.frame = function (c) {
    c.setTransform(this.dpr * this.s, 0, 0, this.dpr * this.s, this.dpr * this.ox, this.dpr * this.oy);
  };

  Run.prototype.clipAll = function (c) {
    this.frame(c);
    var p = new Path2D();
    for (var i = 0; i < 11; i++) p.rect(this.left - 2, ROWS[i], SPINE - this.left + 2.2, T);
    this.paths.forEach(function (q) { p.addPath(q); });
    c.clip(p);
  };

  /* amber, as the logo (the resting state); p = 0..1 lay-in from the left */
  Run.prototype.paintAmber = function (c, p) {
    c.save(); this.frame(c);
    c.fillStyle = AMBER;
    var span = SPINE - this.left;
    for (var i = 0; i < 11; i++) {
      var t = clamp((p * 1.25) - i * 0.022, 0, 1), e = easeOut(t);
      if (e > 0) c.fillRect(this.left - 2, ROWS[i], (span + 2.2) * e, T);
    }
    var tb = clamp((p - 0.62) / 0.38, 0, 1);
    if (tb > 0) {
      c.beginPath(); c.rect(SPINE - 1, TOP - 2, (RIGHT - SPINE + 4) * easeTurn(tb), BOTTOM - TOP + 4); c.clip();
      this.paths.forEach(function (q) { c.fill(q); });
    }
    c.restore();
  };

  function texFor(job) {
    if (job === 'lvp') return atlas.lvp || makeLvp();
    if (job === 'refinish') return atlas.finish || makeLvp();
    return atlas.hardwood || makeLvp();
  }

  /* one board: a slice of a real row, drawn in units */
  Run.prototype.board = function (c, tex, b, alpha, dy, scale) {
    if (!tex) return;
    var len = b.x1 - b.x0, srcH = 44, srcLen = Math.min(tex.img.width - 2, len * (44 / T));
    c.save();
    c.globalAlpha = alpha;
    var cx = b.x0 + len / 2, cy = ROWS[b.row] + T / 2;
    c.translate(cx, cy + (dy || 0));
    if (scale && scale !== 1) c.scale(scale, scale);
    c.drawImage(tex.img, b.sx * (tex.img.width - srcLen), b.tr * srcH, srcLen, srcH, -len / 2, -T / 2, len, T);
    if (b.tone) { c.fillStyle = b.tone > 0 ? 'rgba(255,254,251,' + b.tone + ')' : 'rgba(16,16,16,' + (-b.tone) + ')'; c.fillRect(-len / 2, -T / 2, len, T); }
    c.fillStyle = 'rgba(255,254,251,.24)'; c.fillRect(-len / 2, -T / 2, len, 0.9);
    c.fillStyle = 'rgba(16,16,16,.3)'; c.fillRect(-len / 2, T / 2 - 0.9, len, 0.9);
    c.fillStyle = 'rgba(16,16,16,.55)';
    c.fillRect(len / 2 - 0.7, -T / 2, 0.7, T);   // butt joint
    c.restore();
  };

  /* the bowls: one bent piece per ring, the texture runs along the curve (polar slices), revealed by angle */
  Run.prototype.bowls = function (c, tex, upto, seed) {
    if (!tex) return;
    var r = rng(seed), a0 = -Math.PI / 2, step = 0.035;
    var self = this;
    [[UP, 0, 470.5], [LO, 470.5, BOTTOM + 2]].forEach(function (bw) {
      var C = bw[0];
      c.save();
      c.beginPath(); c.rect(C.x, bw[1], RIGHT - C.x + 4, bw[2] - bw[1]); c.clip();
      c.clip(self.mono);
      RINGS.forEach(function (rg) {
        var r0 = rg[0], r1 = rg[1], mid = (r0 + r1) / 2 || 4, tr = Math.floor(r() * tex.rows), off = r();
        var end = a0 + Math.PI * upto;
        for (var a = a0; a < end; a += step) {
          var sl = Math.max(1.2, mid * step * 1.04);
          var u = ((off + (a - a0) * mid / (tex.img.width * T / 44)) % 1) * (tex.img.width - 40);
          c.save();
          c.translate(C.x, C.y); c.rotate(a + Math.PI / 2);
          c.drawImage(tex.img, u, tr * 44, Math.max(2, sl * 44 / T), 44, -sl / 2, -r1 - 0.4, sl + 0.3, (r1 - r0) + 0.8);
          c.restore();
        }
      });
      c.restore();
    });
  };

  /* plan the boards of a job: rows of random lengths, seams kept apart between neighbor rows */
  Run.prototype.plan = function (job) {
    var r = rng(job === 'lvp' ? 11 : job === 'stairs' ? 51 : 23);  // refinish keeps the boards of the floor it sands
    var tex = texFor(job), out = [], prev = [];
    var stairs = job === 'stairs';
    for (var i = 0; i < 11; i++) {
      var x = this.left - r() * 6 * T, end = ROW_END[i], seams = [], k = 0;
      while (x < end) {
        var L = stairs ? T * (18 + r() * 10) : T * (5.5 + r() * 9);
        var x1 = Math.min(end + 1, x + L);
        // keep this seam ≥ 2 board widths from the seams of the row above (real install rule)
        for (var g = 0; g < 6 && prev.some(function (s) { return Math.abs(s - x1) < 2 * T; }); g++) x1 += T * 0.9;
        x1 = Math.min(end + 1, x1);
        out.push({ row: i, x0: x, x1: x1, k: k++, tr: Math.floor(r() * tex.rows), sx: r(), tone: (r() - 0.5) * 0.1 });
        seams.push(x1); x = x1;
      }
      prev = seams;
    }
    return out;
  };

  Run.prototype.paintFloor = function (c, job) {
    var tex = texFor(job), self = this;
    c.save(); this.clipAll(c);
    this.plan(job).forEach(function (b) { self.board(c, tex, b, 1, 0, 1); });
    this.bowls(c, tex, 1, 99);
    c.restore();
  };

  Run.prototype.paintStatic = function (job) {
    var c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height);
    if (!job) { this.paintAmber(c, 1); return; }
    var tex = texFor(job), self = this;
    c.save(); this.clipAll(c);
    this.plan(job).forEach(function (b) { self.board(c, tex, b, 1, 0, 1); });
    this.bowls(c, tex, 1, 99);
    c.restore();
    this.decor(c, job, 1);
  };

  /* after the floor: LVP gets the new trim along the outer edge; stairs get the nosings */
  Run.prototype.decor = function (c, job, p) {
    if (p <= 0) return;
    c.save(); this.frame(c);
    if (job === 'lvp') {
      c.strokeStyle = WHITE; c.lineWidth = 1.6; c.globalAlpha = 0.9;
      var span = SPINE - this.left, x0 = this.left - 2, e = easeOut(p);
      c.beginPath(); c.moveTo(x0, TOP - 2.4); c.lineTo(x0 + (span + 142.5) * e, TOP - 2.4); c.stroke();
      c.beginPath(); c.moveTo(x0, BOTTOM + 2.4); c.lineTo(x0 + (span + 177.6) * e, BOTTOM + 2.4); c.stroke();
      if (p > 0.85) {
        c.beginPath(); c.arc(UP.x, UP.y, 125.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 0.42 * (p - 0.85) / 0.15); c.stroke();
        c.beginPath(); c.arc(LO.x, LO.y, 125.5, Math.PI / 2, Math.PI / 2 - Math.PI * 0.42 * (p - 0.85) / 0.15, true); c.stroke();
      }
    } else if (job === 'stairs') {
      c.fillStyle = 'rgba(255,254,251,.55)';
      for (var i = 0; i < 11; i++) {
        var t = clamp(p * 11 - (10 - i), 0, 1);
        if (t > 0) c.fillRect(this.left - 2, ROWS[i], (ROW_END[i] - this.left) * easeOut(t), 1.3);
      }
    }
    c.restore();
  };

  /* the job, in time: every piece has a start and a length (ms), normalized to ~2 s whatever the screen width */
  Run.prototype.lay = function (job, o) {
    o = o || {};
    var self = this, v = ++this.version;
    this.job = job;
    this.el.setAttribute('data-run-job', job || '');
    if (!job) { this.idle(); return; }
    var go = function () {
      if (v !== self.version) return;
      if (reduce || o.instant) { self.paintStatic(job); self.done(); return; }
      self.start(job);
    };
    loadAtlases().then(go);
  };

  Run.prototype.start = function (job) {
    var boards = this.plan(job), self = this;
    var visible = boards.filter(function (b) { return b.x1 > self.left; });
    var stairs = job === 'stairs', refinish = job === 'refinish';
    var total = 2000, dur = job === 'lvp' ? 420 : job === 'hardwood' ? 380 : 520;
    // order: from the starting wall (top row) outward; stairs from the bottom tread up; refinish = one pass per row
    visible.forEach(function (b) {
      var ri = stairs ? 10 - b.row : b.row;
      var rowLen = ROW_END[b.row] - self.left, along = (b.x0 - self.left) / rowLen;
      var order = stairs ? ri + along * 0.6 : ri * 0.55 + along * 1.6;
      b.order = order;
    });
    var maxO = Math.max.apply(null, visible.map(function (b) { return b.order; })) || 1;
    visible.forEach(function (b) { b.t = (b.order / maxO) * (total - dur - 650); b.d = dur; b.done = false; });
    if (refinish) {
      // the sander runs the whole row, the stain coat follows; row after row from the far wall
      var rows = [];
      for (var i = 0; i < 11; i++) rows.push({ row: i, boards: visible.filter(function (b) { return b.row === i; }), t: i * 95, d: 820, done: false });
      visible = rows;
    }
    this.pieces = visible;
    this.tex = texFor(job);
    this.bare = atlas.bare || this.tex;
    this.jobT = { bowls: total - 650, bowlsD: 640, decor: total, decorD: 520, end: total + 700 };
    // what is there before: the old floor for a refinish (it gets sanded); the B as a faint layout for new floors
    var l = this.lctx;
    l.setTransform(1, 0, 0, 1, 0, 0); l.clearRect(0, 0, this.laid.width, this.laid.height);
    if (refinish) this.paintFloor(l, 'hardwood');
    else { l.globalAlpha = 0.16; this.paintAmber(l, 1); l.globalAlpha = 1; }
    this.t0 = performance.now();
    this.el.classList.add('is-laying');
    if (!this.raf) this.raf = requestAnimationFrame(this.tick.bind(this));
  };

  Run.prototype.tick = function (now) {
    this.raf = 0;
    var t = now - this.t0, c = this.ctx, l = this.lctx, self = this, job = this.job, J = this.jobT;
    if (!job || !J) return;
    var refinish = job === 'refinish';
    // pieces that finished go to the laid layer and leave the loop
    l.save(); this.clipAll(l);
    this.pieces.forEach(function (b) {
      if (!b.done && t >= b.t + b.d) { b.done = true; (b.boards || [b]).forEach(function (q) { self.board(l, self.tex, q, 1, 0, 1); }); }
    });
    l.restore();
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height);
    c.drawImage(this.laid, 0, 0);
    c.save(); this.clipAll(c);
    this.pieces.forEach(function (b) {
      if (b.done || t < b.t) return;
      var p = clamp((t - b.t) / b.d, 0, 1);
      if (job === 'lvp') {
        // slides in angled from the row above, drops and clicks into the last plank
        var e = easeOut(p);
        self.board(c, self.tex, b, Math.min(1, p * 3), -(1 - e) * T * 0.9, 1);
        if (p > 0.82) { c.fillStyle = 'rgba(255,254,251,' + (1 - p) * 4 + ')'; c.fillRect(b.x0 - 0.6, ROWS[b.row], 1.2, T); }
      } else if (job === 'hardwood') {
        // dropped in place, then the nailer's tap
        var sc = 1 + (1 - backOut(p)) * 0.12 + (p > 0.8 ? Math.sin((p - 0.8) * 50) * 0.008 : 0);
        self.board(c, self.tex, b, Math.min(1, p * 2.4), 0, sc);
      } else if (job === 'stairs') {
        var e2 = backOut(p);
        self.board(c, self.tex, b, Math.min(1, p * 2), (1 - e2) * T * 1.1, 1);
      } else if (refinish) {
        // the sander goes along the row: bare wood behind it, the stain coat a moment later
        var x0 = self.left - 2, len = ROW_END[b.row] - x0, xs = x0 + len * easeOut(clamp(p * 1.55, 0, 1)), xf = x0 + len * clamp((p - 0.34) / 0.66, 0, 1);
        c.save(); c.beginPath(); c.rect(x0, ROWS[b.row] - 1, xs - x0, T + 2); c.clip();
        b.boards.forEach(function (q) { self.board(c, self.bare, { row: q.row, x0: q.x0, x1: q.x1, tr: q.tr % self.bare.rows, sx: q.sx, tone: 0 }, 1, 0, 1); });
        c.restore();
        if (xf > x0) { c.save(); c.beginPath(); c.rect(x0, ROWS[b.row] - 1, xf - x0, T + 2); c.clip(); b.boards.forEach(function (q) { self.board(c, self.tex, q, 1, 0, 1); }); c.restore(); }
        if (p < 0.66) { c.fillStyle = 'rgba(255,254,251,.9)'; c.fillRect(xs - 1.4, ROWS[b.row] - 2, 1.4, T + 4); c.fillStyle = 'rgba(244,167,29,.9)'; c.fillRect(xs - 9, ROWS[b.row] - 2, 7.6, 1.2); }
      }
    });
    c.restore();
    // the bowls: one bent piece, turning with the brand's "turn" curve
    var pb = clamp((t - J.bowls) / J.bowlsD, 0, 1);
    if (pb > 0) {
      c.save(); this.clipAll(c); this.bowls(c, this.tex, easeTurn(pb), 99); c.restore();
      if (pb >= 1 && !this.bowlsLaid) { this.bowlsLaid = true; l.save(); this.clipAll(l); this.bowls(l, this.tex, 1, 99); l.restore(); }
    }
    var pd = clamp((t - J.decor) / J.decorD, 0, 1);
    this.decor(c, job, pd);
    // finish sheen, once
    var ps = clamp((t - J.decor - 120) / 900, 0, 1);
    if (ps > 0 && ps < 1) {
      c.save(); this.clipAll(c); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      var x = -this.w * 0.3 + ps * this.w * 1.6, g = c.createLinearGradient(x - 120, 0, x + 120, this.h * 0.4);
      g.addColorStop(0, 'rgba(255,254,251,0)'); g.addColorStop(0.5, 'rgba(255,254,251,.28)'); g.addColorStop(1, 'rgba(255,254,251,0)');
      c.fillStyle = g; c.fillRect(0, 0, this.w, this.h); c.restore();
    }
    if (t < J.end) this.raf = requestAnimationFrame(this.tick.bind(this));
    else { this.bowlsLaid = false; this.paintStatic(job); this.done(); }
  };

  Run.prototype.done = function () {
    this.el.classList.remove('is-laying');
    this.el.dispatchEvent(new CustomEvent('run:done', { bubbles: true, detail: { job: this.job } }));
  };

  Run.prototype.idle = function (animate) {
    var self = this, v = ++this.version;
    this.job = null; this.pieces = [];
    if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
    if (!animate || reduce) { this.paintStatic(null); return; }
    var t0 = performance.now();
    (function step(now) {
      if (v !== self.version) return;
      var p = clamp((now - t0) / 1500, 0, 1), c = self.ctx;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, self.cv.width, self.cv.height);
      self.paintAmber(c, p);
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  };

  window.BCRun = {
    mount: function (el) {
      if (!el || !el.querySelector('canvas') || !el.querySelector('canvas').getContext) return null;
      var run = new Run(el);
      el.classList.add('is-live');
      return run;
    },
    preload: loadAtlases
  };
})();
