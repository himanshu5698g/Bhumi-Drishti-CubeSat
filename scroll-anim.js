/* Bhumi-Drishti: scroll-driven animations (GSAP + ScrollTrigger)
   Scope: everything BELOW the hero. The opening hero (layer-by-layer CubeSat)
   is intentionally left untouched. */
(function () {
  'use strict';
  var gsap = window.gsap, ST = window.ScrollTrigger;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!gsap || !ST || reduce) return;
  gsap.registerPlugin(ST);
  ST.config({ ignoreMobileResize: true });

  var q = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var EASE = 'power3.out';

  /* sections that get animated: everything after the hero across all views */
  var sections = q('section.sec, .people-view, footer.foot');
  if (!sections.length) return;
  document.documentElement.classList.add('sa');

  /* take over the simple .rv fade-ins in these sections */
  sections.forEach(function (s) {
    q('.rv', s).forEach(function (el) { el.classList.remove('rv', 'in'); el.style.removeProperty('--i'); });
  });


  /* ---------- helpers ---------- */
  function split(el, chars) {
    if (el.getAttribute('data-split')) return q(chars ? '.sc' : '.wi', el);
    el.setAttribute('data-split', '1');
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    function mk(txt, cls) {
      var w = document.createElement('span'); w.className = 'sw'; w.setAttribute('aria-hidden', 'true');
      var i = document.createElement('span'); i.className = cls; i.textContent = txt;
      w.appendChild(i); return w;
    }
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.nodeValue.split(/(\s+)/).forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            if (chars) {
              var word = document.createElement('span'); word.className = 'sword'; word.setAttribute('aria-hidden', 'true');
              p.split('').forEach(function (c) { word.appendChild(mk(c, 'wi sc')); });
              frag.appendChild(word);
            } else frag.appendChild(mk(p, 'wi'));
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    })(el);
    return q(chars ? '.sc' : '.wi', el);
  }

  function isVisible(el) { return el && el.offsetParent !== null; }
  /* play on enter, reverse when scrolled back above (so it replays) */
  function reveal(trigger, tween, start) {
    ST.create({
      trigger: trigger, start: start || 'clamp(top 86%)',
      onEnter: function () { if (isVisible(trigger)) tween.play(); },
      onEnterBack: function () { if (isVisible(trigger)) tween.play(); },
      onLeaveBack: function (self) { if (isVisible(trigger) && self.start > 2) tween.reverse(); },
      onRefresh: function (self) {
        if (!isVisible(trigger)) return;
        if (self.progress > 0 || trigger.getBoundingClientRect().top < window.innerHeight * 0.92) tween.progress(1);
      }
    });
  }
  function mkTween(targets, from, to) {
    var props = {}; for (var k in to) props[k] = to[k];
    props.paused = true;
    gsap.set(targets, from);
    return gsap.to(targets, props);
  }

  /* ---------- 1. Section headings, eyebrows, lead copy ---------- */
  sections.forEach(function (s) {
    var eb = s.querySelector('.eyebrow');
    if (eb) reveal(eb, mkTween(eb, { autoAlpha: 0, x: -36, letterSpacing: '.7em' }, { autoAlpha: 1, x: 0, letterSpacing: '.2em', duration: 1, ease: EASE }));

    q('h2', s).forEach(function (h) {
      var words = split(h, false);
      reveal(h, mkTween(words, { yPercent: 115, rotate: 4 }, { yPercent: 0, rotate: 0, duration: 1, ease: 'power4.out', stagger: 0.055 }));
    });

    q('.x-lead, .sub, .dept p, .x-h', s).forEach(function (p) {
      reveal(p, mkTween(p, { autoAlpha: 0, y: 34 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: EASE }), 'clamp(top 90%)');
    });
  });

  /* ---------- 2. Section "curtain": dark / accent bands open as they enter ---------- */
  var mm = gsap.matchMedia();
  mm.add('(min-width: 821px)', function () {
    q('.band-dark, .band-accent').forEach(function (s) {
      if (s.tagName === 'FOOTER') return;
      gsap.fromTo(s, { clipPath: 'inset(0 5% 0 5% round 56px)' }, {
        clipPath: 'inset(0 0% 0 0% round 0px)', ease: 'none',
        scrollTrigger: { trigger: s, start: 'top bottom', end: 'top 35%', scrub: true }
      });
    });
  });

  /* ---------- 3. Cards: staggered batch reveal ---------- */
  var batched = [];
  function batch(sel, from, opts) {
    var els = q(sel).filter(function (el) { return sections.some(function (s) { return s.contains(el); }); });
    if (!els.length) return;
    gsap.set(els, from);
    var show = function (b) { gsap.to(b, { autoAlpha: 1, y: 0, x: 0, scale: 1, rotate: 0, duration: 0.9, ease: EASE, stagger: 0.1, overwrite: true, clearProps: opts && opts.clear ? 'transform' : '' }); };
    ST.batch(els, {
      start: 'clamp(top 90%)', interval: 0.12, batchMax: 6,
      onEnter: show,
      onEnterBack: show,
      onLeaveBack: function (b) { gsap.to(b, { autoAlpha: 0, y: from.y || 0, x: from.x || 0, scale: from.scale || 1, rotate: from.rotate || 0, duration: 0.4, overwrite: true }); }
    });
    batched.push({ els: els, clear: opts && opts.clear });
  }
  batch('.x-grid > .x-card, .x-two > .x-card', { autoAlpha: 0, y: 60, scale: 0.94 });
  batch('.ma-detail-card, .ma-key-card', { autoAlpha: 0, y: 40 }, { clear: true });
  batch('.x-steps > .x-card', { autoAlpha: 0, y: 70, scale: 0.92 });
  batch('.x-table tr', { autoAlpha: 0, x: -40 });
  batch('.x-form label, .x-form button', { autoAlpha: 0, y: 30 });
  batch('.dept .btn', { autoAlpha: 0, y: 24 });
  batch('.foot .cols > div', { autoAlpha: 0, y: 40 });
  batch('.foot .legal span', { autoAlpha: 0, y: 20 });

  /* ---------- 3b. About: stats count-up, panels slide in, icons draw ---------- */
  var about = document.getElementById('about');
  if (about) {
    var stats = q('.ab-stat', about), counted = false;
    gsap.set(stats, { autoAlpha: 0, y: 36 });
    function runStats(instant) {
      gsap.to(stats, { autoAlpha: 1, y: 0, duration: instant ? 0 : 0.9, ease: EASE, stagger: instant ? 0 : 0.12, overwrite: true });
      if (counted) return;
      counted = true;
      q('[data-count]', about).forEach(function (n) {
        var end = parseFloat(n.getAttribute('data-count')), dec = +n.getAttribute('data-dec') || 0, o = { v: 0 };
        if (instant) { n.textContent = end.toFixed(dec); return; }
        gsap.to(o, { v: end, duration: 1.8, ease: 'power2.out', onUpdate: function () { n.textContent = o.v.toFixed(dec); }, onComplete: function () { n.textContent = end.toFixed(dec); } });
      });
    }
    ST.create({
      trigger: '.ab-stats', start: 'clamp(top 88%)',
      onEnter: function () { runStats(false); },
      onEnterBack: function () { runStats(false); },
      onRefresh: function (self) {
        var box = document.querySelector('.ab-stats');
        if (!isVisible(box)) return;
        if (self.progress > 0 || box.getBoundingClientRect().top < window.innerHeight * 0.92) runStats(false);
      }
    });
    mm.add('(min-width: 641px)', function () {
      [['.ab-panel.vision', -90], ['.ab-panel.mission', 90]].forEach(function (p) {
        gsap.fromTo(p[0], { x: p[1], autoAlpha: 0 }, {
          x: 0, autoAlpha: 1, ease: 'none',
          scrollTrigger: { trigger: '.ab-panels', start: 'top 92%', end: 'top 50%', scrub: 0.6 }
        });
      });
    });
    mm.add('(max-width: 640px)', function () {
      q('.ab-panel', about).forEach(function (p) {
        gsap.fromTo(p, { y: 60, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.9, ease: EASE, scrollTrigger: { trigger: p, start: 'clamp(top 90%)', toggleActions: 'play none none reverse' } });
      });
    });
    q('.ab-orbit', about).forEach(function (o) {
      gsap.fromTo(o, { yPercent: -12, rotate: -8 }, { yPercent: 12, rotate: 8, ease: 'none', scrollTrigger: { trigger: o.parentNode, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    batch('.ab-pillar', { autoAlpha: 0, y: 50 }, { clear: true });
    q('.ab-pillar', about).forEach(function (el) {
      var parts = q('.ab-ico path, .ab-ico circle, .ab-ico rect', el);
      gsap.set(parts, { strokeDasharray: 1, strokeDashoffset: 1 });
      var draw = function () { gsap.to(parts, { strokeDashoffset: 0, duration: 0.9, ease: 'power2.inOut', stagger: 0.08, delay: 0.1, overwrite: true }); };
      ST.create({
        trigger: el, start: 'clamp(top 88%)',
        onEnter: draw,
        onEnterBack: draw,
        onLeaveBack: function () { gsap.set(parts, { strokeDashoffset: 1 }); },
        onRefresh: function (self) {
          if (!isVisible(el)) return;
          if (self.progress > 0 || el.getBoundingClientRect().top < window.innerHeight * 0.92) draw();
        }
      });
    });
  }

  /* ---------- 3c. Mission redesign: chips, diagram shell, subsystem icons & accent bars ---------- */
  var missionSec = document.getElementById('mission');
  if (missionSec) {
    batch('.ma-chip', { autoAlpha: 0, y: 22, scale: 0.94 }, { clear: true });
    var heroCard = missionSec.querySelector('.ma-hero-card');
    if (heroCard) reveal(heroCard, mkTween(heroCard, { autoAlpha: 0, x: 40 }, { autoAlpha: 1, x: 0, duration: 0.95, ease: EASE }), 'clamp(top 92%)');
    var diagShell = missionSec.querySelector('.ma-diagram-shell');
    if (diagShell) reveal(diagShell, mkTween(diagShell, { autoAlpha: 0, y: 44, scale: 0.97 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.95, ease: EASE }), 'clamp(top 90%)');
    q('.ma-sub-card', missionSec).forEach(function (el, idx) {
      var parts = q('.ma-sub-ico path, .ma-sub-ico circle, .ma-sub-ico rect, .ma-sub-ico ellipse', el);
      gsap.set(el, { autoAlpha: 0, y: 48, scale: 0.96 });
      gsap.set(parts, { strokeDasharray: 1, strokeDashoffset: 1 });
      var enterSub = function () {
        el.classList.add('is-lit');
        gsap.to(el, { autoAlpha: 1, y: 0, scale: 1, duration: 0.8, delay: (idx % 3) * 0.08, ease: EASE, overwrite: true, clearProps: 'transform' });
        gsap.to(parts, { strokeDashoffset: 0, duration: 0.95, ease: 'power2.inOut', stagger: 0.08, delay: 0.15 + (idx % 3) * 0.08, overwrite: true });
      };
      ST.create({
        trigger: el, start: 'clamp(top 90%)',
        onEnter: enterSub,
        onEnterBack: enterSub,
        onLeaveBack: function (self) {
          if (!isVisible(el) || self.start <= 2) return;
          el.classList.remove('is-lit');
          gsap.to(el, { autoAlpha: 0, y: 48, scale: 0.96, duration: 0.35, overwrite: true });
          gsap.set(parts, { strokeDashoffset: 1 });
        },
        onRefresh: function (self) {
          if (!isVisible(el)) return;
          if (self.progress > 0 || el.getBoundingClientRect().top < window.innerHeight * 0.92) enterSub();
        }
      });
    });
  }

  /* ---------- 4. 3D viz cards: scrubbed "unmask" + inner zoom ---------- */
  q('.viz-card').forEach(function (c) {
    if (c.classList.contains('prog-sim') || c.classList.contains('ndvi-card')) return;
    var st = c.querySelector('.st');
    gsap.fromTo(c, { clipPath: 'inset(14% 9% 14% 9% round 10px)', y: 70 }, {
      clipPath: 'inset(0% 0% 0% 0% round 6px)', y: 0, ease: 'none',
      scrollTrigger: { trigger: c, start: 'top 98%', end: 'top 50%', scrub: 0.6 }
    });
    if (st) gsap.fromTo(st, { scale: 1.18 }, {
      scale: 1, ease: 'none',
      scrollTrigger: { trigger: c, start: 'top 98%', end: 'top 40%', scrub: 0.6 }
    });
  });

  /* ---------- 4b. Progress page: immediate entrance + reactive scroll reveals ---------- */
  var progSec = document.getElementById('progress');
  function revealPhase(el, immediate) {
    var icons = q('.prog-ico path, .prog-ico circle, .prog-ico rect', el);
    var bars = q('[data-w]', el);
    gsap.to(el, { autoAlpha: 1, y: 0, scale: 1, duration: immediate ? 0.65 : 0.78, ease: EASE, overwrite: true, clearProps: 'transform' });
    if (icons.length) {
      gsap.set(icons, { strokeDasharray: 1, strokeDashoffset: 1 });
      gsap.to(icons, { strokeDashoffset: 0, duration: 0.9, stagger: 0.06, delay: 0.12, ease: 'power2.inOut', overwrite: true });
    }
    bars.forEach(function (b) {
      gsap.fromTo(b, { width: '0%' }, { width: b.getAttribute('data-w'), duration: 1.0, delay: 0.18, ease: 'power2.out', overwrite: true });
    });
  }
  if (progSec) {
    q('.prog-phase', progSec).forEach(function (el) {
      gsap.set(el, { autoAlpha: 0, y: 42, scale: 0.97 });
      ST.create({
        trigger: el, start: 'clamp(top 88%)',
        onEnter: function () { if (isVisible(el)) revealPhase(el, false); },
        onEnterBack: function () { if (isVisible(el)) revealPhase(el, false); },
        onRefresh: function (self) {
          if (!isVisible(el)) return;
          if (self.progress > 0 || el.getBoundingClientRect().top < window.innerHeight * 0.92) revealPhase(el, true);
        }
      });
    });
  }
  function animateProgressView() {
    if (!progSec || !isVisible(progSec)) return;
    var fill = document.getElementById('progFill');
    var kpis = q('.prog-kpi', progSec);
    var nodes = q('.prog-node', progSec);
    var aside = progSec.querySelector('.prog-rail-aside');
    if (fill) gsap.fromTo(fill, { scaleX: 0 }, { scaleX: 1, duration: 1.0, ease: 'power3.out', overwrite: true });
    if (kpis.length) gsap.fromTo(kpis, { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.08, ease: EASE, overwrite: true });
    q('[data-pcount]', progSec).forEach(function (n) {
      var end = parseFloat(n.getAttribute('data-pcount')), o = { v: 0 };
      gsap.to(o, { v: end, duration: 1.2, ease: 'power2.out', onUpdate: function () { n.textContent = Math.round(o.v); }, onComplete: function () { n.textContent = end; } });
    });
    if (nodes.length) gsap.fromTo(nodes, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.55, stagger: 0.08, ease: EASE, overwrite: true });
    if (aside) gsap.fromTo(aside, { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 0.78, delay: 0.12, ease: EASE, overwrite: true, clearProps: 'transform' });
    /* immediately reveal any phase already in initial viewport */
    var vh = window.innerHeight;
    q('.prog-phase', progSec).forEach(function (el) {
      if (el.getBoundingClientRect().top < vh * 0.95) revealPhase(el, true);
    });
  }
  if (progSec && isVisible(progSec)) animateProgressView();

  /* ---------- 4c. Research page: immediate banner KPIs + scroll-reactive domain blocks ---------- */
  var resSec = document.getElementById('research');
  if (resSec) {
    q('.res-block', resSec).forEach(function (el) {
      gsap.set(el, { autoAlpha: 0, y: 40, scale: 0.98 });
      var showRes = function () { gsap.to(el, { autoAlpha: 1, y: 0, scale: 1, duration: 0.78, ease: EASE, overwrite: true, clearProps: 'transform' }); };
      ST.create({
        trigger: el, start: 'clamp(top 95%)', once: true,
        onEnter: function () { if (isVisible(el)) showRes(); },
        onRefresh: function (self) {
          if (!isVisible(el)) return;
          if (self.progress > 0 || el.getBoundingClientRect().top < window.innerHeight * 0.96) showRes();
        }
      });
    });
  }
  function animateResearchView() {
    if (!resSec || !isVisible(resSec)) return;
    var kpis = q('.res-kpis .prog-kpi', resSec);
    if (kpis.length) gsap.fromTo(kpis, { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.08, ease: EASE, overwrite: true });
    var vh = window.innerHeight;
    q('.res-block', resSec).forEach(function (el) {
      if (el.getBoundingClientRect().top < vh * 0.95) gsap.to(el, { autoAlpha: 1, y: 0, scale: 1, duration: 0.7, ease: EASE, overwrite: true, clearProps: 'transform' });
    });
  }
  if (resSec && isVisible(resSec)) animateResearchView();

  /* ---------- 4d. People page: Sample 1 — 3D Perspective Tilt + Gold Cursor Spotlight ---------- */
  var pplSec = document.getElementById('people');
  if (pplSec) {
    var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    q('.pcard', pplSec).forEach(function (el, idx) {
      var img = el.querySelector('.ava img');
      gsap.set(el, { autoAlpha: 0, y: 36, scale: 0.95 });
      if (img) gsap.set(img, { scale: 1.12 });
      var showCard = function (fast) {
        gsap.to(el, { autoAlpha: 1, y: 0, scale: 1, duration: fast ? 0.6 : 0.72, delay: fast ? 0.05 : (idx % 3) * 0.08, ease: EASE, overwrite: true, clearProps: 'transform' });
        if (img) gsap.to(img, { scale: 1, duration: 0.95, delay: fast ? 0.08 : (idx % 3) * 0.08 + 0.06, ease: 'power2.out', overwrite: true, clearProps: 'transform' });
      };
      ST.create({
        trigger: el, start: 'clamp(top 95%)', once: true,
        onEnter: function () { if (isVisible(el)) showCard(false); },
        onRefresh: function (self) {
          if (!isVisible(el)) return;
          if (self.progress > 0 || el.getBoundingClientRect().top < window.innerHeight * 0.96) showCard(true);
        }
      });
      if (finePointer) {
        var maxTilt = el.classList.contains('wide') ? 7 : 11;
        el.addEventListener('pointermove', function (e) {
          var r = el.getBoundingClientRect();
          var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
          el.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
          el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
          el.style.transform = 'rotateX(' + ((0.5 - y) * maxTilt).toFixed(2) + 'deg) rotateY(' + ((x - 0.5) * maxTilt).toFixed(2) + 'deg) translateY(-5px)';
        });
        el.addEventListener('pointerleave', function () { el.style.transform = ''; });
      }
    });
  }
  function animatePeopleView() {
    if (!pplSec || !isVisible(pplSec)) return;
    var kpis = q('.ppl-kpis .prog-kpi', pplSec);
    if (kpis.length) gsap.fromTo(kpis, { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.08, ease: EASE, overwrite: true });
    var vh = window.innerHeight;
    q('.pcard', pplSec).forEach(function (el) {
      if (el.getBoundingClientRect().top < vh * 0.95) {
        var img = el.querySelector('.ava img');
        gsap.to(el, { autoAlpha: 1, y: 0, scale: 1, duration: 0.7, ease: EASE, overwrite: true, clearProps: 'transform' });
        if (img) gsap.to(img, { scale: 1, duration: 0.9, ease: 'power2.out', overwrite: true, clearProps: 'transform' });
      }
    });
  }
  if (pplSec && isVisible(pplSec)) animatePeopleView();

  /* ---------- 5. Architecture diagram draws itself on scroll ---------- */
  var dia = document.querySelector('.x-diagram');
  if (dia) {
    var paths = q('g[stroke] path', dia);
    var tl = gsap.timeline({ defaults: { ease: 'none' } });
    gsap.set(q('.b rect', dia), { transformBox: 'fill-box', transformOrigin: '50% 50%', scale: 0.4, autoAlpha: 0 });
    gsap.set(q('text', dia), { autoAlpha: 0 });
    var solid = paths[0];
    if (solid) {
      var len = solid.getTotalLength();
      gsap.set(solid, { strokeDasharray: len, strokeDashoffset: len });
    }
    gsap.set(paths.slice(1), { autoAlpha: 0 });
    tl.to(q('.b .hub', dia), { scale: 1, autoAlpha: 1, duration: 1 }, 0)
      .to(q('.h', dia), { autoAlpha: 1, duration: 0.6 }, 0.6)
      .to(solid, { strokeDashoffset: 0, duration: 2 }, 0.8)
      .to(q('.b rect:not(.hub)', dia), { scale: 1, autoAlpha: 1, duration: 1, stagger: 0.25 }, 1.4)
      .to(q('text:not(.h)', dia), { autoAlpha: 1, duration: 1, stagger: 0.1 }, 2.2)
      .to(paths.slice(1), { autoAlpha: 1, duration: 1, stagger: 0.3 }, 3);
    ST.create({ trigger: dia, start: 'top 85%', end: 'bottom 55%', scrub: 0.8, animation: tl });
  }

  /* ---------- 6. Balloon ascent: only balloon expands in low pressure; CubeSat stays constant size ---------- */
  var bal = document.querySelector('.bal');
  var balEnv = document.querySelector('.bal-env');
  if (bal && balEnv) {
    var card = bal.closest('.viz-card');
    bal.classList.add('sa-scrub');
    var host = card.querySelector('.st');
    var alt = document.createElement('div'); alt.className = 'alt-read'; alt.setAttribute('aria-hidden', 'true'); alt.textContent = 'ALT 0 km · 1013 hPa';
    host.appendChild(alt);
    var balState = { p: 0 };
    function applyBal() {
      var p = balState.p;
      gsap.set(bal, { y: -116 * p });
      /* exponential expansion as pressure drops with altitude; CubeSat payload stays fixed size */
      var sc = 0.45 + 0.95 * Math.pow(p, 1.35);
      gsap.set(balEnv, { scale: sc, svgOrigin: '282 226' });
      var km = Math.round(p * 40);
      var hpa = Math.max(3, Math.round(1013 * Math.exp(-km / 7.2)));
      alt.textContent = 'ALT ' + km + ' km · ' + hpa + ' hPa';
    }
    var balTl = gsap.timeline({ repeat: -1, yoyo: true, repeatDelay: 0.8 });
    balTl.to(balState, { p: 1, duration: 6.5, ease: 'power1.inOut', onUpdate: applyBal });
    applyBal();
  }

  /* ---------- 7. Gallery: image wipe + zoom settle + card entrance ---------- */
  q('.gallery-grid .card').forEach(function (c, i) {
    var img = c.querySelector('img');
    gsap.set(c, { autoAlpha: 0, y: 90, rotate: i % 2 ? 2.2 : -2.2 });
    var showCard = function () { gsap.to(c, { autoAlpha: 1, y: 0, rotate: 0, duration: 1.1, ease: 'power4.out', overwrite: true, clearProps: 'transform' }); };
    ST.create({
      trigger: c, start: 'clamp(top 90%)',
      onEnter: showCard,
      onEnterBack: showCard,
      onLeaveBack: function () { gsap.to(c, { autoAlpha: 0, y: 90, rotate: i % 2 ? 2.2 : -2.2, duration: 0.4, overwrite: true }); },
      onRefresh: function (self) {
        if (!isVisible(c)) return;
        if (self.progress > 0 || c.getBoundingClientRect().top < window.innerHeight * 0.92) gsap.set(c, { autoAlpha: 1, y: 0, rotate: 0, clearProps: 'transform' });
      }
    });
    if (img) {
      gsap.fromTo(img, { scale: 1.25 }, {
        scale: 1, ease: 'none',
        scrollTrigger: { trigger: c, start: 'top 95%', end: 'bottom 40%', scrub: 0.6 }
      });
      gsap.fromTo(c.querySelector('.zoom'), { clipPath: 'inset(0 0 100% 0)' }, {
        clipPath: 'inset(0 0 0% 0)', duration: 1.2, ease: 'power3.inOut',
        scrollTrigger: { trigger: c, start: 'clamp(top 85%)', toggleActions: 'play none none reverse' }
      });
    }
  });

  /* ---------- 8. Department heading: horizontal drift on scroll ---------- */
  var dept = document.querySelector('.dept h2');
  if (dept) gsap.fromTo(dept, { x: 90 }, { x: -30, ease: 'none', scrollTrigger: { trigger: '#department', start: 'top bottom', end: 'bottom top', scrub: true } });

  /* ---------- 9. Footer wordmark: letters rise, scrubbed ---------- */
  var mark = document.querySelector('.foot .hello .big');
  if (mark) {
    var chars = split(mark, true);
    gsap.fromTo(chars, { yPercent: 120 }, {
      yPercent: 0, ease: 'power3.out', stagger: 0.06,
      scrollTrigger: { trigger: mark, start: 'top 105%', end: 'top 70%', scrub: 0.6 }
    });
  }

  /* ---------- 10. Gentle parallax drift on section headings ---------- */
  mm.add('(min-width: 821px)', function () {
    q('.sec h2').forEach(function (h) {
      if (h.closest('#department') || h.closest('#mission')) return;
      gsap.to(h, { y: -28, ease: 'none', scrollTrigger: { trigger: h, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
  });

  /* ---------- layout refresh (fonts / images / viewport resize / view switches) ---------- */
  function syncBatches() {
    var vh = window.innerHeight;
    batched.forEach(function (b) {
      b.els.forEach(function (el) {
        if (!isVisible(el)) return;
        if (el.getBoundingClientRect().top < vh * 0.94) {
          gsap.set(el, { autoAlpha: 1, y: 0, x: 0, scale: 1, rotate: 0, clearProps: b.clear ? 'transform' : '' });
        }
      });
    });
  }
  ST.addEventListener('refresh', syncBatches);
  function refresh() { ST.refresh(); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
  window.addEventListener('load', function () { setTimeout(refresh, 300); });
  window.addEventListener('bd:view', function (ev) {
    setTimeout(refresh, 40);
    if (ev.detail === 'progress') animateProgressView();
    if (ev.detail === 'research') animateResearchView();
    if (ev.detail === 'people') animatePeopleView();
  });
  var lastW = window.innerWidth, rTimer;
  window.addEventListener('resize', function () {
    if (window.innerWidth === lastW) return;
    lastW = window.innerWidth;
    clearTimeout(rTimer);
    rTimer = setTimeout(refresh, 150);
  });
})();
