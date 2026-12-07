/* Hero V2 stage — the free visit, rehearsed on a real room.
   The hero photo is a real Bella Casa job. Step 1 of the form re-lays ITS floor with the option picked, plank by plank,
   in the photo's own perspective and light (images pre-rendered at build time from the photo; this file only reveals
   them): LVP clicks in row by row, hardwood is set board by board, refinishing runs the sander pass by pass (same boards,
   sanded, then a darker stain), stairs & trim show a real stairs job tread by tread. Step 2 runs the measuring lines on
   the floor; step 3 closes the measured area. The caption always says what is real and what is a preview.
   Canvas 2D only; this file itself is loaded after the load event (1-line loader in the page head, URL in data-src of
   the stage); reduced motion = a plain crossfade, no autoplay. */
(function () {
  'use strict';
  var SCRIPT = document.currentScript && document.currentScript.src;
  if (!SCRIPT || !window.HTMLCanvasElement || !window.requestAnimationFrame) return;
  var STAGE_URL = new URL('../img/stage/', SCRIPT).href;
  var WORK_URL = new URL('../img/work/', SCRIPT).href;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var desk = window.matchMedia('(min-width: 1024px)');

  var SERVICE = {
    'all-inclusive-lvp-installation': 'lvp',
    'hardwood-floor-installation': 'hardwood',
    'dustless-hardwood-refinishing': 'refinish',
    'custom-stairs-and-trim': 'stairs'
  };
  // stairs photo (edge-stairs-l, 800 x 1000 measured): front edge of each tread, y at the left and right borders
  var NOSINGS = [[0.105, 0.098], [0.236, 0.202], [0.384, 0.326], [0.557, 0.48], [0.784, 0.663], [1, 1]];
  var TREAD_X = [[0.125, 0.675], [0.12, 0.71], [0.105, 0.755], [0.095, 0.805], [0.075, 0.86]];   // where each tread starts and ends

  function ease3(p) { return 1 - Math.pow(1 - p, 3); }
  function easeBack(p) { var s = 1.25; p -= 1; return p * p * ((s + 1) * p + s) + 1; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function loadImg(src) {
    return new Promise(function (res, rej) {
      var im = new Image();
      im.decoding = 'async';
      im.onload = function () { (im.decode ? im.decode().catch(function () {}) : Promise.resolve()).then(function () { res(im); }); };
      im.onerror = rej;
      im.src = src;
    });
  }

  /* ═════ the engine: one stage = one figure with the real photo ═════ */
  function Stage(fig, opts) {
    opts = opts || {};
    var self = this;
    var photo = fig.querySelector('img');
    var cv = document.createElement('canvas');
    var fx = document.createElement('canvas');
    cv.className = 'stage__cv';
    fx.className = 'stage__fx';
    cv.setAttribute('aria-hidden', 'true');
    fx.setAttribute('aria-hidden', 'true');
    photo.parentNode.insertBefore(fx, photo.nextSibling);
    photo.parentNode.insertBefore(cv, photo.nextSibling);
    var ctx = cv.getContext('2d');
    var fctx = fx.getContext('2d');
    var snap = document.createElement('canvas');
    var sctx = snap.getContext('2d');
    var ghost = document.createElement('canvas');
    var gctx = ghost.getContext('2d');
    var geo = null, imgs = {}, bw = 0, bh = 0, dpr = 1, map = null;
    var target = null;       // what is settled: null (the real floor) | {kind:'floor', v} | {kind:'stairs'}
    var anim = null, raf = 0, visible = true, queue = [];
    var measure = null;      // {from, to, t0, kind, sweep, sheenT}
    var amber = getComputedStyle(fig).getPropertyValue('--bc-amber').trim() || '#F4A71D';
    this.onState = opts.onState || function () {};

    // stage.json is revalidated on every load (cheap 304): an old cached geometry over a new hero photo shifts the
    // re-laid floor off the room (seen 2026-12-05 when the phone crop changed)
    this.ready = (opts.geo ? Promise.resolve(opts.geo) : fetch(STAGE_URL + 'stage.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }))
      .then(function (g) { geo = g; layout(); });

    function assetKey() { return (desk.matches || bw * dpr > 1300) ? 'd' : 'm'; }
    function need(v) {
      var key = v === 'stairs' ? 'stairs' : v + '-' + assetKey();
      if (!imgs[key]) {
        var src = v === 'stairs' ? WORK_URL + (bw * dpr > 900 ? 'edge-stairs-l-1100.webp' : 'edge-stairs-l-800.webp') : STAGE_URL + key + '.webp';
        imgs[key] = loadImg(src).then(function (im) { imgs[key + ':img'] = im; return im; });
      }
      return imgs[key];
    }
    this.need = need;
    function im(v) { return imgs[(v === 'stairs' ? 'stairs' : v + '-' + assetKey()) + ':img']; }

    function layout() {
      var r = fig.getBoundingClientRect();
      bw = Math.max(1, Math.round(r.width));
      bh = Math.max(1, Math.round(r.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (bw * bh * dpr * dpr > 4.2e6) dpr = Math.sqrt(4.2e6 / (bw * bh));
      [cv, fx, snap, ghost].forEach(function (c) { c.width = Math.round(bw * dpr); c.height = Math.round(bh * dpr); });
      [ctx, fctx, sctx, gctx].forEach(function (c) { c.setTransform(dpr, 0, 0, dpr, 0, 0); });
      if (!geo) return;
      var crop = geo.crops[opts.crop ? opts.crop() : (desk.matches ? 'd' : 'm')];
      var cw = crop[2] - crop[0], ch = crop[3] - crop[1];
      var pos = (getComputedStyle(photo).objectPosition || '50% 50%').split(' ');
      var px = /%$/.test(pos[0]) ? parseFloat(pos[0]) / 100 : 0.5, py = /%$/.test(pos[1] || '') ? parseFloat(pos[1]) / 100 : 0.5;
      var s = Math.max(bw / cw, bh / ch);
      map = { s: s, cx: crop[0], cy: crop[1], ox: (bw - cw * s) * px, oy: (bh - ch * s) * py };
      // settled state again at the new size
      anim = null;
      sctx.clearRect(0, 0, bw, bh);
      if (target) drawTarget(sctx, target);
      paint();
      if (measure) { measure.t0 = -1e9; drawMeasure(performance.now()); }
    }
    this.layout = function () { if (geo) layout(); };

    function P(u, v) {
      var H = geo.H, w = H[2][0] * u + H[2][1] * v + H[2][2];
      var X = (H[0][0] * u + H[0][1] * v + H[0][2]) / w, Y = (H[1][0] * u + H[1][1] * v + H[1][2]) / w;
      return [(X - map.cx) * map.s + map.ox, (Y - map.cy) * map.s + map.oy];
    }
    function quad(u0, u1, v0, v1) { return [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)]; }
    function path(c, q) { c.beginPath(); c.moveTo(q[0][0], q[0][1]); for (var i = 1; i < q.length; i++) c.lineTo(q[i][0], q[i][1]); c.closePath(); }
    function onScreen(q) {
      var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      q.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
      return x1 > 0 && x0 < bw && y1 > 0 && y0 < bh;
    }
    function stairsBox(img) {
      var s = Math.max(bw / img.width, bh / img.height);
      return { s: s, ox: (bw - img.width * s) * 0.5, oy: (bh - img.height * s) * (desk.matches ? 0.66 : 0.62), w: img.width, h: img.height };
    }
    function stairsQuad(k) {
      var img = im('stairs'), b = stairsBox(img), top = k === 0 ? [0, 0] : NOSINGS[k - 1], bot = NOSINGS[k];
      var X = function (x) { return b.ox + x * b.w * b.s; }, Y = function (y) { return b.oy + y * b.h * b.s; };
      if (k === NOSINGS.length - 1) bot = [1.0, 1.0];
      return [[X(0), Y(top[0])], [X(1), Y(top[1])], [X(1), Y(bot[1])], [X(0), Y(bot[0])]];
    }
    function drawTarget(c, t) {
      if (!t) return;
      if (t.kind === 'stairs') {
        var si = im('stairs');
        if (!si) return;
        var b = stairsBox(si);
        c.drawImage(si, b.ox, b.oy, b.w * b.s, b.h * b.s);
        return;
      }
      var img = im(t.v);
      if (!img) return;
      var a = geo.assets[assetKey()], roi = geo.roi;
      c.drawImage(img, (a.x0 - map.cx) * map.s + map.ox, (roi[1] - map.cy) * map.s + map.oy, (a.x1 - a.x0) * map.s, (roi[3] - roi[1]) * map.s);
    }

    /* ── cells: the pieces that arrive, one by one ── */
    function plankCells(v, order, T, d) {
      var list = geo.planks[v === 'hardwood' ? 'hardwood' : 'lvp'], cells = [];
      var vmin = 1e9, vmax = -1e9, umin = 1e9, umax = -1e9;
      list.forEach(function (p) {
        var q = quad(p[0], p[1], p[2], p[3]);
        if (!onScreen(q)) return;
        cells.push({ q: q, u: (p[0] + p[1]) / 2, v: (p[2] + p[3]) / 2 });
        vmin = Math.min(vmin, p[2]); vmax = Math.max(vmax, p[3]); umin = Math.min(umin, p[0]); umax = Math.max(umax, p[1]);
      });
      var wv = order === 'lvp' ? 0.8 : 0.86;
      cells.forEach(function (c, i) {
        var key = wv * (c.v - vmin) / Math.max(vmax - vmin, 1e-3) + (1 - wv) * (c.u - umin) / Math.max(umax - umin, 1e-3);
        if (order === 'hardwood') key += ((i * 7919) % 13) / 13 * 0.03;
        c.t = clamp(key, 0, 1) * (T - d);
        c.d = d;
        var hgt = Math.abs(c.q[3][1] - c.q[0][1]) + Math.abs(c.q[2][1] - c.q[1][1]);
        c.L = clamp(hgt * 0.45, 4, 24);
        var mx = (c.q[1][0] + c.q[2][0]) / 2 - (c.q[0][0] + c.q[3][0]) / 2, my = (c.q[1][1] + c.q[2][1]) / 2 - (c.q[0][1] + c.q[3][1]) / 2;
        c.dir = [mx, my];
      });
      return cells;
    }
    function bandCells(width, T, d, alternate) {
      var lp = geo.planks.lvp, sv = geo.sand.v, cells = [], k = 0;
      for (var v0 = sv[0]; v0 < sv[1]; v0 += width, k++) {
        var v1 = v0 + width, ua = 1e9, ub = -1e9;
        lp.forEach(function (p) { if (p[3] > v0 && p[2] < v1) { ua = Math.min(ua, p[0]); ub = Math.max(ub, p[1]); } });
        if (ua > ub) continue;
        var q = quad(ua, ub, v0, v1);
        if (!onScreen(q)) continue;
        cells.push({ band: [ua, ub, v0, v1], back: alternate && (k % 2 === 1) });
      }
      cells.forEach(function (c, i) { c.t = (cells.length > 1 ? i / (cells.length - 1) : 0) * (T - d); c.d = d; c.q = quad.apply(null, c.band); });
      return cells;
    }
    function stairCells(T, d) {
      var cells = [];
      for (var k = NOSINGS.length - 1; k >= 0; k--) cells.push({ q: stairsQuad(k) });
      cells.forEach(function (c, i) { c.t = i / (cells.length - 1) * (T - d); c.d = d; c.L = 18; });
      return cells;
    }

    /* ── transitions ── */
    function begin(kind, cells, to, done) {
      ghost.width = ghost.width; gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      gctx.drawImage(snap, 0, 0, bw, bh);
      anim = { kind: kind, cells: cells, to: to, t0: performance.now(), done: done };
      loop();
    }
    function multiPath(c, list) { c.beginPath(); list.forEach(function (q) { c.moveTo(q[0][0], q[0][1]); for (var i = 1; i < q.length; i++) c.lineTo(q[i][0], q[i][1]); c.closePath(); }); }
    function bake(list) {
      if (!list.length) return;
      sctx.save();
      multiPath(sctx, list.map(function (c) { return c.q; }));
      if (anim.to) { sctx.clip(); drawTarget(sctx, anim.to); }
      else { sctx.globalCompositeOperation = 'destination-out'; sctx.fillStyle = '#000'; sctx.fill(); }
      sctx.restore();
    }
    function step(now) {
      var t = (now - anim.t0) / 1000, alive = false, active = [], done = [], fresh = [];
      anim.cells.forEach(function (c) {
        if (c.baked) return;
        if (t >= c.t + c.d) { done.push(c); c.baked = true; return; }
        alive = true;
        if (t < c.t) return;
        if (!c.started) { c.started = true; fresh.push(c); }
        active.push([c, (t - c.t) / c.d]);
      });
      if (fresh.length && !anim.to && anim.kind !== 'fade') { // pieces that leave: out of the settled layer, into the ghost
        sctx.save(); multiPath(sctx, fresh.map(function (c) { return c.q; })); sctx.globalCompositeOperation = 'destination-out'; sctx.fill(); sctx.restore();
      }
      bake(done);
      ctx.clearRect(0, 0, bw, bh);
      ctx.drawImage(snap, 0, 0, bw, bh);
      var k = anim.kind;
      if (k === 'drop' || k === 'slide' || k === 'tread' || k === 'lift') {
        // pieces at the same moment of their move share one clip and one draw (6 steps of progress are enough to the eye)
        var groups = {};
        active.forEach(function (a) { var g = Math.min(6, Math.floor(a[1] * 7)); (groups[g] = groups[g] || []).push(a[0]); });
        Object.keys(groups).forEach(function (g) {
          var cs = groups[g], p = (+g + 0.5) / 7, L = 0, dx = 0, dy = 0;
          cs.forEach(function (c) { L += c.L; if (c.dir) { dx += c.dir[0]; dy += c.dir[1]; } });
          L /= cs.length; dx /= cs.length; dy /= cs.length;
          drawGroup(cs, p, L, dx, dy);
        });
      } else active.forEach(function (a) { drawCell(a[0], a[1]); });
      return alive;
    }
    function drawGroup(cs, p, L, dx, dy) {
      var k = anim.kind;
      ctx.save();
      if (k === 'lift') {
        var e = ease3(p);
        ctx.globalAlpha = 1 - e;
        ctx.translate(0, -e * L * 1.4);
        multiPath(ctx, cs.map(function (c) { return c.q; })); ctx.clip();
        ctx.drawImage(ghost, 0, 0, bw, bh);
      } else {
        var lift = (1 - easeBack(p)) * L, f = 1 - ease3(p);
        ctx.globalAlpha = clamp(p * 3, 0, 1);
        if (k === 'slide') ctx.translate(dx * f * 0.22, dy * f * 0.22 - lift * 0.5);
        else if (k === 'tread') ctx.translate(0, f * L);
        else ctx.translate(0, -lift);
        multiPath(ctx, cs.map(function (c) { return c.q; })); ctx.clip();
        drawTarget(ctx, anim.to);
      }
      ctx.restore();
    }
    function drawCell(c, p) {
      var k = anim.kind;
      if (k === 'fade') {
        ctx.save();
        if (anim.to) { ctx.globalAlpha = ease3(p); drawTarget(ctx, anim.to); }
        else { ctx.clearRect(0, 0, bw, bh); ctx.globalAlpha = 1 - ease3(p); ctx.drawImage(ghost, 0, 0, bw, bh); }
        ctx.restore();
        return;
      }
      // sand / stain: one pass of the machine along the boards, back and forth
      var b = c.band, g = ease3(p), ua = c.back ? b[1] - (b[1] - b[0]) * g : b[0], ub = c.back ? b[1] : b[0] + (b[1] - b[0]) * g;
      ctx.save(); path(ctx, quad(ua, ub, b[2], b[3])); ctx.clip(); drawTarget(ctx, anim.to); ctx.restore();
      var ue = c.back ? ua : ub, A = P(ue, b[2]), B = P(ue, b[3]);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = k === 'sand' ? 'rgba(255,246,228,.22)' : 'rgba(255,255,255,.16)';
      ctx.lineWidth = Math.max(6, Math.hypot(B[0] - A[0], B[1] - A[1]) * 0.35);
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
      ctx.strokeStyle = k === 'sand' ? 'rgba(255,248,236,.7)' : 'rgba(255,255,255,.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }
    function paint() {
      if (anim) return;
      ctx.clearRect(0, 0, bw, bh);
      ctx.drawImage(snap, 0, 0, bw, bh);
    }
    function loop() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function tick(now) {
        var a = false, m = false;
        if (anim) {
          a = step(now);
          if (!a) { var d = anim.done; anim = null; paint(); if (d) d(); }
        }
        if (measure) m = drawMeasure(now);
        if ((anim || m) && visible) raf = requestAnimationFrame(tick);
      });
    }
    function finishNow() {
      if (anim) {
        bake(anim.cells.filter(function (c) { if (c.baked) return false; c.baked = true; return true; }));
        var d = anim.done; anim = null; paint(); if (d) d();
      }
    }

    /* ── public: go to a state ──
       Every call of this.to() opens a new generation (gen). Whatever an older call left pending (an image still
       loading, the 220 ms pause between sanding and stain, a "back to the real floor first" chain, its callback)
       checks its generation and drops out: the LAST pick always wins (bug 2026-12-05: refinishing, then stairs
       right away, ended with the stain over the stairs). */
    var gen = 0;
    function to(next, cb, my) {
      if (my !== gen) return;
      finishNow();
      var cur = target;
      var instant = reduce.matches || opts.instant;
      var live = function (fn) { return fn && function () { if (my === gen) fn(); }; };
      var run = function (kind, cells, t, done) { if (my !== gen) return; target = t; begin(kind, cells, t, live(done)); };
      if (!next) { // back to the real floor
        if (!cur) { if (cb) cb(); return; }
        if (instant || cur.kind !== 'floor' || cur.v === 'bare' || cur.v === 'stain') return run('fade', [{ q: [[0, 0], [bw, 0], [bw, bh], [0, bh]], t: 0, d: instant ? 0.25 : 0.45 }], null, cb);
        var cells = plankCells(cur.v, cur.v, 1.3, 0.34).reverse();
        cells.forEach(function (c, i) { c.t = i / Math.max(cells.length - 1, 1) * (1.3 - 0.34); });
        return run('lift', cells, null, cb);
      }
      var full = [{ q: [[0, 0], [bw, 0], [bw, bh], [0, bh]], t: 0, d: 0.35 }];
      if (next.kind === 'stairs') {
        return need('stairs').then(function () {
          if (instant) return run('fade', full, next, cb);
          run('tread', stairCells(1.5, 0.45), next, cb);
        });
      }
      var v = next.v;
      if (cur && cur.kind === 'stairs') return to(null, function () { to(next, cb, my); }, my);
      if (v === 'stain') { // refinishing: the real boards, sanded pass by pass, then the stain
        if (cur && cur.kind === 'floor' && cur.v !== 'bare' && cur.v !== 'stain') return to(null, function () { to(next, cb, my); }, my);
        return Promise.all([need('bare'), need('stain')]).then(function () {
          if (instant) return run('fade', full, next, cb);
          var w = geo.sand.band;
          run('sand', bandCells(w, 2.1, 0.62, true), { kind: 'floor', v: 'bare' }, function () {
            self.onState({ kind: 'floor', v: 'stain', phase: 'stain' });
            setTimeout(function () { run('stain', bandCells(w * 3, 1.5, 0.6, true), next, cb); }, 220);
          });
        });
      }
      return need(v).then(function () {
        if (instant) return run('fade', full, next, cb);
        if (v === 'hardwood') run('slide', plankCells('hardwood', 'hardwood', 2.5, 0.3), next, cb);
        else run('drop', plankCells('lvp', 'lvp', 2.1, 0.42), next, cb);
      });
    }
    this.to = function (next, cb) {
      var my = ++gen;
      if (!geo) return self.ready.then(function () { if (my === gen) self.to(next, cb); });
      if (!visible && !opts.always) { queue = [next, cb]; return Promise.resolve(); }
      return Promise.resolve(to(next, cb, my));
    };
    this.current = function () { return target; };
    this.busy = function () { return !!anim; };

    /* ── the visit's measuring lines (step 2) and the closed area (step 3) ── */
    var RECTS = null;
    function rectFor(size) {
      RECTS = RECTS || geo.measure;
      if (size === '1-2 rooms') return RECTS.rooms;
      if (size === 'The whole house') return RECTS.house;
      if (size === 'Not sure yet') return null;
      return RECTS.floor;
    }
    this.measure = function (phase, size) {
      if (!geo) return;
      if (phase === 'off') { measure = null; fctx.clearRect(0, 0, bw, bh); return; }
      var r = rectFor(size), now = performance.now();
      var prev = measure && measure.to;
      measure = { from: prev || r, to: r, t0: now, phase: phase, stairs: target && target.kind === 'stairs', mask: null };
      if (reduce.matches) measure.t0 = -1e9;
      need('mask').then(function (m) { if (measure) measure.mask = m; loop(); });
      loop();
    };
    function drawMeasure(now) {
      var M = measure;
      fctx.clearRect(0, 0, bw, bh);
      if (!M) return false;
      var t = (now - M.t0) / 1000, moving = t < 2.6;
      fctx.save();
      fctx.lineCap = 'round';
      if (M.stairs && im('stairs')) {
        for (var k = 0; k < NOSINGS.length - 1; k++) {
          var a = clamp((t - k * 0.22) / 0.5, 0, 1);
          if (a <= 0) continue;
          var q = stairsQuad(k + 1), L0 = q[0], R0 = q[1], xr = TREAD_X[k];
          var A = [L0[0] + (R0[0] - L0[0]) * xr[0], L0[1] + (R0[1] - L0[1]) * xr[0]], B = [L0[0] + (R0[0] - L0[0]) * xr[1], L0[1] + (R0[1] - L0[1]) * xr[1]];
          fctx.strokeStyle = amber; fctx.lineWidth = 2; fctx.shadowColor = amber; fctx.shadowBlur = 8;
          fctx.beginPath(); fctx.moveTo(A[0], A[1]); fctx.lineTo(A[0] + (B[0] - A[0]) * ease3(a), A[1] + (B[1] - A[1]) * ease3(a)); fctx.stroke();
        }
        fctx.restore();
        return moving;
      }
      var g = ease3(clamp(t / 0.7, 0, 1));
      var r = M.to && M.from ? M.from.map(function (x, i) { return x + (M.to[i] - x) * g; }) : M.to;
      if (r) {
        var q2 = quad(r[0], r[1], r[2], r[3]);
        var per = ease3(clamp(t / 1.4, 0, 1));
        fctx.fillStyle = 'rgba(244,167,29,' + (0.10 * per).toFixed(3) + ')';
        path(fctx, q2); fctx.fill();
        // perimeter, drawn like a chalk line snapping along the floor
        var edges = [[r[0], r[2], r[1], r[2]], [r[1], r[2], r[1], r[3]], [r[1], r[3], r[0], r[3]], [r[0], r[3], r[0], r[2]]];
        fctx.strokeStyle = amber; fctx.lineWidth = 2; fctx.shadowColor = 'rgba(244,167,29,.8)'; fctx.shadowBlur = 6;
        edges.forEach(function (e, i) {
          var a = clamp(per * 4 - i, 0, 1);
          if (a <= 0) return;
          fctx.beginPath();
          var A = P(e[0], e[1]), B = P(e[0] + (e[2] - e[0]) * a, e[1] + (e[3] - e[1]) * a);
          fctx.moveTo(A[0], A[1]); fctx.lineTo(B[0], B[1]); fctx.stroke();
          // tape ticks every 0.1 (about every foot), no numbers: the numbers are taken at the visit
          fctx.lineWidth = 1.2; fctx.shadowBlur = 0;
          var L = Math.hypot(e[2] - e[0], e[3] - e[1]), n = Math.floor(L * a / 0.1), du = (e[2] - e[0]) / L, dv = (e[3] - e[1]) / L;
          for (var j = 1; j <= n; j++) {
            var u = e[0] + du * j * 0.1, v = e[1] + dv * j * 0.1, len = j % 5 === 0 ? 0.05 : 0.025;
            var T1 = P(u, v), T2 = P(u - dv * len, v + du * len);
            fctx.beginPath(); fctx.moveTo(T1[0], T1[1]); fctx.lineTo(T2[0], T2[1]); fctx.stroke();
          }
          fctx.lineWidth = 2; fctx.shadowBlur = 6;
        });
      }
      // the laser sweep across the floor, once (step 2); step 3: the measured area lights up once, the outline stays
      if (M.phase === 'price') {
        var pz = clamp((t - 0.1) / 1.2, 0, 1);
        if (r && pz > 0 && pz < 1) { fctx.fillStyle = 'rgba(244,167,29,' + (0.16 * Math.sin(pz * Math.PI)).toFixed(3) + ')'; path(fctx, quad(r[0], r[1], r[2], r[3])); fctx.fill(); }
      } else {
        var sw = clamp((t - 0.2) / 1.6, 0, 1);
        if (sw > 0 && sw < 1) {
          var R = r || RECTS.floor, vv = R[2] + (R[3] - R[2]) * ease3(sw), A2 = P(R[0], vv), B2 = P(R[1], vv);
          fctx.globalAlpha = Math.sin(sw * Math.PI);
          fctx.strokeStyle = amber; fctx.lineWidth = 2.2; fctx.shadowColor = amber; fctx.shadowBlur = 12;
          fctx.beginPath(); fctx.moveTo(A2[0], A2[1]); fctx.lineTo(B2[0], B2[1]); fctx.stroke();
          fctx.globalAlpha = 1;
        }
      }
      fctx.restore();
      // keep every line ON the floor: mask-<d|m>.webp is the tight floor mask (the variants' alpha reaches past the floor)
      if (M.mask) {
        fctx.save(); fctx.globalCompositeOperation = 'destination-in';
        var a2 = geo.assets[assetKey()], roi = geo.roi, mk = im('mask') || M.mask;
        fctx.drawImage(mk, (a2.x0 - map.cx) * map.s + map.ox, (roi[1] - map.cy) * map.s + map.oy, (a2.x1 - a2.x0) * map.s, (roi[3] - roi[1]) * map.s);
        fctx.restore();
      }
      return moving || !M.mask;
    }

    /* offscreen = paused (the queued pick plays when it comes back) */
    if ('IntersectionObserver' in window && !opts.always) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (!visible) { finishNow(); cancelAnimationFrame(raf); if (measure) { measure.t0 = -1e9; drawMeasure(performance.now()); } }
        else if (queue.length) { var q = queue; queue = []; self.to(q[0], q[1]); }
      }).observe(fig);
    }
    var rt = 0;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (geo) layout(); }, 120); });
  }
  window.BellaStage = Stage;

  /* ═════ the page: step 1 of the hero form drives the stage ═════ */
  var fig = document.querySelector('[data-stage]');
  var form = document.getElementById('quote-hero');
  if (!fig || !form || fig.hasAttribute('data-stage-manual')) return;
  var cap = fig.querySelector('[data-cap]');
  var capMore = fig.querySelector('[data-cap-more]');
  var CAP = {
    real: [cap ? cap.textContent : '', ''],
    lvp: ['Preview · LVP on a real Bella Casa room', ' · We bring the real samples to yours'],
    hardwood: ['Preview · Hardwood on a real Bella Casa room', ' · We bring the real samples to yours'],
    bare: ['Preview · This room’s boards, sanded', ' · Refinishing keeps the same boards'],
    stain: ['Preview · This room’s boards, darker stain', ' · Refinishing keeps the same boards'],
    stairs: ['A Bella Casa job · stairs & trim', '']
  };
  /* page options (all optional; the home and the LVP page set none of them):
     data-stage-real="hardwood"  that option IS the real floor of the photo here (no preview laid over a real floor
                                 of the same material: the hardwood page)
     data-stage-demo="hardwood"  the floor of the first-visit demo (default lvp)
     data-cap-<state> / data-cap-<state>-more  the caption of a state on this page */
  var REAL = fig.getAttribute('data-stage-real') || '';
  var DEMO = fig.getAttribute('data-stage-demo') || 'lvp';
  Object.keys(CAP).forEach(function (k) {
    var a = fig.getAttribute('data-cap-' + k), b = fig.getAttribute('data-cap-' + k + '-more');
    if (a !== null) CAP[k] = [a, b !== null ? b : CAP[k][1]];
  });
  var MORE = { measure: ' · We measure the rooms at your visit', price: ' · The whole job priced before we leave' };
  var phase = 'pick', lastKey = 'real', lastMeasure = '';
  function setCap(key) {
    lastKey = key || lastKey;
    var c = CAP[lastKey] || CAP.real;
    if (cap) cap.textContent = c[0];
    if (capMore) capMore.textContent = phase === 'pick' ? c[1] : phase === 'measure' && lastKey === 'stairs' ? ' · We measure the stairs at your visit' : MORE[phase] || '';
    fig.setAttribute('data-stage-state', lastKey);
  }
  var stage = null, demoTile = null, userPicked = false;
  function keyOf(t) { return !t ? 'real' : t.kind === 'stairs' ? 'stairs' : t.v; }
  function ensure() {
    if (!stage) stage = new Stage(fig, { onState: function (s) { setCap(keyOf(s)); } });
    return stage;
  }
  function stateFor(service) {
    var k = SERVICE[service];
    if (!k) return undefined;
    if (k === REAL) return null;
    if (k === 'stairs') return { kind: 'stairs' };
    if (k === 'refinish') return { kind: 'floor', v: 'stain' };
    return { kind: 'floor', v: k };
  }
  function pick(service) {
    var next = stateFor(service);
    if (next === undefined) return;
    userPicked = true;
    stopDemo();
    var s = ensure();
    if (next && next.v === 'stain') setCap('bare'); else setCap(keyOf(next));
    s.to(next, function () { setCap(keyOf(s.current())); syncMeasure(); });
  }
  form.addEventListener('change', function (e) {
    if (e.target && e.target.name === 'service') pick(e.target.value);
    if (e.target && e.target.name === 'size') syncMeasure();
  });
  // intent: start loading the floor the visitor is about to pick
  form.addEventListener('pointerover', function (e) {
    var i = e.target.closest && e.target.closest('.tile') && e.target.closest('.tile').querySelector('input');
    var st = i && stateFor(i.value);
    if (st && stage) stage.ready.then(function () { stage.need(st.kind === 'stairs' ? 'stairs' : st.v); if (st.v === 'stain') stage.need('bare'); });
  });

  /* the form's steps: 2 = we measure the rooms, 3 = we price it on the spot */
  var steps = Array.prototype.slice.call(form.querySelectorAll('[data-cs-step]'));
  function curStep() { for (var i = 0; i < steps.length; i++) if (!steps[i].hidden) return steps[i].getAttribute('data-cs-step'); return '1'; }
  function sizeVal() { var c = form.querySelector('[name="size"]:checked'); return c ? c.value : ''; }
  function syncMeasure() {
    var st = curStep(), shop = form.getAttribute('data-intent') === 'showroom';
    phase = st === '2' && !shop ? 'measure' : st === '3' && !shop ? 'price' : 'pick';
    setCap();
    var sig = phase + '|' + sizeVal() + '|' + keyOf(stage && stage.current());
    if (sig === lastMeasure) return;
    lastMeasure = sig;
    if (!stage) { if (phase !== 'pick') ensure(); else return; }
    if (phase === 'pick') stage.measure('off');
    else stage.measure(phase, sizeVal());
  }
  if ('MutationObserver' in window) new MutationObserver(function () { syncMeasure(); }).observe(form, { attributes: true, subtree: true, attributeFilter: ['hidden'] });

  /* the first visit: after the page is painted, the real floor is re-laid once with LVP (the most asked-for job; on
     the hardwood page, a lighter hardwood), held, and the real hardwood comes back. No tap needed; never with reduced
     motion or Save-Data. */
  function stopDemo() { if (demoTile) demoTile.classList.remove('is-demo'); demoTile = null; }
  function demo() {
    if (userPicked || reduce.matches || (navigator.connection && navigator.connection.saveData)) return;
    var s = ensure();
    s.ready.then(function () { return s.need(DEMO); }).then(function () {
      if (userPicked) return;
      var r = fig.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      var svc = Object.keys(SERVICE).filter(function (k) { return SERVICE[k] === DEMO; })[0];
      var inp = form.querySelector('input[name="service"][value="' + svc + '"]');
      demoTile = inp && inp.closest('.tile');
      if (demoTile) demoTile.classList.add('is-demo');
      setCap(DEMO);
      s.to({ kind: 'floor', v: DEMO }, function () {
        if (userPicked) return;
        setTimeout(function () {
          if (userPicked) return;
          stopDemo();
          s.to(null, function () { if (!userPicked) setCap('real'); });
        }, 1900);
      });
    }).catch(function () { stopDemo(); });
  }
  function start() {
    var go = function () { setTimeout(demo, 450); };
    if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 1500 }); else setTimeout(go, 600);
  }
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
  // a service already checked (back/forward cache, a CTA from another section before the load)
  var pre = form.querySelector('input[name="service"]:checked');
  // (on a page where that option is the real floor itself, nothing to lay: the demo still runs)
  if (pre && SERVICE[pre.value] && stateFor(pre.value) !== null) { userPicked = true; if (document.readyState === 'complete') pick(pre.value); else window.addEventListener('load', function () { pick(pre.value); }); }
})();
