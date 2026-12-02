/* The notebook pages (notebook.html and entry.html).
   Paints the same sky as the desktop, reads notebook.json, and shows the notes. */
(function () {
  "use strict";

  var doc = document, root = doc.documentElement, PX = window.KRPX;
  function $(s, r) { return (r || doc).querySelector(s); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function mk(tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  var reduce = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

  /* ---------- the sky: the same four skies as the desktop ---------- */
  var THEMES = [
    { id: "night", sky: ["#070a1f", "#0e1438", "#18215a", "#273580", "#3a4ba0", "#5a6cc0"], far: "#1b2152", ground: "#0a0c22", stars: 95,
      body: { moon: true, c: "#fff3c4", x: 0.8, y: 0.2, r: 13 }, accent: "#8c9bff", accent2: "#ffd166", bar: "#0b0e26" },
    { id: "sunset", sky: ["#2a0f52", "#58206e", "#9c2a6e", "#dc4a6a", "#ff7f5a", "#ffb96e"], far: "#64215f", ground: "#2a0d3b", stars: 0,
      body: { c: "#ffe9a8", x: 0.3, y: 0.7, r: 20 }, accent: "#ff8a5c", accent2: "#ffe08a", bar: "#220c36" },
    { id: "sakura", sky: ["#35286a", "#5f4795", "#9c68b0", "#d48cbc", "#f3b1c8", "#ffd6d6"], far: "#8a67a8", ground: "#3a2550", stars: 36,
      body: { moon: true, c: "#fffaf0", x: 0.2, y: 0.3, r: 16 }, accent: "#ff8fb8", accent2: "#fff0a8", bar: "#2a1c4a" },
    { id: "day", sky: ["#3f93e0", "#5eaaec", "#83c0f3", "#a9d4f7", "#cfe6fa", "#eef6fd"], far: "#7bb396", ground: "#51627e", stars: 0,
      body: { c: "#fff6c2", x: 0.8, y: 0.2, r: 13 }, accent: "#ff7a59", accent2: "#ffd23f", bar: "#14284a" }
  ];
  function hex(h) { h = h.replace("#", ""); return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; }
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function bayer(x, y) { return (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16; }
  function autoIndex() {
    var d = new Date(), h = d.getHours() + d.getMinutes() / 60;
    if (h >= 5 && h < 7.5) return 2;
    if (h >= 7.5 && h < 17) return 3;
    if (h >= 17 && h < 19.5) return 1;
    return 0;
  }
  var saved = parseInt(lsGet("krvats-ws"), 10);
  var th = THEMES[isNaN(saved) ? autoIndex() : clamp(saved, 0, THEMES.length - 1)];
  root.style.setProperty("--accent", th.accent);
  root.style.setProperty("--accent2", th.accent2);
  root.style.setProperty("--bar", th.bar);
  var meta = $('meta[name="theme-color"]'); if (meta) meta.setAttribute("content", th.bar);

  function paintWall() {
    var cv = $("#w-sky"); if (!cv) return;
    var S = window.innerWidth < 720 ? 3 : 4, W = Math.ceil(window.innerWidth / S), H = Math.ceil(window.innerHeight / S);
    cv.width = W; cv.height = H; cv.style.width = W * S + "px"; cv.style.height = H * S + "px";
    var ctx = cv.getContext("2d"), img = ctx.createImageData(W, H), d = img.data, cols = th.sky.map(hex), n = cols.length;
    var hy = Math.floor(H * 0.8), x, y, o;
    for (y = 0; y < H; y++) {
      var f = Math.min(1, y / hy) * (n - 1), i = Math.min(n - 2, Math.floor(f)), fr = f - i;
      for (x = 0; x < W; x++) { var c = cols[fr > bayer(x, y) ? i + 1 : i]; o = (y * W + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; }
    }
    ctx.putImageData(img, 0, 0);
    var seed = 11;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var b = th.body, cx = Math.round(W * b.x), cy = Math.round(H * b.y), r = b.r;
    ctx.fillStyle = "#ffffff";
    for (var s = 0; s < th.stars; s++) {
      var sx = Math.floor(rnd() * W), sy = Math.floor(rnd() * hy * 0.7);
      if ((sx - cx) * (sx - cx) + (sy - cy) * (sy - cy) > (r + 4) * (r + 4)) { ctx.globalAlpha = 0.45 + rnd() * 0.5; ctx.fillRect(sx, sy, 1, 1); }
    }
    ctx.globalAlpha = 1; ctx.fillStyle = b.c;
    for (y = cy - r; y <= cy + r; y++) for (x = cx - r; x <= cx + r; x++) {
      var dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      if (dx * dx + dy * dy <= r * r) { if (!b.moon && dy > 1 && Math.floor(dy) % 5 === 0 && th.id === "sunset") continue; ctx.fillRect(x, y, 1, 1); }
    }
    ctx.fillStyle = th.far;
    for (x = 0; x < W; x++) { var y0 = Math.round(hy - (10 + 13 * Math.sin(x * 0.031 + 1.1) + 8 * Math.sin(x * 0.077 + 0.3) + 4 * Math.sin(x * 0.17 + 2))); ctx.fillRect(x, y0, 1, H - y0); }
    ctx.fillStyle = th.ground; ctx.fillRect(0, hy + 4, W, H - hy);
  }
  paintWall();
  var rt = 0; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(paintWall, 150); });

  var ti = $(".tic[data-ico]"); if (ti && PX) ti.src = PX.icon(ti.getAttribute("data-ico")).toDataURL();

  /* ---------- clock ---------- */
  var clock = $("#clock");
  function tick() { var d = new Date(); clock.textContent = ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
  if (clock) { tick(); setInterval(tick, 20000); }

  /* ---------- the notes ---------- */
  var page = doc.body.getAttribute("data-page"), box = $("#nb-content");
  function str(v, max) { return typeof v === "string" ? v.slice(0, max || 4000) : ""; }
  function safeUrl(u) { return /^https?:\/\//i.test(u) ? u : ""; }
  function clean(list) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (e) {
      if (!e || typeof e !== "object" || typeof e.title !== "string") return;
      out.push({ date: str(e.date, 20), tag: str(e.tag, 24), title: str(e.title, 200), note: str(e.note, 6000), link: safeUrl(str(e.link, 400)), linkText: str(e.linkText, 60) });
    });
    return out;
  }
  function failed() {
    box.textContent = "";
    box.appendChild(mk("p", "nerr", "notebook.json didn't load. If you opened this file straight from your computer, browsers block that. Run a tiny local server instead. On GitHub Pages it works normally."));
  }
  function cat() {
    var foot = mk("div", "nfoot"), c = PX ? PX.toCanvas(PX.catGrid("sleep", 0, 0)) : null;
    if (c) { c.setAttribute("aria-hidden", "true"); foot.appendChild(c); if (!reduce) foot.appendChild(mk("span", "zzz", "z")); }
    foot.appendChild(mk("p", "", "that is all of it so far."));
    return foot;
  }

  function renderList(entries) {
    box.textContent = "";
    if (!entries.length) { box.appendChild(mk("p", "nempty", "nothing written yet. the first note will show up here the moment it is added to notebook.json.")); box.appendChild(cat()); return; }
    var list = mk("div", "nlist");
    entries.forEach(function (e, i) {
      var a = mk("a", "note"); a.href = "entry.html?i=" + i;
      var m = mk("div", "meta"); if (e.date) m.appendChild(mk("span", "date", e.date)); if (e.tag) m.appendChild(mk("span", "tagchip", e.tag));
      if (m.firstChild) a.appendChild(m);
      a.appendChild(mk("h3", "", e.title));
      if (e.note) a.appendChild(mk("p", "", e.note.length > 220 ? e.note.slice(0, 217).replace(/\s+\S*$/, "") + "..." : e.note));
      a.appendChild(mk("span", "more", "read it →"));
      list.appendChild(a);
    });
    box.appendChild(list); box.appendChild(cat());
  }

  function renderEntry(entries) {
    var params = new URLSearchParams(window.location.search), i = parseInt(params.get("i"), 10), e = entries[i];
    box.textContent = "";
    if (!e) {
      box.appendChild(mk("p", "nempty", "couldn't find that note."));
      var back = mk("a", "btn", "← back to notebook"); back.href = "notebook.html"; box.appendChild(back); return;
    }
    doc.title = e.title + " · notebook · Priyanshu Kumar";
    var ft = $("#ftitle"); if (ft) ft.textContent = e.title;
    var tt = $(".ttl", doc); if (tt) tt.textContent = "note " + (i + 1) + " of " + entries.length;
    var art = mk("article", "ent");
    var m = mk("div", "meta"); if (e.date) m.appendChild(mk("span", "date", e.date + "  ")); if (e.tag) m.appendChild(mk("span", "tagchip", e.tag));
    art.appendChild(m); art.appendChild(mk("h1", "", e.title));
    var body = mk("div", "body");
    e.note.split(/\n\s*\n/).forEach(function (p) { if (p.trim()) body.appendChild(mk("p", "", p.trim())); });
    art.appendChild(body);
    if (e.link) {
      var go = mk("p", "go"), a = mk("a", "btn", (e.linkText || "link") + " ↗"); a.href = e.link; a.target = "_blank"; a.rel = "noopener"; go.appendChild(a); art.appendChild(go);
    }
    var pager = mk("nav", "pager"); pager.setAttribute("aria-label", "Other notes");
    var newer = mk("a", "btn", "← newer"), older = mk("a", "btn", "older →");
    if (i > 0) newer.href = "entry.html?i=" + (i - 1); else newer.setAttribute("aria-disabled", "true");
    if (i < entries.length - 1) older.href = "entry.html?i=" + (i + 1); else older.setAttribute("aria-disabled", "true");
    var all = mk("a", "btn", "all notes"); all.href = "notebook.html";
    pager.appendChild(newer); pager.appendChild(all); pager.appendChild(older);
    art.appendChild(pager); box.appendChild(art);
  }

  if (box && window.fetch) {
    fetch("notebook.json", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(function (j) { var entries = clean(j); if (page === "entry") renderEntry(entries); else renderList(entries); })
      .catch(failed);
  }
})();
