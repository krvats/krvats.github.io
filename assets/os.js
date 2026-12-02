/* krvats desktop. Wallpaper, windows, terminal, cat. No libraries, no build step. */
(function () {
  "use strict";

  var doc = document, root = doc.documentElement, PX = window.KRPX;
  function $(s, r) { return (r || doc).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); }
  var reduce = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  function small() { return window.innerWidth < 720; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { /* private mode */ } }
  };
  var tabStore = {
    get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  };
  function rng(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hex(h) { h = h.replace("#", ""); return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; }
  function mix(a, b, k) { return [Math.round(a[0] + (b[0] - a[0]) * k), Math.round(a[1] + (b[1] - a[1]) * k), Math.round(a[2] + (b[2] - a[2]) * k)]; }
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function bayer(x, y) { return (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16; }

  /* =========================================================
     1. Workspaces. Each one is a wallpaper, and the wallpaper sets the colours.
     ========================================================= */
  var THEMES = [
    { id: "night", sky: ["#070a1f", "#0e1438", "#18215a", "#273580", "#3a4ba0", "#5a6cc0"], far: "#1b2152", city: "#0a0c22", city2: "#141a45", lit: "#ffd166",
      body: { type: "moon", c: "#fff3c4", halo: "#cfd8ff", x: 0.8, y: 0.2, r: 13 }, stars: 95, accent: "#8c9bff", accent2: "#ffd166", bar: "#0b0e26", meta: "#0b0e26" },
    { id: "sunset", sky: ["#2a0f52", "#58206e", "#9c2a6e", "#dc4a6a", "#ff7f5a", "#ffb96e"], far: "#64215f", city: "#2a0d3b", city2: "#4a1a56", lit: "#ffe08a",
      body: { type: "sun", c: "#ffe9a8", halo: "#ffc978", x: 0.3, y: 0.7, r: 20 }, clouds: 5, cloud: "#ff9a86", cloud2: "#ffc08f", accent: "#ff8a5c", accent2: "#ffe08a", bar: "#220c36", meta: "#220c36" },
    { id: "sakura", sky: ["#35286a", "#5f4795", "#9c68b0", "#d48cbc", "#f3b1c8", "#ffd6d6"], far: "#8a67a8", far2: "#a37db8", city: "#3a2550", city2: "#6b4a88", lit: "#ffe08a",
      body: { type: "moon", c: "#fffaf0", halo: "#ffe6f0", x: 0.2, y: 0.3, r: 16 }, stars: 36, petals: 48, torii: true, accent: "#ff8fb8", accent2: "#fff0a8", bar: "#2a1c4a", meta: "#2a1c4a" },
    { id: "day", sky: ["#3f93e0", "#5eaaec", "#83c0f3", "#a9d4f7", "#cfe6fa", "#eef6fd"], far: "#7bb396", city: "#51627e", city2: "#8497b6", nolights: true,
      body: { type: "sundisc", c: "#fff6c2", halo: "#ffffff", x: 0.8, y: 0.2, r: 13 }, clouds: 6, cloud: "#ffffff", cloud2: "#e4f1ff", accent: "#ff7a59", accent2: "#ffd23f", bar: "#14284a", meta: "#14284a" }
  ];
  var themeIdx = 0, theme = THEMES[0];

  /* =========================================================
     2. The wallpaper, painted pixel by pixel on small canvases and scaled up.
     ========================================================= */
  var S = 4, PAD = 4, W = 0, H = 0, lights = [], stars = [], petals = [], clouds = [], shoot = null;
  var cvSky = $("#w-sky"), cvFx = $("#w-fx"), cvFar = $("#w-far"), cvNear = $("#w-near"), cvLights = $("#w-lights"), cvFront = $("#w-front");
  var parFar = $("#par-far"), parNear = $("#par-near");
  var fxCtx, lightCtx, frontCtx;

  function sizeWall() {
    S = small() ? 3 : 4;
    W = Math.ceil(window.innerWidth / S); H = Math.ceil(window.innerHeight / S);
    root.style.setProperty("--cs", small() ? 2 : 3);
  }
  function place(cv, w, left) {
    cv.style.width = w * S + "px"; cv.style.height = H * S + "px"; cv.style.left = (left || 0) + "px";
  }

  function paintSky(th) {
    cvSky.width = W; cvSky.height = H;
    var ctx = cvSky.getContext("2d"), img = ctx.createImageData(W, H), d = img.data;
    var cols = th.sky.map(hex), n = cols.length, hy = Math.floor(H * 0.8), x, y, o;
    for (y = 0; y < H; y++) {
      var f = Math.min(1, y / hy) * (n - 1), i = Math.min(n - 2, Math.floor(f)), fr = f - i;
      for (x = 0; x < W; x++) {
        var c = cols[fr > bayer(x, y) ? i + 1 : i]; o = (y * W + x) * 4;
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
      }
    }
    var b = th.body, cx = Math.round(W * b.x), cy = Math.round(H * b.y), r = b.r, halo = r + 10, bc = hex(b.c), hc = hex(b.halo);
    var craters = [[-4, -3, 2.2], [4, 2, 3], [-2, 6, 1.6], [6, -5, 1.4]];
    for (y = cy - halo; y <= cy + halo; y++) {
      for (x = cx - halo; x <= cx + halo; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        var dx = x + 0.5 - cx, dy = y + 0.5 - cy, dist = Math.sqrt(dx * dx + dy * dy), col = null;
        o = (y * W + x) * 4;
        if (dist <= r) {
          col = bc;
          if (b.type === "moon") {
            for (var k = 0; k < craters.length; k++) {
              var ex = dx - craters[k][0] * (r / 13), ey = dy - craters[k][1] * (r / 13);
              if (ex * ex + ey * ey <= craters[k][2] * craters[k][2]) col = mix(bc, [90, 100, 150], 0.28);
            }
          } else if (b.type === "sun") {
            if (dy > 1 && Math.floor(dy) % 5 === 0) col = null;
            else if (dy > 3) col = mix(bc, [255, 120, 100], 0.18 + dy / (r * 3));
          }
        } else if (dist <= halo) {
          var kk = 1 - (dist - r) / (halo - r);
          if (bayer(x, y) < kk * 0.6) col = mix([d[o], d[o + 1], d[o + 2]], hc, 0.32);
        }
        if (col) { d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; }
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function paintFar(th) {
    var w = W + PAD * 2; cvFar.width = w; cvFar.height = H;
    var ctx = cvFar.getContext("2d"), hy = Math.floor(H * 0.8), x, y0;
    if (th.far2) {
      ctx.fillStyle = th.far2;
      for (x = 0; x < w; x++) {
        y0 = Math.round(hy - 26 - 20 * Math.abs(Math.sin(x * 0.021 + 0.7)) - 8 * Math.abs(Math.sin(x * 0.07 + 1.3)));
        ctx.fillRect(x, y0, 1, H - y0);
      }
    }
    ctx.fillStyle = th.far;
    for (x = 0; x < w; x++) {
      y0 = th.far2
        ? Math.round(hy - 8 - 14 * Math.abs(Math.sin(x * 0.033 + 2.1)) - 5 * Math.sin(x * 0.11))
        : Math.round(hy - (10 + 13 * Math.sin(x * 0.031 + 1.1) + 8 * Math.sin(x * 0.077 + 0.3) + 4 * Math.sin(x * 0.17 + 2)));
      ctx.fillRect(x, y0, 1, H - y0);
    }
  }

  function paintNear(th, idx) {
    var w = W + PAD * 2; cvNear.width = w; cvNear.height = H; cvLights.width = w; cvLights.height = H;
    var ctx = cvNear.getContext("2d"), rnd = rng(7 + idx * 13), x, i, j;
    lights = [];
    if (th.torii) {
      var gy = H - 12;
      ctx.fillStyle = th.city;
      for (x = 0; x < w; x++) { var bump = Math.round(3 + 2 * Math.sin(x * 0.05) + Math.sin(x * 0.13)); ctx.fillRect(x, gy - bump + 4, 1, H); }
      // cherry trees
      [[0.1, 44], [0.27, 32], [0.93, 38]].forEach(function (t, ti) {
        var tx = Math.round(w * t[0]), ht = t[1], r2 = rng(40 + ti);
        ctx.fillStyle = "#3a2540"; ctx.fillRect(tx, gy - ht + 4, 3, ht);
        ctx.fillRect(tx - 5, gy - ht * 0.6, 6, 1); ctx.fillRect(tx + 3, gy - ht * 0.75, 6, 1);
        var cols = ["#f59ab9", "#ffc2d6", "#ffd9e6", "#e87fa5"];
        for (var k = 0; k < 150; k++) {
          var a = r2() * 6.283, rr = Math.sqrt(r2()), px = tx + 1 + Math.cos(a) * rr * 17, py = gy - ht + 4 + Math.sin(a) * rr * 12;
          ctx.fillStyle = cols[Math.floor(r2() * cols.length)]; ctx.fillRect(Math.round(px), Math.round(py), 2, 2);
        }
      });
      // torii gate
      var tx2 = Math.round(w * 0.7), ty = gy + 2, red = "#d9344f", dark = "#8f1f34";
      ctx.fillStyle = red; ctx.fillRect(tx2, ty - 38, 3, 38); ctx.fillRect(tx2 + 22, ty - 38, 3, 38);
      ctx.fillStyle = dark; ctx.fillRect(tx2 + 2, ty - 38, 1, 38); ctx.fillRect(tx2 + 24, ty - 38, 1, 38);
      ctx.fillStyle = red; ctx.fillRect(tx2 - 1, ty - 29, 27, 2); ctx.fillRect(tx2 - 3, ty - 42, 31, 2);
      ctx.fillStyle = "#1d1228"; ctx.fillRect(tx2 - 6, ty - 46, 37, 3); ctx.fillRect(tx2 - 8, ty - 48, 3, 2); ctx.fillRect(tx2 + 30, ty - 48, 3, 2);
      return;
    }
    function row(color, minH, maxH, gap, lit) {
      ctx.fillStyle = color;
      var xx = -2;
      while (xx < w) {
        var bw = 8 + Math.floor(rnd() * 14), bh = minH + Math.floor(rnd() * (maxH - minH));
        if (rnd() < 0.16) bh += 16;
        ctx.fillStyle = color; ctx.fillRect(xx, H - bh, bw, bh);
        if (rnd() < 0.35) ctx.fillRect(xx + Math.floor(bw / 2), H - bh - 4, 1, 4);
        if (lit) {
          for (j = H - bh + 3; j < H - 12; j += 4) for (i = xx + 2; i < xx + bw - 2; i += 3) lights.push({ x: i, y: j, on: rnd() < (th.id === "night" ? 0.42 : 0.22) });
        }
        xx += bw + (rnd() < 0.3 ? 1 : 0) + gap;
      }
    }
    row(th.city2, 10, 44, 0, false);
    row(th.city, 14, 62, 0, !th.nolights);
  }

  function paintLights() {
    lightCtx.clearRect(0, 0, cvLights.width, cvLights.height);
    lightCtx.fillStyle = theme.lit;
    for (var i = 0; i < lights.length; i++) if (lights[i].on) lightCtx.fillRect(lights[i].x, lights[i].y, 1, 2);
  }

  function initFx() {
    var rnd = rng(99 + themeIdx), i, b = theme.body, mx = W * b.x, my = H * b.y;
    stars = []; petals = []; clouds = []; shoot = null;
    for (i = 0; i < (theme.stars || 0); i++) {
      var sx = rnd() * W, sy = rnd() * H * 0.62;
      if (Math.abs(sx - mx) < b.r + 8 && Math.abs(sy - my) < b.r + 8) continue;
      stars.push({ x: Math.floor(sx), y: Math.floor(sy), ph: rnd() * 6.28, sp: 0.6 + rnd() * 2, big: rnd() < 0.12 });
    }
    for (i = 0; i < (theme.petals || 0); i++) petals.push({ x: rnd() * W, y: rnd() * H, vy: 5 + rnd() * 7, sw: 4 + rnd() * 9, ph: rnd() * 6.28, c: rnd() < 0.5 ? "#ffd1e0" : "#ffb3cf" });
    for (i = 0; i < (theme.clouds || 0); i++) clouds.push({ x: rnd() * W, y: H * (0.12 + rnd() * 0.38), s: 0.7 + rnd() * 0.9, v: 1.2 + rnd() * 1.6 });
  }

  function cloudShape(ctx, c, color, color2) {
    var bumps = [[0, 0, 9, 4], [-8, 1, 6, 3], [8, 1, 7, 3], [1, -3, 5, 3]];
    bumps.forEach(function (b, bi) {
      var rx = b[2] * c.s, ry = b[3] * c.s, cx = c.x + b[0] * c.s, cy = c.y + b[1] * c.s;
      for (var yy = -ry; yy <= 0; yy++) {
        var wdt = Math.round(rx * Math.sqrt(Math.max(0, 1 - (yy / ry) * (yy / ry))));
        ctx.fillStyle = yy < -ry * 0.45 ? color2 : color;
        ctx.fillRect(Math.round(cx - wdt), Math.round(cy + yy), wdt * 2, 1);
      }
    });
  }

  function stepFx(t, dt) {
    var i, s, p;
    fxCtx.clearRect(0, 0, W, H); frontCtx.clearRect(0, 0, W, H);
    for (i = 0; i < stars.length; i++) {
      s = stars[i];
      var tw = Math.sin(t * s.sp + s.ph);
      if (tw > -0.25) {
        fxCtx.fillStyle = tw > 0.55 ? "#ffffff" : "#b9c4ff";
        fxCtx.fillRect(s.x, s.y, 1, 1);
        if (s.big && tw > 0.5) { fxCtx.fillRect(s.x - 1, s.y, 3, 1); fxCtx.fillRect(s.x, s.y - 1, 1, 3); }
      }
    }
    if (theme.id === "night" || theme.id === "sakura") {
      if (!shoot && !reduce && Math.random() < dt / 9) shoot = { x: Math.random() * W * 0.7, y: Math.random() * H * 0.25, life: 0 };
      if (shoot) {
        shoot.life += dt; shoot.x += 70 * dt; shoot.y += 34 * dt;
        for (i = 0; i < 7; i++) {
          fxCtx.fillStyle = "rgba(255,255,255," + (1 - i / 7) * (1 - shoot.life / 0.9) + ")";
          fxCtx.fillRect(Math.round(shoot.x - i * 2), Math.round(shoot.y - i), 1, 1);
        }
        if (shoot.life > 0.9) shoot = null;
      }
    }
    for (i = 0; i < clouds.length; i++) {
      var c = clouds[i];
      if (!reduce) c.x += c.v * dt;
      if (c.x - 20 * c.s > W) c.x = -20 * c.s;
      cloudShape(fxCtx, c, theme.cloud, theme.cloud2);
    }
    for (i = 0; i < petals.length; i++) {
      p = petals[i];
      if (!reduce) { p.y += p.vy * dt; p.x += 3 * dt; }
      if (p.y > H + 2) { p.y = -2; p.x = Math.random() * W; }
      var px = Math.round(p.x + Math.sin(t * 0.9 + p.ph) * p.sw);
      frontCtx.fillStyle = p.c;
      if (Math.floor(t * 1.5 + p.ph) % 2) frontCtx.fillRect(px, Math.round(p.y), 2, 1); else frontCtx.fillRect(px, Math.round(p.y), 1, 2);
    }
  }

  function paintWall() {
    sizeWall();
    paintSky(theme); paintFar(theme); paintNear(theme, themeIdx); initFx();
    fxCtx = cvFx.getContext("2d"); lightCtx = cvLights.getContext("2d"); frontCtx = cvFront.getContext("2d");
    cvFx.width = W; cvFx.height = H; cvFront.width = W; cvFront.height = H;
    place(cvSky, W); place(cvFx, W); place(cvFront, W);
    place(cvFar, W + PAD * 2, -PAD * S); place(cvNear, W + PAD * 2, -PAD * S); place(cvLights, W + PAD * 2, -PAD * S);
    cvFront.style.left = "0px";
    paintLights(); stepFx(performance.now() / 1000, 0);
  }

  var pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 }, par = { x: 0, y: 0 }, lastFx = 0, lastLight = 0, raf = 0;
  function tick(now) {
    raf = requestAnimationFrame(tick);
    var nx = pointer.x / window.innerWidth - 0.5, ny = pointer.y / window.innerHeight - 0.5;
    par.x += (nx - par.x) * 0.06; par.y += (ny - par.y) * 0.06;
    parFar.style.transform = "translate(" + Math.round(-par.x * 4) * S + "px," + Math.round(-par.y * 2) * S + "px)";
    parNear.style.transform = "translate(" + Math.round(-par.x * 8) * S + "px," + Math.round(-par.y * 3) * S + "px)";
    if (now - lastFx > 80) { var dt = Math.min(0.2, (now - lastFx) / 1000); lastFx = now; stepFx(now / 1000, dt); }
    if (now - lastLight > 700 && lights.length) {
      lastLight = now;
      for (var k = 0; k < 3; k++) { var l = lights[Math.floor(Math.random() * lights.length)]; if (Math.random() < 0.5) l.on = !l.on; }
      paintLights();
    }
  }
  function startLoop() { if (reduce || raf) return; raf = requestAnimationFrame(tick); }
  function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  doc.addEventListener("visibilitychange", function () { if (doc.hidden) stopLoop(); else startLoop(); });

  var wall = $("#wall"), metaTheme = $('meta[name="theme-color"]');
  var userChose = false;
  function autoIndex() {
    var d = new Date(), h = d.getHours() + d.getMinutes() / 60;
    if (h >= 5 && h < 7.5) return 2;      // dawn: sakura
    if (h >= 7.5 && h < 17) return 3;     // day
    if (h >= 17 && h < 19.5) return 1;    // sunset
    return 0;                             // night
  }
  function followClock() { store.del("krvats-ws"); userChose = false; applyTheme(autoIndex(), false, true); }
  function applyTheme(i, instant, auto) {
    i = clamp(i | 0, 0, THEMES.length - 1);
    var done = function () {
      themeIdx = i; theme = THEMES[i];
      root.style.setProperty("--accent", theme.accent); root.style.setProperty("--accent2", theme.accent2); root.style.setProperty("--bar", theme.bar);
      if (metaTheme) metaTheme.setAttribute("content", theme.meta);
      $$(".ws").forEach(function (b) { b.setAttribute("aria-pressed", String(+b.dataset.ws === i)); });
      paintWall();
      wall.classList.remove("swap");
    };
    if (!auto) { userChose = true; store.set("krvats-ws", String(i)); }
    if (instant || reduce) { done(); return; }
    wall.classList.add("swap");
    setTimeout(done, 240);
  }

  /* =========================================================
     3. Sound. Off until you press the speaker.
     ========================================================= */
  var snd = { on: false, ctx: null };
  function actx() {
    if (!snd.ctx) { var A = window.AudioContext || window.webkitAudioContext; if (!A) return null; snd.ctx = new A(); }
    if (snd.ctx.state === "suspended") snd.ctx.resume();
    return snd.ctx;
  }
  function tone(f0, f1, dur, type, vol, delay) {
    if (!snd.on) return;
    var c = actx(); if (!c) return;
    var t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || "square";
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(vol || 0.035, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.03);
  }
  var sfx = {
    open: function () { tone(330, 660, 0.09); }, close: function () { tone(520, 240, 0.09); }, tick: function () { tone(700, 700, 0.03); },
    meow: function () { tone(620, 920, 0.14, "triangle", 0.06); tone(920, 520, 0.3, "triangle", 0.06, 0.12); },
    purr: function () {
      if (!snd.on) return; var c = actx(); if (!c) return;
      var t = c.currentTime, o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
      o.type = "sawtooth"; o.frequency.value = 58; l.frequency.value = 22; lg.gain.value = 0.02; g.gain.setValueAtTime(0.025, t); g.gain.linearRampToValueAtTime(0.0001, t + 1.3);
      l.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(c.destination); o.start(t); l.start(t); o.stop(t + 1.35); l.stop(t + 1.35);
    }
  };

  /* =========================================================
     4. Windows
     ========================================================= */
  var desk = $("#desk"), layer = $("#windows"), tasks = $("#tasks"), ftitle = $("#ftitle");
  var wins = {}, zTop = 20, cascade = 0, iconURL = {};
  var invColor = {};
  function iconCanvas(key) {
    if (key.indexOf("inv:") === 0) { var n = key.slice(4); return PX.invader(n, invColor[n]); }
    return PX.icon(key);
  }
  function dataURL(name) { return iconURL[name] || (iconURL[name] = iconCanvas(name).toDataURL()); }

  function setTitle() {
    var f = null; Object.keys(wins).forEach(function (k) { if (wins[k].el.classList.contains("focus")) f = wins[k]; });
    ftitle.textContent = f ? f.title : "desktop";
  }
  function focusWin(w) {
    Object.keys(wins).forEach(function (k) {
      var on = wins[k] === w;
      wins[k].el.classList.toggle("focus", on);
      wins[k].btn.setAttribute("aria-pressed", String(on && !w.el.hidden));
    });
    w.el.style.zIndex = ++zTop; setTitle();
  }
  function topWin() {
    var best = null; Object.keys(wins).forEach(function (k) { var w = wins[k]; if (!w.el.hidden && (!best || +w.el.style.zIndex > +best.el.style.zIndex)) best = w; });
    return best;
  }
  function showWin(w) {
    w.el.hidden = false; w.btn.classList.remove("minimised"); focusWin(w);
  }
  function minWin(w) {
    w.el.hidden = true; w.btn.classList.add("minimised"); w.btn.setAttribute("aria-pressed", "false"); w.el.classList.remove("focus");
    var t = topWin(); if (t) focusWin(t); else setTitle();
  }
  function closeWin(w) {
    sfx.close();
    w.el.remove(); w.btn.remove(); delete wins[w.id];
    var t = topWin(); if (t) focusWin(t); else setTitle();
  }
  function fitWin(w) {
    if (small() || w.el.classList.contains("max")) return;
    var ds = { w: desk.clientWidth, h: desk.clientHeight };
    var l = clamp(w.el.offsetLeft, -w.el.offsetWidth + 90, ds.w - 90), t = clamp(w.el.offsetTop, 0, ds.h - 40);
    w.el.style.left = l + "px"; w.el.style.top = t + "px";
  }

  /* new icons can arrive after a window opened; slide untouched windows out of their way */
  function clearIcons() {
    var ic = $("#icons"), dw = desk.clientWidth; if (small() || !ic || dw < 900) return;
    var edge = ic.offsetLeft + ic.offsetWidth + 8;
    Object.keys(wins).forEach(function (k) {
      var w = wins[k];
      if (w.moved || w.el.hidden || w.el.classList.contains("max") || w.el.offsetLeft >= edge || dw - edge < w.el.offsetWidth) return;
      w.el.style.left = edge + "px";
    });
  }
  /* how wide is the free strip between the icons and the big name? windows prefer to sit there */
  function roomBeside(minX) {
    var hero = $(".hero"); if (!hero || small()) return 0;
    var left = hero.getBoundingClientRect().left - 18;
    return Math.max(0, left - minX);
  }
  function openApp(id) {
    if (!featureOn(id)) return null;
    if (wins[id]) { showWin(wins[id]); return wins[id]; }
    var tpl = doc.getElementById("t-" + id); if (!tpl) return null;
    var d = tpl.dataset, ds = { w: desk.clientWidth, h: desk.clientHeight };
    var w = Math.min(+d.w || 480, ds.w - 12), h = Math.min(+d.h || 400, ds.h - 12);
    var ic = $("#icons"), minX = ds.w > 900 ? clamp((ic ? ic.offsetWidth : 0) + 18, 236, Math.max(236, ds.w - w - 8)) : 8;
    var x = clamp(minX + Math.max(0, (ds.w - minX - w) / 2) + (cascade % 5) * 30 - 40, ds.w > 900 ? minX : 6, Math.max(6, ds.w - w - 8));
    var room = roomBeside(minX);
    if (ds.w > 900 && room >= w) x = clamp(minX + (room - w) / 2 + (cascade % 5) * 30, minX, Math.max(minX, ds.w - w - 8));
    var y = clamp((ds.h - h) / 2 - 16 + (cascade % 5) * 26 - 40, 6, Math.max(6, ds.h - h - 8));
    cascade++;

    var el = doc.createElement("section");
    el.className = "win" + (d["class"] ? " " + d["class"] : "");
    el.setAttribute("role", "dialog"); el.setAttribute("aria-labelledby", "wt-" + id); el.tabIndex = -1;
    el.style.left = x + "px"; el.style.top = y + "px"; el.style.width = w + "px"; el.style.zIndex = ++zTop;
    if (d.fixed) el.style.height = h + "px"; else el.style.maxHeight = (ds.h - 12) + "px";
    el.innerHTML = '<div class="tb"><img class="tic" alt="" src="' + dataURL(d.icon || "note") + '"><span class="ttl" id="wt-' + id + '"></span>' +
      '<button class="wb min" type="button" aria-label="Minimise">&#8211;</button><button class="wb max" type="button" aria-label="Maximise">&#9633;</button><button class="wb x" type="button" aria-label="Close">&#215;</button></div>' +
      '<div class="wbody"></div><span class="grip" aria-hidden="true"></span>';
    $(".ttl", el).textContent = d.title || id;
    $(".wbody", el).appendChild(tpl.content.cloneNode(true));

    var btn = doc.createElement("button");
    btn.className = "tbtn"; btn.type = "button"; btn.innerHTML = '<img alt="" src="' + dataURL(d.icon || "note") + '"><span></span>';
    $("span", btn).textContent = d.title || id;

    var win = { id: id, el: el, btn: btn, title: d.title || id };
    wins[id] = win;
    layer.appendChild(el); tasks.appendChild(btn);
    hydrate(win);
    if (!small()) el.style.top = clamp(y, 6, Math.max(6, ds.h - el.offsetHeight - 8)) + "px";
    focusWin(win); sfx.open();

    el.addEventListener("pointerdown", function () { if (!el.classList.contains("focus")) focusWin(win); });
    $(".x", el).addEventListener("click", function () { closeWin(win); });
    $(".min", el).addEventListener("click", function () { minWin(win); });
    $(".max", el).addEventListener("click", function () { el.classList.toggle("max"); });
    btn.addEventListener("click", function () {
      if (el.hidden) showWin(win); else if (el.classList.contains("focus")) minWin(win); else focusWin(win);
    });
    dragWin(win); resizeWin(win);
    if (!small()) el.focus({ preventScroll: true });
    return win;
  }

  function dragWin(w) {
    var tb = $(".tb", w.el), st = null;
    tb.addEventListener("pointerdown", function (e) {
      if (e.target.closest(".wb") || small() || w.el.classList.contains("max") || e.button > 0) return;
      st = { x: e.clientX, y: e.clientY, l: w.el.offsetLeft, t: w.el.offsetTop };
      tb.setPointerCapture(e.pointerId);
    });
    tb.addEventListener("pointermove", function (e) {
      if (!st) return;
      w.moved = true;
      var ds = { w: desk.clientWidth, h: desk.clientHeight };
      w.el.style.left = clamp(st.l + e.clientX - st.x, -w.el.offsetWidth + 90, ds.w - 90) + "px";
      w.el.style.top = clamp(st.t + e.clientY - st.y, 0, ds.h - 40) + "px";
    });
    function end() { st = null; }
    tb.addEventListener("pointerup", end); tb.addEventListener("pointercancel", end);
    tb.addEventListener("dblclick", function (e) { if (!e.target.closest(".wb") && !small()) w.el.classList.toggle("max"); });
  }
  function resizeWin(w) {
    var g = $(".grip", w.el), st = null;
    g.addEventListener("pointerdown", function (e) {
      st = { x: e.clientX, y: e.clientY, w: w.el.offsetWidth, h: w.el.offsetHeight };
      w.el.style.maxHeight = "none";
      g.setPointerCapture(e.pointerId); e.preventDefault();
    });
    g.addEventListener("pointermove", function (e) {
      if (!st) return;
      var ds = { w: desk.clientWidth, h: desk.clientHeight };
      w.el.style.width = clamp(st.w + e.clientX - st.x, 300, ds.w - w.el.offsetLeft) + "px";
      w.el.style.height = clamp(st.h + e.clientY - st.y, 180, ds.h - w.el.offsetTop) + "px";
    });
    function end() { st = null; }
    g.addEventListener("pointerup", end); g.addEventListener("pointercancel", end);
  }

  /* things inside the windows: pixel icons, wallpaper chips, brightness slider, copy button, terminal */
  function hydrate(w) {
    $$("[data-ico]", w.el).forEach(function (s) { s.appendChild(iconCanvas(s.dataset.ico)); });
    $$("[data-ws]", w.el).forEach(function (b) { b.addEventListener("click", function () { applyTheme(+b.dataset.ws); sfx.tick(); }); });
    var br = $("[data-bright]", w.el);
    if (br) {
      br.value = String(Math.round(parseFloat(getComputedStyle(root).getPropertyValue("--bright") || "1") * 100));
      br.addEventListener("input", function () { root.style.setProperty("--bright", String(br.value / 100)); });
    }
    var copy = $("#copy-email", w.el);
    if (copy) {
      var out = $("#copy-status", w.el), txt = $("#email-text", w.el);
      var sel = function () {
        try { var rg = doc.createRange(); rg.selectNodeContents(txt); var s = window.getSelection(); s.removeAllRanges(); s.addRange(rg); out.textContent = " Selected, press Ctrl or Cmd+C"; } catch (e) { out.textContent = ""; }
      };
      copy.addEventListener("click", function () {
        var ok = function () { out.textContent = " Copied"; setTimeout(function () { out.textContent = ""; }, 2500); };
        try { navigator.clipboard.writeText(txt.textContent).then(ok, sel); } catch (e) { sel(); }
      });
    }
    if (w.id === "terminal") terminal(w);
    liveMeta(w);
    if (w.id === "github") githubList(w);
    if (w.id === "shop") shopApp(w);
    if (w.id === "advertise") advertApp(w);
    $$("a[data-mail]", w.el).forEach(function (a) { a.href = mailto(a.dataset.subject, (a.dataset.body || "").replace(/%0D%0A/g, "\n")); });
    var em = $("#email-text", w.el); if (em && KR.email) em.textContent = KR.email;
    renderLive();
    $$(".wbody a[href^='notebook']", w.el).forEach(function (a) { a.addEventListener("click", function () { /* normal navigation */ }); });
  }

  /* =========================================================
     5. Terminal
     ========================================================= */
  var FEAT = { shop: false, ad: false };
  function featureOn(id) { return id === "shop" ? FEAT.shop : (id === "advertise" ? FEAT.ad : true); }
  var APPS = {
    "shop": "shop", "store": "shop", "plushies": "shop", "advertise": "advertise", "ads": "advertise", "sponsor": "advertise", "projects": "projects", "works": "projects",
    "about": "about", "about.txt": "about", "terminal": "terminal", "contact": "contact", "say-hi": "contact", "say-hi.mail": "contact", "mail": "contact", "github": "github",
    "caelestia": "caelestia-win", "caelestia-win": "caelestia-win", "glint": "glint", "reelio": "reelio", "music-sync": "music-sync", "music": "music-sync", "gitpics": "gitpics",
    "guide": "windows-to-linux-migration-guide", "windows-to-linux-migration-guide": "windows-to-linux-migration-guide"
  };
  function resolveApp(n) {
    n = String(n || "").toLowerCase();
    if (APPS[n]) return featureOn(APPS[n]) ? APPS[n] : "";
    var found = "";
    $$(".icon[data-app]").forEach(function (a) { if (a.dataset.app.toLowerCase() === n || (a.dataset.repo && a.dataset.repo.toLowerCase() === n)) found = a.dataset.app; });
    return found;
  }
  function terminal(w) {
    var out = $("#t-out", w.el), input = $("#t-input", w.el), hist = [], hi = 0;
    function print(text, cls) {
      var d = doc.createElement("div"); d.textContent = text; if (cls) d.className = cls; out.appendChild(d);
      var b = out.parentNode; b.scrollTop = b.scrollHeight;
    }
    function lines(arr, cls) { arr.forEach(function (l) { print(l, cls); }); }
    var cmds = {
      help: function () { lines(["commands:", "  about        who I am", "  projects     the six works"].concat(FEAT.shop ? ["  shop         open the shop"] : [], ["  contact      how to reach me", "  ls           what is on the desktop", "  open NAME    open a window, e.g. open glint", "  neofetch     about this machine", "  theme NAME   night, sunset, sakura, day or auto", "  meow         say hi to the cat", "  laser        laser pointer on or off", "  clear        wipe the screen"])); },
      shop: function () { if (!FEAT.shop) { print("command not found: shop   (try help)", "dim"); return; } openApp("shop"); print("opened shop"); },
      contact: function () { print("roubinsh01@gmail.com   (or open say-hi.mail)"); },
      about: function () { lines(["Priyanshu. A student of physics, chemistry and maths.", "I build small tools for desktops, playlists, videos and images,", "and a guide for leaving Windows. I like anime, and cats. :3"]); },
      projects: function () { lines(["caelestia-win   Windows desktop theme", "glint           Linux monitor control", "reelio          Video scheduler", "music-sync      Playlist sync", "gitpics         Image gallery for GitHub folders", "windows-to-linux-migration-guide   A guide for leaving Windows"]); },
      ls: function () { print($$(".icon").filter(function (a) { return a.offsetParent !== null; }).map(function (a) { return $(".lbl", a).textContent; }).join("  ")); },
      repos: function () {
        if (!DATA) { print("no data yet. (offline, or still loading)", "dim"); return; }
        if (dataSrc === "sample") print("[sample data, this preview cannot reach GitHub]", "dim");
        DATA.repos.slice().sort(function (a, b) { return Date.parse(b.pushed_at) - Date.parse(a.pushed_at); }).forEach(function (r) { print(r.name + "   " + (r.language || "-") + "   " + KD.rel(r.pushed_at)); });
      },
      neofetch: function () {
        lines(["   /\\_/\\       krvats@desktop", "  ( o.o )      ---------------", "   > ^ <       OS: krvats os 0.1", "               Wallpaper: " + theme.id, "               Shell: cat-sh :3", "               Studying: PCM", "               Making: small tools", "               Likes: anime, cats"], "hl");
      },
      theme: function (a) {
        if ((a[0] || "").toLowerCase() === "auto") { followClock(); print("wallpaper follows your clock: " + theme.id); return; }
        var i = -1; THEMES.forEach(function (t, k) { if (t.id === (a[0] || "").toLowerCase()) i = k; });
        if (i < 0) { print("themes: night, sunset, sakura, day, auto"); return; }
        applyTheme(i); print("wallpaper: " + THEMES[i].id);
      },
      meow: function () { print("mrrp :3"); cat.pet(); },
      laser: function () { setLaser(!laserOn); print(laserOn ? "laser on. the cat is interested." : "laser off."); },
      whoami: function () { print("priyanshu"); },
      date: function () { print(new Date().toString()); },
      echo: function (a) { print(a.join(" ")); },
      sudo: function () { print("nice try :3", "dim"); },
      clear: function () { out.textContent = ""; },
      exit: function () { closeWin(w); },
      open: function (a) {
        var n = (a[0] || "").toLowerCase();
        if (!n) { print("open what? try: open glint"); return; }
        if (n === "notebook") { print("opening notebook..."); location.href = "notebook.html"; return; }
        var id = resolveApp(n); if (!id) { print("no such window: " + n, "dim"); return; }
        openApp(id); print("opened " + id);
      }
    };
    cmds.cat = function (a) { if ((a[0] || "") === "about.txt") cmds.about(); else print("cat: try 'cat about.txt', or 'meow'", "dim"); };
    function run(line) {
      print("krvats@desktop ~$ " + line, "dim");
      var p = line.trim().split(/\s+/), c = p[0].toLowerCase();
      if (!c) return;
      if (cmds.hasOwnProperty(c)) cmds[c](p.slice(1)); else print("command not found: " + c + "   (try help)", "dim");
    }
    print("krvats os 0.1 :3   type help", "hl");
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { var v = input.value; if (v.trim()) { hist.push(v); hi = hist.length; } input.value = ""; run(v); sfx.tick(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); if (hi > 0) input.value = hist[--hi]; }
      else if (e.key === "ArrowDown") { e.preventDefault(); if (hi < hist.length) { hi++; input.value = hist[hi] || ""; } }
      else if (e.key === "Escape") { e.stopPropagation(); closeWin(w); }
    });
    $(".wbody", w.el).addEventListener("pointerup", function () { if (!window.getSelection().toString()) input.focus(); });
    setTimeout(function () { if (!small()) input.focus(); }, 30);
  }

  /* =========================================================
     6. The cat
     ========================================================= */
  var catEl = $("#cat"), catCv = $("#cat canvas"), catCtx = catCv.getContext("2d");
  var cat = { x: 80, y: 0, dir: 1, state: "sit", t: 0, dur: 2, tx: 0, speed: 44, key: "", lastKind: "", zzz: null };
  var laserOn = false, laserEl = $("#laser"), dock = $("#dock");
  var heartURL = null, SAYS = ["mrrp :3", "mew!", "prrr...", ":3", "nya~", "more pets?"];
  function cs() { return small() ? 2 : 3; }
  function shelfY() { return dock.getBoundingClientRect().top - 23 * cs() + 1; }
  function setState(s, dur) {
    cat.state = s; cat.t = 0; cat.dur = dur || 2;
    var free = s === "run" || s === "pounce" || s === "return";
    catEl.classList.toggle("free", free);
    if (s !== "sleep" && cat.zzz) { cat.zzz.remove(); cat.zzz = null; }
    if (s === "sleep" && !cat.zzz) { cat.zzz = doc.createElement("span"); cat.zzz.className = "zzz"; cat.zzz.textContent = "z z"; catEl.appendChild(cat.zzz); }
  }
  function say(text, ms) {
    var b = doc.createElement("span"); b.className = "say"; b.textContent = text; if (ms) b.style.animationDuration = ms / 1000 + "s"; catEl.appendChild(b);
    setTimeout(function () { b.remove(); }, (ms || 1600) + 100);
  }
  function hearts(n) {
    if (!heartURL) heartURL = PX.small("heart").toDataURL();
    for (var i = 0; i < n; i++) {
      (function (i) {
        setTimeout(function () {
          var h = doc.createElement("img"); h.className = "heart"; h.alt = ""; h.src = heartURL;
          h.style.left = 20 + Math.random() * 60 + "%"; h.style.top = "-4px";
          catEl.appendChild(h); setTimeout(function () { h.remove(); }, 1250);
        }, i * 140);
      })(i);
    }
  }
  cat.pet = function () {
    if (cat.state === "run" || cat.state === "pounce" || cat.state === "return") return;
    setState("happy", 1.9); hearts(3); say(SAYS[Math.floor(Math.random() * SAYS.length)]); sfx.meow(); setTimeout(sfx.purr, 350);
  };
  function nextMove() {
    var r = Math.random(), maxX = window.innerWidth - 32 * cs() - 8;
    if (r < 0.5) {
      var target = 8 + Math.random() * (maxX - 8);
      if (Math.abs(target - cat.x) < 60) target = clamp(cat.x + (Math.random() < 0.5 ? -1 : 1) * 160, 8, maxX);
      cat.tx = target; cat.speed = 44 * cs() / 3; setState("walk", 0);
    } else if (r < 0.78 || cat.lastKind === "sleep") { cat.lastKind = "sit"; setState("sit", 2 + Math.random() * 4); }
    else { cat.lastKind = "sleep"; setState("sleep", 8 + Math.random() * 7); }
  }
  function catPose() {
    switch (cat.state) {
      case "walk": return ["walk", Math.floor(cat.t * 7) % 4];
      case "run": case "return": return ["walk", Math.floor(cat.t * 13) % 4];
      case "pounce": return ["crouch", 0];
      case "sleep": return ["sleep", Math.floor(cat.t / 1.1) % 2];
      case "happy": return ["happy", Math.floor(cat.t * 5) % 2];
      default: return ["sit", Math.floor(cat.t * 2) % 2];
    }
  }
  function catStep(dt) {
    cat.t += dt;
    var sc = cs(), cw = 32 * sc, ch = 24 * sc, sy = shelfY(), dx, dy, dist, sp;
    if (cat.state === "walk") {
      dx = cat.tx - cat.x; sp = cat.speed * dt; cat.dir = dx >= 0 ? 1 : -1;
      if (Math.abs(dx) <= sp) { cat.x = cat.tx; setState("sit", 1.5 + Math.random() * 4); } else cat.x += Math.sign(dx) * sp;
      cat.y = sy;
    } else if (cat.state === "run" || cat.state === "pounce") {
      cat.dir = pointer.x > cat.x + cw / 2 ? 1 : -1;
      var tx = pointer.x - (cat.dir > 0 ? cw * 0.85 : cw * 0.15), ty = pointer.y - ch * 0.92;
      dx = tx - cat.x; dy = ty - cat.y; dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 14) {
        if (cat.state !== "run") setState("run");
        sp = Math.min(dist * 7, 300 * sc / 3) * dt; cat.x += dx / dist * Math.min(sp, dist); cat.y += dy / dist * Math.min(sp, dist);
      } else if (cat.state !== "pounce") setState("pounce");
    } else if (cat.state === "return") {
      dx = clamp(cat.x, 8, window.innerWidth - cw - 8) - cat.x; dy = sy - cat.y; dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 4) { cat.y = sy; setState("sit", 2); }
      else { sp = Math.min(dist * 6, 260) * dt; cat.x += dx / dist * Math.min(sp, dist); cat.y += dy / dist * Math.min(sp, dist); cat.dir = dx >= 0 ? 1 : -1; }
    } else {
      cat.y = sy;
      if (cat.state === "sit" && cat.t > cat.dur && !reduce) nextMove();
      else if (cat.state === "sleep" && cat.t > cat.dur) setState("sit", 2);
      else if (cat.state === "happy" && cat.t > 1.9) setState("sit", 2);
    }
    cat.x = clamp(cat.x, 0, window.innerWidth - cw);
    catEl.style.transform = "translate(" + Math.round(cat.x) + "px," + Math.round(cat.y) + "px)";
    catEl.classList.toggle("left", cat.dir < 0);
    var p = catPose(), key = p[0] + p[1];
    if (key !== cat.key) {
      cat.key = key; catCtx.clearRect(0, 0, 32, 24); PX.catGrid(p[0], p[1], cat.t).paint(catCtx);
    }
  }
  var lastCat = 0, catRaf = 0;
  function catLoop(now) {
    catRaf = requestAnimationFrame(catLoop);
    var dt = Math.min(0.1, (now - lastCat) / 1000); lastCat = now; catStep(dt);
  }
  function initCat() {
    cat.x = window.innerWidth * 0.55; cat.y = shelfY(); setState("sit", 2);
    catStep(0.016);
    if (!reduce) { lastCat = performance.now(); catRaf = requestAnimationFrame(catLoop); }
    catEl.addEventListener("click", function () { cat.pet(); });
    catEl.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cat.pet(); } });
    doc.addEventListener("visibilitychange", function () { if (doc.hidden) { cancelAnimationFrame(catRaf); catRaf = 0; } else if (!reduce && !catRaf) { lastCat = performance.now(); catRaf = requestAnimationFrame(catLoop); } });
  }

  /* laser pointer */
  function setLaser(on) {
    laserOn = !!on; doc.body.classList.toggle("laser", laserOn);
    $("#b-laser").setAttribute("aria-pressed", String(laserOn));
    if (laserOn) { if (cat.state !== "run" && cat.state !== "pounce") setState("run"); laserEl.style.transform = "translate(" + pointer.x + "px," + pointer.y + "px)"; }
    else if (cat.state === "run" || cat.state === "pounce") setState("return");
    if (reduce) { if (!laserOn) { cat.y = shelfY(); setState("sit", 2); } }
    if (reduce && laserOn) { /* no chasing for reduced motion, the dot is still there */ setState("sit", 99); }
  }

  /* =========================================================
     7. Bar, clock, icons, boot
     ========================================================= */
  function clock() { var d = new Date(); $("#clock").textContent = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }

  function initBar() {
    $$(".ws").forEach(function (b) { b.addEventListener("click", function () { applyTheme(+b.dataset.ws); sfx.tick(); }); });
    var bl = $("#b-laser"), bs = $("#b-sound");
    bl.replaceChild(PX.small("laser"), bl.firstChild);
    var soundIcon = function () { bs.replaceChild(PX.small(snd.on ? "sound-on" : "sound-off"), bs.firstChild); };
    soundIcon();
    bl.addEventListener("click", function () { setLaser(!laserOn); });
    bs.addEventListener("click", function () { snd.on = !snd.on; bs.setAttribute("aria-pressed", String(snd.on)); soundIcon(); if (snd.on) { actx(); sfx.tick(); } });
    clock(); setInterval(clock, 20000);
  }

  function wireIcon(a) {
    var ico = $(".ico", a); if (ico.dataset.ico && !ico.firstChild) ico.appendChild(iconCanvas(ico.dataset.ico));
    var id = a.dataset.app;
    if (id) a.addEventListener("click", function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return; // let people open the link in a new tab
      e.preventDefault(); openApp(id);
    });
  }
  function initIcons() { $$(".icon").forEach(wireIcon); }

  function boot(done) {
    var el = $("#boot"), pre = $("#boot-text");
    if (reduce || tabStore.get("krvats-booted") || !el) { if (el) el.remove(); done(); return; }
    el.setAttribute("aria-hidden", "false");
    var L = ["krvats os 0.1  :3", "", "waking the cat ................ <b class=ok>ok</b>", "hanging wallpapers (4) ........ <b class=ok>ok</b>", "opening the notebook .......... <b class=ok>ok</b>", "", "welcome<span class=cur></span>"];
    var i = 0, finished = false, timer;
    function finish() {
      if (finished) return; finished = true; clearInterval(timer);
      tabStore.set("krvats-booted", "1"); el.classList.add("out");
      setTimeout(function () { el.remove(); }, 340); done();
    }
    timer = setInterval(function () {
      if (i < L.length) { pre.innerHTML += L[i] + "\n"; i++; } else setTimeout(finish, 350);
    }, 140);
    el.addEventListener("pointerdown", finish); doc.addEventListener("keydown", finish, { once: true });
  }


  /* =========================================================
     7b. Live data from GitHub. New repos get an icon and a window all by themselves.
     ========================================================= */
  var KR = window.KR_CONFIG || {}, KD = window.KRDATA, DATA = null, dataSrc = "", tipTimer = 0;
  var CACHE_KEY = "krvats-data-v1", BASE_TIPS = ["drag windows · click the cat · press L for a laser", "right-click the desktop for a menu", "the notebook is on the desktop"];
  function mk(tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function fact(dl, k, v) { var row = mk("div"); row.appendChild(mk("dt", "", k)); row.appendChild(mk("dd", "", v)); dl.appendChild(row); }
  function byPush(a, b) { return Date.parse(b.pushed_at) - Date.parse(a.pushed_at); }
  function inList(list, name) { name = name.toLowerCase(); return (list || []).some(function (x) { return String(x).toLowerCase() === name; }); }
  function findRepo(name) {
    if (!DATA) return null; name = String(name).toLowerCase();
    for (var i = 0; i < DATA.repos.length; i++) if (DATA.repos[i].name.toLowerCase() === name) return DATA.repos[i];
    return null;
  }
  function repoUrl(r) { return r.url || "https://github.com/" + (KR.user || "krvats") + "/" + r.name; }
  function readCache() { try { var j = JSON.parse(store.get(CACHE_KEY) || "null"); return j && KD.valid(j.data) ? j : null; } catch (e) { return null; } }
  function getJSON(url) {
    var ctl = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
    return fetch(url, { signal: ctl ? ctl.signal : undefined }).then(function (r) { clearTimeout(t); if (!r.ok) throw new Error(String(r.status)); return r.json(); }, function (e) { clearTimeout(t); throw e; });
  }
  function fetchFresh() {
    var api = "https://api.github.com/users/" + encodeURIComponent(KR.user || "krvats");
    return Promise.all([getJSON(api + "/repos?per_page=100&sort=pushed&type=owner"), getJSON(api + "/events/public?per_page=100").catch(function () { return []; })])
      .then(function (a) { return KD.shape(a[0], a[1]); });
  }
  function loadData(force) {
    if (window.KR_FIXTURE) { applyData(window.KR_FIXTURE, "sample"); return; }
    if (!window.fetch || !KD) return;
    var c = readCache(), ttl = (KR.cacheMinutes || 20) * 60000;
    if (!force && c && Date.now() - c.at < ttl) { applyData(c.data, "cache"); return; }
    if (c) applyData(c.data, "cache");
    fetchFresh().then(function (d) { store.set(CACHE_KEY, JSON.stringify({ at: Date.now(), data: d })); applyData(d, "live"); })
      .catch(function () { if (!c) applyData(null, "offline"); });
  }
  function applyData(d, src) {
    dataSrc = src;
    DATA = d && KD.valid(d) ? { repos: KD.repos(d.repos).filter(function (r) { return !inList(KR.unlisted, r.name); }), activity: KD.cleanActivity(d.activity || []).filter(function (a) { return !inList(KR.unlisted, String(a.repo || "").split("/").pop()); }) } : null;
    buildAuto(); clearIcons(); decorate(); renderLive(); startTips(); announce();
    if (wins.github) githubList(wins.github);
  }

  function autoList() {
    if (!DATA) return [];
    var cur = $$(".icon[data-repo]:not([data-auto])").map(function (a) { return a.dataset.repo.toLowerCase(); });
    return DATA.repos.filter(function (r) {
      return (KR.showForks || !r.fork) && !r.archived && cur.indexOf(r.name.toLowerCase()) < 0 && !inList(KR.hide, r.name) && !inList(KR.folderOnly, r.name);
    }).sort(byPush);
  }
  function repoTemplate(r) {
    var t = doc.createElement("template"); t.id = "t-repo-" + r.name; t.className = "auto-tpl";
    t.dataset.title = r.name; t.dataset.icon = "inv:" + r.name; t.dataset.w = "500";
    var f = t.content, head = mk("div", "phead"), pico = mk("span", "pico"), box = mk("div");
    pico.dataset.ico = "inv:" + r.name;
    box.appendChild(mk("h2", "", r.name)); box.appendChild(mk("p", "kind", r.language || "Repository"));
    head.appendChild(pico); head.appendChild(box); f.appendChild(head);
    f.appendChild(mk("p", "", r.description || "No description on GitHub yet."));
    var dl = mk("dl", "facts");
    if (r.language) fact(dl, "Language", r.language);
    if (r.license) fact(dl, "Licence", r.license);
    if (r.topics.length) fact(dl, "Topics", r.topics.join(", "));
    if (r.stars) fact(dl, "Stars", String(r.stars));
    if (r.pushed_at) fact(dl, "Last push", KD.rel(r.pushed_at));
    if (r.created_at) fact(dl, "Created", KD.rel(r.created_at));
    f.appendChild(dl);
    var go = mk("p", "go");
    if (r.homepage) { var demo = mk("a", "btn", "Live demo ↗"); demo.href = r.homepage; demo.target = "_blank"; demo.rel = "noopener"; go.appendChild(demo); }
    var gh = mk("a", "btn", "View on GitHub ↗"); gh.href = repoUrl(r); gh.target = "_blank"; gh.rel = "noopener"; go.appendChild(gh);
    f.appendChild(go);
    return t;
  }
  function buildAuto() {
    $$(".auto-tpl").forEach(function (t) { t.remove(); });
    var old = $("#col-new"); if (old) old.remove();
    var all = autoList(); if (!all.length) return;
    var cap = KR.maxNewIcons || 6, list = all.slice(0, cap);
    var col = mk("div", "col"); col.id = "col-new"; col.appendChild(mk("span", "colname", "new stuff" + (all.length > cap ? " (+" + (all.length - cap) + " in github)" : "")));
    list.forEach(function (r) {
      invColor[r.name] = KD.LANG[r.language] || "";
      doc.body.appendChild(repoTemplate(r));
      var a = mk("a", "icon"); a.href = repoUrl(r); a.target = "_blank"; a.rel = "noopener";
      a.dataset.app = "repo-" + r.name; a.dataset.repo = r.name; a.dataset.auto = "1";
      var ico = mk("span", "ico"); ico.dataset.ico = "inv:" + r.name; a.appendChild(ico); a.appendChild(mk("span", "lbl", r.name));
      col.appendChild(a); wireIcon(a);
    });
    $("#icons").appendChild(col);
  }
  function decorate() {
    $$(".icon[data-repo]").forEach(function (a) {
      var old = $(".badge", a); if (old) old.remove();
      var r = findRepo(a.dataset.repo); if (!r) return;
      a.title = r.name + (r.pushed_at ? " · last push " + KD.rel(r.pushed_at) : "");
      var kind = KD.daysSince(r.created_at) <= 30 ? "new" : (KD.daysSince(r.pushed_at) <= 7 ? "upd" : "");
      if (kind) a.appendChild(mk("span", "badge " + kind, kind === "upd" ? "fresh" : "new"));
    });
  }
  function newest() { if (!DATA) return null; return DATA.repos.filter(function (r) { return r.pushed_at && !r.fork; }).sort(byPush)[0] || null; }
  function liveText() {
    if (!DATA || dataSrc === "sample") return "";
    var last = newest();
    return last ? "Still building. Last push: " + last.name + ", " + KD.rel(last.pushed_at) + "." : "";
  }
  function renderLive() { $$(".live-line").forEach(function (e) { e.textContent = liveText(); }); }
  function startTips() {
    clearInterval(tipTimer);
    var tip = $("#tip"); if (!tip) return;
    var tips = BASE_TIPS.slice(), fresh = $(".icon[data-repo] .badge.new");
    if (fresh) tips.splice(1, 0, "new project: " + fresh.parentNode.dataset.repo);
    if (SHOP && SHOP.items.length) tips.splice(1, 0, "the shop has " + SHOP.items.length + (SHOP.items.length === 1 ? " thing" : " things"));
    var n = 0; tip.textContent = tips[0];
    if (reduce || tips.length < 2) return;
    tipTimer = setInterval(function () { n = (n + 1) % tips.length; tip.textContent = tips[n]; }, 6000);
  }
  function announce() {
    if (tabStore.get("krvats-said") || !DATA) return;
    var fresh = $(".icon[data-repo] .badge.new"); if (!fresh) return;
    tabStore.set("krvats-said", "1");
    setTimeout(function () { say(fresh.parentNode.dataset.repo + " is new!", 2800); }, 4500);
  }
  function liveMeta(w) {
    if (w.id.indexOf("repo-") === 0) return;   // those windows are built from the data already
    var r = findRepo(w.id); if (!r || !r.pushed_at) return;
    var dl = $(".facts", w.el); if (!dl) return;
    fact(dl, "Last push", KD.rel(r.pushed_at));
    if (r.stars) fact(dl, "Stars", String(r.stars));
  }
  function githubList(w) {
    var ul = $(".links", w.el); if (!ul || !DATA || dataSrc === "sample") return;
    ul.textContent = "";
    DATA.repos.filter(function (r) { return KR.showForks || !r.fork; }).sort(byPush).forEach(function (r) {
      var li = mk("li"), a = mk("a", "", r.name); a.href = repoUrl(r); a.target = "_blank"; a.rel = "noopener"; li.appendChild(a);
      var bits = [r.description, r.language, r.pushed_at ? "pushed " + KD.rel(r.pushed_at) : ""].filter(Boolean).join(" · ");
      if (bits) li.appendChild(mk("small", "", bits));
      ul.appendChild(li);
    });
  }


  /* =========================================================
     7c. The shop and the sponsor spot. Both are filled from small JSON files, no code changes.
     ========================================================= */
  var SHOP = null, SPONSORS = [], shopState = "", spTimer = 0, spIdx = 0;
  /* Unfinished things stay hidden. The shop appears when shop.json has real items; the advertise window when config.js says advertise: true. */
  var shopReady = false, pendingOpen = "";
  FEAT.ad = KR.advertise === true; root.classList.toggle("has-ad", FEAT.ad);
  function applyFeatures() {
    FEAT.shop = !!(SHOP && SHOP.items.length);
    root.classList.toggle("has-shop", FEAT.shop); root.classList.toggle("has-ad", FEAT.ad);
    if (!FEAT.shop && wins.shop) closeWin(wins.shop);
    if (!FEAT.ad && wins.advertise) closeWin(wins.advertise);
    clearIcons();
  }
  function str(v, max) { return typeof v === "string" ? v.slice(0, max || 400) : ""; }
  function safeImg(u) { return typeof u === "string" && (/^assets\/[\w\-./]+\.(png|jpe?g|webp|gif|svg)$/i.test(u) || /^https:\/\/[^\s"'<>]+$/i.test(u)) ? u : ""; }
  function safeBuy(u) { return typeof u === "string" && /^(https:\/\/|mailto:|upi:\/\/)[^\s"'<>]+$/i.test(u) ? u : ""; }
  function safeHttps(u) { return typeof u === "string" && /^https:\/\/[^\s"'<>]+$/i.test(u) ? u : ""; }
  function mailto(sub, body) { return "mailto:" + (KR.email || "roubinsh01@gmail.com") + "?subject=" + encodeURIComponent(sub || "Hello") + (body ? "&body=" + encodeURIComponent(body) : ""); }
  function money(p, cur) {
    if (p === null || p === undefined) return "";
    if (typeof p === "string") return p;
    if (p === 0) return "Free";
    try { return new Intl.NumberFormat("en-IN", { style: "currency", currency: cur, maximumFractionDigits: p % 1 ? 2 : 0 }).format(p); } catch (e) { return cur + " " + p; }
  }
  function cleanShop(j) {
    var list = Array.isArray(j) ? j : (j && Array.isArray(j.items) ? j.items : []), items = [];
    list.forEach(function (it) {
      if (!it || typeof it !== "object" || typeof it.name !== "string" || !it.name.trim()) return;
      var price = typeof it.price === "number" && isFinite(it.price) && it.price >= 0 ? it.price : (typeof it.price === "string" && it.price.trim() ? it.price.slice(0, 40) : null);
      items.push({
        name: it.name.trim().slice(0, 80), kind: str(it.kind, 30), price: price, currency: /^[A-Z]{3}$/.test(it.currency) ? it.currency : "INR",
        description: str(it.description, 500), image: safeImg(it.image), buy: safeBuy(it.buy), badge: str(it.badge, 20),
        status: it.status === "sold-out" || it.status === "soon" ? it.status : "available"
      });
    });
    return { note: j && !Array.isArray(j) ? str(j.note, 700) : "", items: items.slice(0, 60) };
  }
  function cleanSponsors(j) {
    var list = Array.isArray(j) ? j : (j && Array.isArray(j.items) ? j.items : []), out = [];
    list.forEach(function (x) {
      if (!x || typeof x !== "object" || typeof x.name !== "string" || !x.name.trim() || !safeHttps(x.url)) return;
      out.push({ name: x.name.trim().slice(0, 60), text: str(x.text, 120), url: x.url, image: safeImg(x.image) });
    });
    return out.slice(0, 8);
  }
  function getFile(url) {
    return fetch(url, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); });
  }
  function loadShop() {
    if (window.KR_SHOP_FIXTURE || window.KR_SPONSOR_FIXTURE) {
      SHOP = cleanShop(window.KR_SHOP_FIXTURE || []); SPONSORS = cleanSponsors(window.KR_SPONSOR_FIXTURE || []); shopState = "sample"; shopLoaded(); return;
    }
    if (!window.fetch) { SHOP = { note: "", items: [] }; shopState = "error"; shopLoaded(); return; }
    Promise.all([getFile("shop.json").then(cleanShop, function () { return null; }), getFile("sponsors.json").then(cleanSponsors, function () { return []; })]).then(function (r) {
      SHOP = r[0] || { note: "", items: [] }; shopState = r[0] ? "ok" : "error"; SPONSORS = r[1]; shopLoaded();
    });
  }
  function shopLoaded() {
    shopReady = true; applyFeatures();
    if (wins.shop) shopApp(wins.shop);
    if (wins.advertise) advertApp(wins.advertise);
    renderSponsor(); startTips();
    if (pendingOpen) { var id = pendingOpen; pendingOpen = ""; if (featureOn(id)) openApp(id); else openDefault(); }
  }
  function artFor(it) {
    var box = mk("div", "art");
    if (it.image) { var im = mk("img"); im.src = it.image; im.alt = it.name; im.loading = "lazy"; im.decoding = "async"; im.className = "photo"; box.appendChild(im); return box; }
    var k = it.kind.toLowerCase(), name = /plush|toy|cat|soft/.test(k + " " + it.name.toLowerCase()) ? "plush" : (/project|tool|theme|template|app|code|digital|download|script/.test(k) ? "disk" : "gift");
    var c = PX.icon(name); c.setAttribute("aria-hidden", "true"); box.appendChild(c); return box;
  }
  function shopApp(w) {
    var box = $("#shop-list", w.el), note = $(".shop-note", w.el); if (!box) return;
    box.textContent = "";
    if (!SHOP) { box.appendChild(mk("p", "nempty", "loading the shelves...")); return; }
    if (!SHOP.items.length) {
      var e = mk("div", "empty"), c = PX.toCanvas(PX.catGrid("sleep", 0, 0)); c.setAttribute("aria-hidden", "true"); e.appendChild(c);
      var t = mk("div");
      if (shopState === "error") {
        t.appendChild(mk("p", "", "The shelves didn't load just now. Try again in a moment, or write to me and I'll sort you out."));
        var a0 = mk("a", "btn", "Email me"); a0.href = mailto("Shop"); t.appendChild(a0);
      } else {
        t.appendChild(mk("p", "", "The shop is being stocked. Plushies and small projects will show up here. Want to know the moment something lands? Write to me and I'll add you to the list."));
        var a1 = mk("a", "btn", "Tell me when it opens"); a1.href = mailto("Tell me when the shop opens", "Hi Priyanshu, please let me know when new things are in the shop."); t.appendChild(a1);
      }
      e.appendChild(t); box.appendChild(e);
    } else {
      var grid = mk("div", "items");
      SHOP.items.forEach(function (it) {
        var card = mk("article", "item" + (it.status === "sold-out" ? " gone" : ""));
        card.appendChild(artFor(it));
        var info = mk("div", "info"), meta = mk("div", "meta");
        if (it.kind) meta.appendChild(mk("span", "tagchip", it.kind));
        if (it.badge) meta.appendChild(mk("span", "tagchip hot", it.badge));
        if (it.status === "sold-out") meta.appendChild(mk("span", "tagchip dim", "sold out"));
        if (it.status === "soon") meta.appendChild(mk("span", "tagchip dim", "coming soon"));
        if (meta.firstChild) info.appendChild(meta);
        info.appendChild(mk("h3", "", it.name));
        if (it.description) info.appendChild(mk("p", "", it.description));
        var row = mk("div", "buy"), pr = money(it.price, it.currency);
        if (pr) row.appendChild(mk("span", "price", pr));
        var act;
        if (it.status === "sold-out") { act = mk("span", "btn off", "Sold out"); }
        else if (it.status === "soon") { act = mk("a", "btn alt", "Tell me when ready"); act.href = mailto("Notify me: " + it.name, "Hi Priyanshu, please let me know when " + it.name + " is ready."); }
        else if (it.buy) { act = mk("a", "btn", "Buy"); act.href = it.buy; if (/^https/i.test(it.buy)) { act.target = "_blank"; act.rel = "noopener noreferrer"; } }
        else { act = mk("a", "btn", "Order by email"); act.href = mailto("Order: " + it.name, "Hi Priyanshu,\n\nI'd like to order: " + it.name + (pr ? " (" + pr + ")" : "") + ".\n\nMy name:\nDelivery address (if it ships):\nPhone:\n"); }
        row.appendChild(act); info.appendChild(row); card.appendChild(info); grid.appendChild(card);
      });
      box.appendChild(grid);
    }
    if (note) note.textContent = (shopState === "sample" ? "Sample items, this is a preview. " : "") + SHOP.note;
  }
  function advertApp(w) {
    var list = $("#wall-list", w.el); if (!list) return; list.textContent = "";
    if (!SPONSORS.length) { list.appendChild(mk("p", "", "The sponsor spot is open.")); return; }
    SPONSORS.forEach(function (s) {
      var a = mk("a", "wrow"); a.href = s.url; a.target = "_blank"; a.rel = "sponsored noopener noreferrer";
      a.appendChild(mk("b", "", s.name)); if (s.text) a.appendChild(mk("span", "", s.text)); list.appendChild(a);
    });
  }
  function renderSponsor() {
    var el = $("#sponsor"); if (!el) return; clearInterval(spTimer);
    if (!SPONSORS.length) { el.hidden = true; root.classList.remove("has-sp"); return; }
    function show(i) {
      var s = SPONSORS[i % SPONSORS.length]; el.textContent = "";
      var a = mk("a", "sp"); a.href = s.url; a.target = "_blank"; a.rel = "sponsored noopener noreferrer";
      a.appendChild(mk("span", "sp-tag", "sponsored"));
      if (s.image) { var im = mk("img"); im.src = s.image; im.alt = ""; im.className = "photo"; a.appendChild(im); }
      a.appendChild(mk("b", "", s.name)); if (s.text) a.appendChild(mk("span", "", s.text));
      el.appendChild(a); el.hidden = false; root.classList.add("has-sp");
    }
    show(0);
    if (SPONSORS.length > 1 && !reduce) spTimer = setInterval(function () { spIdx++; show(spIdx); }, 12000);
  }

  /* =========================================================
     7d. Right-click menu, and a secret
     ========================================================= */
  var ctxEl = null, KON = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"], konamiPos = 0;
  function ctxClose() { if (ctxEl) { ctxEl.remove(); ctxEl = null; } }
  function party() { hearts(14); say("konami! :3", 2200); sfx.meow(); if (cat.state !== "run" && cat.state !== "pounce") setState("happy", 2.4); }
  function initCtx() {
    doc.addEventListener("contextmenu", function (e) {
      if (small() || e.target.closest(".win, #bar, #dock, #boot, #ctx")) return;
      e.preventDefault(); ctxClose();
      var items = [
        ["Next wallpaper", function () { applyTheme((themeIdx + 1) % THEMES.length); }],
        ["Wallpaper follows my clock", followClock],
        FEAT.shop ? ["Open the shop", function () { openApp("shop"); }] : null,
        ["Say hi", function () { openApp("contact"); }],
        ["About me", function () { openApp("about"); }],
        [laserOn ? "Laser pointer: off" : "Laser pointer: on", function () { setLaser(!laserOn); }]
      ].filter(Boolean);
      var m = mk("div"); m.id = "ctx"; m.setAttribute("role", "menu");
      items.forEach(function (it) {
        var b = mk("button", "", it[0]); b.type = "button"; b.setAttribute("role", "menuitem");
        b.addEventListener("click", function () { ctxClose(); it[1](); }); m.appendChild(b);
      });
      doc.body.appendChild(m); ctxEl = m;
      m.style.left = Math.max(4, Math.min(e.clientX, window.innerWidth - m.offsetWidth - 6)) + "px";
      m.style.top = Math.max(4, Math.min(e.clientY, window.innerHeight - m.offsetHeight - 6)) + "px";
      m.firstChild.focus();
      m.addEventListener("keydown", function (ev) {
        var bs = $$("button", m), i = bs.indexOf(doc.activeElement);
        if (ev.key === "ArrowDown") { ev.preventDefault(); bs[(i + 1) % bs.length].focus(); }
        if (ev.key === "ArrowUp") { ev.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); }
      });
    });
    doc.addEventListener("pointerdown", function (e) { if (ctxEl && !e.target.closest("#ctx")) ctxClose(); });
    window.addEventListener("blur", ctxClose);
  }

  /* =========================================================
     8. Start
     ========================================================= */
  doc.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-open]"); if (!t) return;
    e.preventDefault(); var id = resolveApp(t.dataset.open); if (id) { openApp(id); sfx.tick(); }
  });
  doc.addEventListener("pointermove", function (e) {
    pointer.x = e.clientX; pointer.y = e.clientY;
    if (laserOn) laserEl.style.transform = "translate(" + e.clientX + "px," + e.clientY + "px)";
  }, { passive: true });
  doc.addEventListener("pointerdown", function (e) {
    pointer.x = e.clientX; pointer.y = e.clientY;
    if (laserOn) laserEl.style.transform = "translate(" + e.clientX + "px," + e.clientY + "px)";
  }, { passive: true });
  doc.addEventListener("keydown", function (e) {
    var tag = (doc.activeElement && doc.activeElement.tagName) || "";
    var kk = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    konamiPos = kk === KON[konamiPos] ? konamiPos + 1 : (kk === KON[0] ? 1 : 0);
    if (konamiPos === KON.length) { konamiPos = 0; party(); }
    if (e.key === "`" && !/INPUT|TEXTAREA/.test(tag)) { openApp("terminal"); return; }
    if (e.key === "Escape") {
      if (ctxEl) { ctxClose(); return; }
      if (laserOn) { setLaser(false); return; }
      var t = topWin(); if (t) closeWin(t);
    } else if ((e.key === "l" || e.key === "L") && !e.metaKey && !e.ctrlKey && !e.altKey && !/INPUT|TEXTAREA/.test(tag)) setLaser(!laserOn);
  });
  var rt = 0;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      paintWall(); renderSponsor();
      Object.keys(wins).forEach(function (k) { fitWin(wins[k]); });
      cat.y = shelfY();
    }, 160);
  });

  function openDefault() { if (!small() && roomBeside(window.innerWidth > 900 ? 236 : 8) >= 540) openApp("about"); }
  function start() {
    var saved = parseInt(store.get("krvats-ws"), 10);
    userChose = !isNaN(saved);
    themeIdx = userChose ? clamp(saved, 0, THEMES.length - 1) : autoIndex(); theme = THEMES[themeIdx];
    root.style.setProperty("--accent", theme.accent); root.style.setProperty("--accent2", theme.accent2); root.style.setProperty("--bar", theme.bar);
    $$(".ws").forEach(function (b) { b.setAttribute("aria-pressed", String(+b.dataset.ws === themeIdx)); });
    if (metaTheme) metaTheme.setAttribute("content", theme.meta);
    paintWall(); startLoop();
    initBar(); initIcons(); initCat(); initCtx(); loadData(); loadShop();
    setInterval(function () { if (!userChose) { var a = autoIndex(); if (a !== themeIdx) applyTheme(a, false, true); } }, 300000);
    boot(function () {
      var hash = (location.hash || "").slice(1), raw = APPS[hash.toLowerCase()], id = resolveApp(hash);
      if (!shopReady && (raw === "shop" || raw === "advertise")) { pendingOpen = raw; return; }
      if (id) openApp(id); else openDefault();
    });
  }

  window.krvats = { open: openApp, theme: applyTheme, laser: setLaser, cat: cat, wins: wins, data: function () { return DATA; }, shop: function () { return SHOP; }, reload: loadData };
  if (window.console && console.log) console.log("%c:3 hi. the source is on github.com/krvats/krvats.github.io", "color:#ff8fb8;font-weight:bold");
  start();
})();
