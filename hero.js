/* Bhumi-Drishti hero: scroll story + component explorer
   - textured Earth (day / night city lights / ocean glint / thin atmosphere) with horizon view
   - deployable solar wings
   - detailed 3-deck CubeSat, per-layer focus zoom, +/- zoom buttons                         */
(function () {
  'use strict';
  var failed = false;
  function showErr(e) {
    failed = true;
    var hr = document.querySelector('.bd-hero'); if (!hr) return;
    hr.classList.add('nogl');
    if (window.ScrollTrigger) { try { window.ScrollTrigger.getAll().forEach(function (t) { t.kill(true); }); } catch (x) {} }
    if (!hr.querySelector('.bd-err')) {
      var d = document.createElement('div'); d.className = 'bd-err';
      d.textContent = '3D view could not start: ' + (e && e.message ? e.message : e); hr.appendChild(d);
    }
    if (window.console) console.error(e);
  }
  try { main(); } catch (e) { showErr(e); }

  function main() {
    var hero = document.querySelector('.bd-hero');
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function mix(a, b, t) { return a + (b - a) * t; }

    /* scroll progress bar */
    var bar = document.getElementById('scrollBar');
    if (bar) {
      var pb = function () {
        var h = document.documentElement.scrollHeight - window.innerHeight;
        bar.style.transform = 'scaleX(' + (h > 0 ? clamp(window.scrollY / h, 0, 1) : 0) + ')';
      };
      window.addEventListener('scroll', pb, { passive: true }); window.addEventListener('resize', pb); pb();
    }

    var THREE = window.THREE, gsap = window.gsap, ScrollTrigger = window.ScrollTrigger;
    if (!hero) return;
    if (!THREE) { hero.classList.add('nogl'); return; }
    var canvas = document.getElementById('bd-canvas'), renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true }); }
    catch (err) { hero.classList.add('nogl'); return; }

    var NAV_H = 68, SCROLL_LEN = '+=560%';
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;
    var MAXANI = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
    camera.position.set(0, 0, 9);
    function col(h) { return new THREE.Color(h).convertSRGBToLinear(); }

    var sun = new THREE.DirectionalLight(0xfff3df, 1.5); sun.position.set(-6, 3, 6);
    var rim = new THREE.DirectionalLight(0x9fc4ff, 0.45); rim.position.set(6, -2, -4);
    var warm = new THREE.DirectionalLight(0xffd9a0, 0.45); warm.position.set(0, 5, -6);
    scene.add(sun, rim, warm, new THREE.AmbientLight(0x8fa6b8, 0.35));

    /* generated environment map for metal reflections */
    function makeEnvMap(r) {
      var c = document.createElement('canvas'); c.width = 512; c.height = 256;
      var g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#d6e6ff'); gr.addColorStop(0.5, '#6d7f8c'); gr.addColorStop(1, '#17231c');
      g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
      g.fillStyle = '#fff4dc'; g.fillRect(70, 36, 130, 56); g.fillStyle = '#c4dcff'; g.fillRect(340, 52, 100, 38);
      g.fillStyle = '#ffffff'; g.fillRect(215, 20, 36, 120); g.fillRect(455, 70, 26, 90); g.fillStyle = '#ffe2b0'; g.fillRect(10, 90, 40, 70);
      var t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.encoding = THREE.sRGBEncoding;
      var pm = new THREE.PMREMGenerator(r);
      var env = pm.fromEquirectangular(t).texture; pm.dispose(); t.dispose();
      return env;
    }
    scene.environment = makeEnvMap(renderer);

    /* ================= Earth: NASA-style day map + night city lights ================= */
    var TEX = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r128/examples/textures/planets/';
    function solid(hex) {
      var c = document.createElement('canvas'); c.width = c.height = 4;
      var g = c.getContext('2d'); g.fillStyle = hex; g.fillRect(0, 0, 4, 4);
      return new THREE.CanvasTexture(c);
    }
    var fb = null;
    try { fb = window.BD_createEarthMaps ? window.BD_createEarthMaps() : null; } catch (e0) { fb = null; }

    var R = 1.7, earthG = new THREE.Group(); scene.add(earthG);
    var EU = {
      dayMap: { value: fb ? fb.map : solid('#17476e') },
      nightMap: { value: solid('#000000') },
      specMap: { value: fb ? fb.spec : solid('#505860') },
      uSun: { value: new THREE.Vector3(-0.6, 0.3, 0.7).normalize() }
    };
    var earthMat = new THREE.ShaderMaterial({
      uniforms: EU,
      vertexShader: [
        'varying vec2 vUv; varying vec3 vN; varying vec3 vW;',
        'void main(){',
        '  vUv = uv;',
        '  vN = normalize((modelMatrix * vec4(normal, 0.0)).xyz);',
        '  vec4 w = modelMatrix * vec4(position, 1.0);',
        '  vW = w.xyz;',
        '  gl_Position = projectionMatrix * viewMatrix * w;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform sampler2D dayMap; uniform sampler2D nightMap; uniform sampler2D specMap; uniform vec3 uSun;',
        'varying vec2 vUv; varying vec3 vN; varying vec3 vW;',
        'void main(){',
        '  vec3 N = normalize(vN);',
        '  vec3 V = normalize(cameraPosition - vW);',
        '  float d = dot(N, uSun);',
        '  float dayF = smoothstep(-0.10, 0.26, d);',
        '  float lam = max(d, 0.0);',
        '  vec3 day = texture2D(dayMap, vUv).rgb;',
        '  vec3 lights = texture2D(nightMap, vUv).rgb;',
        '  vec3 lit = day * (0.05 + 1.1 * lam);',
        '  vec3 nightCol = day * vec3(0.025, 0.04, 0.075) + lights * vec3(1.45, 0.98, 0.52) * 1.7;',
        '  vec3 c = mix(nightCol, lit, dayF);',
        '  float spec = texture2D(specMap, vUv).r;',
        '  vec3 H = normalize(uSun + V);',
        '  c += vec3(0.75, 0.85, 1.0) * pow(max(dot(N, H), 0.0), 56.0) * spec * lam * 0.9;',
        '  float f = pow(1.0 - max(dot(N, V), 0.0), 3.0);',
        '  c += vec3(0.22, 0.5, 1.0) * f * (0.18 + 0.95 * smoothstep(-0.35, 0.5, d)) * 0.85;',
        '  c += vec3(0.95, 0.4, 0.12) * exp(-pow(d / 0.1, 2.0)) * 0.07;',
        '  gl_FragColor = vec4(c, 1.0);',
        '}'
      ].join('\n')
    });
    var earth = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 128), earthMat);
    var cloudBase = fb ? 0.9 : 0;
    var cloudMat = new THREE.MeshLambertMaterial({ map: fb ? fb.clouds : null, transparent: true, opacity: cloudBase, depthWrite: false });
    var clouds = new THREE.Mesh(new THREE.SphereGeometry(R * 1.008, 96, 96), cloudMat);

    (function loadEarth() {
      var loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');
      function load(name, onload) {
        loader.load(TEX + name, function (t) { t.anisotropy = MAXANI; onload(t); }, undefined, function () { /* keep procedural fallback */ });
      }
      load('earth_atmos_2048.jpg', function (t) { EU.dayMap.value = t; });
      load('earth_lights_2048.png', function (t) { EU.nightMap.value = t; });
      load('earth_specular_2048.jpg', function (t) { EU.specMap.value = t; });
      load('earth_clouds_1024.png', function (t) { cloudMat.map = t; cloudMat.needsUpdate = true; cloudBase = 0.85; });
    })();

    function atmoMat(c, p, k, side) {
      return new THREE.ShaderMaterial({
        vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'varying vec3 vN; varying vec3 vV; void main(){ float i = pow(max(' + c + ' - dot(vN, vV), 0.0), ' + p + '); gl_FragColor = vec4(0.38, 0.68, 1.0, 1.0) * i * ' + k + '; }',
        side: side, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    }
    var atmoIn = new THREE.Mesh(new THREE.SphereGeometry(R * 1.015, 64, 64), atmoMat('1.0', '3.2', '0.45', THREE.FrontSide));
    earthG.add(earth, clouds, atmoIn);

    var ORBIT_R = 2.5, orbitG = new THREE.Group(); orbitG.rotation.set(0.32, 0, 0.38); earthG.add(orbitG);
    var ringPts = [];
    for (var ri = 0; ri <= 160; ri++) { var ra = ri / 160 * Math.PI * 2; ringPts.push(new THREE.Vector3(Math.cos(ra) * ORBIT_R, 0, Math.sin(ra) * ORBIT_R)); }
    var ringMat = new THREE.LineBasicMaterial({ color: 0xd6d1bf, transparent: true, opacity: 0.4 });
    orbitG.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ringPts), ringMat));

    /* comet trail */
    var TN = 80, tpos = new Float32Array(TN * 3), tcol = new Float32Array(TN * 3);
    var tgeo = new THREE.BufferGeometry();
    tgeo.setAttribute('position', new THREE.BufferAttribute(tpos, 3)); tgeo.setAttribute('color', new THREE.BufferAttribute(tcol, 3));
    var trail = new THREE.Points(tgeo, new THREE.PointsMaterial({ size: 0.075, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    trail.frustumCulled = false; orbitG.add(trail);

    /* stars */
    var SN = 1800, sp = new Float32Array(SN * 3);
    for (var si = 0; si < SN; si++) {
      var sr = 14 + Math.random() * 40, sa = Math.random() * Math.PI * 2, sb = Math.acos(2 * Math.random() - 1);
      sp[si * 3] = sr * Math.sin(sb) * Math.cos(sa); sp[si * 3 + 1] = sr * Math.cos(sb); sp[si * 3 + 2] = sr * Math.sin(sb) * Math.sin(sa) - 10;
    }
    var sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    var starMat = new THREE.PointsMaterial({ size: 0.065, color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false });
    scene.add(new THREE.Points(sgeo, starMat));

    /* ================= CubeSat ================= */
    var sat = new THREE.Group(); scene.add(sat);
    var LAYER_NAMES = ['Structure', 'Layer 1 / Power', 'Layer 2 / Regulation', 'Layer 3 / Avionics'];
    var layers = [0, 1, 2, 3].map(function () { return { g: new THREE.Group(), mats: [], w: 1, glow: 0, leds: [] }; });
    layers.forEach(function (l) { sat.add(l.g); });
    var clickables = [];

    function mat(k, color, extra) {
      var o = { color: col(color), metalness: 0.5, roughness: 0.45, emissive: col(0xc9a24b), emissiveIntensity: 0, envMapIntensity: 0.8 };
      var phys = false;
      if (extra) for (var key in extra) { if (key === 'phys') { phys = true; continue; } o[key] = (key === 'color') ? col(extra[key]) : extra[key]; }
      var m = phys ? new THREE.MeshPhysicalMaterial(o) : new THREE.MeshStandardMaterial(o);
      layers[k].mats.push(m); return m;
    }
    function comp(k, parent, geo, m, pos, info) {
      var mesh = new THREE.Mesh(geo, m);
      mesh.position.set(pos[0], pos[1], pos[2]); parent.add(mesh);
      if (info) { mesh.userData = { name: info.name, desc: info.desc, layer: k }; clickables.push(mesh); }
      return mesh;
    }
    function box(x, y, z) { return new THREE.BoxGeometry(x, y, z); }
    function cyl(r, h, s) { return new THREE.CylinderGeometry(r, r, h, s || 24); }
    function led(k, parent, color, pos, rate) {
      var m = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), new THREE.MeshBasicMaterial({ color: col(color) }));
      m.position.set(pos[0], pos[1], pos[2]); parent.add(m); layers[k].leds.push({ m: m, rate: rate, ph: Math.random() * 6 }); return m;
    }

    /* ---- generated textures ---- */
    function panelTexture(nc, nr, uw, uh) {
      /* triple-junction cells: AR-coated blue-violet, silver grid fingers + busbars, tabs between cells.
         Drawn in physical units (uw x uh) so cells are not stretched on the panel. */
      var W = 1024, H = 1024, c = document.createElement('canvas'), b = document.createElement('canvas');
      c.width = b.width = W; c.height = b.height = H;
      var g = c.getContext('2d'), bg = b.getContext('2d'), sx = W / uw, sy = H / uh, px = 1 / sx;
      g.scale(sx, sy); bg.scale(sx, sy);
      g.fillStyle = '#a98a45'; g.fillRect(0, 0, uw, uh);
      bg.fillStyle = '#000'; bg.fillRect(0, 0, uw, uh);
      var cw = uw / nc, ch = uh / nr, gap = 7 * px, i, k, f;
      for (i = 0; i < nr; i++) for (k = 0; k < nc; k++) {
        var x = k * cw + gap, y = i * ch + gap, w = cw - 2 * gap, h = ch - 2 * gap, cut = Math.min(w, h) * 0.09;
        function cell(ctx) {
          ctx.beginPath(); ctx.moveTo(x + cut, y); ctx.lineTo(x + w - cut, y); ctx.lineTo(x + w, y + cut); ctx.lineTo(x + w, y + h - cut); ctx.lineTo(x + w - cut, y + h); ctx.lineTo(x + cut, y + h); ctx.lineTo(x, y + h - cut); ctx.lineTo(x, y + cut); ctx.closePath();
        }
        var gr = g.createLinearGradient(x, y, x + w, y + h);
        gr.addColorStop(0, '#201b13'); gr.addColorStop(0.45, '#13100b'); gr.addColorStop(1, '#090806');
        cell(g); g.fillStyle = gr; g.fill();
        var sh = g.createLinearGradient(x, y, x + w * 0.7, y + h * 0.5);
        sh.addColorStop(0, 'rgba(255,225,160,.08)'); sh.addColorStop(1, 'rgba(170,205,255,0)');
        cell(g); g.fillStyle = sh; g.fill();
        cell(bg); bg.fillStyle = '#6a6a6a'; bg.fill();
        var vert = h > w, nf = 0;
        g.strokeStyle = 'rgba(201,162,74,.28)'; g.lineWidth = px * 1.1; bg.strokeStyle = '#8c8c8c'; bg.lineWidth = px * 1.1;
        for (f = 1; f < nf; f++) {
          [g, bg].forEach(function (ctx) { ctx.beginPath(); if (vert) { ctx.moveTo(x + 2 * px, y + h * f / nf); ctx.lineTo(x + w - 2 * px, y + h * f / nf); } else { ctx.moveTo(x + w * f / nf, y + 2 * px); ctx.lineTo(x + w * f / nf, y + h - 2 * px); } ctx.stroke(); });
        }
        [].forEach(function (q) {
          [g, bg].forEach(function (ctx, ci) {
            ctx.strokeStyle = ci ? '#fff' : '#c9a24a'; ctx.lineWidth = px * 3.4; ctx.beginPath();
            if (vert) { ctx.moveTo(x + w * q, y + 3 * px); ctx.lineTo(x + w * q, y + h - 3 * px); } else { ctx.moveTo(x + 3 * px, y + h * q); ctx.lineTo(x + w - 3 * px, y + h * q); }
            ctx.stroke();
          });
        });
        if (false) { g.fillStyle = '#c9a24a'; g.fillRect(x + w / 2 - 8 * px, y + h - 3 * px, 16 * px, 3 * px + gap * 2 + 3 * px); bg.fillStyle = '#fff'; bg.fillRect(x + w / 2 - 8 * px, y + h - 3 * px, 16 * px, 3 * px + gap * 2 + 3 * px); }
      }
      g.strokeStyle = '#c9a24a'; g.lineWidth = px * 9; g.strokeRect(px * 4, px * 4, uw - px * 8, uh - px * 8);
      bg.strokeStyle = '#bbb'; bg.lineWidth = px * 9; bg.strokeRect(px * 4, px * 4, uw - px * 8, uh - px * 8);
      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = MAXANI;
      var tb = new THREE.CanvasTexture(b); tb.anisotropy = MAXANI; t.bumpTex = tb; return t;
    }
    function pcbTexture(base, accent, label, seed) {
      /* solder-mask board: colour map + bump map + roughness/metal map (gold ENIG pads are shiny metal) */
      var S = 1024;
      function mk() { var c = document.createElement('canvas'); c.width = c.height = S; return c; }
      var cc = mk(), bc = mk(), oc = mk(), sd = seed;
      var ctxs = [cc.getContext('2d'), bc.getContext('2d'), oc.getContext('2d')];
      function rnd() { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; }
      var hp = (0.5 / 1.12 + 0.5) * S;
      function paint(m) {
        var g = ctxs[m], i, j;
        function P(c, b, o) { return m === 0 ? c : m === 1 ? b : o; }
        function pad(x, y, w, h) { g.fillStyle = P('#d8b55e', '#e2e2e2', 'rgb(0,60,255)'); g.fillRect(x - w / 2, y - h / 2, w, h); }
        function ring(x, y, r, hole) {
          g.fillStyle = P('#d8b55e', '#e2e2e2', 'rgb(0,60,255)'); g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
          g.fillStyle = P('#05080a', '#000', 'rgb(0,255,0)'); g.beginPath(); g.arc(x, y, hole, 0, 6.3); g.fill();
        }
        sd = seed;
        g.fillStyle = P(base, '#4a4a4a', 'rgb(0,170,0)'); g.fillRect(0, 0, S, S);
        if (m === 0) {
          var rg = g.createRadialGradient(S * 0.35, S * 0.3, 40, S / 2, S / 2, S * 0.8);
          rg.addColorStop(0, 'rgba(255,255,255,.10)'); rg.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = rg; g.fillRect(0, 0, S, S);
        }
        g.strokeStyle = P('rgba(255,255,255,.05)', '#555', 'rgb(0,150,0)'); g.lineWidth = 3;
        for (i = -S; i < -S; i += 14) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.stroke(); }
        g.lineJoin = 'round'; g.lineCap = 'round';
        for (i = 0; i < 28; i++) {
          var x = Math.round(rnd() * 64) * 16, y = Math.round(rnd() * 64) * 16, dx = Math.round((rnd() - 0.5) * 20) * 16, dy = Math.round((rnd() - 0.5) * 20) * 16, wd = rnd() < 0.12 ? 15 : 7;
          g.strokeStyle = P('rgba(255,255,255,.08)', '#8c8c8c', 'rgb(0,120,0)'); g.lineWidth = wd;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y); g.lineTo(x + dx + Math.sign(dy) * Math.abs(dy) * 0.6, y + dy); g.stroke();
        }
        for (i = 0; i < 0; i++) {
          var fx = 140 + rnd() * (S - 280), fy = 140 + rnd() * (S - 280), fs = 50 + rnd() * 40, np = 7;
          for (j = 0; j < np; j++) {
            var o = -fs + (j + 0.5) * (2 * fs / np);
            pad(fx + o, fy - fs - 12, 9, 22); pad(fx + o, fy + fs + 12, 9, 22); pad(fx - fs - 12, fy + o, 22, 9); pad(fx + fs + 12, fy + o, 22, 9);
          }
          g.strokeStyle = P('rgba(238,238,228,.8)', '#777', 'rgb(0,235,0)'); g.lineWidth = 3; g.strokeRect(fx - fs, fy - fs, fs * 2, fs * 2);
          g.fillStyle = P('rgba(238,238,228,.8)', '#777', 'rgb(0,235,0)'); g.beginPath(); g.arc(fx - fs + 12, fy - fs + 12, 5, 0, 6.3); g.fill();
        }
        for (i = 0; i < 0; i++) {
          var qx = 90 + rnd() * (S - 180), qy = 90 + rnd() * (S - 180), vert = rnd() < 0.5;
          if (vert) { pad(qx, qy - 14, 18, 14); pad(qx, qy + 14, 18, 14); } else { pad(qx - 14, qy, 14, 18); pad(qx + 14, qy, 14, 18); }
        }
        for (i = 0; i < 0; i++) ring(rnd() * S, rnd() * S, 8, 3.5);
        for (i = 0; i < 0; i++) { ring(190 + i * 46, 112, 14, 6); ring(190 + i * 46, S - 112, 14, 6); }
        [[hp, hp], [S - hp, hp], [hp, S - hp], [S - hp, S - hp]].forEach(function (q) { ring(q[0], q[1], 26, 12); });
        g.strokeStyle = P(accent, '#8a8a8a', 'rgb(0,235,0)'); g.lineWidth = 3; g.strokeRect(30, 30, S - 60, S - 60);
        g.fillStyle = P('rgba(238,238,228,.72)', '#808080', 'rgb(0,235,0)'); g.font = '600 15px monospace';
        var pre = ['R', 'C', 'U', 'D', 'Q', 'L'];
        for (i = 0; i < 0; i++) g.fillText(pre[Math.floor(rnd() * 6)] + (1 + Math.floor(rnd() * 40)), 80 + rnd() * (S - 200), 100 + rnd() * (S - 200));
        g.fillStyle = P(accent, '#8a8a8a', 'rgb(0,235,0)');
        g.font = '700 34px monospace'; g.fillText(label, 52, S - 52);
        g.font = '600 22px monospace'; g.fillText('BHUMI-DRISHTI · IISER BHOPAL', 52, 78);
      }
      paint(0); paint(1); paint(2);
      var t = new THREE.CanvasTexture(cc); t.encoding = THREE.sRGBEncoding; t.anisotropy = MAXANI;
      var tb = new THREE.CanvasTexture(bc); tb.anisotropy = MAXANI;
      var to = new THREE.CanvasTexture(oc); to.anisotropy = MAXANI;
      t.bumpTex = tb; t.ormTex = to; return t;
    }
    function deck(k, base, accent, label, seed) {
      var side = mat(k, 0x3a4630, { metalness: 0.05, roughness: 0.7 });
      var tx = pcbTexture(base, accent, label, seed);
      var top = mat(k, 0xffffff, { map: tx, bumpMap: tx.bumpTex, bumpScale: 0.4, roughnessMap: tx.ormTex, metalnessMap: tx.ormTex, metalness: 1, roughness: 0.75, phys: true, clearcoat: 0.12, clearcoatRoughness: 0.5, envMapIntensity: 0.45 });
      return [side, side, top, top, side, side];
    }
    function honeycombTexture() {
      var S = 256, c = document.createElement('canvas'); c.width = c.height = S; var g = c.getContext('2d');
      g.fillStyle = '#6f7379'; g.fillRect(0, 0, S, S);
      var r = 13, h = Math.sqrt(3) * r;
      g.strokeStyle = 'rgba(20,22,26,.6)'; g.lineWidth = 2;
      for (var col = -1; col < S / (1.5 * r) + 1; col++) for (var row = -1; row < S / h + 1; row++) {
        var x = col * 1.5 * r, y = row * h + (col % 2 ? h / 2 : 0);
        g.beginPath(); for (var a = 0; a < 6; a++) { var an = a * Math.PI / 3; g.lineTo(x + Math.cos(an) * r, y + Math.sin(an) * r); } g.closePath(); g.stroke();
      }
      var gr = g.createLinearGradient(0, 0, S, S); gr.addColorStop(0, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(0,0,0,.2)');
      g.fillStyle = gr; g.fillRect(0, 0, S, S);
      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = MAXANI; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 3); return t;
    }
    var brushedTex = null;
    function brushedTexture() {
      if (brushedTex) return brushedTex;
      var S = 256, c = document.createElement('canvas'); c.width = c.height = S; var g = c.getContext('2d'), i;
      g.fillStyle = '#b4b9be'; g.fillRect(0, 0, S, S);
      for (i = 0; i < 1100; i++) {
        var y = Math.random() * S, x = Math.random() * S, l = 30 + Math.random() * 140, v = Math.random() < 0.5 ? 255 : 60;
        g.strokeStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (0.05 + Math.random() * 0.12) + ')'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); g.stroke();
      }
      brushedTex = new THREE.CanvasTexture(c); brushedTex.encoding = THREE.sRGBEncoding; brushedTex.anisotropy = MAXANI; brushedTex.wrapS = brushedTex.wrapT = THREE.RepeatWrapping;
      return brushedTex;
    }
    function metalMat(k, tint) { return mat(k, tint || 0xffffff, { map: brushedTexture(), metalness: 0.92, roughness: 0.36, envMapIntensity: 1.5 }); }
    function chipTexture(l1, l2) {
      var S = 128, c = document.createElement('canvas'); c.width = c.height = S; var g = c.getContext('2d'), i;
      g.fillStyle = '#17191c'; g.fillRect(0, 0, S, S);
      for (i = 0; i < 380; i++) { var v = Math.random() < 0.5 ? 255 : 0; g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.045)'; g.fillRect(Math.random() * S, Math.random() * S, 2, 2); }
      g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2; g.strokeRect(6, 6, S - 12, S - 12);
      g.fillStyle = 'rgba(235,235,225,.78)'; g.font = '700 21px monospace'; g.textAlign = 'center'; g.fillText(l1, S / 2, S / 2 - 4); g.fillText(l2, S / 2, S / 2 + 22);
      g.strokeStyle = 'rgba(235,235,225,.65)'; g.lineWidth = 3; g.beginPath(); g.arc(20, S - 20, 6, 0, 6.3); g.stroke();
      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = MAXANI; return t;
    }
    function icMat(k, l1, l2) {
      var side = mat(k, 0x0e0f11, { metalness: 0.2, roughness: 0.5 });
      var top = mat(k, 0xffffff, { map: chipTexture(l1, l2), metalness: 0.2, roughness: 0.34, envMapIntensity: 1 });
      return [side, side, top, side, side, side];
    }
    var legCache = {};
    function legM(k) { return legCache[k] || (legCache[k] = mat(k, 0xcfd2d6, { metalness: 0.95, roughness: 0.3, envMapIntensity: 1.3 })); }
    function legs(k, parent, w, d, y, n) { return;
      for (var i = 0; i < n; i++) {
        var x = -w / 2 + w * (i + 0.5) / n;
        comp(k, parent, box(0.011, 0.007, 0.02), legM(k), [x, y, d / 2 + 0.008], null);
        comp(k, parent, box(0.011, 0.007, 0.02), legM(k), [x, y, -d / 2 - 0.008], null);
      }
    }
    function cellSleeveTexture() {
      var W = 512, H = 380, c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d');
      var gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#0f2566'); gr.addColorStop(0.5, '#1c43a0'); gr.addColorStop(1, '#14327f');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.fillStyle = '#d4503e'; g.fillRect(0, 0, W, 26); g.fillStyle = '#e8e6dc'; g.fillRect(0, H - 14, W, 14);
      g.save(); g.translate(150, H / 2); g.rotate(-Math.PI / 2); g.fillStyle = '#f2f0e6'; g.textAlign = 'center';
      g.font = '700 30px monospace'; g.fillText('LI-ION CELL', 0, 0); g.font = '600 20px monospace'; g.fillText('ENERGY STORAGE  +', 0, 28); g.restore();
      g.save(); g.translate(380, H / 2); g.rotate(-Math.PI / 2); g.fillStyle = 'rgba(242,240,230,.75)'; g.textAlign = 'center'; g.font = '600 16px monospace'; g.fillText('BHUMI-DRISHTI POWER PACK', 0, 0); g.restore();
      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = MAXANI; return t;
    }
    function standoffs(k, g) {
      var slotM = mat(k, 0x24262a, { metalness: 0.4, roughness: 0.5 }), brassM = mat(k, 0xC9A24A, { metalness: 0.88, roughness: 0.26, envMapIntensity: 1.4 }), silverM = mat(k, 0xdfe2e5, { metalness: 0.95, roughness: 0.22, envMapIntensity: 1.4 });
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (q) {
        var x = q[0] * 0.5, z = q[1] * 0.5;
        comp(k, g, cyl(0.042, 0.2, 24), brassM, [x, 0.125, z], null);
        comp(k, g, cyl(0.03, 0.02, 18), silverM, [x, 0.235, z], null);
        comp(k, g, cyl(0.037, 0.014, 22), silverM, [x, 0.252, z], null);
        comp(k, g, box(0.054, 0.005, 0.008), slotM, [x, 0.26, z], null);
        comp(k, g, cyl(0.052, 0.022, 6), silverM, [x, 0.036, z], null);
        comp(k, g, cyl(0.05, 0.022, 6), silverM, [x, -0.036, z], null);
      });
    }
    function smdRow(k, g, x0, x1, z, n, y) {
      var a = mat(k, 0x15181b, { metalness: 0.3, roughness: 0.4 }), b = mat(k, 0xb89b62, { metalness: 0.5, roughness: 0.4 });
      var tin = mat(k, 0xd6d9dc, { metalness: 0.95, roughness: 0.28, envMapIntensity: 1.3 });
      for (var i = 0; i < n; i++) {
        var xx = x0 + (x1 - x0) * i / (n - 1), yy = y || 0.033;
        comp(k, g, box(0.034, 0.016, 0.028), i % 3 === 1 ? b : a, [xx, yy, z], null);
        comp(k, g, box(0.009, 0.018, 0.03), tin, [xx - 0.0215, yy, z], null);
        comp(k, g, box(0.009, 0.018, 0.03), tin, [xx + 0.0215, yy, z], null);
      }
    }
    function pins(k, parent, n, x0, dx, y, z, m) {
      for (var i = 0; i < n; i++) comp(k, parent, box(0.02, 0.05, 0.02), m, [x0 + i * dx, y, z], null);
    }

    /* ---- detailed component helpers ---- */
    function eCap(k, g, x, z, r, h, sleeve) {
      var can = mat(k, sleeve, { metalness: 0.3, roughness: 0.45 }), top = mat(k, 0xc9cdd1, { metalness: 0.9, roughness: 0.3, envMapIntensity: 1.3 }), dark = mat(k, 0x2a2c30, { metalness: 0.3, roughness: 0.6 }), band = mat(k, 0xe8e4d4, { metalness: 0.1, roughness: 0.5 });
      var c = comp(k, g, cyl(r, h, 28), can, [x, 0.03 + h / 2, z], null);
      comp(k, c, cyl(r * 1.02, h * 0.12, 28), band, [0, h * 0.42, 0], null);
      comp(k, c, cyl(r * 0.96, 0.012, 28), top, [0, h / 2 + 0.004, 0], null);
      comp(k, c, box(r * 1.4, 0.006, 0.012), dark, [0, h / 2 + 0.011, 0], null);
      comp(k, c, box(0.012, 0.006, r * 1.4), dark, [0, h / 2 + 0.011, 0], null);
      comp(k, g, cyl(r * 1.08, 0.014, 28), top, [x, 0.036, z], null);
      return c;
    }
    function toroid(k, g, x, z, R0) {
      var fer = mat(k, 0x303337, { metalness: 0.35, roughness: 0.5 }), cu = mat(k, 0xc77a3a, { metalness: 0.85, roughness: 0.3, envMapIntensity: 1.3 });
      var t = comp(k, g, new THREE.TorusGeometry(R0, R0 * 0.42, 12, 28), fer, [x, 0.06, z], null); t.rotation.x = Math.PI / 2;
      for (var i = 0; i < 14; i++) {
        var a = i / 14 * Math.PI * 2, w = comp(k, g, box(R0 * 0.62, R0 * 1.02, R0 * 0.26), cu, [x + Math.cos(a) * R0, 0.06, z + Math.sin(a) * R0], null);
        w.rotation.y = -a;
      }
    }
    /* ---- structure: panels, rails, base plate, deployable wings ---- */
    function chassisPanelTexture() {
      var S = 1024, c = document.createElement('canvas'), b = document.createElement('canvas'), r = document.createElement('canvas');
      c.width = b.width = r.width = S; c.height = b.height = r.height = S;
      var g = c.getContext('2d'), bg = b.getContext('2d'), rg = r.getContext('2d'), sd = 59, i;
      function rnd() { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; }

      /* 1. Base warm satin light titanium alloy */
      var gr = g.createLinearGradient(0, 0, S, S);
      gr.addColorStop(0, '#dbd5c9'); gr.addColorStop(0.5, '#c4bdb0'); gr.addColorStop(1, '#aaa396');
      g.fillStyle = gr; g.fillRect(0, 0, S, S);
      bg.fillStyle = '#d4d4d4'; bg.fillRect(0, 0, S, S);
      rg.fillStyle = 'rgb(106,106,106)'; rg.fillRect(0, 0, S, S);

      /* 2. Four CNC-machined recessed triangular isogrid pockets (leaving bold X-ribs + central hub) */
      var F = 108, R = 36, C = S * 0.5, HUB = 136, RIB = 44;
      function drawRoundedPoly(ctx, pts, rad) {
        ctx.beginPath();
        for (var k = 0; k < pts.length; k++) {
          var p0 = pts[(k + pts.length - 1) % pts.length], p1 = pts[k], p2 = pts[(k + 1) % pts.length];
          var d1x = p0[0] - p1[0], d1y = p0[1] - p1[1], l1 = Math.hypot(d1x, d1y) || 1;
          var d2x = p2[0] - p1[0], d2y = p2[1] - p1[1], l2 = Math.hypot(d2x, d2y) || 1;
          var rr = Math.min(rad, l1 * 0.38, l2 * 0.38);
          var ax = p1[0] + (d1x / l1) * rr, ay = p1[1] + (d1y / l1) * rr;
          var bx = p1[0] + (d2x / l2) * rr, by = p1[1] + (d2y / l2) * rr;
          if (k === 0) ctx.moveTo(ax, ay); else ctx.lineTo(ax, ay);
          ctx.quadraticCurveTo(p1[0], p1[1], bx, by);
        }
        ctx.closePath();
      }
      var pockets = [
        [[F + RIB, F], [S - F - RIB, F], [C, C - HUB]],
        [[F + RIB, S - F], [S - F - RIB, S - F], [C, C + HUB]],
        [[F, F + RIB], [F, S - F - RIB], [C - HUB, C]],
        [[S - F, F + RIB], [S - F, S - F - RIB], [C + HUB, C]]
      ];
      pockets.forEach(function (pts) {
        /* machined chamfer bevel + recessed pocket fill */
        g.save();
        drawRoundedPoly(g, pts, R);
        var pg = g.createLinearGradient(0, 0, S, S);
        pg.addColorStop(0, '#9a9387'); pg.addColorStop(0.5, '#aba497'); pg.addColorStop(1, '#beb7aa');
        g.fillStyle = pg; g.fill();
        g.lineWidth = 14; g.strokeStyle = 'rgba(42,38,32,.42)'; g.stroke();
        g.lineWidth = 4; g.strokeStyle = 'rgba(255,250,240,.42)'; g.stroke();
        g.restore();

        bg.save();
        drawRoundedPoly(bg, pts, R);
        bg.fillStyle = '#484848'; bg.fill();
        bg.lineWidth = 18; bg.strokeStyle = '#888888'; bg.stroke();
        bg.restore();

        rg.save();
        drawRoundedPoly(rg, pts, R);
        rg.fillStyle = 'rgb(138,138,138)'; rg.fill();
        rg.lineWidth = 10; rg.strokeStyle = 'rgb(74,74,74)'; rg.stroke();
        rg.restore();
      });

      /* 3. Central machined boss / instrument port accent */
      g.save();
      g.beginPath(); g.arc(C, C, 84, 0, Math.PI * 2);
      g.strokeStyle = 'rgba(42,38,32,.48)'; g.lineWidth = 6; g.stroke();
      g.beginPath(); g.arc(C, C, 78, 0, Math.PI * 2);
      g.strokeStyle = 'rgba(255,252,244,.52)'; g.lineWidth = 2.5; g.stroke();
      var cg = g.createRadialGradient(C - 16, C - 16, 6, C, C, 62);
      cg.addColorStop(0, '#b5aea2'); cg.addColorStop(0.7, '#90897e'); cg.addColorStop(1, '#756f65');
      g.fillStyle = cg; g.beginPath(); g.arc(C, C, 62, 0, Math.PI * 2); g.fill();
      g.restore();
      bg.fillStyle = '#5a5a5a'; bg.beginPath(); bg.arc(C, C, 62, 0, Math.PI * 2); bg.fill();
      bg.strokeStyle = '#ececec'; bg.lineWidth = 6; bg.beginPath(); bg.arc(C, C, 80, 0, Math.PI * 2); bg.stroke();

      /* 4. Fine bead-blasted titanium micro-grain across entire panel */
      for (i = 0; i < 3200; i++) {
        var gx = rnd() * S, gy = rnd() * S, grd = 1 + rnd() * 2.2, lt = rnd() < 0.5;
        g.fillStyle = lt ? 'rgba(255,252,245,.045)' : 'rgba(35,32,26,.045)';
        g.fillRect(gx, gy, grd, grd);
        bg.fillStyle = lt ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.04)';
        bg.fillRect(gx, gy, grd, grd);
      }

      /* 5. Outer chamfered edge seam */
      g.strokeStyle = 'rgba(45,42,36,.45)'; g.lineWidth = 6; g.strokeRect(4, 4, S - 8, S - 8);
      g.strokeStyle = 'rgba(255,252,244,.5)'; g.lineWidth = 2.5; g.strokeRect(12, 12, S - 24, S - 24);
      bg.strokeStyle = '#383838'; bg.lineWidth = 8; bg.strokeRect(4, 4, S - 8, S - 8);

      /* 6. Countersunk titanium hex fasteners along perimeter */
      var M = 54;
      [[M, M], [S - M, M], [M, S - M], [S - M, S - M], [C, M], [C, S - M], [M, C], [S - M, C]].forEach(function (p) {
        g.fillStyle = '#4e4941'; g.beginPath(); g.arc(p[0], p[1], 18, 0, Math.PI * 2); g.fill();
        var fg = g.createLinearGradient(p[0] - 13, p[1] - 13, p[0] + 13, p[1] + 13);
        fg.addColorStop(0, '#ebe6dc'); fg.addColorStop(0.55, '#bcb5a9'); fg.addColorStop(1, '#7c766b');
        g.fillStyle = fg; g.beginPath(); g.arc(p[0], p[1], 13, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#2d2a24'; g.beginPath();
        for (var a = 0; a < 6; a++) { var an = a * Math.PI / 3; var hx = p[0] + Math.cos(an) * 5.8, hy = p[1] + Math.sin(an) * 5.8; a ? g.lineTo(hx, hy) : g.moveTo(hx, hy); }
        g.closePath(); g.fill();
        bg.fillStyle = '#242424'; bg.beginPath(); bg.arc(p[0], p[1], 18, 0, Math.PI * 2); bg.fill();
        bg.fillStyle = '#e0e0e0'; bg.beginPath(); bg.arc(p[0], p[1], 12, 0, Math.PI * 2); bg.fill();
        rg.fillStyle = 'rgb(200,200,200)'; rg.beginPath(); rg.arc(p[0], p[1], 6, 0, Math.PI * 2); rg.fill();
      });

      /* subtle aerospace alloy stencil */
      g.fillStyle = 'rgba(55,50,42,.42)'; g.font = '600 18px monospace'; g.textAlign = 'center';
      g.fillText('BD-1U // TITANIUM', C, S - 24);

      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = MAXANI;
      var tb = new THREE.CanvasTexture(b); tb.anisotropy = MAXANI;
      var tr = new THREE.CanvasTexture(r); tr.anisotropy = MAXANI;
      t.bumpTex = tb; t.roughTex = tr; return t;
    }
    var panelMap = chassisPanelTexture();
    var PANEL_INFO = { name: 'Titanium chassis panel', desc: 'Bead-blasted light titanium alloy structural enclosure with CNC-machined isogrid ribs and countersunk fasteners.' };
    var panelMat = mat(0, 0xffffff, { map: panelMap, bumpMap: panelMap.bumpTex, bumpScale: 0.36, roughnessMap: panelMap.roughTex, metalness: 0.78, roughness: 1.0, envMapIntensity: 1.15 });
    var tbMat = mat(0, 0xffffff, { map: panelMap, bumpMap: panelMap.bumpTex, bumpScale: 0.36, roughnessMap: panelMap.roughTex, metalness: 0.78, roughness: 1.0, envMapIntensity: 1.15 });
    var sidePanels = [];
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
      var m = comp(0, layers[0].g, d[0] ? box(0.04, 1.4, 1.4) : box(1.4, 1.4, 0.04), panelMat, [d[0] * 0.73, 0, d[1] * 0.73], PANEL_INFO);
      m.userData.exDir = [d[0], d[1]];
      sidePanels.push({ m: m, base: m.position.clone(), dir: new THREE.Vector3(d[0], 0, d[1]) });
    });
    var tbMeshes = [1, -1].map(function (s) {
      var m = comp(0, layers[0].g, box(1.4, 0.04, 1.4), tbMat, [0, s * 0.73, 0], PANEL_INFO);
      m.userData.exTb = s; return m;
    });

    var railMat = mat(0, 0xb7c0ba, { metalness: 0.78, roughness: 0.3, envMapIntensity: 1.1 });
    var brass = mat(0, 0xC9A24A, { metalness: 0.85, roughness: 0.28, envMapIntensity: 1.3 });
    var alu = mat(0, 0xd3d6da, { metalness: 0.75, roughness: 0.32, envMapIntensity: 1.3 });
    var rails = [], rods = [];
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (q) {
      var rl = comp(0, layers[0].g, box(0.07, 1.4, 0.07), railMat, [q[0] * 0.68, 0, q[1] * 0.68],
        { name: 'Spaceframe rail', desc: '3D-printed 1U frame, 10 × 10 × 10 cm, with a target mass of up to 1.33 kg.' });
      rl.userData.exScaleY = true; rails.push(rl);
      var rd = comp(0, layers[0].g, cyl(0.02, 1.4, 12), brass, [q[0] * 0.5, 0, q[1] * 0.5],
        { name: 'Backplane standoff rod', desc: 'Threaded rods that carry the three decks and keep them aligned as one stack.' });
      rd.userData.exScaleY = true; rods.push(rd);
    });

    var basePlate = comp(0, layers[0].g, box(1.3, 0.05, 1.3), alu, [0, -0.78, 0],
      { name: 'Base plate', desc: 'Aluminium base plate that carries the stack and forms the mechanical interface to the balloon gondola or launcher.' });
    basePlate.userData.exBase = true;
    var baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 10, 72), brass);
    baseRing.rotation.x = Math.PI / 2; baseRing.position.y = 0.03; basePlate.add(baseRing);
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (q) {
      comp(0, basePlate, cyl(0.035, 0.056, 16), mat(0, 0x15181b, { metalness: 0.4 }), [q[0] * 0.5, 0, q[1] * 0.5], null);
    });

    /* deployable solar wings: top-edge rail mounted, symmetrical two-panel fold, aligned edge hinges, honeycomb backing */
    var SEGL = 1.0, SEGW = 1.36, FRAME_W = 0.024, FRAME_H = 0.030, GAP_H = 0.052, HINGE_X = SEGL + 2 * GAP_H, HINGE_Y = 0.018, wings = [];
    var wingTex = panelTexture(3, 4, SEGL, SEGW);
    var wingFace = mat(0, 0xffffff, { map: wingTex, bumpMap: wingTex.bumpTex, bumpScale: 0.5, metalness: 0.1, roughness: 0.6, phys: true, clearcoat: 0.2, clearcoatRoughness: 0.4, envMapIntensity: 0.5 });
    var wingBack = mat(0, 0xffffff, { map: honeycombTexture(), metalness: 0.25, roughness: 0.55 });
    var wingEdge = mat(0, 0x23262a, { metalness: 0.4, roughness: 0.5 });
    var wingMats = [wingEdge, wingEdge, wingFace, wingBack, wingEdge, wingEdge];
    var steelW = mat(0, 0xdfe2e5, { metalness: 0.97, roughness: 0.2, envMapIntensity: 1.5 });
    var springM = mat(0, 0xb9bcc0, { metalness: 0.9, roughness: 0.3, envMapIntensity: 1.4 });
    var WING_INFO = { name: 'Deployable solar wing', desc: 'Two-panel wing of triple-junction cells on a honeycomb substrate with an aluminium frame. Folded cells-inward along the side for stowage, deployed in orbit to roughly double the solar collecting area.' };
    var HINGE_INFO = { name: 'Wing hinge & torsion spring', desc: 'Interleaved knuckle hinge with a steel pin and torsion springs that drive the panels open once the hold-down is released.' };
    function helixZ(len, turns, r) {
      var n = turns * 20, pts = [];
      for (var i = 0; i <= n; i++) { var a = i / 20 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, -len / 2 + len * i / n)); }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, 0.004, 5);
    }
    function buildWingPanel(pg, s, yOff) {
      var cx = s * (GAP_H + SEGL / 2);
      comp(0, pg, box(SEGL, 0.024, SEGW), wingMats, [cx, yOff, 0], WING_INFO);
      comp(0, pg, box(SEGL + 2 * FRAME_W, FRAME_H, FRAME_W), alu, [cx, yOff, SEGW / 2 + FRAME_W / 2], null);
      comp(0, pg, box(SEGL + 2 * FRAME_W, FRAME_H, FRAME_W), alu, [cx, yOff, -(SEGW / 2 + FRAME_W / 2)], null);
      comp(0, pg, box(FRAME_W, FRAME_H, SEGW), alu, [s * (GAP_H - FRAME_W / 2), yOff, 0], null);
      comp(0, pg, box(FRAME_W, FRAME_H, SEGW), alu, [s * (GAP_H + SEGL + FRAME_W / 2), yOff, 0], null);
    }
    [1, -1].forEach(function (s) {
      var root = new THREE.Group(); root.position.set(s * 0.780, 0.700, 0); root.userData.exWing = s; layers[0].g.add(root);
      /* top-edge rail mounting spine (clear of both top and side solar panels) */
      comp(0, root, box(0.032, 0.024, SEGW), alu, [-s * 0.044, 0.016, 0], null);
      var p1 = new THREE.Group(); root.add(p1);
      var p2 = new THREE.Group(); p2.position.set(s * HINGE_X, HINGE_Y, 0); p1.add(p2);
      buildWingPanel(p1, s, 0);
      buildWingPanel(p2, s, -HINGE_Y);
      /* knuckle hinges: root->p1 and p1->p2 */
      function hingeLine(ga, gb, xa, ya, xb, yb, tangYa, tangYb) {
        for (var i = 0; i < 5; i++) {
          var z = -0.38 + i * 0.19, even = i % 2 === 0, grp = even ? ga : gb, x = even ? xa : xb, y = even ? ya : yb;
          var kn = comp(0, grp, cyl(0.016, 0.17, 18), even ? steelW : alu, [x, y, z], i === 2 ? HINGE_INFO : null);
          kn.rotation.x = Math.PI / 2;
          comp(0, grp, box(0.034, 0.014, 0.17), alu, [x + (even ? -s : s) * 0.017, y + (even ? tangYa : tangYb), z], null);
        }
        var pin = comp(0, ga, cyl(0.008, 1.28, 10), steelW, [xa, ya, 0], null); pin.rotation.x = Math.PI / 2;
        [0.55, -0.55].forEach(function (zz) {
          comp(0, ga, helixZ(0.12, 6, 0.019), springM, [xa, ya, zz], null);
          comp(0, ga, cyl(0.013, 0.016, 10), steelW, [xa, ya, zz + (zz > 0 ? 0.07 : -0.07)], null);
        });
      }
      hingeLine(root, p1, 0, 0, 0, 0, 0.010, 0);
      hingeLine(p1, p2, s * HINGE_X, HINGE_Y, 0, 0, -0.010, -0.010);
      wings.push({ s: s, root: root, p1: p1, p2: p2 });
    });

    /* ---- Layer 1: power ---- */
    (function () {
      var g = layers[1].g, k = 1;
      comp(k, g, box(1.12, 0.05, 1.12), deck(k, '#0e1a14', '#5fe08a', 'PWR-01 · POWER', 11), [0, 0, 0], { name: 'Power deck (custom PCB)', desc: 'Custom PCB carrying the battery pack and its protection circuitry.' });
      standoffs(k, g);
      var holder = mat(k, 0x15191d, { metalness: 0.2, roughness: 0.6 });
      comp(k, g, box(0.92, 0.04, 0.22), holder, [0, 0.045, -0.2], null);
      comp(k, g, box(0.92, 0.04, 0.22), holder, [0, 0.045, 0.2], null);
      var steelM = mat(k, 0xe3e5e8, { metalness: 0.97, roughness: 0.2, envMapIntensity: 1.5 }), cellM = [mat(k, 0xffffff, { map: cellSleeveTexture(), metalness: 0.15, roughness: 0.4 }), steelM, steelM], bandM = mat(k, 0x2748a8, { metalness: 0.2, roughness: 0.5 }), capM = mat(k, 0xC9A24A, { metalness: 0.85, roughness: 0.28 });
      [[-0.27, -0.2], [0.27, -0.2], [-0.27, 0.2], [0.27, 0.2]].forEach(function (p) {
        var c = comp(k, g, cyl(0.11, 0.5, 32), cellM, [p[0], 0.16, p[1]], { name: 'Li-ion battery cell', desc: 'Rechargeable Li-ion cells that store energy for every subsystem on board.' });
        c.rotation.z = Math.PI / 2;
        comp(k, c, cyl(0.045, 0.03, 16), capM, [0, 0.26, 0], null);
        comp(k, c, cyl(0.113, 0.02, 32), mat(k, 0xd4503e, { metalness: 0.2 }), [0, -0.2, 0], null);
      });
      comp(k, g, box(0.95, 0.012, 0.05), capM, [0, 0.285, 0], null);
      comp(k, g, box(0.95, 0.012, 0.05), capM, [0, 0.035, -0.02], null);
      var bms = comp(k, g, box(0.34, 0.035, 0.2), mat(k, 0x2e8b57, { metalness: 0.2 }), [0, 0.045, 0.45], { name: 'BMS protection board', desc: 'Battery management system: protects the pack against over-charge, deep discharge and over-current.' });
      legs(k, comp(k, bms, box(0.1, 0.03, 0.08), icMat(k, 'BQ', '2933'), [-0.08, 0.03, 0], null), 0.1, 0.08, -0.008, 6);
      comp(k, bms, box(0.1, 0.05, 0.05), mat(k, 0xe8e4d4, { metalness: 0.1 }), [0.09, 0.04, 0.04], null);
      smdRow(k, bms, -0.14, 0.14, -0.07, 7, 0.028);
      comp(k, g, box(0.16, 0.07, 0.09), mat(k, 0xe8e4d4, { metalness: 0.1, roughness: 0.5 }), [-0.36, 0.06, 0.47], { name: 'Battery connector', desc: 'Keyed JST-style connector between the pack and the regulation deck.' });
      var wireR = mat(k, 0xd4503e, { metalness: 0.1 }), wireB = mat(k, 0x15191d, { metalness: 0.1 });
      [[wireR, -0.05], [wireB, 0.05]].forEach(function (w) {
        var cv = new THREE.CatmullRomCurve3([new THREE.Vector3(w[1] * 2, 0.07, 0.45), new THREE.Vector3(w[1] * 3, 0.2, 0.36), new THREE.Vector3(w[1] * 5, 0.29, 0.24), new THREE.Vector3(w[1] * 6, 0.28, 0.0)]);
        g.add(new THREE.Mesh(new THREE.TubeGeometry(cv, 24, 0.008, 6), w[0]));
      });
      smdRow(k, g, -0.5, 0.2, -0.52, 10);
      var clipM = mat(k, 0x15191d, { metalness: 0.2, roughness: 0.6 }), nickel = mat(k, 0xd6d9dc, { metalness: 0.95, roughness: 0.25, envMapIntensity: 1.4 });
      [-0.47, 0.47].forEach(function (x) { [-0.2, 0.2].forEach(function (z) { comp(k, g, box(0.035, 0.1, 0.24), clipM, [x, 0.085, z], null); comp(k, g, box(0.012, 0.07, 0.07), nickel, [x * 0.97, 0.16, z], null); }); });
      [-0.4, -0.3, -0.2, -0.1].forEach(function (dx) { comp(k, g, cyl(0.007, 0.05, 8), capM, [-0.36 + (dx + 0.4) * 0.28, 0.115, 0.47], null); });
      var fuse = comp(k, g, cyl(0.022, 0.16, 16), mat(k, 0xe9d7a0, { metalness: 0.1, roughness: 0.2, transparent: true, opacity: 0.85 }), [0.26, 0.07, 0.5], null); fuse.rotation.z = Math.PI / 2;
      comp(k, g, box(0.012, 0.012, 0.012), capM, [0.26, 0.07, 0.5], null);
      eCap(k, g, 0.38, -0.42, 0.055, 0.12, 0x1b2f6b); eCap(k, g, 0.2, -0.42, 0.055, 0.12, 0x1b2f6b);
      led(k, g, 0x5fe08a, [0.1, 0.07, 0.52], 2.2);
    })();

    /* ---- Layer 2: regulation ---- */
    (function () {
      var g = layers[2].g, k = 2;
      comp(k, g, box(1.12, 0.05, 1.12), deck(k, '#0d1719', '#4cc3ff', 'REG-02 · REGULATION', 23), [0, 0, 0], { name: 'Regulation deck (custom PCB)', desc: 'Custom PCB hosting power control, current monitoring and switching.' });
      standoffs(k, g);
      var shield = metalMat(k);
      var esp = comp(k, g, box(0.36, 0.04, 0.3), mat(k, 0x1a2a20, { metalness: 0.3 }), [-0.28, 0.05, -0.2], { name: 'Power controller (EPS MCU)', desc: 'Dedicated microcontroller that supervises the power system and switches rails.' });
      comp(k, esp, box(0.22, 0.03, 0.2), shield, [-0.04, 0.034, 0.02], null);
      comp(k, esp, box(0.1, 0.012, 0.06), mat(k, 0xC9A24A, { metalness: 0.7 }), [0.12, 0.026, 0.09], null);
      pins(k, esp, 8, -0.15, 0.043, 0.0, -0.15, mat(k, 0xD8D4C3, { metalness: 0.5 }));
      var trM = mat(k, 0xC9A24A, { metalness: 0.85, roughness: 0.3, envMapIntensity: 1.3 });
      for (var mi = 0; mi < 5; mi++) comp(k, esp, box(0.08, 0.004, 0.006), trM, [0.12, 0.03, 0.065 + mi * 0.022], null);
      for (var mj = 0; mj < 4; mj++) comp(k, esp, box(0.006, 0.004, 0.028), trM, [mj % 2 ? 0.08 : 0.16, 0.03, 0.076 + mj * 0.022], null);
      comp(k, g, box(0.16, 0.035, 0.16), icMat(k, 'PWR', 'MON'), [0.26, 0.04, -0.3], { name: 'Power monitor', desc: 'Measures bus voltage and current so power use can be logged in flight.' });
      var fetM = icMat(k, 'PWR', 'SW'), padM = mat(k, 0xc0c4c8, { metalness: 0.9, roughness: 0.3 });
      [-0.1, 0.06, 0.22].forEach(function (x) {
        var f = comp(k, g, box(0.1, 0.05, 0.08), fetM, [x, 0.045, 0.15], { name: 'Power rail switches', desc: 'Solid-state load switches that isolate or enable individual power rails.' });
        comp(k, f, box(0.08, 0.008, 0.03), padM, [0, 0.028, -0.025], null);
        [-0.03, 0, 0.03].forEach(function (dx) { comp(k, f, box(0.012, 0.008, 0.032), legM(k), [dx, -0.012, 0.056], null); });
      });
      var indM = mat(k, 0xe8e4d4, { metalness: 0.1 }), ecM = mat(k, 0x1b2f6b, { metalness: 0.3 });
      toroid(k, g, -0.32, 0.34, 0.055); toroid(k, g, -0.17, 0.34, 0.055);
      [-0.05, 0.1].forEach(function (x) { eCap(k, g, x, -0.42, 0.045, 0.1, 0x1b2f6b); });
      comp(k, g, box(0.24, 0.08, 0.12), mat(k, 0x2e8b57, { metalness: 0.1, roughness: 0.5 }), [0.32, 0.06, 0.42], { name: 'Solar charge input (planned)', desc: 'Screw terminal for the planned solar charging path from the side panels and wings.' });
      var usbc = comp(k, g, box(0.12, 0.05, 0.1), shield, [0.4, 0.05, 0.1], { name: 'USB-C service port', desc: 'Bench-test and programming port for the power controller.' });
      comp(k, usbc, box(0.012, 0.022, 0.07), mat(k, 0x0b0c0e, { metalness: 0.2, roughness: 0.7 }), [0.06, 0, 0], null);
      comp(k, usbc, box(0.004, 0.012, 0.05), mat(k, 0xC9A24A, { metalness: 0.8 }), [0.058, 0, 0], null);
      [0.03, 0.045, 0.06, 0.075].forEach(function (zz) { comp(k, esp, box(0.012, 0.01, 0.012), mat(k, 0xC9A24A, { metalness: 0.85, roughness: 0.3 }), [0.18, 0.0, -0.16 + (zz - 0.03) * 3.2], null); });
      smdRow(k, g, -0.5, 0.35, -0.52, 11);
      smdRow(k, g, -0.45, 0.1, 0.55, 8);
      led(k, g, 0x4cc3ff, [0.05, 0.05, 0.44], 3.1);
    })();

    /* ---- Layer 3: avionics ---- */
    var antMesh;
    (function () {
      var g = layers[3].g, k = 3;
      comp(k, g, box(1.12, 0.05, 1.12), deck(k, '#0f1814', '#C9A24A', 'AVN-03 · AVIONICS', 37), [0, 0, 0], { name: 'Avionics deck (custom PCB)', desc: 'Custom PCB that integrates the flight computer, sensors and radio.' });
      standoffs(k, g);
      var teensy = comp(k, g, box(0.62, 0.04, 0.26), mat(k, 0x20344f, { metalness: 0.25, roughness: 0.4 }), [0, 0.045, 0.05], { name: 'Flight computer (OBC)', desc: 'The onboard computer: acquires sensor data, logs it and runs mission operations over I²C, SPI and UART.' });
      legs(k, comp(k, teensy, box(0.2, 0.03, 0.2), icMat(k, 'OBC', 'MCU'), [0.1, 0.035, 0], null), 0.2, 0.2, -0.006, 9);
      comp(k, teensy, box(0.11, 0.05, 0.09), metalMat(k), [-0.36, 0.03, 0], null);
      comp(k, teensy, box(0.12, 0.014, 0.12), mat(k, 0xc9cdd1, { metalness: 0.9, roughness: 0.25 }), [0.3, 0.028, 0.03], null);
      var pinM = mat(k, 0xD8D4C3, { metalness: 0.45 });
      pins(k, teensy, 12, -0.28, 0.05, 0.04, -0.12, pinM); pins(k, teensy, 12, -0.28, 0.05, 0.04, 0.12, pinM);
      comp(k, teensy, box(0.045, 0.02, 0.022), metalMat(k), [0.0, 0.03, 0.08], null);
      comp(k, teensy, box(0.036, 0.018, 0.036), mat(k, 0x15181b, { metalness: 0.3, roughness: 0.5 }), [-0.18, 0.029, 0.0], null);
      comp(k, teensy, cyl(0.011, 0.012, 14), mat(k, 0xe8e4d4, { metalness: 0.1, roughness: 0.4 }), [-0.18, 0.044, 0.0], null);
      smdRow(k, teensy, -0.12, 0.2, -0.06, 7, 0.026);
      var lora = comp(k, g, box(0.26, 0.05, 0.22), metalMat(k), [-0.3, 0.05, -0.32], { name: 'LoRa telemetry transceiver', desc: 'Long-range radio link from payload to ground, characterised by RSSI, SNR and packet delivery.' });
      comp(k, lora, cyl(0.025, 0.06, 14), mat(k, 0xC9A24A, { metalness: 0.85 }), [0.1, 0.05, 0.05], null);
      var ufl = comp(k, lora, cyl(0.022, 0.016, 16), mat(k, 0xC9A24A, { metalness: 0.9, roughness: 0.25 }), [-0.1, 0.0, 0.14], null); ufl.rotation.x = Math.PI / 2;
      comp(k, lora, cyl(0.009, 0.02, 10), mat(k, 0x15181b, { metalness: 0.3 }), [-0.1, 0.0, 0.15], null).rotation.x = Math.PI / 2;
      var gnss = comp(k, g, box(0.3, 0.06, 0.3), mat(k, 0xf0e8d2, { metalness: 0.1, roughness: 0.35 }), [0.3, 0.055, -0.3], { name: 'GNSS navigation receiver', desc: 'Position and altitude fixes for tracking and recovery.' });
      var patch = comp(k, gnss, box(0.22, 0.014, 0.22), mat(k, 0xe6dcb4, { metalness: 0.05, roughness: 0.45 }), [0, 0.038, 0], null);
      comp(k, patch, box(0.17, 0.004, 0.17), mat(k, 0xd9d3bd, { metalness: 0.6, roughness: 0.3 }), [0, 0.009, 0], null);
      comp(k, patch, cyl(0.012, 0.006, 14), mat(k, 0xC9A24A, { metalness: 0.9, roughness: 0.25 }), [0.03, 0.012, -0.02], null);
      
      var imu = comp(k, g, box(0.1, 0.03, 0.1), icMat(k, 'IMU', '6DOF'), [-0.4, 0.04, 0.38], { name: 'Inertial sensor (IMU)', desc: 'Accelerometer and gyroscope for attitude and motion sensing.' });
      var mag = comp(k, g, box(0.1, 0.03, 0.1), icMat(k, 'MAG', '3AX'), [-0.24, 0.04, 0.4], { name: '3-axis magnetometer', desc: 'Measures the magnetic field for heading and magnetic field profiling.' });
      var bmp = comp(k, g, box(0.09, 0.03, 0.09), icMat(k, 'BARO', 'TEMP'), [-0.08, 0.04, 0.4], { name: 'Barometric pressure sensor', desc: 'Pressure and temperature, used for the altitude and atmospheric profile.' });
      [imu, mag, bmp].forEach(function (c) { legs(k, c, 0.1, 0.1, -0.008, 5); comp(k, c, box(0.13, 0.012, 0.13), mat(k, 0x2a2f35, { metalness: 0.3 }), [0, -0.012, 0], null); });
      var cam = comp(k, g, box(0.2, 0.035, 0.2), mat(k, 0x2e8b57, { metalness: 0.2 }), [0.18, 0.045, 0.4], { name: 'Imaging payload (planned)', desc: 'Compact optical imaging payload planned for Earth-observation imaging with onboard Edge AI.' });
      comp(k, cam, cyl(0.06, 0.06, 28), mat(k, 0x0d1013, { metalness: 0.6, roughness: 0.2 }), [0, 0.045, 0], null);
      comp(k, cam, cyl(0.035, 0.01, 28), mat(k, 0x3a6ea8, { metalness: 0.9, roughness: 0.05, envMapIntensity: 1.6 }), [0, 0.078, 0], null);
      comp(k, cam, box(0.13, 0.006, 0.07), mat(k, 0xd98a2b, { metalness: 0.1, roughness: 0.5 }), [0, 0.0, 0.135], null);
      comp(k, cam, box(0.05, 0.016, 0.03), mat(k, 0xe8e4d4, { metalness: 0.1, roughness: 0.5 }), [0, 0.012, 0.11], null);
      smdRow(k, g, -0.5, 0.4, -0.54, 12);
      smdRow(k, g, 0.0, 0.5, 0.2, 6, 0.033);
      led(k, g, 0xd4503e, [0.46, 0.06, 0.1], 4.0);

      /* helical LoRa antenna */
      var hp = [];
      for (var hi = 0; hi <= 180; hi++) { var ht = hi / 180, ha = ht * 9 * Math.PI * 2; hp.push(new THREE.Vector3(Math.cos(ha) * 0.045, ht * 0.8, Math.sin(ha) * 0.045)); }
      var antM = mat(k, 0xD8D4C3, { metalness: 0.75, roughness: 0.28 });
      antMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp), 360, 0.009, 6), antM);
      antMesh.position.set(0.42, 0.03, 0.42); g.add(antMesh);
      comp(k, g, cyl(0.012, 0.8, 8), antM, [0.42, 0.43, 0.42], null);
      comp(k, g, cyl(0.05, 0.05, 18), mat(k, 0xC9A24A, { metalness: 0.85 }), [0.42, 0.05, 0.42], null);
      comp(k, g, new THREE.SphereGeometry(0.035, 16, 16), mat(k, 0xD4503E, { metalness: 0.2 }), [0.42, 0.85, 0.42], null);
      var hit = new THREE.Mesh(cyl(0.08, 0.85, 8), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.set(0.42, 0.45, 0.42); hit.userData = { name: 'LoRa antenna', desc: 'Helical antenna for the telemetry link to the ground station.', layer: 3 };
      g.add(hit); clickables.push(hit);
    })();

    /* ---- Mission section (#vizExploded): reuse exact hero CubeSat model ---- */
    (function mountExplodedCard() {
      var el = document.getElementById('vizExploded');
      if (!el) return;
      var cv = el.querySelector('canvas'), r;
      if (!cv) return;
      try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { return; }
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      r.outputEncoding = THREE.sRGBEncoding;
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 0.92;
      r.setClearColor(0, 0);

      var sc = new THREE.Scene();
      sc.environment = makeEnvMap(r);
      var cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
      cam.position.set(0, 0.3, 12.2);
      cam.lookAt(0, 0, 0);

      var s1 = new THREE.DirectionalLight(0xfff3df, 1.55); s1.position.set(-6, 4, 6);
      var s2 = new THREE.DirectionalLight(0x9fc4ff, 0.5); s2.position.set(6, -2, -4);
      var s3 = new THREE.DirectionalLight(0xffd9a0, 0.45); s3.position.set(0, 5, -6);
      sc.add(s1, s2, s3, new THREE.AmbientLight(0x8fa6b8, 0.4));

      var exSat = sat.clone(true);
      var matCache = new Map();
      function cloneMat(m) {
        if (!m) return m;
        if (matCache.has(m)) return matCache.get(m);
        var cm = m.clone(); cm.opacity = 1; cm.transparent = false;
        if (cm.emissiveIntensity !== undefined) cm.emissiveIntensity = 0;
        matCache.set(m, cm); return cm;
      }
      exSat.traverse(function (o) {
        if (o.isMesh && o.material) {
          o.material = Array.isArray(o.material) ? o.material.map(cloneMat) : cloneMat(o.material);
        }
      });

      var exL0 = exSat.children[0], exL1 = exSat.children[1], exL2 = exSat.children[2], exL3 = exSat.children[3];
      var exSides = [], exTbs = [], exScaleY = [], exWings = [], exBase = null;
      exL0.children.forEach(function (ch) {
        var u = ch.userData || {};
        if (u.exDir) exSides.push({ m: ch, dir: u.exDir });
        else if (u.exTb) exTbs.push({ m: ch, s: u.exTb });
        else if (u.exScaleY) exScaleY.push(ch);
        else if (u.exBase) exBase = ch;
        else if (u.exWing) exWings.push({ m: ch, s: u.exWing });
      });

      var axisGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -2.2, 0), new THREE.Vector3(0, 2.5, 0)]);
      var axisMat = new THREE.LineDashedMaterial({ color: col(0xD8D4C3), dashSize: 0.08, gapSize: 0.08, transparent: true, opacity: 0 });
      var axis = new THREE.Line(axisGeo, axisMat); axis.computeLineDistances(); exSat.add(axis);

      var sp = new THREE.Group(), ti = new THREE.Group();
      sp.add(exSat); ti.add(sp); ti.rotation.set(0.32, 0, -0.06); sp.rotation.y = 0.6; sc.add(ti);

      var ease = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
      function tick(t) {
        var c = (t / 1000) % 9, e;
        if (c < 1.3) e = 0;
        else if (c < 3.5) e = ease((c - 1.3) / 2.2);
        else if (c < 6.1) e = 1;
        else if (c < 8.3) e = 1 - ease((c - 6.1) / 2.2);
        else e = 0;
        exL1.position.y = -0.45 - 0.95 * e;
        exL2.position.y = 0;
        exL3.position.y = 0.45 + 0.95 * e;
        var rs = 1 + e * 1.35;
        exScaleY.forEach(function (o) { o.scale.y = rs; });
        if (exBase) exBase.position.y = -0.78 - 0.95 * e;
        var poff = e * 1.25;
        exSides.forEach(function (o) { o.m.position.set(o.dir[0] * (0.73 + poff), 0, o.dir[1] * (0.73 + poff)); });
        exTbs.forEach(function (o) { o.m.position.y = o.s * (0.73 + (o.s > 0 ? 1.55 : 1.15) * e); });
        exWings.forEach(function (o) { o.m.position.set(o.s * (0.780 + poff), 0.700, 0); });
        axisMat.opacity = e * 0.5;
        exSat.position.y = -0.25 + Math.sin(t / 900) * 0.04;
      }

      var dr = false, px = 0, py = 0, run = false, last = 0;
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
        tick(t);
        rn();
        requestAnimationFrame(lp);
      }
      function go() { if (run || reduce) return; run = true; last = performance.now(); requestAnimationFrame(lp); }
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (en) { en[0].isIntersecting ? go() : (run = false); }).observe(el);
      } else { go(); }
      window.addEventListener('bd:view', function (ev) {
        if (ev.detail === 'mission' || el.offsetParent !== null) { rs(); go(); } else { run = false; }
      });
      tick(reduce ? 4200 : 0); rn();
    })();

    /* focused-layer highlight: cyan outline on the deck instead of a gold tint */
    layers.forEach(function (l, k) {
      if (!k) return;
      var d = null;
      clickables.forEach(function (m) { if (!d && m.userData.layer === k && /deck/.test(m.userData.name)) d = m; });
      if (d) { l.outline = new THREE.LineSegments(new THREE.EdgesGeometry(d.geometry, 40), new THREE.LineBasicMaterial({ color: 0x4cc3ff, transparent: true, opacity: 0 })); d.add(l.outline); }
    });

    /* selection / hover outlines */
    function makeOutline(color, op) {
      var o = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: op, depthTest: false }));
      o.renderOrder = 10; return o;
    }
    var selOutline = makeOutline(0x4cc3ff, 1), hovOutline = makeOutline(0xffffff, 0.8);
    function attachOutline(o, mesh) {
      if (o.parent) o.parent.remove(o);
      if (!mesh) return;
      o.geometry.dispose(); o.geometry = new THREE.EdgesGeometry(mesh.geometry, 40); mesh.add(o);
    }

    /* glow sprite + radio pulses (intro only) */
    var glowTex = (function () {
      var c = document.createElement('canvas'); c.width = c.height = 128; var g = c.getContext('2d');
      var gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,236,170,.95)'); gr.addColorStop(0.25, 'rgba(255,210,120,.35)'); gr.addColorStop(1, 'rgba(255,210,120,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
    })();
    var glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    scene.add(glow);
    var pulses = [0, 1, 2].map(function () {
      var m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: col(0xF1D58A), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      scene.add(m); return m;
    });

    /* ================= Layout ================= */
    var L = {}, portrait = false;
    function layout() {
      var w = hero.clientWidth, h = hero.clientHeight; if (!w || !h) return;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      portrait = w < 760 || w / h < 0.95; camera.position.z = portrait ? 12 : 9;
      L = portrait
        ? { ex: 0, ey: -1.9, es: 0.85, fx: 0, fy: -1.6, fs: 0.58, fx2: 0, hy: -7.7, hs: 3.6, hz: -7 }
        : { ex: 3.0, ey: 0, es: 1, fx: 1.9, fy: 0, fs: 0.78, fx2: 1.0, hy: -6.9, hs: 3.4, hz: -6 };
    }
    if (window.ResizeObserver) new ResizeObserver(layout).observe(hero); else window.addEventListener('resize', layout);
    layout();

    /* ================= Scroll story ================= */
    var state = { zoom: 0, panels: 0, explode: 0, tilt: 0.35, fo: 0, fk: 1, shift: 0, explore: 0, spin: 0, satSpin: 0, wing: 1 };
    var ui = { k: 0 }, TOTAL = 16, STEP_AT = [0, 2.4, 4.6, 7.0, 9.2, 11.2, 13.2];
    var dotsEl = document.querySelector('.bd-dots');
    STEP_AT.forEach(function () { dotsEl.appendChild(document.createElement('i')); });
    var dots = Array.prototype.slice.call(dotsEl.children); dots[0].classList.add('on');

    /* user view controls */
    var zoomT = 1, zoomCur = 1, userWings = false, wingCur = 1, fzUser = 0, fkUser = 1;
    var userYaw = 0, userPitch = 0;

    if (!reduce && gsap && ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
      var tl = gsap.timeline({ defaults: { ease: 'none' } });
      tl.to('.bd-scrollhint', { opacity: 0, duration: 0.6 }, 0)
        .to('.bd-intro', { autoAlpha: 0, x: -90, duration: 2, ease: 'power2.in' }, 0.2)
        .to(state, { zoom: 1, duration: 2.7, ease: 'power2.inOut' }, 0.3)
        .to(state, { wing: 0, duration: 1.4, ease: 'power2.inOut' }, 4.1)
        .to(state, { panels: 1, duration: 2, ease: 'power2.inOut' }, 4.4)
        .to(state, { tilt: 0.6, duration: 2, ease: 'power2.inOut' }, 4.4)
        .to(state, { explode: 0.4, duration: 1.8, ease: 'power2.inOut' }, 6.8)
        .to(state, { fo: 1, duration: 0.8 }, 6.9)
        .to(state, { tilt: 0.85, duration: 2, ease: 'power2.inOut' }, 7.0)
        .to(state, { fk: 2, duration: 1, ease: 'power2.inOut' }, 9.2)
        .to(state, { fk: 3, duration: 1, ease: 'power2.inOut' }, 11.2)
        .to(state, { fo: 0, duration: 0.8 }, 13)
        .to(state, { tilt: 0.55, duration: 1.2, ease: 'power2.inOut' }, 13)
        .to(state, { explode: 1, duration: 1.6, ease: 'power2.inOut' }, 13)
        .to(state, { shift: 1, duration: 1.4, ease: 'power2.inOut' }, 13)
        .to(state, { explore: 1, duration: 0.5 }, 14.2)
        .to(state, { spin: Math.PI * 2, duration: 13 }, 0)
        .to(state, { satSpin: Math.PI * 3, duration: 13 }, 0)
        .fromTo('.bd-inspector', { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power2.out' }, 14)
        .fromTo('.bd-zoom', { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power2.out' }, 14.2)
        .to({}, { duration: 0.001 }, TOTAL - 0.001);
      var steps = gsap.utils.toArray('.bd-step');
      var WIN = [[2.4, 4.4], [4.6, 6.8], [7.0, 9.0], [9.2, 11.0], [11.2, 13.0], [13.2, TOTAL]];
      steps.forEach(function (el, i) {
        tl.fromTo(el, { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power2.out' }, WIN[i][0]);
        if (i < steps.length - 1) tl.to(el, { autoAlpha: 0, y: -40, duration: 0.5, ease: 'power2.in' }, WIN[i][1]);
      });
      var heroST = ScrollTrigger.create({
        trigger: hero, start: 'top top+=' + NAV_H, end: SCROLL_LEN, pin: true, scrub: 1, anticipatePin: 1, animation: tl,
        onUpdate: function (self) {
          var tm = self.progress * TOTAL, idx = 0;
          STEP_AT.forEach(function (a, i) { if (tm >= a - 0.2) idx = i; });
          dots.forEach(function (d, i) { d.classList.toggle('on', i === idx); });
        }
      });
      window.addEventListener('load', function () { ScrollTrigger.refresh(); });
      window.addEventListener('bd:view', function (ev) {
        var onHome = ev.detail === 'home';
        if (onHome) {
          heroST.enable(false);
          visible = true;
          layout();
          ScrollTrigger.refresh();
        } else {
          heroST.disable(false);
          visible = false;
        }
      });
      if (window.BD_ACTIVE_VIEW && window.BD_ACTIVE_VIEW !== 'home') {
        heroST.disable(false);
        visible = false;
      }
    }

    /* ================= Explorer interaction ================= */
    var chips = Array.prototype.slice.call(document.querySelectorAll('.bd-chip'));
    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        ui.k = +c.dataset.k;
        chips.forEach(function (x) { var on = x === c; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      });
    });
    Array.prototype.slice.call(document.querySelectorAll('.bd-zbtn')).forEach(function (b) {
      b.addEventListener('click', function () {
        var a = b.dataset.z;
        if (a === 'in') zoomT = clamp(zoomT * 1.25, 0.5, 2.6);
        else if (a === 'out') zoomT = clamp(zoomT / 1.25, 0.5, 2.6);
        else if (a === 'reset') { zoomT = 1; userYaw = 0; userPitch = 0; }
        else if (a === 'wings') { userWings = !userWings; b.classList.toggle('is-on', userWings); b.setAttribute('aria-pressed', userWings ? 'true' : 'false'); }
      });
    });
    var nameEl = document.getElementById('bd-i-name'), layerEl = document.getElementById('bd-i-layer'), descEl = document.getElementById('bd-i-desc');
    var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    var pointerIn = false, drag = null, hovered = null;
    function setPointer(e) {
      var r = canvas.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)); pointerIn = true;
    }
    function isVis(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }
    function pickPart() {
      ray.setFromCamera(ndc, camera);
      var hits = ray.intersectObjects(clickables, false);
      for (var i = 0; i < hits.length; i++) { var m = hits[i].object; if (layers[m.userData.layer].w > 0.5 && isVis(m)) return m; }
      return null;
    }
    canvas.addEventListener('pointerdown', function (e) {
      if (state.explore < 0.9) return;
      drag = { x: e.clientX, y: e.clientY, moved: 0 }; try { canvas.setPointerCapture(e.pointerId); } catch (x) {}
    });
    canvas.addEventListener('pointermove', function (e) {
      setPointer(e); if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
      userYaw += dx * 0.008; userPitch = clamp(userPitch + dy * 0.005, -0.6, 0.6);
    });
    canvas.addEventListener('pointerup', function (e) {
      if (drag && drag.moved < 5) {
        setPointer(e); var m = pickPart(); attachOutline(selOutline, m);
        if (m) { nameEl.textContent = m.userData.name; layerEl.textContent = LAYER_NAMES[m.userData.layer]; descEl.textContent = m.userData.desc; }
      }
      drag = null;
    });
    canvas.addEventListener('pointercancel', function () { drag = null; });
    canvas.addEventListener('pointerleave', function () { pointerIn = false; });
    /* trackpad pinch / ctrl+wheel zooms the model without hijacking normal page scroll */
    canvas.addEventListener('wheel', function (e) {
      if (state.explore > 0.9 && e.ctrlKey) { e.preventDefault(); zoomT = clamp(zoomT * Math.exp(-e.deltaY * 0.01), 0.5, 2.6); }
    }, { passive: false });
    var mx = 0, my = 0;
    window.addEventListener('pointermove', function (e) { mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5; });

    /* ================= Render loop ================= */
    var visible = true;
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(hero);
    var clock = new THREE.Clock(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), orbitAngle = 0.6, GAP = 1.25;
    var LON0 = -(78 + 90) * Math.PI / 180; /* brings ~78°E (India) to face the camera */

    function updateLayers(t) {
      var filtering = state.explore > 0.5 && ui.k > 0;
      layers.forEach(function (l, k) {
        var target, focused;
        if (filtering) { target = ui.k === k ? 1 : 0.15; focused = true; }
        else { target = mix(1, clamp(1 - Math.abs(state.fk - k), 0.15, 1), state.fo); focused = state.fo > 0.5; }
        l.w += (target - l.w) * 0.15;
        l.glow += (((focused && target > 0.97 && k > 0) ? 1 : 0) - l.glow) * 0.15;
        if (l.outline) l.outline.material.opacity = l.glow * 0.95;
        l.mats.forEach(function (m) { m.opacity = l.w; m.transparent = l.w < 0.995; m.emissiveIntensity = 0; });
        l.leds.forEach(function (d) { d.m.visible = l.w > 0.4; d.m.scale.setScalar((0.8 + 0.6 * Math.max(0, Math.sin(t * d.rate + d.ph))) * l.w); });
      });
      var f = 1 - state.panels;
      tbMat.opacity = layers[0].w * f; tbMat.transparent = true;
      tbMeshes.forEach(function (m) { m.visible = f > 0.02; });
    }

    var ready = false;
    function frame() {
      if (!visible) return;
      var dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime, z = state.zoom, interactive = state.explore > 0.9;

      camera.position.x += (mx * 0.6 - camera.position.x) * 0.05;
      camera.position.y += (-my * 0.4 - camera.position.y) * 0.05;
      camera.lookAt(0, 0, 0);

      /* Earth: right-hand globe in the intro, big night-side horizon once the satellite flies in */
      earthG.position.set(mix(L.ex, 0, z), mix(L.ey, L.hy, z), mix(0, L.hz, z));
      earthG.scale.setScalar(mix(L.es, L.hs, z));
      earthG.rotation.x = mix(0, 0.5, z);
      earth.rotation.y = LON0 + t * 0.03 + state.spin;
      clouds.rotation.y = LON0 + t * 0.04 + state.spin * 1.08;
      EU.uSun.value.set(mix(-0.6, -0.25, z), mix(0.3, 0.15, z), mix(0.7, -0.95, z)).normalize();
      cloudMat.color.setScalar(mix(1, 0.2, z)); cloudMat.opacity = cloudBase * mix(1, 0.6, z);

      if (!reduce) orbitAngle += dt * 0.45 * (1 - z * 0.9);
      earthG.updateMatrixWorld(true);
      tmp.set(Math.cos(orbitAngle) * ORBIT_R, 0, Math.sin(orbitAngle) * ORBIT_R); orbitG.localToWorld(tmp);
      var fx = mix(L.fx, L.fx2, state.shift);

      /* zoom + per-layer focus */
      zoomCur += ((interactive ? zoomT : 1) - zoomCur) * 0.12;
      fzUser += (((state.explore > 0.5 && ui.k > 0) ? 1 : 0) - fzUser) * 0.08;
      fkUser += ((ui.k > 0 ? ui.k : fkUser) - fkUser) * 0.1;
      var fEff = Math.max(state.fo, fzUser * 0.9), fkEff = state.fo > 0.01 ? state.fk : fkUser;
      var l1y = -0.45 - GAP * state.explode, l3y = 0.45 + GAP * state.explode, kk = clamp(fkEff, 1, 3);
      var yF = kk <= 2 ? mix(l1y, 0, kk - 1) : mix(0, l3y, kk - 2);
      var base = mix(0.17, L.fs * mix(1, 0.86, state.explode), z);
      var s = base * (1 + 1.15 * fEff) * zoomCur;

      if (!interactive) { userYaw *= 0.9; userPitch *= 0.9; }
      var T = state.tilt + 0.08 * Math.sin(t * 0.5) + userPitch;
      sat.rotation.set(T, (reduce ? 0.6 : t * 0.5 * (1 - z)) + state.satSpin + userYaw, 0);
      sat.scale.setScalar(s);
      sat.position.set(mix(tmp.x, fx, z), mix(tmp.y, L.fy, z) - yF * s * fEff * Math.cos(T), mix(tmp.z, 2.5, z) - yF * s * fEff * Math.sin(T));

      /* intro extras */
      var intro = 1 - clamp(z * 1.6, 0, 1);
      for (var k = 0; k < TN; k++) {
        var aa = orbitAngle - k * 0.024, f = Math.pow(1 - k / TN, 2.2) * intro;
        tpos[k * 3] = Math.cos(aa) * ORBIT_R; tpos[k * 3 + 1] = 0; tpos[k * 3 + 2] = Math.sin(aa) * ORBIT_R;
        tcol[k * 3] = 0.95 * f; tcol[k * 3 + 1] = 0.82 * f; tcol[k * 3 + 2] = 0.5 * f;
      }
      tgeo.attributes.position.needsUpdate = true; tgeo.attributes.color.needsUpdate = true;
      ringMat.opacity = 0.4 * intro; starMat.opacity = 0.65 + 0.15 * Math.sin(t * 1.3);
      glow.position.copy(sat.position); glow.scale.setScalar(0.6 + 0.1 * Math.sin(t * 3)); glow.material.opacity = 0.3 * intro;
      tmp2.set(0, 0, 0); earthG.localToWorld(tmp2);
      pulses.forEach(function (p, i) {
        var ph = (t * 0.5 + i / 3) % 1;
        p.position.lerpVectors(sat.position, tmp2, 0.04 + ph * 0.3); p.lookAt(tmp2);
        p.scale.setScalar(0.08 + ph * 0.5); p.material.opacity = (1 - ph) * (1 - ph) * 0.5 * intro;
      });

      /* stack explode */
      layers[1].g.position.y = l1y; layers[2].g.position.y = 0; layers[3].g.position.y = l3y;
      var rs = 1 + state.explode * 1.7;
      rails.forEach(function (r) { r.scale.y = rs; }); rods.forEach(function (r) { r.scale.y = rs; });
      basePlate.position.y = -0.78 - GAP * 0.9 * state.explode;
      var poff = state.panels * 1.9 + state.explode * 0.5;
      sidePanels.forEach(function (sp2) { sp2.m.position.copy(sp2.base).addScaledVector(sp2.dir, poff); });

      /* solar wings: scroll-driven, or toggled by the user in explorer mode */
      var wingTgt = interactive ? (userWings ? 1 : 0) : state.wing;
      wingCur += (wingTgt - wingCur) * 0.1;
      if (Math.abs(wingTgt - wingCur) < 0.0005) wingCur = wingTgt;
      var we = wingCur * wingCur * (3 - 2 * wingCur);
      wings.forEach(function (wg) {
        wg.root.visible = wingCur > 0.02;
        wg.root.position.set(wg.s * (0.780 + poff), 0.700, 0);
        wg.p1.rotation.z = -wg.s * (1 - we) * Math.PI * 0.5;
        wg.p2.rotation.z = wg.s * (1 - we) * Math.PI;
      });
      updateLayers(t);

      if (interactive && pointerIn && !drag) {
        hovered = pickPart();
        attachOutline(hovOutline, hovered && hovered !== selOutline.parent ? hovered : null);
        canvas.style.cursor = hovered ? 'pointer' : 'grab';
      } else {
        if (hovered) { attachOutline(hovOutline, null); hovered = null; }
        canvas.style.cursor = drag ? 'grabbing' : (interactive ? 'grab' : 'default');
      }
      renderer.render(scene, camera);
      if (!ready) { ready = true; hero.classList.add('ready'); }
    }
    function loop() {
      try { frame(); } catch (e) { showErr(e); return; }
      if (!failed) requestAnimationFrame(loop);
    }
    loop();
  }
})();

