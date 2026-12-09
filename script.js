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

  /* 2b. Active nav link while scrolling (index page) */
  if ('IntersectionObserver' in window && nav) {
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

  /* 3. Join / Contact Form */
  var form = document.getElementById('joinForm');
  var status = document.getElementById('formStatus');
  if (form && status) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = new FormData(form);
      var subject = encodeURIComponent('Bhumi-Drishti Inquiry: ' + data.get('interest'));
      var body = encodeURIComponent(
        'Name: ' + data.get('name') + '\nEmail: ' + data.get('email') + '\n\n' + data.get('message')
      );
      window.location.href = 'mailto:bhumidrishti.official@gmail.com?subject=' + subject + '&body=' + body;
      status.textContent = 'Opening your email client to send the message to bhumidrishti.official@gmail.com.';
      form.reset();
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
      c.fillText('TEENSY 4.1', cx(0), cy(-0.04));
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

    // Mission: Exploded 1U CubeSat
    mountStage(document.getElementById('vizExploded'), function () { return buildCubeSat(true); }, { d: 11.2, tx: 0.3, tz: -0.12 });

    // Mission: Flight Computer PCB
    mountStage(document.getElementById('vizPcb'), buildPcb, { d: 6.4, tx: 0.75, tz: 0 });
  }

  /* 5. Field Scan: Natural vs. Vegetation Index (NDVI) */
  var c4 = document.getElementById('vizNdvi');
  if (c4 && c4.getContext) {
    var x4 = c4.getContext('2d'), W = 400, H = 300, N = 10, M = 7, val = [], sd2 = 3;
    function rnd2() { sd2 = (sd2 * 9301 + 49297) % 233280; return sd2 / 233280; }
    for (var i = 0; i < N * M; i++) val.push(Math.max(0, Math.min(1, rnd2() * 0.6 + ((i % N) > 5 ? 0.2 : 0) + ((i % 3) === 0 ? 0.15 : 0))));
    function mix(a, b, t) { return a.map(function (v, idx) { return Math.round(v + (b[idx] - v) * t); }); }
    function nat(v) { return 'rgb(' + mix([140, 118, 80], [63, 122, 58], v) + ')'; }
    function nd(v) { return 'rgb(' + (v < 0.5 ? mix([200, 60, 50], [230, 200, 70], v * 2) : mix([230, 200, 70], [40, 150, 70], (v - 0.5) * 2)) + ')'; }
    c4.width = W; c4.height = H;
    function draw(t) {
      var sx = ((t || 1500) / 16) % (W + 40) - 20, cw = W / N, ch = H / M;
      for (var j = 0; j < N * M; j++) {
        var x = (j % N) * cw, y = Math.floor(j / N) * ch;
        x4.fillStyle = nat(val[j]); x4.fillRect(x, y, cw - 2, ch - 2);
      }
      x4.save(); x4.beginPath(); x4.rect(0, 0, Math.max(0, sx), H); x4.clip();
      for (j = 0; j < N * M; j++) {
        x = (j % N) * cw; y = Math.floor(j / N) * ch;
        x4.fillStyle = nd(val[j]); x4.fillRect(x, y, cw - 2, ch - 2);
      }
      x4.restore();
      x4.fillStyle = '#F3F2EC'; x4.fillRect(sx - 1, 0, 2, H);
      x4.fillStyle = 'rgba(31,41,35,.78)'; x4.fillRect(8, H - 26, 205, 18);
      x4.fillStyle = '#D8D4C3'; x4.font = '600 11px monospace';
      x4.fillText('ILLUSTRATIVE, NOT REAL DATA', 14, H - 13);
    }
    if (reduce) draw(); else {
      var vis = true;
      if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { vis = e[0].isIntersecting; }).observe(c4);
      (function frame(t) { if (vis) draw(t); requestAnimationFrame(frame); })(0);
    }
  }
})();
