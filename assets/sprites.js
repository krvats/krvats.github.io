/* Pixel art, drawn from code. A tiny painter: rectangles, ellipses, lines, and an automatic outline.
   Everything on the site that is a picture (icons, the cat, the hearts) comes from here. */
(function () {
  "use strict";

  var C = {
    ink: "#1a1426", white: "#fffdf5", paper: "#fff7e8", paper2: "#eadcc3", grey: "#8d86a0", dark: "#2a2342",
    red: "#ff4d6d", orange: "#ffa24c", yellow: "#ffd23f", green: "#3ed598", blue: "#4d7cff", sky: "#a6dcff",
    pink: "#ff9fcb", purple: "#9b7bff", brown: "#b9794a", teal: "#2fc5c5"
  };
  var CAT = { fur: "#f6f1e8", shade: "#cfc3d6", ginger: "#f2a65a", pink: "#ff9db8", ink: "#1a1426" };

  function Grid(w, h) {
    this.w = w; this.h = h; this.d = [];
    for (var i = 0; i < w * h; i++) this.d.push(null);
  }
  Grid.prototype = {
    set: function (x, y, c) {
      x = Math.floor(x); y = Math.floor(y);
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this;
      this.d[y * this.w + x] = c; return this;
    },
    at: function (x, y) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
      return this.d[y * this.w + x];
    },
    rect: function (x, y, w, h, c) {
      for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) this.set(x + i, y + j, c);
      return this;
    },
    ell: function (cx, cy, rx, ry, c) {
      for (var y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
        for (var x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
          var dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
          if (dx * dx + dy * dy <= 1) this.set(x, y, c);
        }
      }
      return this;
    },
    line: function (x0, y0, x1, y1, c) {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy;
      for (;;) {
        this.set(x0, y0, c);
        if (x0 === x1 && y0 === y1) break;
        var e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
      return this;
    },
    outline: function (c) {
      var add = [], x, y;
      for (y = 0; y < this.h; y++) for (x = 0; x < this.w; x++) {
        if (this.at(x, y) === null &&
          (this.at(x + 1, y) !== null || this.at(x - 1, y) !== null || this.at(x, y + 1) !== null || this.at(x, y - 1) !== null)) add.push(y * this.w + x);
      }
      for (var i = 0; i < add.length; i++) this.d[add[i]] = c;
      return this;
    },
    paint: function (ctx) {
      for (var y = 0; y < this.h; y++) for (var x = 0; x < this.w; x++) {
        var c = this.d[y * this.w + x];
        if (c) { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); }
      }
    }
  };

  function toCanvas(g) {
    var cv = document.createElement("canvas");
    cv.width = g.w; cv.height = g.h;
    g.paint(cv.getContext("2d"));
    return cv;
  }

  /* ---------------- icons, 16 x 16 ---------------- */
  var ICONS = {
    note: function (g) {
      g.rect(3, 1, 10, 14, C.white); g.rect(10, 1, 3, 3, C.paper2); g.set(10, 3, C.paper2);
      g.rect(5, 5, 6, 1, C.grey); g.rect(5, 8, 6, 1, C.grey); g.rect(5, 11, 4, 1, C.grey);
      g.set(11, 11, C.pink); g.set(10, 10, C.pink); g.set(12, 10, C.pink); g.set(11, 12, C.pink);
    },
    term: function (g) {
      g.rect(1, 2, 14, 12, C.dark); g.rect(1, 2, 14, 2, C.purple);
      g.set(3, 3, C.white); g.set(5, 3, C.white);
      g.set(3, 6, C.green); g.set(4, 7, C.green); g.set(3, 8, C.green);
      g.rect(6, 9, 4, 1, C.green); g.rect(6, 6, 2, 1, C.grey);
    },
    mail: function (g) {
      g.rect(1, 3, 14, 10, C.white);
      g.line(1, 3, 8, 8, C.grey); g.line(14, 3, 8, 8, C.grey);
      g.line(1, 12, 5, 8, C.paper2); g.line(14, 12, 10, 8, C.paper2);
      g.set(8, 10, C.red); g.set(7, 9, C.red); g.set(9, 9, C.red);
    },
    book: function (g) {
      g.rect(3, 1, 10, 14, C.red); g.rect(3, 1, 1, 14, "#b32c47");
      g.rect(6, 3, 5, 4, C.white); g.rect(7, 4, 3, 1, C.grey); g.rect(7, 6, 3, 1, C.grey);
      for (var y = 2; y < 14; y += 3) g.rect(1, y, 3, 1, C.paper2);
      g.rect(11, 10, 1, 5, C.yellow);
    },
    folder: function (g) {
      g.rect(1, 3, 6, 3, C.orange); g.rect(1, 5, 14, 9, C.yellow); g.rect(1, 5, 14, 1, "#ffe98a");
      g.rect(1, 12, 14, 2, C.orange);
      g.set(6, 8, C.ink); g.set(9, 8, C.ink); g.rect(7, 9, 2, 1, C.pink);
      g.set(5, 7, C.white); g.set(10, 7, C.white);
    },
    tiles: function (g) {
      g.rect(1, 2, 14, 12, C.dark);
      g.rect(2, 3, 6, 10, C.pink); g.rect(9, 3, 5, 5, C.blue); g.rect(9, 9, 5, 4, C.yellow);
      g.set(3, 4, C.white); g.set(4, 5, C.white); g.set(3, 6, C.white); g.rect(5, 7, 2, 1, C.white);
    },
    monitor: function (g) {
      g.rect(1, 2, 14, 9, C.dark); g.rect(2, 3, 12, 7, C.sky);
      g.ell(8, 6, 2, 2, C.yellow);
      g.set(8, 3, C.yellow); g.set(8, 9, C.yellow); g.set(4, 6, C.yellow); g.set(12, 6, C.yellow);
      g.rect(6, 11, 4, 2, C.grey); g.rect(4, 13, 8, 1, C.grey);
    },
    phone: function (g) {
      g.rect(4, 1, 8, 14, C.dark); g.rect(5, 2, 6, 10, C.pink);
      g.rect(7, 4, 1, 4, C.white); g.rect(8, 5, 1, 2, C.white); g.set(9, 6, C.white);
      g.set(8, 13, C.grey);
    },
    music: function (g) {
      g.rect(1, 1, 14, 14, C.green);
      g.rect(5, 10, 3, 2, C.white); g.rect(4, 11, 5, 1, C.white); g.rect(8, 3, 1, 9, C.white);
      g.rect(9, 3, 3, 1, C.white); g.rect(11, 4, 1, 2, C.white);
      g.set(11, 11, C.dark); g.set(12, 10, C.dark); g.set(12, 12, C.dark);
    },
    photos: function (g) {
      g.rect(1, 2, 14, 12, C.white); g.rect(2, 3, 12, 8, C.sky);
      g.ell(11, 5.5, 1.6, 1.6, C.yellow);
      g.line(2, 10, 6, 6, C.green); g.line(6, 6, 9, 10, C.green); g.rect(2, 10, 8, 1, C.green); g.set(5, 8, C.green);
      g.rect(5, 12, 6, 1, C.grey);
    },
    gitlog: function (g) {
      g.rect(1, 1, 14, 14, C.dark);
      g.rect(4, 3, 1, 10, C.grey); g.line(4, 8, 9, 5, C.grey); g.rect(9, 3, 1, 3, C.grey);
      g.rect(3, 2, 3, 3, C.green); g.rect(3, 7, 3, 3, C.green); g.rect(3, 11, 3, 3, C.green); g.rect(8, 2, 3, 3, C.pink);
      g.rect(8, 8, 5, 1, C.grey); g.rect(8, 11, 4, 1, C.grey); g.rect(12, 3, 2, 1, C.grey);
    },
    paint: function (g) {
      g.rect(1, 4, 11, 10, C.white); g.rect(1, 4, 11, 1, C.paper2);
      g.rect(2, 6, 2, 2, C.red); g.rect(5, 6, 2, 2, C.yellow); g.rect(8, 6, 2, 2, C.blue);
      g.rect(2, 10, 2, 2, C.green); g.rect(5, 10, 2, 2, C.pink); g.rect(8, 10, 2, 2, C.purple);
      g.line(14, 1, 9, 7, C.brown); g.line(15, 2, 10, 8, C.brown); g.rect(8, 8, 2, 2, C.pink);
    },
    bag: function (g) {
      g.rect(5, 2, 1, 4, C.paper2); g.rect(10, 2, 1, 4, C.paper2); g.rect(5, 2, 6, 1, C.paper2);
      g.rect(3, 5, 10, 9, C.yellow); g.rect(3, 12, 10, 2, C.orange); g.rect(3, 5, 10, 1, "#ffe98a");
      g.rect(6, 8, 2, 1, C.red); g.rect(9, 8, 2, 1, C.red); g.rect(6, 9, 5, 1, C.red); g.rect(7, 10, 3, 1, C.red); g.set(8, 11, C.red);
    },
    megaphone: function (g) {
      g.rect(4, 11, 2, 4, C.dark); g.rect(2, 6, 4, 5, C.grey);
      g.rect(6, 5, 2, 7, C.red); g.rect(8, 4, 2, 9, C.red); g.rect(10, 3, 2, 11, C.red);
      g.rect(12, 2, 1, 13, C.yellow); g.rect(6, 5, 2, 1, "#ff8fa3");
      g.rect(14, 4, 1, 1, C.yellow); g.rect(15, 8, 1, 2, C.yellow); g.rect(14, 12, 1, 1, C.yellow);
    },
    plush: function (g) {
      g.ell(8, 9.5, 6, 5.2, C.paper); g.rect(3, 3, 3, 3, C.paper); g.rect(10, 3, 3, 3, C.paper);
      g.set(4, 4, C.pink); g.set(11, 4, C.pink); g.set(5, 5, C.paper); g.set(10, 5, C.paper);
      g.set(5, 8, C.ink); g.set(10, 8, C.ink); g.rect(7, 9, 2, 1, C.pink);
      g.set(4, 10, C.pink); g.set(11, 10, C.pink); g.set(6, 11, C.ink); g.set(9, 11, C.ink); g.rect(7, 12, 2, 1, C.ink);
      g.set(2, 12, C.paper2); g.set(13, 12, C.paper2);
    },
    disk: function (g) {
      g.rect(2, 2, 12, 12, C.blue); g.rect(4, 2, 8, 5, C.white); g.rect(5, 4, 6, 1, C.grey); g.rect(5, 5, 4, 1, C.grey);
      g.rect(5, 10, 6, 4, C.grey); g.rect(9, 11, 1, 2, C.dark); g.rect(2, 13, 12, 1, "#2f56c4");
    },
    gift: function (g) {
      g.rect(2, 7, 12, 7, C.pink); g.rect(1, 5, 14, 3, C.red); g.rect(7, 5, 2, 9, C.yellow);
      g.rect(4, 2, 3, 3, C.yellow); g.rect(9, 2, 3, 3, C.yellow); g.rect(5, 3, 1, 1, C.red); g.rect(10, 3, 1, 1, C.red);
    },
    picture: function (g) {
      g.rect(1, 2, 14, 12, C.white); g.rect(2, 3, 12, 9, C.orange); g.rect(2, 3, 12, 3, C.yellow);
      g.ell(8, 6, 2.4, 2.4, C.white);
      g.rect(2, 9, 12, 3, C.red); g.rect(4, 9, 3, 1, C.orange); g.rect(9, 10, 4, 1, C.orange);
      g.rect(6, 7, 3, 4, C.paper); g.set(7, 6, C.dark); g.rect(7, 6, 2, 1, C.dark);
    },
    penguin: function (g) {
      g.ell(8, 8, 5, 6.5, C.dark); g.ell(8, 10, 3, 4, C.white);
      g.set(6, 5, C.white); g.set(10, 5, C.white); g.set(6, 6, C.ink); g.set(10, 6, C.ink);
      g.rect(7, 7, 2, 1, C.orange); g.rect(4, 14, 3, 1, C.orange); g.rect(9, 14, 3, 1, C.orange);
    }
  };

  function icon(name) {
    var g = new Grid(16, 16);
    (ICONS[name] || ICONS.note)(g);
    g.outline(C.ink);
    return toCanvas(g);
  }

  function small(kind) {
    var g = new Grid(16, 16), w = C.white;
    if (kind === "laser") {
      g.rect(5, 5, 6, 6, C.red); g.rect(6, 4, 4, 1, C.red); g.rect(6, 11, 4, 1, C.red); g.rect(4, 6, 1, 4, C.red); g.rect(11, 6, 1, 4, C.red);
      g.rect(6, 6, 2, 2, "#ffc4cf");
    } else if (kind === "sound-on") {
      g.rect(2, 6, 3, 4, w); g.rect(5, 5, 1, 6, w); g.rect(6, 4, 1, 8, w); g.rect(7, 3, 1, 10, w);
      g.rect(10, 6, 1, 4, w); g.rect(12, 4, 1, 8, w);
    } else if (kind === "sound-off") {
      g.rect(2, 6, 3, 4, w); g.rect(5, 5, 1, 6, w); g.rect(6, 4, 1, 8, w); g.rect(7, 3, 1, 10, w);
      g.line(10, 6, 14, 10, w); g.line(14, 6, 10, 10, w);
    } else if (kind === "heart") {
      g = new Grid(7, 6);
      g.rect(1, 0, 2, 1, C.red); g.rect(4, 0, 2, 1, C.red); g.rect(0, 1, 7, 2, C.red); g.rect(1, 3, 5, 1, C.red); g.rect(2, 4, 3, 1, C.red); g.set(3, 5, C.red);
      g.set(1, 1, "#ffc4cf");
      g.outline(C.ink);
      return toCanvas(g);
    }
    return toCanvas(g);
  }

  /* ---------------- the cat, 32 x 24, facing right ---------------- */
  function ear(g, x, y) {
    g.set(x + 1, y, CAT.fur); g.rect(x, y + 1, 3, 1, CAT.fur); g.set(x + 1, y + 1, CAT.pink);
  }

  function catGrid(pose, f, t) {
    var g = new Grid(32, 24), F = CAT.fur, S = CAT.shade, O = CAT.ginger, K = CAT.ink, N = CAT.pink;
    var sway = Math.sin(t * 3.2);

    if (pose === "sleep") {
      var br = f % 2 ? 0.6 : 0;
      g.ell(14, 18.2, 10, 4 + br, F);
      g.ell(11, 16.2, 3.4, 1.6, O);
      g.ell(4, 19, 2.6, 3, S);
      g.ell(24, 19, 4, 3.4, F);
      ear(g, 21, 14); ear(g, 25, 14);
      g.line(23, 19, 25, 19, K);
      g.set(27, 20, N);
    } else if (pose === "sit" || pose === "happy") {
      // tail curls round the base and flicks
      var tx = 2 + Math.round(sway);
      g.line(7, 21, 4, 21, S); g.line(4, 21, tx, 19, S); g.line(tx, 19, tx, 16 - (f % 2), S);
      g.line(7, 20, 4, 20, S);
      // haunch and chest
      g.ell(10.5, 16, 5.5, 5.5, F);
      g.ell(14.5, 13, 4, 7, F);
      g.ell(10, 14, 3, 2, O);
      // legs
      g.rect(16, 15, 2, 7, F); g.rect(13, 17, 2, 5, S);
      g.rect(7, 20, 7, 2, F);
      // head
      g.ell(19.5, 7.4, 5, 4, F);
      ear(g, 15, 2); ear(g, 21, 2);
      if (pose === "happy") { g.set(19, 7, K); g.set(20, 6, K); g.set(21, 7, K); g.set(24, 9, N); }
      else { g.set(20, 7, K); g.set(21, 7, K); g.set(24, 9, N); }
    } else {
      // stand, walk, crouch
      var crouch = pose === "crouch";
      var by = crouch ? 15.2 : 13;
      var lift = [[1, 0, 0, 1], [0, 0, 0, 0], [0, 1, 1, 0], [0, 0, 0, 0]][f % 4]; // nearFront, farFront, nearBack, farBack
      var legTop = crouch ? 17 : 15, legH = crouch ? 4 : 6;
      function leg(x, side, l, shade) {
        g.rect(x + (l ? 1 : 0), legTop + (l ? -1 : 0), 2, legH + (l ? -1 : 0) - (side ? 0 : 0), shade ? S : F);
      }
      // tail
      var tw = Math.round(Math.sin(t * (crouch ? 14 : 4)) * (crouch ? 2 : 1));
      g.line(5, by - 2, 3, by - 4, F); g.line(3, by - 4, 2 + tw, by - 8, F); g.line(4, by - 2, 2, by - 4, F); g.set(2 + tw, by - 9, S);
      // far legs first, then body, then near legs
      leg(16, 1, lift[1], true); leg(9, 1, lift[3], true);
      g.ell(13.5, by, 8.5, crouch ? 3 : 4, F);
      g.ell(11, by - 1.8, 3.4, 1.5, O);
      leg(19, 0, lift[0], false); leg(6, 0, lift[2], false);
      // head
      var hy = crouch ? 12 : 9;
      g.ell(22.5, hy, 4.4, 3.6, F);
      ear(g, 19, hy - 6); ear(g, 24, hy - 6);
      g.set(24, hy - 1, K); g.set(25, hy - 1, K); g.set(26, hy + 1, N);
    }
    g.outline(K);
    return g;
  }


  /* every repo without a hand-made icon gets its own little creature, grown from its name */
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function lighten(hex, k) {
    var n = parseInt(hex.replace("#", ""), 16), r = n >> 16, gr = (n >> 8) & 255, b = n & 255;
    function m(v) { return Math.round(v + (255 - v) * k); }
    return "rgb(" + m(r) + "," + m(gr) + "," + m(b) + ")";
  }
  function invader(name, color) {
    var seed = hashStr(name || "?");
    function rnd() { seed = (seed + 0x6D2B79F5) | 0; var t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    var g = new Grid(16, 16), col = color || "#9b7bff", y, x, cells = [], n = 0;
    g.rect(1, 1, 14, 14, C.dark); g.set(1, 1, null); g.set(14, 1, null); g.set(1, 14, null); g.set(14, 14, null);
    for (y = 0; y < 6; y++) { cells.push([]); for (x = 0; x < 3; x++) { var on = rnd() < 0.58; if (y === 2 && x === 1) on = true; if (on) n++; cells[y].push(on); } }
    if (n < 9) { cells[3][0] = cells[3][1] = cells[3][2] = cells[4][1] = cells[1][2] = true; }
    for (y = 0; y < 6; y++) for (x = 0; x < 6; x++) {
      if (cells[y][x < 3 ? x : 5 - x]) g.rect(2 + x * 2, 2 + y * 2, 2, 2, rnd() < 0.3 ? lighten(col, 0.4) : col);
    }
    g.set(5, 6, C.ink); g.set(10, 6, C.ink);
    g.outline(C.ink);
    return toCanvas(g);
  }

  window.KRPX = { Grid: Grid, C: C, toCanvas: toCanvas, icon: icon, small: small, catGrid: catGrid, ICONS: ICONS, invader: invader, hashStr: hashStr };
})();
