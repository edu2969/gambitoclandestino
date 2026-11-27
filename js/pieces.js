/* ============================================================
   Gambito Clandestino — sprites de piezas Merida compartidos con el tablero
   de análisis. Cada SVG se pre-renderiza una vez por entorno.
   ============================================================ */
(function (G) {
  'use strict';

  var W = 120, H = 240, PAD = 14;           // lienzo lógico de cada pieza
  // Base común (plinto) — mitad derecha, coordenadas dx desde el eje
  var BASE = 'M0 236 L37 236 Q41 236 41 232 L41 228 Q41 224 37 224 L31 224 Q31 220 27 218 ';

  // Cada pieza: path de la mitad derecha, anillos decorativos (y), y extras
  var DEFS = {
    pawn: {
      h: 120,
      d: BASE + 'C22 210 17 196 15 178 C14 172 14 168 14 163 L26 163 Q29 163 29 160 L29 156 Q29 153 26 153 L14 153 L14 149 A22 22 0 0 0 0 110',
      rings: [224, 218, 162, 153],
      balls: []
    },
    rook: {
      h: 120,
      d: BASE + 'C23 206 20 192 20 168 L20 142 L29 136 L29 128 L33 125 L33 98 L21 98 L21 110 L11 110 L11 98 L0 98',
      rings: [224, 218, 142, 134, 127],
      balls: []
    },
    bishop: {
      h: 120,
      d: BASE + 'C22 206 17 192 15 176 C14 170 14 167 14 162 L26 162 Q29 162 29 159 L29 155 Q29 152 26 152 L14 152 L14 148 C33 142 35 110 17 86 C13 80 11 76 9 71 L7 66 A8 8 0 0 0 0 54',
      rings: [224, 218, 162, 152, 74],
      balls: [],
      slit: true
    },
    queen: {
      h: 120,
      d: BASE + 'C22 206 16 192 14 172 C13 164 13 158 13 154 L25 154 Q28 154 28 151 L28 147 Q28 144 25 144 L13 144 C15 130 24 116 28 98 L32 90 L33 64 L24 79 L16 56 L8 74 L0 50',
      rings: [224, 218, 154, 144, 92],
      balls: [[33, 61, 5], [16, 53, 5], [0, 45, 6]]
    },
    king: {
      h: 120,
      d: BASE + 'C22 206 16 192 14 172 C13 164 13 158 13 154 L25 154 Q28 154 28 151 L28 147 Q28 144 25 144 L13 144 C15 130 24 116 28 98 L31 92 L31 84 C31 70 21 63 7 61 L7 43 L19 43 L19 32 L7 32 L7 20 L0 20',
      rings: [224, 218, 154, 144, 90, 84],
      balls: []
    },
    knight: {
      h: 120,
      full: true,   // silueta completa (no espejada)
      d: 'M20 236 L100 236 Q104 236 104 232 L104 228 Q104 224 100 224 L91 224 Q91 220 87 218 ' +
         'C90 204 92 190 88 176 C84 164 76 158 72 150 C70 144 74 140 80 138 C86 138 90 140 94 140 ' +
         'C101 140 108 134 110 124 C111 116 108 110 102 106 C96 102 92 98 88 92 C84 86 82 78 80 70 ' +
         'L80 58 L78 34 L66 54 C60 56 52 62 46 74 C36 92 32 118 32 142 C32 160 28 176 32 192 ' +
         'C34 204 30 214 27 224 L26 224 Q20 226 20 232 Z',
      rings: [224, 218],
      balls: []
    }
  };

  var cache = {}, imageCache = {};
  var FILE_CODES = { pawn: 'P', rook: 'R', knight: 'N', bishop: 'B', queen: 'Q', king: 'K' };

  function loadPieceImage(name, color) {
    var file = (color === 'black' ? 'b' : 'w') + FILE_CODES[name] + '.svg';
    if (!imageCache[file]) {
      var image = new Image();
      imageCache[file] = image;
      image.addEventListener('error', function () {
        console.error('No se pudo cargar el SVG de pieza: assets/piezas/merida/' + file);
      }, { once: true });
      image.src = 'assets/piezas/merida/' + file;
    }
    return imageCache[file];
  }

  var GLOWS = {
    silver: {
      air: 'rgba(205,225,255,.55)', water: 'rgba(90,220,255,.5)'
    },
    white: {
      air: 'rgba(255,255,255,.65)', water: 'rgba(150,235,255,.6)'
    },
    black: {
      air: 'rgba(170,190,225,.45)', water: 'rgba(90,210,245,.45)'
    }
  };

  function renderSprite(name, color, variant, scale) {
    var glow = GLOWS[color][variant];
    var cv = document.createElement('canvas');
    cv.width = Math.ceil((W + PAD * 2) * scale);
    cv.height = Math.ceil((H + PAD * 2) * scale);
    var ctx = cv.getContext('2d');
    var image = loadPieceImage(name, color);
    var draw = function () {
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.save();
      ctx.scale(scale, scale);
      ctx.translate(PAD, PAD);
      ctx.shadowColor = glow;
      ctx.shadowBlur = 12 * scale;
      var size = W * .98;
      ctx.drawImage(image, (W - size) / 2, H - size, size, size);
      ctx.restore();
    };
    if (image.complete) {
      if (image.naturalWidth) draw();
    } else {
      image.addEventListener('load', draw, { once: true });
    }

    return cv;
  }

  // Destello en cruz (se dibuja encima de las piezas cercanas)
  function renderGlint() {
    var s = 64, cv = document.createElement('canvas'); cv.width = cv.height = s;
    var c = cv.getContext('2d'); c.translate(s / 2, s / 2);
    var g = c.createRadialGradient(0, 0, 0, 0, 0, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, s / 2, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.95)';
    [[0, 1], [Math.PI / 2, 1]].forEach(function (a) {
      c.save(); c.rotate(a[0]);
      c.beginPath(); c.moveTo(-s / 2, 0); c.quadraticCurveTo(0, -1.4, s / 2, 0); c.quadraticCurveTo(0, 1.4, -s / 2, 0); c.fill();
      c.restore();
    });
    return cv;
  }

  // Burbuja (sprite único, se escala)
  function renderBubble() {
    var s = 96, cv = document.createElement('canvas'); cv.width = cv.height = s;
    var c = cv.getContext('2d'), r = s / 2 - 3;
    var g = c.createRadialGradient(s * .42, s * .38, r * .1, s / 2, s / 2, r);
    g.addColorStop(0, 'rgba(230,250,255,.28)'); g.addColorStop(.7, 'rgba(120,210,240,.08)'); g.addColorStop(1, 'rgba(160,235,255,.30)');
    c.fillStyle = g; c.beginPath(); c.arc(s / 2, s / 2, r, 0, 7); c.fill();
    c.strokeStyle = 'rgba(200,245,255,.75)'; c.lineWidth = 3; c.beginPath(); c.arc(s / 2, s / 2, r, 0, 7); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.ellipse(s * .35, s * .32, r * .2, r * .11, -.7, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(s * .66, s * .68, r * .07, 0, 7); c.fill();
    return cv;
  }

  var scaleNow = 2, queue = [];
  function warm() {                                   // precalienta en ratos libres para evitar tirones
    var job = queue.shift(); if (!job) return;
    G.Pieces.sprite(job[0], job[1], job[2]);
    (window.requestIdleCallback || function (f) { setTimeout(f, 60); })(warm);
  }

  G.Pieces = {
    names: ['pawn', 'rook', 'knight', 'bishop', 'queen', 'king'],
    colors: ['silver', 'white', 'black'],
    defs: DEFS, W: W, H: H, PAD: PAD,
    // escala: píxeles de sprite por unidad lógica
    build: function (scale) {
      cache = {}; scaleNow = scale; queue = [];
      cache.glint = renderGlint();
      cache.bubble = renderBubble();
      cache.scale = scale;
      var self = this;
      this.colors.forEach(function (c) { self.names.forEach(function (n) { ['air', 'water'].forEach(function (v) { queue.push([n, c, v]); }); }); });
      (window.requestIdleCallback || function (f) { setTimeout(f, 300); })(warm);
      return cache;
    },
    // sprite bajo demanda (se crea la primera vez que se necesita)
    sprite: function (name, color, variant) {
      var k = name + '|' + color + '|' + variant;
      return cache[k] || (cache[k] = renderSprite(name, color, variant, scaleNow));
    },
    get: function () { return cache; }
  };
})(window.GC = window.GC || {});
