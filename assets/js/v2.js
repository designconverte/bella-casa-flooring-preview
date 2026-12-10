/* Bella Casa Flooring · home /v2/ (minimal): click-to-play players for the client's own videos.
   Nothing loads before the click (preload="none", no src in the HTML). The click is the user's gesture, so the video plays
   WITH sound and its native controls; it never starts by itself. Starting one player pauses the others. The "full
   interview" button swaps the source of the same player and back. Without JS the cover is a plain link to the file. */
(function () {
  'use strict';

  var script = document.currentScript;
  var here = script && script.src ? script.src : window.location.href;
  var films = Array.prototype.slice.call(document.querySelectorAll('[data-film]'));
  if (!films.length) return;

  var videos = [];
  function pauseOthers(v) { videos.forEach(function (o) { if (o !== v && !o.paused) o.pause(); }); }
  function urlOf(name) { return new URL('../video/' + name, here).href; }

  films.forEach(function (box) {
    var v = box.querySelector('video');
    var cover = box.querySelector('[data-film-play]');
    var alt = box.querySelector('[data-film-alt]');
    var label = box.querySelector('[data-film-label]');
    if (!v || !cover) return;
    videos.push(v);
    var main = box.getAttribute('data-src');
    var other = box.getAttribute('data-alt-src');
    var now = '';

    function start(name) {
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

    cover.addEventListener('click', function (e) {
      e.preventDefault();
      start(now || main);
    });
    v.addEventListener('play', function () { pauseOthers(v); });

    if (alt && other) {
      var labelText = label ? label.textContent : '';
      alt.addEventListener('click', function () {
        var toFull = now !== other;
        start(toFull ? other : main);
        alt.textContent = alt.getAttribute(toFull ? 'data-label-back' : 'data-label-alt');
        if (label) label.textContent = toFull ? 'Elaine C., the full interview · 4:25 · Captions on' : labelText;
      });
    }
  });
})();
