/* Lumen Reach — shared helpers: namespace, seeded RNG, hex grid maths. No DOM access (the sim runs this too). */
var LR = window.LR = window.LR || {};

(function () {
  // mulberry32: the state lives on the game object so a saved game replays the same rolls.
  LR.rand = function (g) {
    var t = (g.rng = (g.rng + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  LR.randInt = function (g, n) { return Math.floor(LR.rand(g) * n); };
  LR.pick = function (g, arr) { return arr[Math.floor(LR.rand(g) * arr.length)]; };
  LR.shuffle = function (g, arr) {
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(LR.rand(g) * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  };
  // Standalone RNG for map generation (seed -> function).
  LR.makeRng = function (seed) {
    var o = { rng: seed | 0 };
    return function () { return LR.rand(o); };
  };
  LR.hashSeed = function (str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h | 0;
  };
  LR.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  // ---- Hex grid: pointy-top, odd rows shoved right ("odd-r" offset). Tile index = row * W + col.
  var EVEN = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
  var ODD = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];

  LR.Grid = function (W, H) {
    this.W = W; this.H = H; this.N = W * H;
    this.nb = new Array(this.N);
    this.cx = new Int16Array(this.N); this.cz = new Int16Array(this.N); // cube coords
    for (var r = 0; r < H; r++) for (var c = 0; c < W; c++) {
      var i = r * W + c, d = (r & 1) ? ODD : EVEN, list = [];
      for (var k = 0; k < 6; k++) {
        var nc = c + d[k][0], nr = r + d[k][1];
        if (nc >= 0 && nc < W && nr >= 0 && nr < H) list.push(nr * W + nc);
      }
      this.nb[i] = list;
      this.cx[i] = c - (r - (r & 1)) / 2; this.cz[i] = r;
    }
    this._rad = {};
  };
  LR.Grid.prototype.col = function (i) { return i % this.W; };
  LR.Grid.prototype.row = function (i) { return (i / this.W) | 0; };
  LR.Grid.prototype.dist = function (a, b) {
    var dx = this.cx[a] - this.cx[b], dz = this.cz[a] - this.cz[b], dy = -dx - dz;
    return Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz));
  };
  // All tiles within radius (inclusive), cached for radius <= 3.
  LR.Grid.prototype.within = function (i, rad) {
    var key = i * 8 + rad;
    if (rad <= 3 && this._rad[key]) return this._rad[key];
    var out = [], c = this.col(i), r = this.row(i);
    for (var rr = Math.max(0, r - rad); rr <= Math.min(this.H - 1, r + rad); rr++)
      for (var cc = Math.max(0, c - rad - 1); cc <= Math.min(this.W - 1, c + rad + 1); cc++) {
        var j = rr * this.W + cc;
        if (this.dist(i, j) <= rad) out.push(j);
      }
    if (rad <= 3) this._rad[key] = out;
    return out;
  };
  // Pixel centre for a pointy-top hex of size s (centre to corner).
  LR.Grid.prototype.px = function (i, s) {
    var c = this.col(i), r = this.row(i);
    return { x: Math.sqrt(3) * s * (c + 0.5 * (r & 1)), y: 1.5 * s * r };
  };

  // Simple binary heap keyed by .f for A*/Dijkstra.
  LR.Heap = function () { this.a = []; };
  LR.Heap.prototype.push = function (n) {
    var a = this.a; a.push(n); var i = a.length - 1;
    while (i > 0) { var p = (i - 1) >> 1; if (a[p].f <= a[i].f) break; var t = a[p]; a[p] = a[i]; a[i] = t; i = p; }
  };
  LR.Heap.prototype.pop = function () {
    var a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last; var i = 0;
      for (;;) {
        var l = 2 * i + 1, r = l + 1, m = i;
        if (l < a.length && a[l].f < a[m].f) m = l;
        if (r < a.length && a[r].f < a[m].f) m = r;
        if (m === i) break; var t = a[m]; a[m] = a[i]; a[i] = t; i = m;
      }
    }
    return top;
  };
  LR.Heap.prototype.size = function () { return this.a.length; };
})();
