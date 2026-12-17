/* Bella Casa Flooring · page motion and UI (V2 of the home, 2026-12-04).
   Everything is readable in the HTML first; motion starts from that final state (gsap.from with clearProps).
   GSAP, ScrollTrigger, Lenis and the canvas stage are optional: without them the page still works and shows everything.
   V2: the B left the hero (the photo stays sharp) and became the chapter of the services; the visit swaps real media with
   the steps; the edges open three real photos; all the reviews ride one pinned rail; the area map runs a radar. */
(function () {
  'use strict';

  var doc = document.documentElement;
  doc.classList.remove('no-js');
  doc.classList.add('js');

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var gsap = null, hasST = false, lenis = null;
  var refreshST = function () { if (hasST) window.ScrollTrigger.refresh(); };
  var below = function (el) { return !!el && el.getBoundingClientRect().top > window.innerHeight; };
  var script = document.currentScript;
  var here = script && script.src ? script.src : window.location.href;

  var $ = function (sel, rootEl) { return (rootEl || document).querySelector(sel); };
  var $$ = function (sel, rootEl) { return Array.prototype.slice.call((rootEl || document).querySelectorAll(sel)); };
  var isDesktop = function () { return window.innerWidth >= 1024; };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var hdrH = function () { var h = $('[data-hdr]'); return h ? h.offsetHeight : 64; };
  var onLoad = function (fn) { if (document.readyState === 'complete') fn(); else window.addEventListener('load', fn, { once: true }); };

  /* video posters below the fold (data-poster) arrive when the video gets near the screen: on a slow phone they were
     sharing the line with the hero photo and the CSS. Without IntersectionObserver they are set right away */
  (function () {
    var vs = $$('video[data-poster]');
    if (!vs.length) return;
    var set = function (v) { v.setAttribute('poster', v.getAttribute('data-poster')); v.removeAttribute('data-poster'); };
    if (!('IntersectionObserver' in window)) { vs.forEach(set); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); set(e.target); } });
    }, { rootMargin: '1000px 0px' });
    vs.forEach(function (v) { io.observe(v); });
  })();

  /* long trips are driven here: the native smooth scroll stops halfway when sections change height on the way.
     `y` may be a function, read on every frame; the first wheel or touch gives the page back to the visitor */
  var tripId = 0;
  function scrollToY(y) {
    var goal = function () { return Math.max(0, typeof y === 'function' ? y() : y); };
    // Lenis reads the goal once: the sections on the way are drawn only near the screen (content-visibility), so
    // their real height can move the target during the trip; a short second leg lands it under the header
    if (lenis) {
      lenis.scrollTo(goal(), { duration: 1, onComplete: function () {
        var g = goal();
        if (Math.abs(g - window.scrollY) > 2) lenis.scrollTo(g, { duration: 0.35 });
      } });
      return;
    }
    var id = ++tripId, from = window.scrollY, t0 = 0;
    if (reduce) { window.scrollTo({ top: goal(), behavior: 'instant' }); return; }
    var ms = clamp(Math.abs(goal() - from) * 0.35, 350, 1000);
    var stop = function () { tripId++; };
    window.addEventListener('wheel', stop, { passive: true, once: true });
    window.addEventListener('touchstart', stop, { passive: true, once: true });
    requestAnimationFrame(function step(now) {
      if (id !== tripId) return;
      if (!t0) t0 = now;
      var t = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - t, 3);
      window.scrollTo({ top: from + (goal() - from) * e, behavior: 'instant' });
      if (t < 1) requestAnimationFrame(step);
    });
  }
  var scrollers = [];
  var onScroll = function (fn) { scrollers.push(fn); window.addEventListener('scroll', fn, { passive: true }); };

  /* ── header: a hairline once the page moves ── */
  var hdr = $('[data-hdr]');
  onScroll(function () { if (hdr) hdr.classList.toggle('is-solid', window.scrollY > 8); });

  /* ═════ names of the jobs (form ticket) and captions of the B (services chapter) ═════ */
  var NAMES = { 'all-inclusive-lvp-installation': 'All-inclusive LVP', 'hardwood-floor-installation': 'Hardwood install', 'dustless-hardwood-refinishing': 'Hardwood refinishing', 'custom-stairs-and-trim': 'Stairs & trim', 'flooring-store-showroom': 'Showroom visit' };
  var JOBS = { 'all-inclusive-lvp-installation': 'lvp', 'hardwood-floor-installation': 'hardwood', 'dustless-hardwood-refinishing': 'refinish', 'custom-stairs-and-trim': 'stairs' };
  var CAPS = {
    lvp: 'LVP · illustrative photo of the planks · new trim along the edge',
    hardwood: 'Hardwood · boards from a Bella Casa job',
    refinish: 'Refinishing · real floors: sanded, then the stain coat',
    stairs: 'Stairs & trim · tread by tread, from the bottom up'
  };
  var run = null, stage = $('[data-run]');
  var capIdle = $('[data-cap-idle]'), capJob = $('[data-cap-job]');
  function setCap(job) {
    if (!capIdle || !capJob) return;
    capIdle.hidden = !!job;
    capJob.hidden = !job;
    capJob.textContent = job ? CAPS[job] : '';
  }

  /* ═════ forms ═════ */
  var heroForm = $('#quote-hero');
  var finalForm = $('#quote-final');
  var forms = $$('form[data-cs-form]');
  function svcOf(form) { var el = form.querySelector('[name="service"]'); if (!el) return ''; if (el.tagName === 'SELECT') return el.value; var c = form.querySelector('[name="service"]:checked'); return c ? c.value : ''; }
  function one(form, name) { var el = form.querySelector('[name="' + name + '"]:checked'); return el ? el.value : ''; }
  function tileImg(service) { var t = heroForm && heroForm.querySelector('input[value="' + service + '"]'); var img = t && t.closest('.tile') ? $('img', t.closest('.tile')) : null; return img ? (img.currentSrc || img.src) : ''; }
  // showroom page: the swatch of what the visitor wants to see (the hero's tile of that answer)
  function seeImg(form) { var v = one(form, 'sr_see'), t = v && heroForm && heroForm.querySelector('input[name="sr_see"][value="' + v + '"]'); var img = t && t.closest('.tile') ? $('img', t.closest('.tile')) : null; return img ? (img.currentSrc || img.src) : ''; }

  forms.forEach(function (form) {
    var stepEls = $$('[data-cs-step]', form);
    var nowEl = $('[data-step-now]', form);
    var ticket = $('[data-ticket]', form), tText = $('[data-ticket-text]', form), tSw = $('[data-ticket-sw]', form), tPrice = $('[data-ticket-price]', form);
    var shop = function () { return form.getAttribute('data-intent') === 'showroom'; };

    /* what the visitor sees decides what is sent: the lead form builds the question/answer summary from the visible,
       enabled questions ([data-cs-question]); here we only show, hide and disable them */
    function compose() {
      // showroom page: questions that only belong to the showroom path ([data-for-intent]) and the ones that only belong
      // to the in-home estimate ([data-not-shop]); hidden = disabled = not sent
      $$('[data-for-intent], [data-not-shop]', form).forEach(function (g) {
        var on = g.hasAttribute('data-for-intent') ? shop() : !shop();
        if (g.hidden === on) g.hidden = !on;
        $$('input, select, textarea', g).forEach(function (i) { i.disabled = !on; });
      });
      // the showroom path is an answer too ("Visit the showroom first"), only while it is on
      var shopQ = $('[data-shop-question]', form);
      if (shopQ) shopQ.hidden = !shop();
      if (ticket) {
        var svc = svcOf(form);
        // the ZIP is typed right under the ticket (step 3): the ticket keeps only what was picked before
        var bits = (shop() ? ['Showroom visit', one(form, 'sr_see'), one(form, 'sr_time')] : [NAMES[svc] || '', one(form, 'when')]).filter(Boolean);
        tText.textContent = bits.join(' · ');
        ticket.hidden = bits.length === 0;
        if (tPrice) tPrice.hidden = shop();
        if (tSw) {
          var src = shop() ? seeImg(form) : tileImg(svc);
          tSw.style.backgroundImage = src ? 'url("' + src + '")' : '';
        }
      }
      $$('[data-q-home], [data-go-home]', form).forEach(function (el) { el.hidden = shop(); });
      $$('[data-q-shop], [data-go-shop]', form).forEach(function (el) { el.hidden = !shop(); });
    }
    form.addEventListener('submit', function () {
      compose();
      try { sessionStorage.setItem('bc_intent', shop() ? 'showroom' : 'home'); } catch (_e) { /* private mode */ }
    }, true);
    form.addEventListener('change', function (e) {
      if (e.target && e.target.name === 'service' && e.target.value !== 'flooring-store-showroom') form.removeAttribute('data-intent');
      compose();
    });
    form.addEventListener('input', compose);

    /* step 2 is one optional question: one tap moves on by itself (the Continue button stays for keyboard users and
       for skipping). Only a tap on the step that is on screen; a pick made from another section never jumps steps */
    $$('[data-auto-next]', form).forEach(function (group) {
      group.addEventListener('change', function (e) {
        if (!e.isTrusted || !e.target || e.target.type !== 'radio') return;
        var step = group.closest('[data-cs-step]');
        var next = step && $('[data-cs-next]', step);
        if (!next) return;
        setTimeout(function () { if (!step.hidden && !group.hidden) next.click(); }, reduce ? 0 : 320);
      });
    });

    /* an optional field left blank leaves the payload: the lead form validates only the named fields, and the server
       accepts a lead without an email (email_required => false). The name comes back right after the send */
    var optional = $$('[data-optional]', form);
    if (optional.length) {
      var dropBlank = function () {
        optional.forEach(function (el) {
          if (el.value.trim() || !el.name) return;
          var n = el.name;
          el.removeAttribute('name');
          setTimeout(function () { el.setAttribute('name', n); }, 0);
        });
      };
      form.addEventListener('submit', dropBlank, true);
      form.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[type="submit"]')) dropBlank(); }, true);
    }

    /* the configurator: in a form with data-cs-start-ignore (the home hero re-lays the room; the showroom hero walks to
       the racks), picking an option is not the start of a quote (the lead form ignores it for form_start). Each option
       tried is counted once per page as cta_click { cta_id: floor_<job> | see_<what>, location: configurator }, so we
       know what people look at even when they don't send. Only the visitor's own taps (a CTA from another section
       already sends its own click) */
    var ignored = (form.getAttribute('data-cs-start-ignore') || '').split(/[\s,]+/).filter(Boolean);
    if (ignored.length) {
      var tried = {};
      form.addEventListener('change', function (e) {
        var t = e.target;
        if (!e.isTrusted || !t || ignored.indexOf(t.name) === -1 || !t.value) return;
        var id = t.name === 'service' ? (JOBS[t.value] ? 'floor_' + JOBS[t.value] : '') : 'see_' + t.value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
        if (!id || tried[id]) return;
        tried[id] = true;
        if (window.csTrack && typeof window.csTrack.event === 'function') {
          try { window.csTrack.event('cta_click', { cta_id: id, location: 'configurator' }); } catch (_err) { /* tracking never breaks the form */ }
        }
      });
    }
    var edit = $('[data-edit-request]', form);
    if (edit) edit.addEventListener('click', function () {
      var hop = function () { var b = stepEls.filter(function (x) { return !x.hidden; })[0]; b = b && $('[data-cs-back]', b); if (b) { b.click(); setTimeout(hop, 40); } };
      hop();
    });
    var sync = function () {
      var vis = stepEls.filter(function (s) { return !s.hidden; })[0];
      if (!vis) return;
      var k = vis.getAttribute('data-cs-step');
      if (nowEl && /^\d$/.test(k)) nowEl.textContent = k;
      form.setAttribute('data-step-at', k);
      compose();
      // the showroom path has no timeline question: straight to the contact step (the showroom page asks its own step 2)
      if (k === '2' && shop() && !$('[data-cs-step="2"] [data-for-intent]', form)) setTimeout(function () { var n = $('[data-cs-step="2"] [data-cs-next]', form); if (n && !$('[data-cs-step="2"]', form).hidden) n.click(); }, 30);
    };
    if (typeof MutationObserver !== 'undefined') {
      var mo = new MutationObserver(sync);
      stepEls.forEach(function (s) { mo.observe(s, { attributes: true, attributeFilter: ['hidden'] }); });
    }
    form.__bcSync = compose;
    sync();
  });

  /* the showroom path: the hidden "showroom" choice, then the contact step (the ZIP is asked there) */
  function startShop(form, fromOutside) {
    if (!form) return;
    var r = form.querySelector('input[name="service"][value="flooring-store-showroom"]');
    if (!r) return;
    r.checked = true;
    form.setAttribute('data-intent', 'showroom');
    $$('.tile input[name="service"]', form).forEach(function (i) { if (i !== r) i.checked = false; });
    if (form.__bcSync) form.__bcSync();
    var next = $('[data-cs-step="1"] [data-cs-next]', form);
    // the showroom page asks what to see first: the visitor stays on step 1 there (the pick, then Continue)
    if (form.hasAttribute('data-shop-first')) {
      var f = form.querySelector('input[name="sr_see"]:checked') ? next : form.querySelector('input[name="sr_see"]');
      if (f) f.focus({ preventScroll: !!fromOutside });
      return;
    }
    // the visitor's own tap on "Start there" moves on; a CTA from another section only lands on the form, ready
    if (!next) return;
    if (!fromOutside) next.click();
    else next.focus({ preventScroll: true });
  }
  $$('[data-shop-path]').forEach(function (b) { b.addEventListener('click', function () { startShop(b.closest('form'), false); }); });
  /* showroom page: the form opens on the showroom path; the free in-home estimate is one tap away (the service tiles) */
  function startHome(form) {
    if (!form || form.getAttribute('data-intent') !== 'showroom') return;
    var r = form.querySelector('input[name="service"][value="flooring-store-showroom"]');
    if (r) r.checked = false;
    form.removeAttribute('data-intent');
    if (form.__bcSync) form.__bcSync();
    var first = form.querySelector('.tile input[name="service"]:not([tabindex="-1"])');
    if (first) first.focus({ preventScroll: true });
  }
  $$('[data-home-path]').forEach(function (b) { b.addEventListener('click', function () { startHome(b.closest('form')); }); });

  if (heroForm) {
    heroForm.addEventListener('change', function () { syncFinal(); });
    heroForm.addEventListener('input', function (e) { if (e.target && e.target.name === 'zip') syncFinal(); });
  }

  /* the final sentence starts from what the visitor chose up top (until they touch it; no fake form_start) */
  var finalTouched = false;
  if (finalForm) {
    finalForm.addEventListener('input', function (e) { if (e.isTrusted) finalTouched = true; });
    finalForm.addEventListener('change', function (e) { if (e.isTrusted) finalTouched = true; });
  }
  function syncFinal() {
    if (!finalForm || !heroForm || finalTouched) return;
    var s = svcOf(heroForm), z = heroForm.querySelector('[name="zip"]');
    var fs = finalForm.querySelector('[name="service"]'), fz = finalForm.querySelector('[name="zip"]');
    // the showroom page's final sentence keeps its own (hidden) showroom choice; it takes what to see instead
    if (s && fs && fs.tagName === 'SELECT' && JOBS[s] && fs.value !== s) fs.value = s;
    var see = one(heroForm, 'sr_see'), fsee = finalForm.querySelector('select[name="sr_see"]');
    if (see && fsee) fsee.value = see;
    if (z && fz && /^\d{5}$/.test(z.value)) fz.value = z.value;
    if (finalForm.__bcSync) finalForm.__bcSync();
  }

  /* any CTA → the hero form; a service picked elsewhere arrives already answered (and lays the B) */
  function goEstimate(o) {
    o = o || {};
    // About: no form up top, the final sentence is the form of the page; 404 and thank-you: the home's form (the root is
    // read from this file's own address, so the preview's subfolder is kept)
    if (!heroForm && finalForm) { goFinal(o); return; }
    if (!heroForm) { window.location.href = new URL('../../#estimate', here).href; return; }
    var of = heroForm.querySelector('[data-origin-field]');
    if (of) of.value = o.origin || 'hero';
    var onStep1 = !$('[data-cs-step="1"]', heroForm).hidden;
    var wait = reduce ? 0 : Math.min(1100, 300 + window.scrollY / 5);
    scrollToY(function () { return isDesktop() ? 0 : Math.max(0, heroForm.getBoundingClientRect().top + window.scrollY - hdrH() - 10); });
    setTimeout(function () {
      // the ZIP checked on the map waits in step 3, copied in silence (a value set by the page is not a form start)
      if (o.zip) { var z = heroForm.querySelector('[name="zip"]'); if (z && !z.value) { z.value = o.zip; if (heroForm.__bcSync) heroForm.__bcSync(); } }
      if (o.shop && onStep1) { if (o.answer) answer(o.answer); startShop(heroForm, true); return; }
      // the showroom page opens on the showroom path: any "free estimate" CTA turns it to the in-home estimate
      if (!o.shop && onStep1 && heroForm.hasAttribute('data-shop-first')) startHome(heroForm);
      if (o.service && onStep1) {
        var r = heroForm.querySelector('input[name="service"][value="' + o.service + '"]');
        if (r) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); flashTile(r); var go = $('[data-cs-step="1"] [data-cs-next]', heroForm); if (go) go.focus({ preventScroll: true }); }
      } else if (onStep1) { var f0 = heroForm.querySelector('[name="service"]:checked') ? $('[data-cs-step="1"] [data-cs-next]', heroForm) : heroForm.querySelector('[name="service"]'); if (f0) f0.focus({ preventScroll: true }); }
      if (o.answer) answer(o.answer);
    }, wait);
  }
  // the final sentence as the page's only form: down to it, the service (if any) already in the sentence (set in silence:
  // no form start the visitor didn't make), focus on the job if it is still empty, else on Continue
  function goFinal(o) {
    var box = $('[data-final-form]') || finalForm;
    var of = finalForm.querySelector('[data-origin-field]');
    if (of) of.value = o.origin || 'final';
    scrollToY(function () { return box.getBoundingClientRect().top + window.scrollY - hdrH() - 16; });
    setTimeout(function () {
      if (!$('[data-cs-step="1"]', finalForm) || $('[data-cs-step="1"]', finalForm).hidden) return;
      var sel = finalForm.querySelector('select[name="service"]');
      if (o.service && sel && sel.value !== o.service) { sel.value = o.service; if (finalForm.__bcSync) finalForm.__bcSync(); }
      var first = sel && !sel.value ? sel : $('[data-cs-step="1"] [data-cs-next]', finalForm);
      if (first) first.focus({ preventScroll: true });
    }, reduce ? 0 : Math.min(1100, 300 + Math.abs(box.getBoundingClientRect().top) / 5));
  }
  // a quick question answered from another section ("name=value", e.g. what to see on the showroom page): checked in
  // both forms, so the form opens with it already picked (still changeable). The hero gets the change event (its stage
  // follows it); the final form is set in silence, so it never counts a form start the visitor didn't make
  function answer(a) {
    var k = a.indexOf('='), name = a.slice(0, k), val = a.slice(k + 1);
    [heroForm, finalForm].forEach(function (f) {
      if (!f) return;
      var loud = f === heroForm;
      var i = $$('input[name="' + name + '"]', f).filter(function (x) { return x.value === val; })[0];
      if (i) { i.checked = true; if (loud) i.dispatchEvent(new Event('change', { bubbles: true })); }
      var sel = f.querySelector('select[name="' + name + '"]');
      if (sel && sel.value !== val) { sel.value = val; if (loud) sel.dispatchEvent(new Event('change', { bubbles: true })); }
      if (!loud && f.__bcSync) f.__bcSync();
    });
  }
  // the option chosen elsewhere lands checked in step 1, with a short pulse so the eye finds it
  function flashTile(r) {
    var f = r.closest('.tile') && $('.tile__face', r.closest('.tile'));
    if (!f || reduce || !f.animate) return;
    f.animate([{ boxShadow: '0 0 0 2px #F4A71D' }, { boxShadow: '0 0 0 8px rgba(244,167,29,0)' }, { boxShadow: '0 0 0 2px #F4A71D' }], { duration: 900, easing: 'ease-out' });
  }
  $$('[data-service], [data-go-estimate]').forEach(function (a) {
    if (a.closest('form')) return;
    a.addEventListener('click', function (e) {
      if (a.hasAttribute('data-menu-link')) return;
      e.preventDefault();
      goEstimate({ service: a.getAttribute('data-service') || '', origin: a.getAttribute('data-origin') || '', answer: a.getAttribute('data-answer') || '' });
    });
  });
  $$('[data-shop-book]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (doc.getAttribute('data-showroom') === 'walk-in' && b.closest('.final')) { window.open($('a[data-cta="showroom-directions"]').href, '_blank', 'noopener'); return; }
      goEstimate({ shop: true, origin: 'showroom', answer: b.getAttribute('data-answer') || '' });
    });
  });

  /* ═════ 3 · before & after: the line sweeps each real job with the scroll; a mouse drag takes over (touch: scroll only) ═════ */
  (function () {
    var sec = $('.work'), pin = $('[data-ba-pin]'), ba = $('[data-ba]');
    if (!sec || !pin || !ba) return;
    var jobs = $$('[data-ba-job]', ba), N = jobs.length;
    var segs = $$('[data-ba-seg]', sec), list = $$('[data-ba-go]', sec), iEl = $('[data-ba-i]', sec), nameEl = $('[data-ba-name]', sec), range = $('[data-ba-range]', ba);
    var cur = -1, manual = null, manualAt = 0, raf = 0;
    function show(k, p) {
      if (k !== cur) {
        cur = k;
        jobs.forEach(function (j, i) { j.classList.toggle('is-on', i === k); });
        list.forEach(function (b, i) { b.setAttribute('aria-current', i === k ? 'true' : 'false'); });
        if (iEl) iEl.textContent = '0' + (k + 1);
        if (nameEl) nameEl.textContent = jobs[k].getAttribute('data-name');
        // the next job loads before it is needed
        var nx = jobs[k + 1];
        if (nx) $$('img', nx).forEach(function (im) { im.loading = 'eager'; });
      }
      ba.style.setProperty('--p', p.toFixed(4));
      if (range) range.value = String(Math.round(p * 100));
      segs.forEach(function (s, i) { s.style.setProperty('--f', i < k ? 1 : i === k ? p.toFixed(3) : 0); });
    }
    var on = !reduce && 'IntersectionObserver' in window;
    if (!on) { sec.classList.remove('is-pin'); return; }
    sec.classList.add('is-pin');
    sec.style.setProperty('--n', String(N));
    function upd() {
      raf = 0;
      var r = pin.getBoundingClientRect(), T = pin.offsetHeight - window.innerHeight;
      var t = T > 0 ? clamp(-r.top / T, 0, 0.99999) : 0;
      var k = Math.min(N - 1, Math.floor(t * N)), u = t * N - k;
      var p = clamp((u - 0.14) / 0.7, 0, 1);
      p = p * p * (3 - 2 * p);
      if (manual !== null && Math.abs(window.scrollY - manualAt) < 40 && k === cur) p = manual;
      else manual = null;
      show(k, p);
    }
    var kick = function () { if (!raf) raf = requestAnimationFrame(upd); };
    onScroll(kick);
    window.addEventListener('resize', kick);
    // drag on the photo (pointer) and the range (keyboard)
    var dragging = false;
    function fromX(x) { var r = ba.getBoundingClientRect(); return clamp((x - r.left) / r.width, 0, 1); }
    ba.addEventListener('pointerdown', function (e) {
      // only a mouse drags: on touch the thumb is scrolling the page, never comparing (user 2026-12-04)
      if (e.pointerType !== 'mouse' || e.target.closest('[data-ba-zoom]')) return;
      dragging = true; manual = fromX(e.clientX); manualAt = window.scrollY; show(cur, manual);
      if (e.pointerType === 'mouse') ba.setPointerCapture(e.pointerId);
    });
    ba.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      manual = fromX(e.clientX); manualAt = window.scrollY; show(cur, manual);
    });
    var end = function () { dragging = false; };
    ba.addEventListener('pointerup', end); ba.addEventListener('pointercancel', end);
    if (range) range.addEventListener('input', function () { manual = +range.value / 100; manualAt = window.scrollY; show(cur, manual); });
    list.forEach(function (b, i) {
      b.addEventListener('click', function () {
        var T = pin.offsetHeight - window.innerHeight;
        scrollToY(pin.getBoundingClientRect().top + window.scrollY + T * (i + 0.62) / N);
      });
    });
    var zoom = $('[data-ba-zoom]', ba);
    if (zoom) zoom.addEventListener('click', function () {
      var items = [];
      jobs.forEach(function (j) { $$('img', j).forEach(function (im, k) { items.push({ src: bigOf(im), alt: im.alt, cap: j.getAttribute('data-name') + ' — ' + (k ? 'after' : 'before') }); }); });
      lightbox(items, cur * 2 + 1, zoom);
    });
    onLoad(kick);
    kick();
  })();

  /* ═════ rails: the scroll moves a row of cards sideways while the section is pinned; reduced motion: native swipe ═════ */
  function rail(opts) {
    var sec = opts.sec, track = opts.track, cards = track ? $$(opts.cards, track) : [], N = cards.length;
    if (!sec || !track || !N) return null;
    var on = false, raf = 0, dist = 0, idx = -1, view = track.parentNode;
    function index(k) { if (k !== idx) { idx = k; if (opts.count) opts.count.textContent = String(k + 1); if (opts.onIndex) opts.onIndex(k); } }
    function paint(t) {
      if (opts.fill) opts.fill.style.setProperty('--p', (1 / N + (1 - 1 / N) * t).toFixed(4));
      index(Math.min(N - 1, Math.round(t * (N - 1))));
    }
    function measure() {
      track.style.transform = '';
      // travel until the last card ends where the first one starts (the left edge of the wrap)
      var first = cards[0].getBoundingClientRect(), last = cards[N - 1].getBoundingClientRect();
      dist = Math.max(0, Math.round(last.right - (window.innerWidth - first.left)));
      sec.style.setProperty('--dist', dist + 'px');
    }
    function update() {
      raf = 0;
      if (!on) return;
      var r = sec.getBoundingClientRect(), T = sec.offsetHeight - window.innerHeight;
      var t = T > 0 ? clamp(-r.top / T, 0, 1) : 0;
      // detents: each card rests aligned to the gutter for a moment before the next one slides in
      var u = t * (N - 1), k = Math.min(N - 2, Math.floor(u)), f = clamp((u - k - 0.18) / 0.64, 0, 1);
      if (N > 1) t = (k + f * f * (3 - 2 * f)) / (N - 1);
      track.style.transform = 'translate3d(' + (-t * dist).toFixed(1) + 'px,0,0)';
      paint(t);
    }
    var kick = function () { if (!raf) raf = requestAnimationFrame(update); };
    function set() {
      var want = !reduce && window.matchMedia(opts.mq).matches;
      if (want !== on) {
        on = want;
        sec.classList.toggle('is-pin', on);
        if (!on) { track.style.transform = ''; sec.style.removeProperty('--dist'); }
        refreshST();
      }
      if (on) { measure(); kick(); }
    }
    onScroll(kick);
    track.addEventListener('focusin', function (e) {
      if (!on) return;
      var k = cards.indexOf(e.target.closest(opts.cards));
      if (k < 0) return;
      var T = sec.offsetHeight - window.innerHeight;
      window.scrollTo({ top: sec.getBoundingClientRect().top + window.scrollY + (N > 1 ? T * k / (N - 1) : 0), behavior: 'auto' });
    });
    view.addEventListener('scroll', function () { if (!on) paint(view.scrollWidth > view.clientWidth ? view.scrollLeft / (view.scrollWidth - view.clientWidth) : 0); }, { passive: true });
    var lastW = window.innerWidth;
    window.addEventListener('resize', function () { if (window.innerWidth !== lastW) { lastW = window.innerWidth; set(); } });
    onLoad(set);
    set();
    paint(0);
    return { isOn: function () { return on; } };
  }

  /* ═════ 6 · services = the chapter of the B: the job in focus is laid in the 11 lines of the logo ═════ */
  (function () {
    var sec = $('[data-svc-rail]'), boards = $$('.board');
    if (!sec || !stage || !boards.length) return;
    var active = -1, pending = 0, started = false;
    var JOB_OF = boards.map(function (b) { return b.getAttribute('data-job'); });
    function mount() {
      if (!run && window.BCRun) run = window.BCRun.mount(stage);
      return run;
    }
    function setActive(k, now) {
      if (k === active || k < 0) return;
      active = k;
      boards.forEach(function (b, i) { b.classList.toggle('is-on', i === k); });
      clearTimeout(pending);
      var go = function () { if (!mount()) return; setCap(JOB_OF[k]); run.lay(JOB_OF[k], { instant: reduce }); };
      if (now) go(); else pending = setTimeout(go, 140);
    }
    // first time on screen: the brand lines lay in, then the most requested job (or the one already pointed at)
    function start() {
      if (started) return;
      started = true;
      if (!mount()) return;
      if (reduce) { setActive(Math.max(0, active), true); return; }
      run.idle(true);
      var want = active;
      active = -1;
      pending = setTimeout(function () { setActive(want < 0 ? 0 : want, true); }, 1600);
    }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); start(); } }, { threshold: 0.35 });
      io.observe(stage);
      var pio = new IntersectionObserver(function (es) { if (es[0].isIntersecting && window.BCRun) { pio.disconnect(); window.BCRun.preload(); } }, { rootMargin: '600px 0px' });
      pio.observe(sec.closest('section') || stage);  // the rail box is display: contents on desktop
    } else start();
    // desktop: the card under the pointer or the focus lays the B
    boards.forEach(function (b, i) {
      b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && isDesktop()) { if (started) setActive(i); else active = i; } });
      b.addEventListener('focusin', function () { if (started) setActive(i); else active = i; });
      b.addEventListener('click', function (e) { if (!e.target.closest('a, button') && started) setActive(i, true); });
    });
    if (finePointer && !reduce) {
      stage.addEventListener('pointermove', function (e) {
        var r = stage.getBoundingClientRect();
        stage.style.setProperty('--lx', (e.clientX - r.left) + 'px');
        stage.style.setProperty('--ly', (e.clientY - r.top) + 'px');
        stage.classList.add('is-lit');
      });
      stage.addEventListener('pointerleave', function () { stage.classList.remove('is-lit'); });
    }
    // phones: the card of the rail in view lays the B
    rail({ sec: sec, track: $('[data-boards]'), cards: '.board', fill: $('.svcs__bar > i > b'), count: $('[data-svc-i]'), mq: '(max-width: 1023px)',
      onIndex: function (k) { if (!isDesktop()) { if (started) setActive(k); else active = k; } } });
  })();

  /* ═════ 9 · reviews: every voice on one rail (8 cards: pinned on every screen) ═════ */
  rail({ sec: $('[data-rq-rail]'), track: $('[data-rq-track]'), cards: '.rq', fill: $('.rq__bar > i > b'), count: $('[data-rq-i]'), mq: '(min-width: 0px)' });

  /* ═════ one physical gesture per section, armed only when the section is still below the fold ═════ */
  function arm(sec, items, opts) {
    if (!sec || reduce || !('IntersectionObserver' in window) || !below(sec)) return;
    sec.classList.add('is-armed');
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: (opts && opts.margin) || '0px 0px -18% 0px' });
    (items.length ? items : [sec]).forEach(function (el, i) { if (opts && opts.stagger) el.style.transitionDelay = (i * opts.stagger) + 'ms'; io.observe(el); });
  }
  // the edges: the three real photos come up one after the other, each with its "Yes"
  arm($('[data-trip]'), $$('[data-trip] .trip__p'), { stagger: isDesktop() ? 160 : 0, margin: '0px 0px -12% 0px' });
  arm($('.shop'), [], { margin: '0px 0px -30% 0px' });
  arm($('.com'), $$('.com__list li'), {});
  // hardwood page: the two board ends assemble (solid: the rings run through; engineered: the plies, then the top layer)
  arm($('[data-hwtype]'), $$('[data-hwtype] .hwboard'), { stagger: isDesktop() ? 220 : 0, margin: '0px 0px -22% 0px' });
  // refinishing page, the dust chapter: the tape line runs along the top, then the plastic drops from it
  arm($('.rfdust__grid'), $$('[data-sheet]'), { margin: '0px 0px -25% 0px' });
  // hardwood page, the showroom: the small store photos slide out like samples pulled from a rack
  arm($('[data-rack]'), $$('[data-rack] .shop__s'), { stagger: 150, margin: '0px 0px -10% 0px' });
  // about page: the three boards of how it started are laid one after the other, each one pushed against the last
  arm($('[data-abrun]'), $$('[data-abrun] .abo__b'), { stagger: isDesktop() ? 240 : 0, margin: '0px 0px -16% 0px' });
  // about page, who comes to your house: each item of the visit gets its tick, one after the other
  arm($('[data-abtick]'), $$('[data-abtick] li'), { stagger: 220, margin: '0px 0px -20% 0px' });
  // about page, commercial jobs: the photos of the four posts come up one after the other
  arm($('[data-abcom]'), $$('[data-abcom] li'), { stagger: isDesktop() ? 140 : 0, margin: '0px 0px -12% 0px' });
  // about page, the showroom: the lines of the door plate run in
  arm($('.abs'), [], { margin: '0px 0px -30% 0px' });
  // 404: the rows of boards go down from the bottom up; the missing board stays missing
  if (!reduce && $('.nf__floor')) $('.nf__floor').classList.add('is-laying');

  /* ═════ 4 · the visit: the large real media follows the steps (the visit, then install day) ═════ */
  (function () {
    var box = $('[data-visit]'), media = $('[data-vmedia]'), steps = $$('[data-vstep]');
    if (!box || !media || !steps.length) return;
    // one or more loops in the frame (a step may bring back the same one): only the loop of the frame on screen plays,
    // the pause button speaks for it, and a pause by the visitor holds for every loop
    var items = $$('[data-vmedia-item]', media), vids = $$('video', media), btn = $('.vmedia__pause', media), userPaused = false, inView = false;
    var slow = navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || ''));
    function cur() { for (var i = 0; i < vids.length; i++) if (vids[i].closest('.vmedia__item').classList.contains('is-on')) return vids[i]; return null; }
    function setBtn() { var v = cur(); if (!btn) return; btn.hidden = !v; if (!v) return; btn.classList.toggle('is-paused', v.paused); btn.setAttribute('aria-label', v.paused ? 'Play the video' : 'Pause the video'); }
    function play(v) { if (!v.getAttribute('src')) v.src = new URL('../video/' + v.getAttribute('data-src'), here).href; var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
    function playIf() {
      var on = cur();
      vids.forEach(function (v) { if (v !== on && !v.paused) v.pause(); });
      if (on) { if (inView && !userPaused && !reduce && !slow) play(on); else if (!on.paused) on.pause(); }
      setBtn();
    }
    function show(k) {
      var want = steps[k - 1].getAttribute('data-media');
      items.forEach(function (it) { it.classList.toggle('is-on', it.getAttribute('data-vmedia-item') === want); });
      steps.forEach(function (s, i) { s.classList.toggle('is-on', i < k); s.classList.toggle('is-now', i === k - 1); });
      playIf();
    }
    vids.forEach(function (v) { v.addEventListener('play', setBtn); v.addEventListener('pause', setBtn); });
    if (btn) btn.addEventListener('click', function () { var v = cur(); if (!v) return; if (v.paused) { userPaused = false; play(v); } else { userPaused = true; v.pause(); } });
    if (!('IntersectionObserver' in window)) { show(1); return; }
    box.closest('.visit').classList.add('is-live');
    new IntersectionObserver(function (es) { es.forEach(function (e) { inView = e.isIntersecting; }); playIf(); }, { threshold: 0.3 }).observe(media);
    // the reading line: the middle of the screen when the frame sits beside the steps (desktop, and a page that puts them
    // in two columns earlier), lower when the frame is pinned on top of them. Read again once the page's own CSS has
    // loaded (a variant's stylesheet may arrive after this script) and when the screen turns or resizes
    var sio = null, margin = '';
    function arm() {
      var twoCol = (getComputedStyle(box).gridTemplateColumns || '').trim().split(/\s+/).length > 1;
      var m = isDesktop() || twoCol ? '-45% 0px -45% 0px' : '-58% 0px -30% 0px';
      if (m === margin) return;
      margin = m;
      if (sio) sio.disconnect();
      sio = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) show(+e.target.getAttribute('data-vstep')); });
      }, { rootMargin: m });
      steps.forEach(function (s) { sio.observe(s); });
    }
    arm();
    onLoad(arm);
    // the frame's column changes width when the layout does (late CSS, a turned tablet): that is the moment to re-read
    var stage = $('.visit__stage', box);
    if (stage && 'ResizeObserver' in window) new ResizeObserver(function () { arm(); }).observe(stage);
    else window.addEventListener('resize', arm);
    show(1);
  })();

  /* ═════ LVP page · the package taken apart: the cross-section at the wall follows the pieces (the floor, rip-out and
     haul-away, the planks clicked in one by one, new shoe and trim). Armed only below the fold; the finished drawing is
     the default (no JS, reduced motion, landing in the middle of it) ═════ */
  (function () {
    var fig = $('[data-kit]'), pieces = $$('[data-kit-i]'), sec = fig && fig.closest('.kit');
    if (!fig || !pieces.length || reduce || !('IntersectionObserver' in window) || !below(sec)) return;
    function at(k) {
      fig.setAttribute('data-at', String(k));
      pieces.forEach(function (p, i) { p.classList.toggle('is-on', i < k); p.classList.toggle('is-now', i === k - 1); });
    }
    sec.classList.add('is-live');
    fig.classList.add('is-live');
    at(0);
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) at(+e.target.getAttribute('data-kit-i')); });
    }, { rootMargin: isDesktop() ? '-45% 0px -45% 0px' : '-58% 0px -30% 0px' });
    pieces.forEach(function (p) { io.observe(p); });
  })();

  /* ═════ hardwood page · carpet out, hardwood in: ONE real job in four photos, each change made the way the work goes
     (canvas 2D, only while a change runs; at rest the photo itself is on screen):
       → 2  the boards go in where the carpet was, from the near side, the ends staggered like the lacing in photo 2
       → 3  the same floor from the other end, row by row
       → 4  the finish, in passes along the boards, there and back
     Going back = a plain crossfade. Reduced motion / no canvas: a plain swap. No JS: the four photos in a grid.
     Refinishing page: the same engine, three photos of one floor, the changes named in data-hwjob-kinds ("pass,coat"):
       → 2  the sander in passes along the boards, there and back
       → 3  the finish laid from the far wall back to the door, band by band, like the crew walking out of the room
     Stairs page: four photos of one house ("steps,rows,steps"): the steps rise into place from the bottom one up, the
     floor around them row by row, then the other steps of the house ═════ */
  (function () {
    var frame = $('[data-hwjob]'), steps = $$('[data-hwjob-i]'), sec = frame && frame.closest('.hwjob');
    if (!frame || !steps.length || !('IntersectionObserver' in window)) return;
    var phs = $$('[data-hwjob-ph]', frame), imgs = phs.map(function (f) { return $('img', f); });
    var cv = $('canvas', frame), ctx = cv && cv.getContext ? cv.getContext('2d') : null;
    var nEl = $('[data-hwjob-n]', frame), nameEl = $('[data-hwjob-name]', frame), bars = $$('.hwjob__bar i', frame);
    var cur = 1, anim = null, kinds = (frame.getAttribute('data-hwjob-kinds') || 'lace,rows,pass').split(',');
    sec.classList.add('is-live');
    imgs.forEach(function (im) { if (im) im.loading = 'eager'; });
    function rnd(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
    function cover(im, w, h) {
      var iw = im.naturalWidth, ih = im.naturalHeight, s = Math.max(w / iw, h / ih), dw = iw * s, dh = ih * s;
      ctx.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
    }
    function shape(kind, p, w, h) {
      var i, n;
      ctx.beginPath();
      if (kind === 'lace') { // boards from the near side up, staggered ends
        n = w < 600 ? 16 : 30;
        for (i = 0; i < n; i++) {
          var d = rnd(i) * 0.42, q = clamp((p - d) / (1 - 0.42), 0, 1), bw = w / n, len = h * 1.04 * (1 - Math.pow(1 - q, 2));
          ctx.rect(i * bw - 0.5, h - len, bw + 1, len);
        }
      } else if (kind === 'rows') { // row by row, each row run in from one side
        n = 9;
        for (i = 0; i < n; i++) {
          var q2 = clamp((p * (n + 2) - i) / 3, 0, 1), rh = h / n;
          ctx.rect(w - w * q2, i * rh - 0.5, w * q2, rh + 1);
        }
      } else if (kind === 'steps') { // a staircase is done from the bottom step up: each step rises into place, then the next
        n = w < 600 ? 5 : 6;
        for (i = 0; i < n; i++) {
          var q5 = clamp(p * (n + 1.2) - i, 0, 1), sh = h / n, rise = sh * (1 - Math.pow(1 - q5, 3));
          ctx.rect(0, h - i * sh - rise - 0.5, w, rise + 1);
        }
      } else if (kind === 'coat') { // bands across the room from the far wall to the door, each one pulled across
        n = w < 600 ? 5 : 7;
        for (i = 0; i < n; i++) {
          var q4 = clamp(p * (n + 1.5) - i * 1.1, 0, 1), bh = h / n;
          ctx.rect(i % 2 ? w - w * q4 : 0, i * bh - 0.5, w * q4, bh + 1);
        }
      } else { // passes along the boards, there and back
        n = w < 600 ? 5 : 7;
        for (i = 0; i < n; i++) {
          var q3 = clamp(p * n - i, 0, 1), pw = w / n, ph = h * q3;
          ctx.rect(i * pw - 0.5, i % 2 ? 0 : h - ph, pw + 1, ph);
        }
      }
      ctx.clip();
    }
    function label(k) {
      steps.forEach(function (s, i) { s.classList.toggle('is-on', i < k); s.classList.toggle('is-now', i === k - 1); });
      if (nEl) nEl.textContent = '0' + k;
      if (nameEl) nameEl.textContent = steps[k - 1].getAttribute('data-name');
    }
    function mark(k) {
      phs.forEach(function (f, i) { f.classList.toggle('is-on', i === k - 1); });
      bars.forEach(function (b, i) { b.classList.toggle('is-on', i < k); });
      label(k);
    }
    function stop() {
      if (!anim) return;
      cancelAnimationFrame(anim.raf);
      anim = null;
      cv.classList.toggle('is-on', false);
    }
    function ready(im) { return im && im.complete && im.naturalWidth > 0; }
    function go(k) {
      if (k === cur) return;
      var from = imgs[cur - 1], to = imgs[k - 1], fwd = k === cur + 1;
      stop();
      cur = k;
      if (reduce || !ctx || !fwd || !ready(from) || !ready(to)) { mark(k); return; }
      var kind = kinds[k - 2] || 'pass', dur = kind === 'pass' || kind === 'coat' || kind === 'steps' ? 1500 : 1250;
      var r = frame.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.round(r.width), h = Math.round(r.height), t0 = 0;
      cv.width = w * dpr; cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      anim = { raf: 0 };
      // the name and the count change now; the photo underneath is swapped when the change is done
      label(k);
      function tick(now) {
        if (!anim) return;
        if (!t0) t0 = now;
        var p = clamp((now - t0) / dur, 0, 1);
        ctx.clearRect(0, 0, w, h);
        cover(from, w, h);
        ctx.save(); shape(kind, p, w, h); cover(to, w, h); ctx.restore();
        if (p === 0 || !cv.classList.contains('is-on')) cv.classList.toggle('is-on', true);
        bars.forEach(function (b, i) { b.classList.toggle('is-on', i < k - 1 || (i === k - 1 && p > 0.5)); });
        if (p < 1) { anim.raf = requestAnimationFrame(tick); return; }
        mark(k);
        anim = null;
        requestAnimationFrame(function () { if (!anim) cv.classList.toggle('is-on', false); });
      }
      anim.raf = requestAnimationFrame(tick);
    }
    mark(1);
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) go(+e.target.getAttribute('data-hwjob-i')); });
    }, { rootMargin: isDesktop() ? '-45% 0px -45% 0px' : '-62% 0px -26% 0px' });
    steps.forEach(function (s) { io.observe(s); });
  })();

  /* ═════ refinishing page · stain samples on a client's floor: the samples are brushed in one after the other, left to
     right, each name written below it (the amber outline passes each square once, armed only below the fold); then the
     visitor taps a sample (the square or its name) and the other samples step back under a light veil (the floor around
     the picked one stays as it is). Reduced motion: no pass, the tap still works. No JS: the photo and the list of names ═════ */
  (function () {
    var box = $('[data-rfstain]');
    if (!box) return;
    var qs = $$('[data-rfs-q]', box), chips = $$('[data-rfs]', box), now = $('[data-rfs-now]', box);
    var names = chips.map(function (c) { return c.lastChild.textContent; }), on = 0;
    function pick(k) {
      on = on === k ? 0 : k;
      qs.forEach(function (q, i) { q.classList.toggle('is-on', i === on - 1); });
      chips.forEach(function (c, i) { c.setAttribute('aria-pressed', i === on - 1 ? 'true' : 'false'); });
      box.classList.toggle('has-pick', !!on);
      if (now) now.textContent = on ? '0' + on + ' · ' + names[on - 1] : 'Tap a sample to see its name.';
    }
    chips.forEach(function (c) { c.addEventListener('click', function () { pick(+c.getAttribute('data-rfs')); }); });
    qs.forEach(function (q) { q.addEventListener('click', function () { pick(+q.getAttribute('data-rfs-q')); }); });
    box.classList.add('is-live');
    if (reduce || !('IntersectionObserver' in window) || !below(box)) return;
    box.classList.add('is-armed');
    var io = new IntersectionObserver(function (es) {
      if (!es.some(function (e) { return e.isIntersecting; })) return;
      io.disconnect();
      qs.forEach(function (q, i) {
        setTimeout(function () {
          q.classList.add('is-brush');
          if (chips[i]) chips[i].classList.add('is-in');
          setTimeout(function () { q.classList.toggle('is-brush', false); }, 620);
        }, 250 + i * 380);
      });
      setTimeout(function () { box.classList.toggle('is-armed', false); }, 250 + qs.length * 380 + 700);
    }, { rootMargin: '0px 0px -30% 0px' });
    io.observe($('.rfstain__ph', box) || box);
  })();

  /* ═════ stairs page · the edges where the floor ends, on one real photo: an amber line runs along each edge, one after
     the other, the way each edge is marked along the piece before it is cut (armed only below the fold; the drawn photo is
     the default). A tap on an edge (on the photo or in the list) brings the photo close to it and says what it is; the
     same tap again goes back to the whole photo. Reduced motion: no run, no animated zoom (the tap still works) ═════ */
  (function () {
    var box = $('[data-stedge]');
    if (!box) return;
    var zoom = $('[data-ste-zoom]', box), now = $('[data-ste-now]', box);
    var items = $$('[data-ste]', box), lines = $$('[data-ste-l]', box), pins = $$('[data-ste-pin]', box);
    var names = items.map(function (b) { return $('strong', b).textContent; }), idle = now ? now.textContent : '', on = 0;
    function pick(k) {
      on = on === k ? 0 : k;
      items.forEach(function (b, i) { b.setAttribute('aria-pressed', i === on - 1 ? 'true' : 'false'); });
      lines.forEach(function (l, i) { l.classList.toggle('is-on', i === on - 1); });
      pins.forEach(function (g, i) { g.classList.toggle('is-on', i === on - 1); });
      box.classList.toggle('has-pick', !!on);
      if (zoom) {
        var o = on ? (items[on - 1].getAttribute('data-ste-o') || '50 50').split(' ') : null;
        if (o) zoom.style.transformOrigin = o[0] + '% ' + o[1] + '%';
        zoom.style.transform = o ? 'scale(1.6)' : '';
      }
      // picked from the list below the photo (phones): bring the photo back on screen first
      var ph = $('.stedge__ph', box), r = ph && ph.getBoundingClientRect();
      if (r && (r.top < hdrH() || r.bottom > window.innerHeight)) scrollToY(r.top + window.scrollY - hdrH() - 12);
      if (now) now.textContent = on ? '0' + on + ' · ' + names[on - 1] : idle;
    }
    items.forEach(function (b) { b.addEventListener('click', function () { pick(+b.getAttribute('data-ste')); }); });
    pins.forEach(function (g) { g.addEventListener('click', function () { pick(+g.getAttribute('data-ste-pin')); }); });
    box.classList.add('is-live');
    if (reduce || !('IntersectionObserver' in window) || !below(box)) return;
    box.classList.add('is-armed');
    var io = new IntersectionObserver(function (es) {
      if (!es.some(function (e) { return e.isIntersecting; })) return;
      io.disconnect();
      lines.forEach(function (l, i) {
        setTimeout(function () {
          l.classList.add('is-run');
          if (pins[i]) pins[i].classList.add('is-in');
          if (items[i]) items[i].classList.add('is-in');
        }, 250 + i * 650);
      });
      setTimeout(function () { box.classList.toggle('is-armed', false); lines.forEach(function (l) { l.classList.toggle('is-run', false); }); }, 250 + lines.length * 650 + 900);
    }, { rootMargin: '0px 0px -30% 0px' });
    io.observe($('.stedge__ph', box) || box);
  })();

  /* ═════ lightbox (work photos, commercial jobs): arrows, keys, swipe; Esc returns the focus ═════ */
  function bigOf(img) {
    var ss = img.getAttribute('srcset') || '';
    return ss.split(',').map(function (s) { return s.trim().split(' ')[0]; }).filter(Boolean).pop() || img.src;
  }
  var lb = null;
  function lightbox(items, start, opener) {
    if (typeof HTMLDialogElement === 'undefined' || !items.length) return;
    if (!lb) {
      lb = document.createElement('dialog');
      lb.className = 'lb';
      lb.setAttribute('aria-label', 'Photos of Bella Casa jobs');
      lb.innerHTML = '<div class="lb__stage"><img class="lb__img" alt=""></div><div class="lb__bar"><p class="lb__cap"></p><p class="lb__count"></p></div>' +
        '<button class="lb__btn lb__close" type="button" aria-label="Close"><svg class="ic" aria-hidden="true"><use href="#i-close"></use></svg></button>' +
        '<button class="lb__btn lb__prev" type="button" aria-label="Previous photo"><svg class="ic" aria-hidden="true"><use href="#i-back"></use></svg></button>' +
        '<button class="lb__btn lb__next" type="button" aria-label="Next photo"><svg class="ic" aria-hidden="true"><use href="#i-arrow"></use></svg></button>';
      document.body.appendChild(lb);
      lb.addEventListener('click', function (e) { if (e.target === lb || e.target.classList.contains('lb__stage')) lb.close(); });
      $('.lb__close', lb).addEventListener('click', function () { lb.close(); });
      $('.lb__prev', lb).addEventListener('click', function () { lb.__show(lb.__i - 1); });
      $('.lb__next', lb).addEventListener('click', function () { lb.__show(lb.__i + 1); });
      lb.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') lb.__show(lb.__i - 1); if (e.key === 'ArrowRight') lb.__show(lb.__i + 1); });
      lb.addEventListener('close', function () { document.body.style.overflow = ''; if (lenis) lenis.start(); if (lb.__opener) lb.__opener.focus({ preventScroll: true }); });
      var sx = null;
      lb.addEventListener('pointerdown', function (e) { sx = e.clientX; });
      lb.addEventListener('pointerup', function (e) { if (sx === null) return; var d = e.clientX - sx; sx = null; if (Math.abs(d) > 50) lb.__show(lb.__i + (d < 0 ? 1 : -1)); });
    }
    lb.__items = items; lb.__opener = opener;
    lb.__show = function (i) {
      var n = lb.__items.length; lb.__i = (i + n) % n;
      var it = lb.__items[lb.__i];
      $('.lb__img', lb).src = it.src; $('.lb__img', lb).alt = it.alt;
      $('.lb__cap', lb).textContent = it.cap; $('.lb__count', lb).textContent = (lb.__i + 1) + ' / ' + n;
    };
    lb.__show(start || 0);
    lb.showModal();
    document.body.style.overflow = 'hidden';
    if (lenis) lenis.stop();
  }
  var comPics = $$('.com__pic');
  $$('[data-com-open]').forEach(function (b) {
    b.addEventListener('click', function () {
      var items = comPics.map(function (im, i) { var o = $$('[data-com-open]')[i], c = o && (o.querySelector('.abc__cap > span') || o.querySelector('span')); return { src: bigOf(im), alt: im.alt, cap: c ? c.textContent : '' }; });
      lightbox(items, +b.getAttribute('data-com-open'), b);
    });
  });

  /* ═════ 11 · map: the radar sweeps out of the showroom and lights each town as it passes; a ZIP turns it to its town ═════ */
  var map = $('[data-map]'), radar = map ? $('[data-radar]', map) : null, sweep = map ? $('[data-sweep]', map) : null;
  var towns = map ? $$('.town', map) : [], spin = 0, aimed = -90;
  var rcx = radar ? radar.getAttribute('data-cx') : '0', rcy = radar ? radar.getAttribute('data-cy') : '0';
  function aim(a) { aimed = a; if (sweep) sweep.setAttribute('transform', 'rotate(' + a.toFixed(2) + ' ' + rcx + ' ' + rcy + ')'); }
  function lightAll() { towns.forEach(function (t) { t.classList.add('is-lit'); }); }
  function turn(from, to, ms, onStep, done) {
    cancelAnimationFrame(spin);
    map.classList.add('is-run'); map.classList.remove('is-done');
    var t0 = 0;
    spin = requestAnimationFrame(function step(now) {
      if (!t0) t0 = now;
      var p = clamp((now - t0) / ms, 0, 1), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      var a = from + (to - from) * e;
      aim(a);
      if (onStep) onStep(a);
      if (p < 1) spin = requestAnimationFrame(step); else if (done) done();
    });
  }
  if (map && radar) {
    aim(-90);
    if (reduce || !('IntersectionObserver' in window)) lightAll();
    else {
      var mio = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        mio.disconnect();
        // one full turn from north, clockwise; every town lights when the leading lines pass over it
        turn(-90, 270, 4200, function (a) {
          towns.forEach(function (t) {
            if (t.__lit) return;
            var rel = ((+t.getAttribute('data-a') + 90) % 360 + 360) % 360;
            if (rel <= a + 90) { t.__lit = true; t.classList.add('is-lit'); }
          });
        }, function () { lightAll(); setTimeout(function () { map.classList.add('is-done'); }, 300); });
      }, { threshold: 0.4 });
      mio.observe(map);
    }
  }
  function radarTo(slugName) {
    towns.forEach(function (t) { t.classList.toggle('is-hit', t.getAttribute('data-town') === slugName); });
    var t = slugName && $('[data-town="' + slugName + '"]', map);
    if (!t || reduce) return;
    var to = +t.getAttribute('data-a');
    while (to < aimed) to += 360;
    if (to - aimed > 360) to -= 360;
    turn(aimed, to, 900, null, function () { setTimeout(function () { map.classList.add('is-done'); }, 1400); });
  }
  var TOWN_ZIPS = {
    'overland-park': ['66204', '66210', '66212', '66213', '66214', '66221', '66223'], olathe: ['66061', '66062', '66063'], leawood: ['66206', '66209', '66224'],
    lenexa: ['66215', '66219', '66220', '66227'], shawnee: ['66203', '66216', '66217', '66218', '66226'], 'prairie-village': ['66207', '66208'], mission: ['66202'],
    'roeland-park': ['66205'], 'de-soto': ['66018'], gardner: ['66030', '66031'], edgerton: ['66021'], 'spring-hill': ['66083'], 'bonner-springs': ['66012'],
    brookside: ['64113'], waldo: ['64114'], raytown: ['64133', '64138'], grandview: ['64030'], 'lees-summit': ['64063', '64064', '64065', '64081', '64082'],
    independence: ['64050', '64052', '64053', '64055', '64056', '64057', '64058'], 'sugar-creek': ['64054'], 'blue-springs': ['64013', '64014', '64015'],
    'grain-valley': ['64029'], 'oak-grove': ['64075'], buckner: ['64016'], greenwood: ['64034'], 'lone-jack': ['64070'], levasy: ['64066'], 'lake-lotawana': ['64086']
  };
  var zc = $('[data-zipcheck]');
  if (zc) {
    var zcZip = '';
    zc.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = $('input', zc), err = $('[data-zipcheck-err]', zc), ans = $('[data-zipcheck-ans]', zc), txt = $('[data-zipcheck-text]', zc);
      var z = (input.value || '').replace(/\D/g, '');
      var ok = /^\d{5}$/.test(z);
      err.hidden = ok; input.setAttribute('aria-invalid', ok ? 'false' : 'true');
      if (!ok) { ans.hidden = true; input.focus(); return; }
      zcZip = z;
      var town = Object.keys(TOWN_ZIPS).filter(function (k) { return TOWN_ZIPS[k].indexOf(z) > -1; })[0] || (/^641/.test(z) ? 'kansas-city' : '');
      var zips = (window.CS_CONFIG && window.CS_CONFIG.serviceArea && window.CS_CONFIG.serviceArea.zips) || [];
      if (map) radarTo(town);
      txt.textContent = zips.indexOf(z) > -1 ? 'Yes. ZIP ' + z + ' is in the area Marcello covers.' : 'ZIP ' + z + ' looks outside the area we usually cover. Send it anyway, and Marcello will tell you straight if he can take it on.';
      ans.hidden = false;
    });
    $('[data-zipcheck-go]', zc).addEventListener('click', function (e) { e.preventDefault(); goEstimate({ zip: zcZip, origin: 'area-zip' }); });
  }

  /* ═════ 2 · the two real demos: load near the section, play while on screen, pause button (WCAG 2.2.2) ═════ */
  (function () {
    var demos = $$('[data-demo]');
    if (!demos.length || !('IntersectionObserver' in window)) return;
    var slow = navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || ''));
    demos.forEach(function (d) {
      var v = $('video', d), btn = $('.demo__pause', d), userPaused = false;
      if (!v) return;
      function setBtn() { if (!btn) return; btn.hidden = false; btn.classList.toggle('is-paused', v.paused); btn.setAttribute('aria-label', v.paused ? 'Play the video' : 'Pause the video'); }
      function play() { if (!v.getAttribute('src')) v.src = new URL('../video/' + v.getAttribute('data-src'), here).href; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
      if (btn) btn.addEventListener('click', function () { if (v.paused) { userPaused = false; play(); } else { userPaused = true; v.pause(); } });
      v.addEventListener('play', setBtn); v.addEventListener('pause', setBtn);
      setBtn();
      if (reduce || slow) return; // stays on the real still; the button still plays it
      new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { if (!userPaused) play(); } else if (!v.paused) v.pause(); });
      }, { threshold: 0.4 }).observe(v);
    });
  })();

  /* ═════ showroom page · the walk: the store's own 12.5 s clip. What the visitor wants to see (step 1 of the form) sends the
     walk to those racks and it stops there, like walking up to them; the three stops under the clip do the same. The
     clip loads after the page; reduced motion / Save-Data: no autoplay, a pick shows that rack's frame ═════ */
  (function () {
    var box = $('[data-walk]'), v = box && $('video', box);
    if (!box || !v) return;
    var btn = $('.walk__pause', box), cap = $('[data-walk-cap]', box), fill = $('[data-walk-fill]', box), stops = $$('[data-walk-go]', box);
    var SEG = { wall: [0, 1.6], racks: [1.8, 5.4], carpet: [7.2, 11.0], planks: [0, 5.4] };
    var CAP = { all: cap ? cap.textContent : '', wall: 'Plank samples on the wall', racks: 'Plank samples on the racks', planks: 'Plank samples on the wall and the racks', carpet: 'Carpet samples on the racks' };
    var SEE = { 'LVP': 'planks', 'Hardwood': 'planks', 'Carpet': 'carpet', 'A bit of everything': 'all' };
    var slow = navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || ''));
    var still = reduce || slow, hold = null, userPaused = false, inView = false, want = 'all', raf = 0;
    function load() { if (!v.getAttribute('src')) { v.preload = 'auto'; v.src = new URL('../video/' + v.getAttribute('data-src'), here).href; } }
    function setBtn() { if (!btn) return; btn.hidden = false; btn.classList.toggle('is-paused', v.paused); btn.setAttribute('aria-label', v.paused ? 'Play the video' : 'Pause the video'); }
    function stopAt(t) { var k = ''; ['wall', 'racks', 'carpet'].forEach(function (s) { if (t >= SEG[s][0] && t <= SEG[s][1] + 0.6) k = s; }); return k; }
    function paint() {
      if (fill && v.duration) fill.style.transform = 'scaleX(' + Math.min(1, v.currentTime / v.duration).toFixed(4) + ')';
      var at = stopAt(v.currentTime);
      stops.forEach(function (s) { s.classList.toggle('is-here', s.getAttribute('data-walk-go') === at); });
    }
    function tick() {
      raf = 0;
      if (hold !== null && v.currentTime >= hold) { v.pause(); try { v.currentTime = hold; } catch (_e) { /* not seekable yet */ } }
      paint();
      if (!v.paused) raf = requestAnimationFrame(tick);
    }
    function play() { load(); var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    function mark(k) {
      want = k;
      box.setAttribute('data-at', k);
      stops.forEach(function (s) { s.setAttribute('aria-pressed', s.getAttribute('data-walk-go') === k ? 'true' : 'false'); });
      if (cap) cap.textContent = CAP[k] || CAP.all;
    }
    function go(k) {
      mark(k);
      var seg = SEG[k] || null;
      hold = seg ? seg[1] : null;
      v.loop = !seg;
      load();
      var start = function () {
        if (seg) { try { v.currentTime = still ? seg[1] - 0.4 : seg[0]; } catch (_e) { /* not seekable yet */ } }
        if (!still) { userPaused = false; play(); } else paint();
      };
      if (v.readyState >= 1) start(); else v.addEventListener('loadedmetadata', start, { once: true });
    }
    v.addEventListener('play', function () { setBtn(); if (!raf) raf = requestAnimationFrame(tick); });
    v.addEventListener('pause', setBtn);
    v.addEventListener('seeked', paint);
    v.addEventListener('ended', function () { if (hold === null) { v.currentTime = 0; } });
    if (btn) btn.addEventListener('click', function () {
      if (v.paused) { userPaused = false; if (hold !== null && v.currentTime >= hold - 0.05) { hold = null; v.loop = true; mark('all'); } play(); }
      else { userPaused = true; v.pause(); }
    });
    stops.forEach(function (s) { s.addEventListener('click', function () { go(s.getAttribute('data-walk-go')); }); });
    if (heroForm) heroForm.addEventListener('change', function (e) { if (e.target && e.target.name === 'sr_see' && SEE[e.target.value]) go(SEE[e.target.value]); });
    setBtn();
    // autoplay (muted, looped) only after the page has loaded, only on screen, never with reduced motion or Save-Data
    onLoad(function () {
      if (still || !('IntersectionObserver' in window)) return;
      new IntersectionObserver(function (es) {
        es.forEach(function (e) { inView = e.isIntersecting; });
        if (inView && !userPaused && (want === 'all' || v.currentTime < (hold || 0))) play(); else if (!inView && !v.paused) v.pause();
      }, { threshold: 0.35 }).observe(box);
    });
  })();

  /* ═════ showroom page · from the store to the home: the route line runs from the showroom to the price, one stop at a time ═════ */
  arm($('[data-route]'), $$('[data-route] .route__stop'), { stagger: isDesktop() ? 260 : 0, margin: '0px 0px -20% 0px' });
  // find the showroom: the lines of the door plate run in, as on the home's showroom
  arm($('.find'), [], { margin: '0px 0px -30% 0px' });
  // on the racks: the sample boards come out of the rack one after the other (desktop; on phones they sit in a swipe rail,
  // where a board waiting off to the side would stay hidden)
  if (isDesktop()) arm($('[data-srack]'), $$('[data-srack] .sboard'), { stagger: 140, margin: '0px 0px -12% 0px' });

  /* ── open now? (Overland Park time: Mon–Fri 9 AM–5 PM) ── */
  (function () {
    var els = $$('[data-open-status]');
    if (!els.length || typeof Intl === 'undefined') return;
    try {
      var parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date());
      var get = function (t) { var p = parts.filter(function (x) { return x.type === t; })[0]; return p ? p.value : ''; };
      var day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
      var t = (parseInt(get('hour'), 10) % 24) + parseInt(get('minute'), 10) / 60;
      var weekday = day >= 1 && day <= 5, open = weekday && t >= 9 && t < 17;
      var text;
      if (open) text = 'Open now · until 5 PM on Barkley St';
      else if (weekday && t < 9) text = 'Opens today at 9 AM · Barkley St';
      else if (day >= 1 && day <= 4) text = 'Opens tomorrow at 9 AM · Barkley St';
      else text = 'Opens Monday at 9 AM · Barkley St';
      els.forEach(function (el) { el.classList.toggle('is-open', open); var tx = $('[data-open-text]', el); if (tx) tx.textContent = text; });
    } catch (_e) { /* keeps the static hours */ }
  })();

  /* ── mobile bar: after the hero form, hidden while the final form is on screen ── */
  var mbar = $('[data-mbar]');
  var heroBox = $('[data-hero-form]');
  var finalBox = $('[data-final-form]');
  if (mbar && 'IntersectionObserver' in window) {
    var pastHero = !heroBox, finalOn = false;
    var paintBar = function () { mbar.classList.toggle('is-on', pastHero && !finalOn); };
    if (heroBox) new IntersectionObserver(function (es) { es.forEach(function (e) { pastHero = !e.isIntersecting && e.boundingClientRect.top < 0; }); paintBar(); }).observe(heroBox);
    if (finalBox) new IntersectionObserver(function (es) { es.forEach(function (e) { finalOn = e.isIntersecting; }); paintBar(); }, { threshold: 0.15 }).observe(finalBox);
    paintBar();
  }

  /* ── mobile menu: focus trapped, Esc closes, focus returns to the button ── */
  var menu = $('[data-menu]');
  var toggle = $('[data-menu-toggle]');
  if (menu && toggle) {
    var mainEl = $('#main'), footer = $('.ftr'), topbar = $('[data-topbar]');
    var focusables = function () { return $$('a[href], button:not([disabled])', menu); };
    var open = function () {
      menu.hidden = false; doc.classList.add('menu-open'); toggle.setAttribute('aria-expanded', 'true');
      [mainEl, footer, mbar, topbar].forEach(function (el) { if (el) el.inert = true; });
      document.body.style.overflow = 'hidden';
      if (lenis) lenis.stop();
      var f = focusables(); if (f[1]) f[1].focus();
    };
    var close = function (back) {
      doc.classList.remove('menu-open'); toggle.setAttribute('aria-expanded', 'false');
      [mainEl, footer, mbar, topbar].forEach(function (el) { if (el) el.inert = false; });
      document.body.style.overflow = '';
      if (lenis) lenis.start();
      menu.hidden = true;
      if (back !== false) toggle.focus();
    };
    toggle.addEventListener('click', open);
    $('[data-menu-close]', menu).addEventListener('click', function () { close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) close(); });
    menu.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var f = focusables(), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    $$('[data-menu-link]', menu).forEach(function (a) {
      a.addEventListener('click', function (e) {
        var href = a.getAttribute('href') || '';
        var id = href.indexOf('#') > -1 ? href.slice(href.indexOf('#')) : '';
        close(false);
        if (a.hasAttribute('data-service')) { e.preventDefault(); goEstimate({ service: a.getAttribute('data-service') }); return; }
        if (a.hasAttribute('data-go-estimate')) { e.preventDefault(); goEstimate({}); return; }
        if (id && $(id)) { e.preventDefault(); scrollToY(function () { return $(id).getBoundingClientRect().top + window.scrollY - hdrH() - 8; }); }
      });
    });
  }

  /* in-page anchors (Lenis does not read scroll-padding-top); the estimate, menu and ZIP links have their own handlers */
  // matched by the page they point to (the preview prefixes every path), so the trip is always driven here: the
  // browser's own smooth scroll reads the goal once and the sections on the way change height (content-visibility)
  $$('a[href*="#"]:not([data-menu-link]):not([data-zipcheck-go]):not(.skip)').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (a.pathname !== window.location.pathname || !a.hash || a.hash.length < 2) return;
      var id = a.hash, el = $(id);
      if (!el || a.hasAttribute('data-go-estimate') || a.hasAttribute('data-service')) return;
      e.preventDefault();
      scrollToY(function () { return el.getBoundingClientRect().top + window.scrollY - hdrH() - 8; });
    });
  });

  /* ── header "Services": the list of the 4 services (built pages = links; the rest open the form) ── */
  $$('[data-subnav]').forEach(function (li) {
    var btn = $('.hdr__sub-btn', li);
    if (!btn) return;
    var set = function (on) { li.classList.toggle('is-open', on); btn.setAttribute('aria-expanded', on ? 'true' : 'false'); };
    btn.addEventListener('click', function () { set(!li.classList.contains('is-open')); });
    li.addEventListener('keydown', function (e) { if (e.key === 'Escape' && li.classList.contains('is-open')) { set(false); btn.focus(); } });
    li.addEventListener('focusout', function (e) { if (!li.contains(e.relatedTarget)) set(false); });
    document.addEventListener('click', function (e) { if (!li.contains(e.target)) set(false); });
    $$('a', li).forEach(function (a) { a.addEventListener('click', function () { set(false); }); });
  });

  /* thank-you: the showroom path gets its own title */
  if (document.body.getAttribute('data-cs-page') === 'thank-you') {
    var intent = '';
    try { intent = sessionStorage.getItem('bc_intent') || ''; } catch (_e) { /* private mode */ }
    if (/[?&]intent=showroom\b/.test(window.location.search)) intent = 'showroom';
    if (intent === 'showroom') { $$('[data-ty-home]').forEach(function (el) { el.hidden = true; }); $$('[data-ty-shop]').forEach(function (el) { el.hidden = false; }); }
  }

  /* ═════ motion libraries: after the page, never with reduced motion or Save-Data ═════ */
  function loadScript(rel, done) {
    var s = document.createElement('script');
    s.src = new URL(rel, here).href;
    s.onload = done;
    s.onerror = function () {};
    document.head.appendChild(s);
  }
  function initReveals() {
    $$('[data-reveal]').filter(below).forEach(function (group) {
      gsap.from(group.children, { y: 28, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.08, clearProps: 'transform,opacity', scrollTrigger: { trigger: group, start: 'top 88%', once: true } });
    });
    $$('.h2').filter(below).forEach(function (el) {
      if (el.closest('[data-reveal]') || el.closest('.work')) return;
      gsap.from(el, { y: 26, opacity: 0, duration: 1, ease: 'expo.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
    });
    // the sample boards come out of the rack one after the other (desktop list)
    if (isDesktop()) {
      var boards = $$('.boards .board');
      if (boards.length && below(boards[0])) gsap.from(boards, { x: 40, opacity: 0, duration: 0.9, ease: 'expo.out', stagger: 0.09, clearProps: 'transform,opacity', scrollTrigger: { trigger: '.boards', start: 'top 85%', once: true } });
    }
    var stars = $$('.rate__asof .stars i');
    if (stars.length && below(stars[0])) gsap.from(stars, { scale: 0, duration: 0.6, ease: 'back.out(2)', stagger: 0.09, clearProps: 'transform', scrollTrigger: { trigger: '.rate', start: 'top 70%', once: true } });
    var big = $('.rate__big');
    if (big && below(big)) gsap.from(big, { yPercent: 18, opacity: 0, duration: 1.2, ease: 'expo.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: '.rate', start: 'top 75%', once: true } });
    // the one parallax: the media of the visit drifts a little against the steps (desktop)
    var vm = $('.vmedia');
    if (vm && isDesktop() && below(vm)) gsap.fromTo('.vmedia__item', { yPercent: -3 }, { yPercent: 3, ease: 'none', scrollTrigger: { trigger: '.visit__grid', start: 'top bottom', end: 'bottom top', scrub: true } });
  }
  var saveData = navigator.connection && navigator.connection.saveData;
  if (!reduce && !saveData) {
    onLoad(function () {
      setTimeout(function () {
        loadScript('../vendor/gsap.min.js', function () {
          loadScript('../vendor/ScrollTrigger.min.js', function () {
            if (typeof window.gsap === 'undefined' || typeof window.ScrollTrigger === 'undefined') return;
            gsap = window.gsap;
            gsap.registerPlugin(window.ScrollTrigger);
            hasST = true;
            initReveals();
            window.ScrollTrigger.refresh();
            if ('ResizeObserver' in window) {
              var rt = 0, lastH = document.body.offsetHeight;
              new ResizeObserver(function () {
                var h = document.body.offsetHeight;
                if (Math.abs(h - lastH) < 2) return;
                lastH = h; clearTimeout(rt); rt = setTimeout(refreshST, 150);
              }).observe(document.body);
            }
            // smooth wheel only with a mouse on a wide screen; the sticky stories listen to Lenis's own scroll
            if (finePointer && isDesktop()) {
              loadScript('../vendor/lenis.min.js', function () {
                if (typeof window.Lenis === 'undefined') return;
                try {
                  lenis = new window.Lenis({ duration: 1.1, smoothWheel: true });
                  doc.classList.add('has-lenis');
                  lenis.on('scroll', function () { window.ScrollTrigger.update(); scrollers.forEach(function (fn) { fn(); }); });
                  gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
                  gsap.ticker.lagSmoothing(0);
                } catch (_e) { lenis = null; }
              });
            }
          });
        });
      }, 60);
    });
  }
})();
