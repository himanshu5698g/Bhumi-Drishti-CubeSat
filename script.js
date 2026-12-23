(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 1. Mobile Burger Menu */
  var burger = document.getElementById('burger');
  var nav = document.getElementById('siteNav');
  if (burger && nav) {
    function setMenu(open) {
      burger.classList.toggle('open', open);
      nav.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }
    burger.addEventListener('click', function () { setMenu(!nav.classList.contains('open')); });
    nav.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
    window.addEventListener('resize', function () { if (window.innerWidth > 820) setMenu(false); });
  }

  /* 2. Scroll Reveals */
  root.classList.add('js');
  var items = document.querySelectorAll('.rv');
  items.forEach(function (el) {
    var n = 0, s = el.previousElementSibling;
    while (s && n < 5) { if (s.classList.contains('rv')) n++; s = s.previousElementSibling; }
    el.style.setProperty('--i', reduce ? 0 : n);
  });
  function reveal(el) {
    el.classList.add('in');
    setTimeout(function () { el.classList.remove('rv', 'in'); el.style.removeProperty('--i'); }, 1000);
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { reveal(e.target); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(reveal);
  }

  /* 2b. Multi-view Hash Router (or fallback scroll-spy on standalone pages) */
  var views = Array.prototype.slice.call(document.querySelectorAll('.view[data-view]'));
  if (views.length) {
    var ROUTES = [
      { id: 'home', label: 'Home' },
      { id: 'about', label: 'About Us' },
      { id: 'mission', label: 'Mission & Technology' },
      { id: 'progress', label: 'Development Progress' },
      { id: 'research', label: 'Research & Applications' },
      { id: 'gallery', label: 'Gallery & Media' },
      { id: 'people', label: 'People' },
      { id: 'join', label: 'Get Involved' }
    ];
    var routeIds = ROUTES.map(function (r) { return r.id; });
    var navLinks = nav ? Array.prototype.slice.call(nav.querySelectorAll('a[href^="#"]')) : [];
    var pnavPrev = document.getElementById('pnavPrev');
    var pnavNext = document.getElementById('pnavNext');
    var currentView = null;

    function resolveView(hash) {
      var h = (hash || '').replace(/^#/, '').toLowerCase();
      if (!h || h === 'top' || h === 'home') return 'home';
      if (h === 'department') return 'people';
      return routeIds.indexOf(h) !== -1 ? h : 'home';
    }

    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

    function scrollTopNow() {
      var prevBehavior = root.style.scrollBehavior;
      root.style.scrollBehavior = 'auto';
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      setTimeout(function () { root.style.scrollBehavior = prevBehavior; }, 0);
    }

    function applyView(id, instantScroll) {
      var changed = currentView !== id;
      currentView = id;
      views.forEach(function (v) {
        var name = v.getAttribute('data-view');
        var show = (name === id) || (id === 'home' && name === 'about');
        v.classList.toggle('is-active', show);
      });
      navLinks.forEach(function (a) {
        var on = a.getAttribute('href') === '#' + id;
        a.classList.toggle('active', on);
        if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });

      var idx = routeIds.indexOf(id);
      if (pnavPrev && pnavNext) {
        if (idx > 0) {
          var prev = ROUTES[idx - 1];
          pnavPrev.hidden = false;
          pnavPrev.setAttribute('href', '#' + prev.id);
          pnavPrev.innerHTML = '<small>PREVIOUS</small><strong>← ' + prev.label + '</strong>';
        } else {
          pnavPrev.hidden = true;
        }
        var nextIdx = id === 'home' ? 2 : (idx < ROUTES.length - 1 ? idx + 1 : 0);
        var next = ROUTES[nextIdx];
        pnavNext.hidden = false;
        pnavNext.setAttribute('href', '#' + next.id);
        pnavNext.innerHTML = '<small>' + (idx < ROUTES.length - 1 ? 'NEXT' : 'BACK TO START') + '</small><strong>' + next.label + ' →</strong>';
      }

      if (changed || instantScroll) scrollTopNow();

      window.BD_ACTIVE_VIEW = id;
      requestAnimationFrame(function () {
        if (changed || instantScroll) scrollTopNow();
        window.dispatchEvent(new CustomEvent('bd:view', { detail: id }));
        window.dispatchEvent(new Event('resize'));
      });
    }

    function onRouteEvent() { applyView(resolveView(location.hash), true); }
    window.addEventListener('hashchange', onRouteEvent);
    window.addEventListener('popstate', onRouteEvent);
    document.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
      if (!a) return;
      var h = a.getAttribute('href');
      if (h === '#top') return;
      var target = resolveView(h);
      if (routeIds.indexOf(target) !== -1) {
        e.preventDefault();
        var nextHash = '#' + target;
        if (location.hash !== nextHash) {
          if (history.pushState) history.pushState(null, '', nextHash);
          else location.hash = nextHash;
        }
        applyView(target, true);
      }
    });
    applyView(resolveView(location.hash), false);
  } else if ('IntersectionObserver' in window && nav) {
    var links = {};
    nav.querySelectorAll('a[href^="#"]').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting || !links[e.target.id]) return;
        Object.keys(links).forEach(function (k) {
          var on = k === e.target.id;
          links[k].classList.toggle('active', on);
          if (on) links[k].setAttribute('aria-current', 'true'); else links[k].removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(links).forEach(function (k) { var sec = document.getElementById(k); if (sec) spy.observe(sec); });
  }

  /* 2b-ii. Interactive Mission Architecture Diagram */
  var maNodes = Array.prototype.slice.call(document.querySelectorAll('.ma-node'));
  if (maNodes.length) {
    var maDetails = {
      obc: { k: 'CENTRAL AVIONICS', t: 'Onboard Computer', p: 'Central processor coordinating sensor acquisition, flight logging, and subsystem communication.', tags: ['Flight Controller', 'I²C / SPI / UART', 'Data Logging'] },
      sensors: { k: '01 / MEASUREMENT', t: 'Sensor Subsystem', p: 'Captures motion, orientation, magnetic field, barometric pressure, and ambient temperature.', tags: ['IMU', 'Magnetometer', 'Barometer', 'Temperature'] },
      gnss: { k: '02 / POSITIONING', t: 'GNSS Navigation', p: 'Provides real-time coordinates, altitude, and timing for flight tracking and payload recovery.', tags: ['GNSS Receiver', 'Position', 'Altitude'] },
      payload: { k: '03 / MISSION INSTRUMENT', t: 'Payload', p: 'Optical imaging and environmental sensing instruments for Earth observation and Edge AI trials.', tags: ['Optical Imaging', 'Edge AI', 'Sensing'] },
      comms: { k: '04 / TELEMETRY', t: 'LoRa Communication', p: 'Long-range radio downlink transmitting live sensor packets and health status to ground.', tags: ['LoRa RF', 'Telemetry', 'Downlink'] },
      eps: { k: '05 / POWER MANAGEMENT', t: 'Electrical Power System', p: 'Manages the rechargeable Li-ion pack, BMS protection, voltage/current sensing, and regulated rails.', tags: ['Li-ion Pack', 'BMS', 'Regulated Rails'] },
      ground: { k: '06 / OFFBOARD SEGMENT', t: 'Ground Station', p: 'Decodes incoming LoRa packets for live mission telemetry display and post-flight analysis.', tags: ['LoRa Receiver', 'Live Dashboard', 'Analysis'] }
    };
    var dK = document.getElementById('detail-kicker'), dT = document.getElementById('detail-title'), dP = document.getElementById('detail-copy'), dTags = document.getElementById('detail-tags');
    function selectMaNode(id) {
      var d = maDetails[id]; if (!d) return;
      maNodes.forEach(function (n) { n.classList.toggle('active', n.dataset.id === id); });
      if (dK) dK.textContent = d.k;
      if (dT) dT.textContent = d.t;
      if (dP) dP.textContent = d.p;
      if (dTags) {
        dTags.innerHTML = '';
        d.tags.forEach(function (txt) {
          var sp = document.createElement('span'); sp.className = 'ma-pill'; sp.textContent = txt; dTags.appendChild(sp);
        });
      }
      if (window.gsap && !reduce) {
        window.gsap.fromTo([dK, dT, dP], { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.42, stagger: 0.05, ease: 'power3.out', overwrite: true });
        if (dTags) window.gsap.fromTo(dTags.children, { autoAlpha: 0, scale: 0.88, y: 8 }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.38, stagger: 0.05, delay: 0.12, ease: 'back.out(1.6)', overwrite: true });
      }
    }
    maNodes.forEach(function (n) {
      n.addEventListener('click', function () { selectMaNode(n.dataset.id); });
      n.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectMaNode(n.dataset.id); } });
    });
    document.querySelectorAll('.ma-jump').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var el = document.getElementById(btn.getAttribute('data-jump'));
        if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      });
    });
  }

  /* 2c. Gallery lightbox */
  var lb = document.getElementById('lightbox');
  if (lb && lb.showModal) {
    var lbImg = lb.querySelector('img'), lbCap = lb.querySelector('p');
    document.querySelectorAll('.zoom').forEach(function (b) {
      b.addEventListener('click', function () {
        var im = b.querySelector('img'), fc = b.parentNode.querySelector('figcaption');
        lbImg.src = im.currentSrc || im.src; lbImg.alt = im.alt;
        lbCap.textContent = fc ? fc.textContent : '';
        lb.showModal();
      });
    });
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target.classList.contains('lb-close')) lb.close(); });
  } else {
    document.querySelectorAll('.zoom').forEach(function (b) { b.style.cursor = 'default'; });
  }

  /* 3. Join / Contact Form (Ground-Station Uplink Terminal + FormSubmit AJAX + fallback) */
  var form = document.getElementById('joinForm');
  var status = document.getElementById('formStatus');
  var joinModes = document.getElementById('joinModes');
  var joinInterest = document.getElementById('joinInterest');

  if (joinModes && joinInterest) {
    var modeChips = joinModes.querySelectorAll('.join-chip');
    modeChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        modeChips.forEach(function (c) {
          var on = c === chip;
          c.classList.toggle('is-active', on);
          c.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        joinInterest.value = chip.getAttribute('data-mode') || chip.textContent.trim();
        if (status) {
          status.style.color = '#5fe08a';
          status.textContent = '// Channel routed: ' + joinInterest.value;
        }
      });
    });
  }

  /* Global gold cursor-spotlight tracker for all cards & panels across the site */
  var SPOT_SEL = [
    '.ab-panel', '.ab-pillar', '.ab-stat',
    '.ma-diag-card', '.ma-detail-card', '.ma-3d-card', '.ma-sub-card',
    '.prog-phase', '.prog-telemetry-card', '.prog-sim', '.prog-reel-link',
    '.res-block',
    '.prism-feature', '.reel-card', '.gallery-grid .card',
    '.people-view .pcard',
    '.join-form-card', '.join-status-bar'
  ].join(', ');

  if (window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.addEventListener('pointermove', function (e) {
      var el = e.target && e.target.closest ? e.target.closest(SPOT_SEL) : null;
      if (!el) return;
      var r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      el.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  }

  window.addEventListener('bd:view', function (ev) {
    if (ev && ev.detail && ev.detail.view === 'join') {
      document.querySelectorAll('#join .join-anim').forEach(function (el) {
        el.style.animation = 'none';
        void el.offsetWidth;
        el.style.animation = '';
      });
    }
  });

  if (form && status) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = form.querySelector('button[type="submit"]');
      var data = new FormData(form);
      var name = String(data.get('name') || '').trim();
      var email = String(data.get('email') || '').trim();
      var interest = String(data.get('interest') || 'Join the Team').trim();
      var message = String(data.get('message') || '').trim();
      var subject = 'Bhumi-Drishti Inquiry (' + interest + ')';
      var plainBody = 'Name: ' + name + '\nEmail: ' + email + '\nChannel: ' + interest + '\n\n' + message;

      if (btn) { btn.disabled = true; btn.textContent = 'TRANSMITTING…'; }
      status.style.color = '#f3e4b8';
      status.textContent = '// Transmitting packet to official@bhumidrishti.in…';

      fetch('https://formsubmit.co/ajax/official@bhumidrishti.in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          name: name,
          email: email,
          _replyto: email,
          interest: interest,
          message: message,
          _subject: subject,
          _template: 'table',
          _captcha: 'false'
        })
      })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (json) {
            if (!res.ok || json.success === 'false' || json.success === false) {
              throw new Error(json.message || 'Delivery failed');
            }
            return json;
          });
        })
        .then(function () {
          status.style.color = '#5fe08a';
          status.textContent = '✓ Packet received at official@bhumidrishti.in! Thank you for reaching out.';
          form.reset();
          if (joinInterest && joinModes) {
            var activeChip = joinModes.querySelector('.join-chip.is-active');
            if (activeChip) joinInterest.value = activeChip.getAttribute('data-mode') || 'Join the Team';
          }
        })
        .catch(function () {
          var qSub = encodeURIComponent(subject);
          var qBody = encodeURIComponent(plainBody);
          var gmailUrl = 'https://mail.google.com/mail/?view=cm&fs=1&to=official@bhumidrishti.in&su=' + qSub + '&body=' + qBody;
          var mailtoUrl = 'mailto:official@bhumidrishti.in?subject=' + qSub + '&body=' + qBody;
          status.style.color = '#ff8c7a';
          status.innerHTML = 'Direct uplink could not connect. Send via <a href="' + gmailUrl + '" target="_blank" rel="noopener" style="text-decoration:underline;font-weight:700;">Gmail Web</a> or <a href="' + mailtoUrl + '" style="text-decoration:underline;font-weight:700;">Email App</a>.';
        })
        .finally(function () {
          if (btn) { btn.disabled = false; btn.textContent = 'TRANSMIT PACKET →'; }
        });
    });
  }

  /* 4. Interactive 3D Models (Three.js) */
  var THREE = window.THREE;
  if (THREE) {
    function col(h) { return new THREE.Color(h).convertSRGBToLinear(); }
    function std(h, r, m) { return new THREE.MeshStandardMaterial({ color: col(h), roughness: r == null ? 0.6 : r, metalness: m || 0 }); }
    function solarTex(c, r) {
      var s = 64, cv = document.createElement('canvas');
      cv.width = c * s; cv.height = r * s;
      var g = cv.getContext('2d');
      g.fillStyle = '#7f90b3'; g.fillRect(0, 0, cv.width, cv.height);
      g.fillStyle = '#1f3d8c';
      for (var i = 0; i < r; i++) for (var k = 0; k < c; k++) g.fillRect(k * s + 2, i * s + 2, s - 4, s - 4);
      var t = new THREE.CanvasTexture(cv);
      t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
      return t;
    }
    function box(w, h, d, m, x, y, z, p) {
      var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x || 0, y || 0, z || 0);
      if (p) p.add(b);
      return b;
    }

    function mountStage(el, build, o) {
      if (!el) return;
      var cv = el.querySelector('canvas'), r;
      try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { return; }
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      r.outputEncoding = THREE.sRGBEncoding;
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 0.95;
      r.setClearColor(0, 0);

      var sc = new THREE.Scene();
      var cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
      cam.position.set(0, 0.2, o.d);
      cam.lookAt(0, 0, 0);

      sc.add(new THREE.HemisphereLight(0xffffff, 0x2a3a30, 1));
      var k = new THREE.DirectionalLight(0xfff6e6, 1.7); k.position.set(4, 6, 6); sc.add(k);
      var rm = new THREE.DirectionalLight(0xbfd2c4, 0.9); rm.position.set(-6, 3, -5); sc.add(rm);

      var m = build(), sp = new THREE.Group(), ti = new THREE.Group();
      sp.add(m); ti.add(sp); ti.rotation.set(o.tx, 0, o.tz); sp.rotation.y = 0.6; sc.add(ti);

      var tick = m.userData.tick, dr = false, px = 0, py = 0, run = false, last = 0;
      function rn() { r.render(sc, cam); }
      function rs() {
        var w = el.clientWidth, h = el.clientHeight;
        if (!w || !h) return;
        r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); rn();
      }
      if (window.ResizeObserver) new ResizeObserver(rs).observe(el);
      rs();

      cv.style.cursor = 'grab'; cv.style.touchAction = 'pan-y';
      cv.addEventListener('pointerdown', function (e) {
        dr = true; px = e.clientX; py = e.clientY;
        try { cv.setPointerCapture(e.pointerId); } catch (x) {}
      });
      cv.addEventListener('pointermove', function (e) {
        if (!dr) return;
        sp.rotation.y += (e.clientX - px) * 0.01;
        ti.rotation.x = Math.max(-0.3, Math.min(1, ti.rotation.x + (e.clientY - py) * 0.006));
        px = e.clientX; py = e.clientY;
        if (reduce) rn();
      });
      cv.addEventListener('pointerup', function () { dr = false; });
      cv.addEventListener('pointercancel', function () { dr = false; });

      function lp(t) {
        if (!run) return;
        var dt = Math.min((t - last) / 1000, 0.05);
        last = t;
        if (!dr) sp.rotation.y += dt * 0.4;
        if (tick) tick(t);
        rn();
        requestAnimationFrame(lp);
      }
      function go() { if (run || reduce) return; run = true; last = performance.now(); requestAnimationFrame(lp); }
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (e) { e[0].isIntersecting ? go() : (run = false); }).observe(el);
      } else { go(); }
      window.addEventListener('bd:view', function () {
        if (el.offsetParent !== null) { rs(); go(); } else { run = false; }
      });
      if (reduce && tick) { tick(1500); rn(); }
    }

    function buildCubeSat(explode) {
      var g = new THREE.Group();
      var sand = std(0xD8D4C3, 0.55), cream = std(0xE8E6DC, 0.45, 0.1), pcb = std(0x2c5a43, 0.5, 0.2);
      var chip = std(0x15191d, 0.4, 0.3), batt = std(0x25408f, 0.45, 0.2), gold = std(0xC9A24A, 0.4, 0.4);
      var sol = new THREE.MeshStandardMaterial({ map: solarTex(3, 3), roughness: 0.45, metalness: 0.15 });

      var top = box(1.06, 0.05, 1.06, sand, 0, 0.53, 0, g);
      var bot = box(1.06, 0.05, 1.06, sand, 0, -0.53, 0, g);
      var boards = [0, 1, 2].map(function (i) {
        var b = box(0.86, 0.035, 0.86, pcb, 0, (i - 1) * 0.2, 0, g);
        box(0.3, 0.05, 0.3, chip, 0.12, 0.04, -0.1, b);
        box(0.16, 0.04, 0.2, gold, -0.22, 0.035, 0.2, b);
        return b;
      });
      var cells = [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]].map(function (p) {
        var c = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.55, 20), batt);
        c.position.set(p[0], -0.2, p[1]); g.add(c); c.userData.p = p; return c;
      });
      var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      var pan = dirs.map(function (d) {
        return box(d[0] ? 0.02 : 1, 1, d[1] ? 0.02 : 1, sol, d[0] * 0.52, 0, d[1] * 0.52, g);
      });
      var rails = [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(function (p) {
        var r = box(0.08, 1.05, 0.08, cream, p[0] * 0.5, 0, p[1] * 0.5, g);
        r.userData.p = p; return r;
      });
      var ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 8), cream);
      ant.position.set(0.25, 1.0, 0.25); g.add(ant);
      var tip = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 12), std(0xD4503E, 0.5));
      tip.position.set(0.25, 1.45, 0.25); g.add(tip);

      // Camera lens + status LED on the bottom plate (visible when exploded)
      var lens = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 24), std(0x0d1013, 0.2, 0.6));
      lens.position.set(-0.25, -0.58, -0.25); g.add(lens);
      var lensGlass = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), new THREE.MeshBasicMaterial({ color: col(0x3a6ea8) }));
      lensGlass.rotation.x = Math.PI / 2; lensGlass.position.set(-0.25, -0.615, -0.25); g.add(lensGlass);
      var beaconMat = new THREE.MeshBasicMaterial({ color: col(0xD4503E) });
      tip.material = beaconMat;

      // Deployed solar wings that slowly track the sun
      var wings = [-1, 1].map(function (s) {
          var hinge = new THREE.Group();
          hinge.position.set(s * 0.54, 0, 0); g.add(hinge);
          box(0.14, 0.04, 0.04, gold, s * 0.04, 0, 0, hinge);
          box(1.0, 0.02, 1.0, sol, s * 0.62, 0, 0, hinge);
          box(1.04, 0.012, 0.03, cream, s * 0.62, 0.012, 0.5, hinge);
          box(1.04, 0.012, 0.03, cream, s * 0.62, 0.012, -0.5, hinge);
          return hinge;
        });
      if (!explode) {
        g.userData.tick = function (t) {
          var sw = Math.sin(t / 1400) * 0.22;
          wings[0].rotation.x = sw; wings[1].rotation.x = sw;
          var on = (Math.sin(t / 240) > 0.55) ? 1.9 : 0.8;
          tip.scale.setScalar(on);
        };
      }

      if (explode) {
        // dashed axis guide that fades in as the stack separates
        var axisGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -1.6, 0), new THREE.Vector3(0, 1.7, 0)]);
        var axisMat = new THREE.LineDashedMaterial({ color: col(0xD8D4C3), dashSize: 0.07, gapSize: 0.07, transparent: true, opacity: 0 });
        var axis = new THREE.Line(axisGeo, axisMat); axis.computeLineDistances(); g.add(axis);

        // 9s cycle: hold assembled -> expand -> hold exploded -> collapse
        var ease = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
        g.userData.tick = function (t) {
          var c = (t / 1000) % 9, e;
          if (c < 1.2) e = 0;
          else if (c < 3.4) e = ease((c - 1.2) / 2.2);
          else if (c < 6) e = 1;
          else if (c < 8.2) e = 1 - ease((c - 6) / 2.2);
          else e = 0;
          // slight stagger: outer parts travel further and a little later
          var eo = ease(Math.max(0, Math.min(1, e * 1.15)));
          top.position.y = 0.53 + e * 1.05;
          bot.position.y = -0.53 - e * 1.05;
          boards.forEach(function (b, i) { b.position.y = (i - 1) * 0.2 * (1 + e * 1.9); b.rotation.y = e * (i - 1) * 0.35; });
          cells.forEach(function (c2) { c2.position.set(c2.userData.p[0], -0.38 - e * 0.85, c2.userData.p[1]); });
          pan.forEach(function (p, i) { p.position.set(dirs[i][0] * (0.52 + eo * 0.95), 0, dirs[i][1] * (0.52 + eo * 0.95)); });
          rails.forEach(function (r) { r.position.set(r.userData.p[0] * (0.5 + e * 0.6), 0, r.userData.p[1] * (0.5 + e * 0.6)); });
          wings.forEach(function (h, i) { h.position.x = (i ? 1 : -1) * (0.54 + eo * 0.95); h.rotation.x = Math.sin(t / 1400) * 0.22; });
          lens.position.y = bot.position.y - 0.05; lensGlass.position.y = bot.position.y - 0.085;
          ant.position.set(0.25, top.position.y + 0.5, 0.25);
          tip.position.set(0.25, top.position.y + 0.95, 0.25);
          tip.scale.setScalar(Math.sin(t / 240) > 0.55 ? 1.9 : 0.8);
          axisMat.opacity = e * 0.55;
          g.position.y = -0.35 + Math.sin(t / 900) * 0.035;
        };
        g.position.y = -0.35;
      }
      return g;
    }

    function createEarthMaps() {
      var W = 2048, H = 1024, K = W / 1024;
      var rs = 7;
      function rn() { rs = (rs * 16807) % 2147483647; return (rs - 1) / 2147483646; }

      var colCv = document.createElement('canvas');
      colCv.width = W; colCv.height = H;
      var g = colCv.getContext('2d');

      var specCv = document.createElement('canvas');
      specCv.width = W; specCv.height = H;
      var sg = specCv.getContext('2d');

      var ocean = g.createLinearGradient(0, 0, 0, H);
      ocean.addColorStop(0, '#132d4a');
      ocean.addColorStop(0.2, '#0f365c');
      ocean.addColorStop(0.5, '#0b4470');
      ocean.addColorStop(0.8, '#0f365c');
      ocean.addColorStop(1, '#132d4a');
      g.fillStyle = ocean;
      g.fillRect(0, 0, W, H);

      sg.fillStyle = '#9aa8b5';
      sg.fillRect(0, 0, W, H);

      function toXY(lon, lat) {
        return [((lon + 180) / 360) * W, ((90 - lat) / 180) * H];
      }

      var landmasses = [
        // North America
        [[-168,66],[-162,55],[-140,60],[-125,49],[-124,40],[-117,32],[-105,20],[-92,15],[-83,9],[-78,9],[-83,15],[-88,21],[-97,22],[-95,29],[-82,25],[-80,32],[-75,39],[-66,45],[-55,47],[-64,58],[-78,62],[-94,69],[-128,70],[-156,71]],
        // Greenland
        [[-44,60],[-22,70],[-18,81],[-52,82],[-72,77],[-54,68]],
        // South America
        [[-78,9],[-72,11],[-61,10],[-50,0],[-35,-6],[-39,-18],[-48,-27],[-58,-38],[-68,-54],[-74,-52],[-72,-35],[-71,-18],[-81,-5],[-79,2]],
        // Africa
        [[-17,15],[-6,36],[10,37],[25,32],[33,31],[43,12],[51,12],[41,-2],[40,-15],[33,-26],[20,-35],[15,-26],[12,-6],[9,4],[-8,5],[-17,15]],
        // Madagascar
        [[49,-12],[50,-16],[47,-25],[44,-24],[45,-16]],
        // Europe
        [[-9,37],[-9,43],[-2,43],[-4,48],[2,51],[8,54],[10,58],[5,61],[18,69],[30,70],[42,67],[60,68],[60,50],[42,45],[28,41],[22,37],[16,38],[12,44],[5,43],[-5,36]],
        // UK & Ireland
        [[-6,50],[1,51],[-2,58],[-6,57]],
        // Asia (including India & SE Asia)
        [[27,41],[40,42],[48,30],[59,23],[50,13],[35,28],[36,37],[45,42],[60,50],[60,68],[85,73],[110,74],[140,72],[172,66],[160,56],[140,54],[130,42],[122,40],[121,31],[114,22],[108,16],[103,2],[98,16],[90,22],[80,8],[77,8],[72,21],[67,25],[60,25],[56,26]],
        // Sri Lanka
        [[80,9.5],[82,7.5],[80.5,6],[79.7,7.5]],
        // Japan
        [[130,31],[136,34],[141,38],[145,44],[140,42],[135,36],[130,33]],
        // Indonesia / Borneo / Sumatra
        [[95,5],[105,-6],[115,-8],[114,-7],[104,-4],[98,3]],
        [[109,1],[118,5],[116,-3],[110,-2]],
        // Australia
        [[114,-22],[122,-18],[131,-12],[136,-12],[142,-11],[153,-26],[150,-37],[140,-38],[131,-32],[115,-34],[113,-26]],
        // New Zealand
        [[173,-35],[178,-38],[172,-44],[167,-46],[171,-41]],
        // Antarctica
        [[-180,-72],[-120,-74],[-60,-64],[0,-70],[60,-68],[120,-67],[180,-72],[180,-90],[-180,-90]]
      ];

      function roughen(pts) {
        var out = [], n = pts.length;
        function split(a, b, d) {
          if (!d) return;
          var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy) || 1, o = (rn() - 0.5) * l * 0.3;
          var m = [(a[0] + b[0]) / 2 - dy / l * o, (a[1] + b[1]) / 2 + dx / l * o];
          split(a, m, d - 1); out.push(m); split(m, b, d - 1);
        }
        for (var i = 0; i < n; i++) {
          var a = pts[i], b = pts[(i + 1) % n];
          out.push(a);
          if ((Math.abs(a[0]) === 180 && a[0] === b[0]) || (a[1] === -90 && b[1] === -90)) continue;
          split(a, b, 4);
        }
        return out;
      }
      landmasses = landmasses.map(roughen);

      function drawPoly(ctx, pts) {
        ctx.beginPath();
        pts.forEach(function (p, i) {
          var xy = toXY(p[0], p[1]);
          if (i === 0) ctx.moveTo(xy[0], xy[1]);
          else ctx.lineTo(xy[0], xy[1]);
        });
        ctx.closePath();
      }

      g.save();
      g.strokeStyle = 'rgba(42, 145, 168, 0.45)';
      g.lineWidth = 12 * K;
      g.lineJoin = 'round';
      landmasses.forEach(function (pts) { drawPoly(g, pts); g.stroke(); });
      g.restore();

      landmasses.forEach(function (pts, idx) {
        drawPoly(g, pts);
        var isIce = (idx === 1 || idx === landmasses.length - 1);
        g.fillStyle = isIce ? '#e9eee8' : '#3d6b47';
        g.fill();

        drawPoly(sg, pts);
        sg.fillStyle = isIce ? '#303030' : '#0a0a0a';
        sg.fill();
      });

      g.save();
      g.beginPath();
      landmasses.forEach(function (pts) {
        pts.forEach(function (p, i) {
          var xy = toXY(p[0], p[1]);
          if (i === 0) g.moveTo(xy[0], xy[1]);
          else g.lineTo(xy[0], xy[1]);
        });
        g.closePath();
      });
      g.clip();

      function biome(lon, lat, rx, ry, color) {
        rx *= K; ry *= K;
        var xy = toXY(lon, lat);
        var rad = g.createRadialGradient(xy[0], xy[1], 2, xy[0], xy[1], Math.max(rx, ry));
        rad.addColorStop(0, color);
        rad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rad;
        g.beginPath();
        g.ellipse(xy[0], xy[1], rx, ry, 0, 0, Math.PI * 2);
        g.fill();
      }

      for (var q = 0; q < 1500; q++) {
        var bx = rn() * W, by = H * 0.1 + rn() * H * 0.74, br = (3 + rn() * 17) * K, t = rn();
        var cc = t < 0.4 ? 'rgba(26,66,36,' : t < 0.7 ? 'rgba(92,124,62,' : t < 0.88 ? 'rgba(150,130,84,' : 'rgba(34,54,30,';
        var gr = g.createRadialGradient(bx, by, 0, bx, by, br);
        gr.addColorStop(0, cc + '0.32)'); gr.addColorStop(1, cc + '0)');
        g.fillStyle = gr; g.fillRect(bx - br, by - br, br * 2, br * 2);
      }
      drawPoly(g, landmasses[1]); g.fillStyle = 'rgba(233,238,232,.92)'; g.fill();

      // Deserts
      biome(12, 23, 85, 34, 'rgba(204, 179, 126, 0.92)');
      biome(46, 23, 42, 24, 'rgba(209, 184, 132, 0.9)');
      biome(65, 38, 65, 28, 'rgba(182, 165, 118, 0.8)');
      biome(132, -25, 48, 26, 'rgba(196, 134, 88, 0.85)');
      biome(-112, 34, 34, 22, 'rgba(184, 156, 112, 0.78)');

      // Tropical forests
      biome(-62, -4, 52, 34, 'rgba(34, 88, 46, 0.85)');
      biome(22, 0, 38, 28, 'rgba(36, 92, 48, 0.8)');
      biome(79, 18, 26, 24, 'rgba(54, 112, 62, 0.75)');
      biome(102, 12, 34, 26, 'rgba(38, 96, 52, 0.8)');

      // Himalayas & northern snow
      biome(86, 31, 44, 14, 'rgba(240, 244, 248, 0.88)');
      biome(95, 68, 120, 22, 'rgba(220, 230, 232, 0.65)');
      biome(-115, 66, 90, 22, 'rgba(220, 230, 232, 0.65)');
      g.restore();

      var bCv = document.createElement('canvas');
      bCv.width = W; bCv.height = H;
      var bg = bCv.getContext('2d');
      landmasses.forEach(function (pts) { drawPoly(bg, pts); bg.fillStyle = '#484848'; bg.fill(); });
      bg.globalCompositeOperation = 'source-atop';
      for (var bi = 0; bi < 1800; bi++) {
        var qx = rn() * W, qy = rn() * H, qr = (3 + rn() * 14) * K, lt = rn() < 0.5 ? '255,255,255,' : '0,0,0,';
        var qg = bg.createRadialGradient(qx, qy, 0, qx, qy, qr);
        qg.addColorStop(0, 'rgba(' + lt + '0.3)'); qg.addColorStop(1, 'rgba(' + lt + '0)');
        bg.fillStyle = qg; bg.fillRect(qx - qr, qy - qr, qr * 2, qr * 2);
      }
      bg.strokeStyle = 'rgba(255,255,255,.6)'; bg.lineWidth = 8 * K; bg.lineCap = 'round'; bg.lineJoin = 'round';
      bg.shadowColor = '#fff'; bg.shadowBlur = 14 * K;
      [[[-70,10],[-75,-5],[-71,-20],[-70,-35],[-72,-50]], [[-120,58],[-115,48],[-108,38],[-106,30]], [[70,36],[80,32],[90,28],[100,27]]].forEach(function (ln) {
        bg.beginPath();
        ln.forEach(function (pt, i) { var xy = toXY(pt[0], pt[1]); if (i) bg.lineTo(xy[0], xy[1]); else bg.moveTo(xy[0], xy[1]); });
        bg.stroke();
      });
      bg.shadowBlur = 0;
      bg.globalCompositeOperation = 'destination-over';
      bg.fillStyle = '#000'; bg.fillRect(0, 0, W, H);

      // Cloud Layer
      var cldCv = document.createElement('canvas');
      cldCv.width = W; cldCv.height = H;
      var cg = cldCv.getContext('2d');
      for (var cI = 0; cI < 90; cI++) {
        var ccx = rn() * W, ccy = H * 0.12 + rn() * H * 0.76, cn = 10 + Math.floor(rn() * 14), spread = (30 + rn() * 70) * K;
        for (var cJ = 0; cJ < cn; cJ++) {
          var px = ccx + (rn() - 0.5) * spread * 2.4, py = ccy + (rn() - 0.5) * spread * 0.7, pr = (7 + rn() * 24) * K, al = 0.16 + rn() * 0.22;
          [0, -W, W].forEach(function (o) {
            var X = px + o;
            if (X < -pr * 2 || X > W + pr * 2) return;
            var gg = cg.createRadialGradient(X, py, 0, X, py, pr);
            gg.addColorStop(0, 'rgba(255,255,255,' + al + ')'); gg.addColorStop(1, 'rgba(255,255,255,0)');
            cg.fillStyle = gg; cg.fillRect(X - pr, py - pr, pr * 2, pr * 2);
          });
        }
      }

      var map = new THREE.CanvasTexture(colCv); map.encoding = THREE.sRGBEncoding; map.anisotropy = 4;
      var spec = new THREE.CanvasTexture(specCv);
      var clouds = new THREE.CanvasTexture(cldCv); clouds.encoding = THREE.sRGBEncoding;
      var bump = new THREE.CanvasTexture(bCv);
      return { map: map, spec: spec, clouds: clouds, bump: bump };
    }

    window.BD_createEarthMaps = createEarthMaps;

    function buildEarthOrbit() {
      var rootGroup = new THREE.Group();
      var maps = createEarthMaps();

      var earthTilt = new THREE.Group();
      earthTilt.rotation.z = 23.4 * Math.PI / 180;
      rootGroup.add(earthTilt);

      var earthMat = new THREE.MeshPhongMaterial({
        map: maps.map,
        specularMap: maps.spec,
        bumpMap: maps.bump,
        bumpScale: 0.035,
        specular: new THREE.Color(0x5a8db8),
        shininess: 34
      });
      var earth = new THREE.Mesh(new THREE.SphereGeometry(1.15, 64, 64), earthMat);
      earthTilt.add(earth);

      var cloudMesh = new THREE.Mesh(
        new THREE.SphereGeometry(1.172, 48, 48),
        new THREE.MeshLambertMaterial({
          map: maps.clouds,
          transparent: true,
          opacity: 0.9,
          depthWrite: false
        })
      );
      earthTilt.add(cloudMesh);

      function atmoMat(c, p, k, side) {
        return new THREE.ShaderMaterial({
          vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: 'varying vec3 vN; void main(){ float i = pow(max(' + c + ' - dot(vN, vec3(0.0, 0.0, 1.0)), 0.0), ' + p + '); gl_FragColor = vec4(0.38, 0.68, 1.0, 1.0) * i * ' + k + '; }',
          side: side, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false
        });
      }
      rootGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.34, 48, 48), atmoMat('0.72', '4.0', '1.0', THREE.BackSide)));
      rootGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.19, 48, 48), atmoMat('1.0', '3.0', '0.6', THREE.FrontSide)));

      var orbitPlane = new THREE.Group();
      orbitPlane.rotation.set(0.35, 0, -0.3);
      rootGroup.add(orbitPlane);

      var orbitRadius = 1.92;
      var ring = new THREE.Mesh(
        new THREE.TorusGeometry(orbitRadius, 0.009, 10, 128),
        new THREE.MeshBasicMaterial({ color: col(0xD8D4C3), transparent: true, opacity: 0.42 })
      );
      ring.rotation.x = Math.PI / 2;
      orbitPlane.add(ring);

      var satPivot = new THREE.Group();
      orbitPlane.add(satPivot);

      var sat = buildCubeSat(false);
      sat.scale.setScalar(0.32);
      sat.position.set(orbitRadius, 0, 0);
      satPivot.add(sat);

      // Fading comet trail behind the satellite
      var TN = 70, tp = new Float32Array(TN * 3), tc = new Float32Array(TN * 3);
      var tg = new THREE.BufferGeometry();
      tg.setAttribute('position', new THREE.BufferAttribute(tp, 3));
      tg.setAttribute('color', new THREE.BufferAttribute(tc, 3));
      var trail = new THREE.Points(tg, new THREE.PointsMaterial({
        size: 0.07, vertexColors: true, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, sizeAttenuation: true
      }));
      trail.frustumCulled = false;
      orbitPlane.add(trail);

      // Radio pulses radiating from the satellite toward Earth
      var pulses = [0, 1, 2].map(function (i) {
        var m = new THREE.Mesh(
          new THREE.RingGeometry(0.92, 1, 48),
          new THREE.MeshBasicMaterial({ color: col(0xF1D58A), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
        );
        m.rotation.y = Math.PI / 2;
        satPivot.add(m); return m;
      });

      // Twinkling star dust around the globe
      var SN = 260, sp2 = new Float32Array(SN * 3);
      for (var si = 0; si < SN; si++) {
        var u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, rr = 1.55 + Math.random() * 0.62, q = Math.sqrt(1 - u * u);
        sp2[si * 3] = rr * q * Math.cos(a); sp2[si * 3 + 1] = rr * u; sp2[si * 3 + 2] = rr * q * Math.sin(a);
      }
      var sg2 = new THREE.BufferGeometry(); sg2.setAttribute('position', new THREE.BufferAttribute(sp2, 3));
      var starMat = new THREE.PointsMaterial({ size: 0.022, color: 0xE8E6DC, transparent: true, opacity: 0.8, depthWrite: false, sizeAttenuation: true });
      var stars = new THREE.Points(sg2, starMat);
      rootGroup.add(stars);

      var startLonOffset = -2.9, orbR = orbitRadius;
      rootGroup.userData.tick = function (t) {
        var sec = t / 1000, ang = sec * 0.78;
        earth.rotation.y = startLonOffset + sec * 0.16;
        cloudMesh.rotation.y = startLonOffset + sec * 0.21;
        satPivot.rotation.y = ang;
        sat.rotation.y = -sec * 0.35;
        sat.position.y = Math.sin(sec * 1.3) * 0.015;
        if (sat.userData.tick) sat.userData.tick(t);

        // trail: points walk backwards along the orbit from the satellite
        for (var k = 0; k < TN; k++) {
          var aa = ang - k * 0.022, f = Math.pow(1 - k / TN, 2.2);
          tp[k * 3] = orbR * Math.cos(aa); tp[k * 3 + 1] = 0; tp[k * 3 + 2] = -orbR * Math.sin(aa);
          tc[k * 3] = 0.95 * f; tc[k * 3 + 1] = 0.82 * f; tc[k * 3 + 2] = 0.5 * f;
        }
        tg.attributes.position.needsUpdate = true; tg.attributes.color.needsUpdate = true;

        pulses.forEach(function (p, i) {
          var ph = ((sec * 0.55 + i / 3) % 1);
          p.position.set(orbR - 0.12 - ph * 0.5, 0, 0);
          p.scale.setScalar(0.06 + ph * 0.34);
          p.material.opacity = (1 - ph) * (1 - ph) * 0.55;
        });
        starMat.opacity = 0.55 + 0.25 * Math.sin(sec * 1.7);
      };

      return rootGroup;
    }

    function buildPcb() {
      var g = new THREE.Group(), S = 1024, UN = 1.8;
      function cx(x) { return (x / UN + 0.5) * S; }
      function cy(z) { return (z / UN + 0.5) * S; }

      // Signal routes (board space x,z) - drawn on the texture AND followed by animated pulses
      var routes = [
        [[-0.30,-0.13],[-0.30,0.05],[-0.50,0.25],[-0.50,0.40]],
        [[-0.10,-0.13],[-0.10,0.10],[-0.20,0.20],[-0.20,0.45]],
        [[0.46,-0.30],[0.70,-0.30],[0.70,0.00],[0.55,0.15],[0.55,0.25]],
        [[0.20,-0.13],[0.20,0.10],[0.38,0.28],[0.38,0.45]],
        [[-0.30,-0.58],[-0.30,-0.75],[-0.70,-0.75],[-0.70,-0.25],[-0.82,-0.13]],
        [[0.30,-0.58],[0.30,-0.75],[0.76,-0.75],[0.76,-0.40]],
        [[-0.55,0.62],[-0.55,0.80],[0.20,0.80],[0.45,0.66]]
      ];

      var cv = document.createElement('canvas'); cv.width = cv.height = S;
      var c = cv.getContext('2d');
      var gr = c.createRadialGradient(S / 2, S / 2, 60, S / 2, S / 2, S * 0.75);
      gr.addColorStop(0, '#2f6149'); gr.addColorStop(1, '#244c39');
      c.fillStyle = gr; c.fillRect(0, 0, S, S);

      // faint decorative routing
      var sd = 11;
      function rnd() { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; }
      c.strokeStyle = 'rgba(216,212,195,.16)'; c.lineWidth = 4; c.lineJoin = 'round';
      for (var i = 0; i < 60; i++) {
        var x = rnd() * S, y = rnd() * S, dx = (rnd() - 0.5) * 240, dy = (rnd() - 0.5) * 240;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx, y); c.lineTo(x + dx + Math.sign(dy) * Math.abs(dy), y + dy); c.stroke();
      }
      // main copper traces
      c.lineCap = 'round';
      routes.forEach(function (r) {
        c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 11;
        c.beginPath(); r.forEach(function (p, k) { k ? c.lineTo(cx(p[0]) + 2, cy(p[1]) + 3) : c.moveTo(cx(p[0]) + 2, cy(p[1]) + 3); }); c.stroke();
        c.strokeStyle = '#d6c27a'; c.lineWidth = 8;
        c.beginPath(); r.forEach(function (p, k) { k ? c.lineTo(cx(p[0]), cy(p[1])) : c.moveTo(cx(p[0]), cy(p[1])); }); c.stroke();
        [r[0], r[r.length - 1]].forEach(function (p) {
          c.fillStyle = '#C9A24A'; c.beginPath(); c.arc(cx(p[0]), cy(p[1]), 11, 0, 6.3); c.fill();
          c.fillStyle = '#1b3328'; c.beginPath(); c.arc(cx(p[0]), cy(p[1]), 4, 0, 6.3); c.fill();
        });
      });
      // vias
      c.fillStyle = '#C9A24A';
      for (i = 0; i < 34; i++) { c.beginPath(); c.arc(rnd() * S, rnd() * S, 5, 0, 6.3); c.fill(); }
      // mounting holes
      [[-0.78,-0.78],[0.78,-0.78],[-0.78,0.78],[0.78,0.78]].forEach(function (p) {
        c.fillStyle = '#C9A24A'; c.beginPath(); c.arc(cx(p[0]), cy(p[1]), 26, 0, 6.3); c.fill();
        c.fillStyle = '#10150f'; c.beginPath(); c.arc(cx(p[0]), cy(p[1]), 14, 0, 6.3); c.fill();
      });
      // silkscreen
      c.strokeStyle = 'rgba(240,238,228,.8)'; c.lineWidth = 3;
      c.strokeRect(cx(-0.47), cy(-0.60), 0.94 / UN * S, 0.5 / UN * S);       // MCU
      c.strokeRect(cx(0.33), cy(0.23), 0.44 / UN * S, 0.44 / UN * S);        // LoRa
      c.strokeRect(cx(-0.67), cy(0.23), 0.34 / UN * S, 0.34 / UN * S);       // IMU
      c.strokeRect(cx(-0.31), cy(0.43), 0.24 / UN * S, 0.24 / UN * S);       // MAG
      c.fillStyle = 'rgba(240,238,228,.88)'; c.font = '700 26px monospace'; c.textAlign = 'center';
      c.fillText('FLIGHT MCU', cx(0), cy(-0.04));
      c.fillText('LoRa', cx(0.55), cy(0.76));
      c.fillText('IMU', cx(-0.5), cy(0.65));
      c.fillText('MAG', cx(-0.19), cy(0.78));
      c.font = '700 22px monospace'; c.textAlign = 'left';
      c.fillText('BHUMI-DRISHTI FC v1.0', cx(-0.85), cy(-0.86));
      c.textAlign = 'right'; c.fillText('IISER BHOPAL', cx(0.85), cy(0.9));

      var t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
      var top = new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.12 }), side = std(0x1d3d2d, 0.6);
      box(1.8, 0.07, 1.8, [side, side, top, side, side, side], 0, 0, 0, g);

      var chip = std(0x15191d, 0.4, 0.3), metal = std(0xC9CDD1, 0.3, 0.7), sand = std(0xD8D4C3, 0.5), brass = std(0xC9A24A, 0.35, 0.7), cap = std(0xB89B62, 0.5, 0.2);
      // MCU with heat-spreader strip
      box(0.9, 0.09, 0.45, chip, 0, 0.075, -0.35, g);
      box(0.84, 0.01, 0.12, metal, 0, 0.125, -0.35, g);
      // LoRa module with metal shield
      box(0.4, 0.12, 0.4, metal, 0.55, 0.095, 0.45, g);
      box(0.3, 0.006, 0.3, std(0x9aa1a6, 0.3, 0.7), 0.55, 0.158, 0.45, g);
      // IMU / magnetometer
      box(0.3, 0.07, 0.3, chip, -0.5, 0.07, 0.4, g);
      box(0.2, 0.06, 0.2, chip, -0.2, 0.065, 0.55, g);
      // header pins
      for (var row = 0; row < 2; row++) {
        for (i = 0; i < 14; i++) box(0.04, 0.08, 0.04, sand, -0.8 + i * 0.06, 0.075, (row ? 0.1 : 0.22) - 0.02, g);
      }
      // passives + crystal + USB connector
      [[-0.62,-0.45],[-0.62,-0.38],[0.62,-0.62],[0.7,-0.62],[0.62,-0.2],[-0.1,0.3],[0.1,0.3],[0.72,0.1]].forEach(function (p) { box(0.07, 0.04, 0.04, cap, p[0], 0.055, p[1], g); });
      box(0.12, 0.05, 0.07, metal, 0.7, 0.06, -0.12, g);
      box(0.22, 0.12, 0.16, metal, 0, 0.095, -0.82, g);
      // brass standoffs
      [[-0.78,-0.78],[0.78,-0.78],[-0.78,0.78],[0.78,0.78]].forEach(function (p) {
        var s = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 18), brass);
        s.position.set(p[0], 0.1, p[1]); g.add(s);
      });

      // LEDs
      var led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 12), new THREE.MeshBasicMaterial({ color: col(0xD4503E) }));
      led.position.set(0.78, 0.09, -0.62); g.add(led);
      var led2 = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 12), new THREE.MeshBasicMaterial({ color: col(0x5fe08a) }));
      led2.position.set(0.66, 0.09, -0.62); g.add(led2);

      // Animated data pulses following the traces
      var segs = routes.map(function (r) {
        var L = [], tot = 0;
        for (var k = 1; k < r.length; k++) { var l = Math.hypot(r[k][0] - r[k-1][0], r[k][1] - r[k-1][1]); L.push(l); tot += l; }
        return { r: r, L: L, tot: tot };
      });
      var dots = [];
      segs.forEach(function (s, ri) {
        for (var n = 0; n < 2; n++) {
          var core = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), new THREE.MeshBasicMaterial({ color: col(ri % 2 ? 0x8fe8ff : 0xffe39a) }));
          var halo = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), new THREE.MeshBasicMaterial({ color: col(ri % 2 ? 0x4cc3ff : 0xffc34a), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
          core.add(halo); g.add(core);
          dots.push({ m: core, s: s, off: n * 0.5 + ri * 0.13, dir: (ri % 3 === 2) ? -1 : 1, sp: 0.16 + (ri % 4) * 0.03 });
        }
      });

      // scanning light bar sweeping across the board
      var bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 1.8), new THREE.MeshBasicMaterial({ color: col(0xbfeedd), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
      bar.position.y = 0.04; g.add(bar);

      g.userData.tick = function (time) {
        var sec = time / 1000;
        led.scale.setScalar(0.8 + 0.5 * ((Math.sin(time / 260) + 1) / 2));
        led2.scale.setScalar(Math.sin(time / 700) > 0 ? 1.1 : 0.7);
        dots.forEach(function (d) {
          var p = (((sec * d.sp + d.off) % 1) + 1) % 1; if (d.dir < 0) p = 1 - p;
          var dist = p * d.s.tot, k = 0;
          while (k < d.s.L.length - 1 && dist > d.s.L[k]) { dist -= d.s.L[k]; k++; }
          var a = d.s.r[k], b = d.s.r[k + 1], f = Math.min(1, dist / d.s.L[k]);
          d.m.position.set(a[0] + (b[0] - a[0]) * f, 0.05, a[1] + (b[1] - a[1]) * f);
        });
        var sp = ((sec * 0.28) % 1);
        bar.position.x = -0.9 + sp * 1.8;
        bar.material.opacity = 0.45 * Math.sin(sp * Math.PI);
        g.position.y = Math.sin(sec * 1.1) * 0.03;
      };
      return g;
    }

    // Hero: 1U CubeSat orbiting Earth
    mountStage(document.getElementById('satStage'), buildEarthOrbit, { d: 8.2, tx: 0.24, tz: 0 });

    // Mission: Exploded 1U CubeSat (mounted by hero.js when hero model is present)
    if (!document.querySelector('.bd-hero')) {
      mountStage(document.getElementById('vizExploded'), function () { return buildCubeSat(true); }, { d: 11.2, tx: 0.3, tz: -0.12 });
    }

    // Mission: Flight Computer PCB
    mountStage(document.getElementById('vizPcb'), buildPcb, { d: 6.4, tx: 0.75, tz: 0 });
  }

  /* 5. Field Scan: Natural vs. Vegetation Index (Option 1: High-Res Satellite Farmland Split-Wipe) */
  var c4 = document.getElementById('vizNdvi');
  if (c4 && c4.getContext) {
    var x4 = c4.getContext('2d'), W = 720, H = 504;
    c4.width = W; c4.height = H;

    /* deterministic PRNG + 2D smooth value noise */
    var sd2 = 4219;
    function rnd2() { sd2 = (sd2 * 16807) % 2147483647; return (sd2 - 1) / 2147483646; }
    var NG = 64, nTab = new Float32Array(NG * NG);
    for (var ni = 0; ni < NG * NG; ni++) nTab[ni] = rnd2();
    function vNoise(x, y) {
      var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      var x0 = ((xi % NG) + NG) % NG, x1 = (x0 + 1) % NG;
      var y0 = ((yi % NG) + NG) % NG, y1 = (y0 + 1) % NG;
      var a = nTab[y0 * NG + x0], b = nTab[y0 * NG + x1];
      var c = nTab[y1 * NG + x0], d = nTab[y1 * NG + x1];
      return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
    }
    function fbm(x, y) {
      return vNoise(x, y) * 0.54 + vNoise(x * 2.13 + 7.3, y * 2.13 + 3.1) * 0.28 + vNoise(x * 4.5 + 19.1, y * 4.5 + 11.7) * 0.18;
    }

    /* build parcel lattice (organic Indian agricultural plots) */
    var GX = 8, GY = 6, pts = [];
    for (var gy = 0; gy <= GY; gy++) {
      pts[gy] = [];
      for (var gx = 0; gx <= GX; gx++) {
        var bx = (gx / GX) * W, by = (gy / GY) * H;
        var jx = (gx === 0 || gx === GX) ? 0 : (rnd2() - 0.5) * (W / GX) * 0.34;
        var jy = (gy === 0 || gy === GY) ? 0 : (rnd2() - 0.5) * (H / GY) * 0.34;
        pts[gy][gx] = [bx + jx, by + jy];
      }
    }

    /* generate offscreen parcel mask (encoded parcel health + crop row angle) */
    var maskCv = document.createElement('canvas'); maskCv.width = W; maskCv.height = H;
    var mg = maskCv.getContext('2d');
    mg.fillStyle = '#000'; mg.fillRect(0, 0, W, H);

    var parcels = [];
    for (var py = 0; py < GY; py++) for (var px = 0; px < GX; px++) {
      var id = parcels.length + 1;
      var r = rnd2();
      /* realistic mix: lush healthy fields, moderate crops, stressed/fallow brown plots */
      var health = r < 0.22 ? (0.14 + rnd2() * 0.22) : r < 0.52 ? (0.48 + rnd2() * 0.20) : (0.72 + rnd2() * 0.24);
      parcels.push({
        h: health,
        ang: (rnd2() < 0.5 ? 0.12 : 1.68) + (rnd2() - 0.5) * 0.18,
        tone: rnd2()
      });
      var p0 = pts[py][px], p1 = pts[py][px + 1], p2 = pts[py + 1][px + 1], p3 = pts[py + 1][px];
      mg.fillStyle = 'rgb(' + id + ',0,0)';
      mg.beginPath(); mg.moveTo(p0[0], p0[1]); mg.lineTo(p1[0], p1[1]); mg.lineTo(p2[0], p2[1]); mg.lineTo(p3[0], p3[1]); mg.closePath();
      mg.fill();
      /* dirt bunds / field roads between plots */
      mg.strokeStyle = 'rgb(254,0,0)';
      mg.lineWidth = (px === 4 || py === 2) ? 7.5 : 4.2;
      mg.lineJoin = 'round';
      mg.stroke();
    }

    /* winding irrigation canal across farmland */
    function canalPath(ctx) {
      ctx.beginPath();
      ctx.moveTo(-10, H * 0.34);
      ctx.bezierCurveTo(W * 0.28, H * 0.39, W * 0.46, H * 0.58, W * 0.72, H * 0.68);
      ctx.bezierCurveTo(W * 0.86, H * 0.73, W * 0.94, H * 0.72, W + 10, H * 0.78);
    }
    /* canal embankment (bare soil / low NDVI) + water channel */
    mg.lineCap = 'round';
    mg.strokeStyle = 'rgb(254,0,0)'; mg.lineWidth = 22; canalPath(mg); mg.stroke();
    mg.strokeStyle = 'rgb(255,0,0)'; mg.lineWidth = 10; canalPath(mg); mg.stroke();

    var mData = mg.getImageData(0, 0, W, H).data;

    /* build pixel-aligned Natural RGB + Smooth NDVI offscreen canvases */
    var natCv = document.createElement('canvas'); natCv.width = W; natCv.height = H;
    var ndvCv = document.createElement('canvas'); ndvCv.width = W; ndvCv.height = H;
    var ng = natCv.getContext('2d'), dg = ndvCv.getContext('2d');
    var nImg = ng.createImageData(W, H), dImg = dg.createImageData(W, H);
    var nd = nImg.data, dd = dImg.data;

    var stops = [
      [0.00, 178, 30, 38],
      [0.24, 218, 108, 44],
      [0.48, 232, 214, 112],
      [0.72, 92, 172, 82],
      [1.00, 18, 114, 68]
    ];
    function ndviRGB(v) {
      v = Math.max(0, Math.min(1, v));
      for (var k = 0; k < stops.length - 1; k++) {
        var a = stops[k], b = stops[k + 1];
        if (v <= b[0]) {
          var f = (v - a[0]) / (b[0] - a[0]);
          return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f];
        }
      }
      return [18, 114, 68];
    }

    for (var y = 0; y < H; y++) {
      for (var x = 0; x < W; x++) {
        var idx = (y * W + x) * 4;
        var code = mData[idx];
        var n1 = fbm(x * 0.018, y * 0.018);
        var n2 = vNoise(x * 0.14 + 3.7, y * 0.14 + 9.2);
        var fine = (n2 - 0.5) * 26;
        var nr, ngc, nb, hv;

        if (code === 255) {
          /* irrigation water channel */
          nr = 44 + fine * 0.4; ngc = 68 + fine * 0.4; nb = 64 + fine * 0.4;
          hv = 0.04 + n1 * 0.08;
        } else if (code === 0 || code > parcels.length) {
          /* dirt paths, field bunds, canal embankment */
          nr = 158 + fine * 0.8 + (n1 - 0.5) * 24;
          ngc = 142 + fine * 0.75 + (n1 - 0.5) * 20;
          nb = 114 + fine * 0.65 + (n1 - 0.5) * 16;
          hv = 0.12 + n1 * 0.14;
        } else {
          var pc = parcels[code - 1];
          /* localized stress patches + subtle crop-row striations */
          var stress = fbm(x * 0.014 + 21.4, y * 0.014 + 13.8);
          var rowWave = Math.sin((x * Math.cos(pc.ang) + y * Math.sin(pc.ang)) * 0.85) * 0.5;
          hv = pc.h + (stress - 0.52) * 0.42 + (n2 - 0.5) * 0.09;
          hv = Math.max(0.05, Math.min(0.98, hv));

          /* true-color natural RGB from soil -> dry olive -> lush canopy */
          var t = Math.max(0, Math.min(1, (hv - 0.12) / 0.82));
          var soilR = 148 + pc.tone * 22, soilG = 128 + pc.tone * 18, soilB = 98 + pc.tone * 14;
          var vegR = 46 + pc.tone * 20, vegG = 86 + pc.tone * 28, vegB = 42 + pc.tone * 12;
          nr = soilR + (vegR - soilR) * t + rowWave * 8 + fine * 0.7;
          ngc = soilG + (vegG - soilG) * t + rowWave * 9 + fine * 0.7;
          nb = soilB + (vegB - soilB) * t + rowWave * 5 + fine * 0.5;
        }

        nd[idx] = Math.max(0, Math.min(255, nr));
        nd[idx + 1] = Math.max(0, Math.min(255, ngc));
        nd[idx + 2] = Math.max(0, Math.min(255, nb));
        nd[idx + 3] = 255;

        var dcol = ndviRGB(hv);
        var dFine = (n2 - 0.5) * 18;
        dd[idx] = Math.max(0, Math.min(255, dcol[0] + dFine));
        dd[idx + 1] = Math.max(0, Math.min(255, dcol[1] + dFine));
        dd[idx + 2] = Math.max(0, Math.min(255, dcol[2] + dFine));
        dd[idx + 3] = 255;
      }
    }
    ng.putImageData(nImg, 0, 0);
    dg.putImageData(dImg, 0, 0);

    /* draw small tree clusters along bunds on both canvases */
    for (var ti = 0; ti < 28; ti++) {
      var tx = 30 + rnd2() * (W - 60), ty = 30 + rnd2() * (H - 60), tr = 4 + rnd2() * 5.5;
      ng.fillStyle = 'rgba(28,46,24,.88)'; ng.beginPath(); ng.arc(tx, ty, tr, 0, Math.PI * 2); ng.fill();
      dg.fillStyle = 'rgba(18,118,68,.92)'; dg.beginPath(); dg.arc(tx, ty, tr, 0, Math.PI * 2); dg.fill();
    }

    var manualX = null, dragging = false;
    function setManual(e) {
      var r = c4.getBoundingClientRect();
      manualX = Math.max(0, Math.min(W, ((e.clientX - r.left) / r.width) * W));
      if (reduce) draw(0);
    }
    c4.addEventListener('pointerdown', function (e) { dragging = true; setManual(e); try { c4.setPointerCapture(e.pointerId); } catch (x) {} });
    c4.addEventListener('pointermove', function (e) { if (dragging) setManual(e); });
    c4.addEventListener('pointerup', function () { dragging = false; });
    c4.addEventListener('pointercancel', function () { dragging = false; });
    c4.addEventListener('pointerleave', function () { if (!dragging) manualX = null; });

    function draw(t) {
      var sx;
      if (manualX !== null) sx = manualX;
      else if (reduce) sx = W * 0.52;
      else {
        var ph = (Math.sin((t || 0) * 0.00072) + 1) * 0.5;
        sx = W * (0.08 + ph * 0.84);
      }

      x4.drawImage(natCv, 0, 0);
      x4.save();
      x4.beginPath(); x4.rect(0, 0, sx, H); x4.clip();
      x4.drawImage(ndvCv, 0, 0);
      x4.restore();

      /* soft warm glow + crisp vertical laser divider */
      var glow = x4.createLinearGradient(sx - 20, 0, sx + 20, 0);
      glow.addColorStop(0, 'rgba(243,242,236,0)');
      glow.addColorStop(0.5, 'rgba(243,242,236,.42)');
      glow.addColorStop(1, 'rgba(243,242,236,0)');
      x4.fillStyle = glow; x4.fillRect(sx - 20, 0, 40, H);
      x4.fillStyle = '#F3F2EC'; x4.fillRect(sx - 1.25, 0, 2.5, H);

      /* subtle coordinate ticks along top & bottom edges */
      x4.strokeStyle = 'rgba(243,242,236,.35)'; x4.lineWidth = 1;
      for (var k = 1; k < 8; k++) {
        var tx = (W / 8) * k;
        x4.beginPath(); x4.moveTo(tx, 0); x4.lineTo(tx, 7); x4.moveTo(tx, H - 7); x4.lineTo(tx, H); x4.stroke();
      }
      /* crisp mode pills on left (NDVI) and right (NATURAL) */
      x4.font = '600 11px "IBM Plex Mono", monospace';
      if (sx > 92) {
        x4.fillStyle = 'rgba(20,28,23,.72)'; x4.fillRect(12, 12, 68, 22);
        x4.fillStyle = '#E8E6DC'; x4.fillText('NDVI MAP', 18, 27);
      }
      if (W - sx > 110) {
        x4.fillStyle = 'rgba(20,28,23,.72)'; x4.fillRect(W - 96, 12, 84, 22);
        x4.fillStyle = '#E8E6DC'; x4.fillText('TRUE COLOR', W - 89, 27);
      }
    }

    if (reduce) draw(0); else {
      var vis = false, running = false;
      function tickNdvi(t) {
        if (!vis) { running = false; return; }
        draw(t);
        requestAnimationFrame(tickNdvi);
      }
      function startNdvi() {
        vis = c4.offsetParent !== null;
        if (vis && !running) { running = true; requestAnimationFrame(tickNdvi); }
      }
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (e) {
          vis = e[0].isIntersecting && c4.offsetParent !== null;
          if (vis && !running) { running = true; requestAnimationFrame(tickNdvi); }
        }).observe(c4);
      }
      window.addEventListener('bd:view', function (ev) {
        if (ev.detail === 'research') startNdvi(); else vis = false;
      });
      draw(0);
      startNdvi();
    }
  }
})();
