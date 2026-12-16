/* Bella Casa Flooring · home /v2b/: the two films (Elaine, Marcello's walkthrough with its moments) and the photo laid in
   like a board.
   1. Click-to-play player: nothing loads before the click (preload="none", no src in the HTML). The click is the user's
      gesture, so the video plays WITH sound and its native controls; it never starts by itself. Starting one player
      pauses the others. "Watch the full interview" swaps the source of the same player and back. When the short answer
      ends, an end card offers the next step (the free estimate) and the full interview. Without JS the cover is a plain
      link to the file.
   2. [data-v2b-lay]: a photo is laid in like a board, from the bottom up, once, and only when it starts below the fold
      (never with reduced motion; without JS or IntersectionObserver the photo is simply there). */
(function () {
  'use strict';

  var script = document.currentScript;
  var here = script && script.src ? script.src : window.location.href;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ── 1 · the players ── */
  var videos = [];
  function pauseOthers(v) { videos.forEach(function (o) { if (o !== v && !o.paused) o.pause(); }); }
  function urlOf(name) { return new URL('../video/' + name, here).href; }

  $$('[data-film]').forEach(function (box) {
    var v = box.querySelector('video');
    var cover = box.querySelector('[data-film-play]');
    var alt = box.querySelector('[data-film-alt]');
    var label = box.querySelector('[data-film-label]');
    var end = box.querySelector('[data-film-end]');
    var endAlt = box.querySelector('[data-film-end-alt]');
    if (!v || !cover) return;
    videos.push(v);
    var main = box.getAttribute('data-src');
    var other = box.getAttribute('data-alt-src');
    var labelText = label ? label.textContent : '';
    var now = '';

    function hideEnd() { if (end) end.hidden = true; box.classList.remove('is-ended'); }
    function start(name) {
      hideEnd();
      if (name !== now) { now = name; v.src = urlOf(name); }
      box.classList.add('is-playing');
      v.hidden = false;
      v.controls = true;
      v.muted = false;
      pauseOthers(v);
      var p = v.play();
      if (p && p.catch) p.catch(function () { /* the native controls stay available */ });
      try { v.focus({ preventScroll: true }); } catch (_e) { /* old browsers */ }
    }
    function swap() {
      var toFull = now !== other;
      start(toFull ? other : main);
      if (alt) alt.textContent = alt.getAttribute(toFull ? 'data-label-back' : 'data-label-alt');
      if (label) label.textContent = toFull ? 'Elaine C., the full interview · 4:25 · Captions on' : labelText;
    }

    cover.addEventListener('click', function (e) {
      e.preventDefault();
      start(now || main);
    });
    v.addEventListener('play', function () { hideEnd(); pauseOthers(v); });
    v.addEventListener('ended', function () {
      if (!end) return;
      // the full interview needs no card: the next step is right below it
      if (endAlt) endAlt.hidden = now === other || !other;
      end.hidden = false;
      box.classList.add('is-ended');
      var first = end.querySelector('a, button:not([hidden])');
      if (first) { try { first.focus({ preventScroll: true }); } catch (_e) { /* old browsers */ } }
    });
    // a moment of the same video (the stills beside the walkthrough): play from there, with sound; the still of the
    // moment on screen lights up while the video runs
    var group = box.closest('[data-film-group]');
    var seeks = group ? $$('[data-film-seek]', group) : [];
    seeks.forEach(function (b) {
      b.addEventListener('click', function () {
        var t = parseFloat(b.getAttribute('data-film-seek')) || 0;
        start(main);
        if (v.readyState >= 1) v.currentTime = t;
        else v.addEventListener('loadedmetadata', function once() { v.removeEventListener('loadedmetadata', once); v.currentTime = t; });
      });
    });
    if (seeks.length) v.addEventListener('timeupdate', function () {
      var k = -1;
      seeks.forEach(function (b, i) { if (v.currentTime >= parseFloat(b.getAttribute('data-film-seek')) - 0.3) k = i; });
      seeks.forEach(function (b, i) { b.classList.toggle('is-now', i === k); });
    });
    if (alt && other) alt.addEventListener('click', swap);
    if (endAlt && other) endAlt.addEventListener('click', swap);
  });

  /* ── 2 · the photo laid in like a board ── */
  if (reduce || !('IntersectionObserver' in window)) return;
  var lays = $$('[data-v2b-lay]').filter(function (el) { return el.getBoundingClientRect().top > window.innerHeight * 0.9; });
  if (!lays.length) return;
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -18% 0px' });
  lays.forEach(function (el) { el.classList.add('is-armed'); io.observe(el); });
})();
