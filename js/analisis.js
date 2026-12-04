/* ============================================================
   Gambito Clandestino — módulo de análisis de partidas
   · Tablero SVG con las mismas siluetas de pieza del sitio
   · Jugadas, comentarios, variantes, íconos (!!, !, !?, ?!, ?, ??)
   · Flechas de colores (verde buena, amarilla dudosa, roja mala)
   · Reproductor sincronizado por tiempos: con audio (si existe)
     o con un reloj simulado mientras no haya audio.
   Se abre desde cualquier botón con data-analisis="<id>"
   o con la dirección …/index.html#analisis=<id>
   Datos de cada partida: partidas/<id>.js
   ============================================================ */
(function (G) {
  'use strict';

  var P = G.PGN, NS = 'http://www.w3.org/2000/svg', SQ = 100;
  var ICONS = {
    brillante:   { s: '!!', c: '#19b5a5', t: 'Jugada brillante' },
    buena:       { s: '!',  c: '#5aa83a', t: 'Buena jugada' },
    interesante: { s: '!?', c: '#4f8fd8', t: 'Jugada interesante' },
    dudosa:      { s: '?!', c: '#e8b425', t: 'Jugada dudosa' },
    mala:        { s: '?',  c: '#ee7b22', t: 'Mala jugada' },
    blunder:     { s: '??', c: '#e0352b', t: 'Error grave' }
  };
  var NAG = { 1: 'buena', 2: 'mala', 3: 'brillante', 4: 'blunder', 5: 'interesante', 6: 'dudosa' };
  var ARROW = { verde: '#3fbf6f', rojo: '#e0352b', amarillo: '#f2c230', azul: '#4aa8e8', green: '#3fbf6f', red: '#e0352b', yellow: '#f2c230', blue: '#4aa8e8' };

  var S = { game: null, data: null, cur: null, t: 0, dur: 1, playing: false, flipped: false, audio: null, line: [], idx: -1, last: 0 };
  var el = {}, pieceEls = {};

  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var fmt = function (s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };
  function svg(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  /* ---------- Estructura del modal (se crea una sola vez) ---------- */
  function build() {
    var root = document.createElement('div');
    root.className = 'an'; root.id = 'analisis'; root.hidden = true;
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'anTitle');
    root.innerHTML =
      '<div class="an__veil" data-close></div>' +
      '<div class="an__box" tabindex="-1">' +
        '<button class="an__x" type="button" data-close aria-label="Cerrar análisis">&times;</button>' +
        '<header class="an__head">' +
          '<p class="an__eyebrow" id="anEyebrow"></p>' +
          '<h2 class="an__title" id="anTitle"></h2>' +
          '<p class="an__sub" id="anSub"></p>' +
          '<div class="an__vers" id="anVers" role="tablist" aria-label="Elige el análisis"></div>' +
        '</header>' +
        '<div class="an__grid">' +
          '<div class="an__boardcol">' +
            '<p class="an__player" id="anTop"></p>' +
            '<div class="an__boardwrap"><svg class="an__board" id="anBoard" viewBox="0 0 856 856" role="img" aria-label="Tablero"></svg></div>' +
            '<p class="an__player" id="anBot"></p>' +
          '</div>' +
          '<aside class="an__side">' +
            '<details class="an__sum" open><summary>Resumen</summary><p id="anSum"></p><p class="an__by" id="anBy"></p></details>' +
            '<div class="an__now" id="anNow" aria-live="polite"></div>' +
            '<div class="an__moves" id="anMoves"></div>' +
          '</aside>' +
        '</div>' +
        '<div class="an__deck">' +
          '<div class="an__btns">' +
            '<button type="button" data-act="first" title="Inicio" aria-label="Ir al inicio">' + ico('first') + '</button>' +
            '<button type="button" data-act="prev" title="Jugada anterior (←)" aria-label="Jugada anterior">' + ico('prev') + '</button>' +
            '<button type="button" data-act="back" class="an__ten" title="Volver 10 segundos (J)" aria-label="Volver 10 segundos">' + ico('back') + '<span>10</span></button>' +
            '<button type="button" data-act="play" class="an__play" id="anPlay" title="Reproducir / pausa (espacio)" aria-label="Reproducir">' + ico('play') + '</button>' +
            '<button type="button" data-act="fwd" class="an__ten" title="Avanzar 10 segundos (L)" aria-label="Avanzar 10 segundos">' + ico('fwd') + '<span>10</span></button>' +
            '<button type="button" data-act="next" title="Jugada siguiente (→)" aria-label="Jugada siguiente">' + ico('next') + '</button>' +
            '<button type="button" data-act="last" title="Final" aria-label="Ir al final">' + ico('last') + '</button>' +
            '<button type="button" data-act="flip" title="Girar tablero (F)" aria-label="Girar tablero">' + ico('flip') + '</button>' +
          '</div>' +
          '<div class="an__track">' +
            '<span class="an__time" id="anTime">0:00</span>' +
            '<input type="range" id="anSeek" min="0" max="100" step="0.1" value="0" aria-label="Posición del comentario">' +
            '<span class="an__time" id="anDur">0:00</span>' +
          '</div>' +
          '<p class="an__note" id="anNote"></p>' +
        '</div>' +
      '</div>';
    document.body.appendChild(root);

    el.root = root; el.box = root.querySelector('.an__box');
    ['Eyebrow', 'Title', 'Sub', 'Vers', 'Top', 'Bot', 'Board', 'Sum', 'By', 'Now', 'Moves', 'Play', 'Time', 'Seek', 'Dur', 'Note'].forEach(function (k) { el[k] = document.getElementById('an' + k); });
    buildBoard();

    root.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return close();
      var v = e.target.closest('[data-version]');
      if (v) return switchTo(v.getAttribute('data-version'));
      var b = e.target.closest('[data-act]');
      if (b) return act(b.getAttribute('data-act'));
      var m = e.target.closest('[data-node]');
      if (m) { goTo(S.game.nodes[+m.getAttribute('data-node')], true); }
    });
    el.Seek.addEventListener('input', function () { seek(+el.Seek.value); });
    document.addEventListener('keydown', function (e) {
      if (root.hidden || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target.tagName === 'INPUT' && e.key !== 'Escape' && e.key !== ' ') return;
      var k = e.key, map = { Escape: 'close', ' ': 'play', ArrowLeft: 'prev', ArrowRight: 'next', j: 'back', J: 'back', l: 'fwd', L: 'fwd', f: 'flip', F: 'flip', Home: 'first', End: 'last' };
      if (!map[k]) return;
      e.preventDefault();
      if (map[k] === 'close') close(); else act(map[k]);
    });
  }

  function ico(n) {
    var d = {
      play: '<path d="M8 5v14l11-7z"/>',
      pause: '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>',
      prev: '<path d="M15.5 5 8.5 12l7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
      next: '<path d="m8.5 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
      first: '<path d="M6 5v14M17 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
      last: '<path d="M18 5v14M7 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
      back: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M4 3.5v4.2h4.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
      fwd: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M20 3.5v4.2h-4.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
      flip: '<path d="M7 4v15M7 4 4 7M7 4l3 3M17 20V5M17 20l-3-3M17 20l3-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
    }[n];
    return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">' + d + '</svg>';
  }

  /* ---------- Tablero ---------- */
  // Tablero de madera (assets/tablero-madera.jpg) con marco y piezas Merida (assets/piezas/merida)
  var FRAME = 28, PIECES = 'assets/piezas/merida/';
  function buildBoard() {
    var b = el.Board, defs = svg('defs', {}, b);
    // veta de madera para el marco
    var f = svg('filter', { id: 'anGrain', x: 0, y: 0, width: '100%', height: '100%' }, defs);
    svg('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.006 0.09', numOctaves: 3, seed: 7, result: 'n' }, f);
    svg('feColorMatrix', { in: 'n', type: 'matrix', values: '0 0 0 0 0.24  0 0 0 0 0.05  0 0 0 0 0.04  0 0 0 0.6 0', result: 'g' }, f);
    svg('feComposite', { in: 'g', in2: 'SourceGraphic', operator: 'in', result: 'gm' }, f);
    var mg = svg('feMerge', {}, f);
    svg('feMergeNode', { in: 'SourceGraphic' }, mg); svg('feMergeNode', { in: 'gm' }, mg);

    svg('rect', { x: 0, y: 0, width: 856, height: 856, fill: '#7a2620', filter: 'url(#anGrain)' }, b);
    svg('rect', { x: FRAME - 1.5, y: FRAME - 1.5, width: 803, height: 803, fill: 'none', stroke: '#3d0f0c', 'stroke-width': 3 }, b);
    el.coordLayer = svg('g', { class: 'an__coords' }, b);
    var inner = svg('g', { transform: 'translate(' + FRAME + ' ' + FRAME + ')' }, b);
    svg('image', { href: 'assets/tablero-madera.jpg', x: 0, y: 0, width: 800, height: 800, preserveAspectRatio: 'none' }, inner);
    el.hlLayer = svg('g', {}, inner);
    el.pcLayer = svg('g', {}, inner);
    el.arLayer = svg('g', { class: 'an__arrows' }, inner);
    el.bdLayer = svg('g', {}, inner);
  }

  function xy(s) {
    var f = s & 7, r = s >> 3;
    return S.flipped ? { x: (7 - f) * SQ, y: r * SQ } : { x: f * SQ, y: (7 - r) * SQ };
  }

  function drawCoords() {
    var L = el.coordLayer; L.textContent = '';
    for (var i = 0; i < 8; i++) {
      var file = S.flipped ? 7 - i : i, rank = S.flipped ? i + 1 : 8 - i;
      svg('text', { x: FRAME + i * SQ + 50, y: 849, 'text-anchor': 'middle' }, L).textContent = 'ABCDEFGH'[file];
      svg('text', { x: FRAME / 2, y: FRAME + i * SQ + 57, 'text-anchor': 'middle' }, L).textContent = rank;
    }
  }

  function pieceShape(t, c) {
    return svg('image', { href: PIECES + c + t.toUpperCase() + '.svg', x: 1, y: 1, width: 98, height: 98 });
  }

  function drawPieces(pos, instant) {
    var seen = {};
    for (var s = 0; s < 64; s++) {
      var p = pos.b[s];
      if (!p) continue;
      seen[p.id] = 1;
      var e = pieceEls[p.id];
      if (!e || e._t !== p.t + p.c) {
        if (e) e.remove();
        e = svg('g', { class: 'an__pc' }, el.pcLayer);
        e.appendChild(pieceShape(p.t, p.c));
        e._t = p.t + p.c; pieceEls[p.id] = e;
        instant = instant || !S.cur;
        e.style.transition = 'none';
      }
      var q = xy(s);
      if (instant) e.style.transition = 'none';
      e.style.transform = 'translate(' + q.x + 'px,' + q.y + 'px)';
      e.classList.remove('is-gone');
      if (instant || e.style.transition === 'none') { e.getBoundingClientRect(); e.style.transition = ''; }
    }
    Object.keys(pieceEls).forEach(function (id) { if (!seen[id]) pieceEls[id].classList.add('is-gone'); });
  }

  function drawMarks(n) {
    el.hlLayer.textContent = ''; el.arLayer.textContent = ''; el.bdLayer.textContent = '';
    if (n.ply) {
      [n.from, n.to].forEach(function (s) { var q = xy(s); svg('rect', { x: q.x, y: q.y, width: SQ, height: SQ, class: 'an__hl' }, el.hlLayer); });
    }
    var info = marks(n);
    info.circles.forEach(function (c) {
      var q = xy(P.sq(c[0]));
      svg('circle', { cx: q.x + 50, cy: q.y + 50, r: 44, fill: 'none', stroke: ARROW[c[1]] || ARROW.verde, 'stroke-width': 6, opacity: .85 }, el.hlLayer);
    });
    info.arrows.forEach(function (a) { arrow(P.sq(a[0]), P.sq(a[1]), ARROW[a[2]] || ARROW.verde); });
    if (n.ply && info.icon) {
      var ic = ICONS[info.icon], q = xy(n.to), cx = Math.min(q.x + 88, 784), cy = Math.max(q.y + 12, 16);
      var g = svg('g', { class: 'an__badge' }, el.bdLayer);
      svg('circle', { cx: cx, cy: cy, r: 17, fill: ic.c, stroke: '#fff', 'stroke-width': 2.5 }, g);
      svg('text', { x: cx, y: cy + 6.5, 'text-anchor': 'middle' }, g).textContent = ic.s;
    }
  }

  function arrow(from, to, col) {
    var a = xy(from), b = xy(to), x1 = a.x + 50, y1 = a.y + 50, x2 = b.x + 50, y2 = b.y + 50;
    var pts = [[x1, y1]];
    var dx = Math.abs(x2 - x1), dy = Math.abs(y2 - y1);
    if ((dx === 100 && dy === 200) || (dx === 200 && dy === 100)) pts.push(dx > dy ? [x2, y1] : [x1, y2]);   // salto de caballo en L
    pts.push([x2, y2]);
    var p = pts[pts.length - 2], ang = Math.atan2(y2 - p[1], x2 - p[0]), H = 34, W = 20;
    var ex = x2 - Math.cos(ang) * H * .9, ey = y2 - Math.sin(ang) * H * .9;
    var d = 'M' + pts.slice(0, -1).map(function (q) { return q[0] + ' ' + q[1]; }).join(' L') + ' L' + ex + ' ' + ey;
    var g = svg('g', { opacity: .82 }, el.arLayer);
    svg('path', { d: d, fill: 'none', stroke: col, 'stroke-width': 15, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
    var bx = x2 - Math.cos(ang) * H, by = y2 - Math.sin(ang) * H, nx = -Math.sin(ang) * W, ny = Math.cos(ang) * W;
    svg('path', { d: 'M' + (x2 - Math.cos(ang) * 4) + ' ' + (y2 - Math.sin(ang) * 4) + ' L' + (bx + nx) + ' ' + (by + ny) + ' L' + (bx - nx) + ' ' + (by - ny) + 'Z', fill: col, 'stroke-linejoin': 'round' }, g);
  }

  /* ---------- Marcas: PGN ($1…$6, [%cal]) + data.marcas ---------- */
  function marks(n) {
    var m = S.marcas[n.key] || {}, icon = m.icono || null;
    if (!icon) for (var i = 0; i < n.nags.length; i++) if (NAG[n.nags[i]]) { icon = NAG[n.nags[i]]; break; }
    return { icon: icon && ICONS[icon] ? icon : null, arrows: (n.arrows || []).concat(m.flechas || []), circles: (n.circles || []).concat(m.casillas || []) };
  }

  /* ---------- Lista de jugadas ---------- */
  function renderMoves() {
    function line(n, needNum) {
      var h = '';
      while (n) {
        if (n.pre) { h += '<span class="an__cmt">' + esc(n.pre) + '</span> '; needNum = true; }
        var ic = marks(n).icon;
        var num = n.color === 'w' ? n.num + '.' : (needNum ? n.num + '…' : '');
        h += '<button type="button" class="an__mv' + (n.main ? ' an__mv--main' : '') + '" data-node="' + n.id + '">' +
             (num ? '<span class="an__num">' + num + '</span>' : '') + esc(figurine(n.san)) +
             (ic ? '<b class="an__nag" style="color:' + ICONS[ic].c + '">' + ICONS[ic].s + '</b>' : '') + '</button> ';
        needNum = false;
        if (n.comment) { h += '<span class="an__cmt">' + esc(n.comment) + '</span> '; needNum = true; }
        var p = n.parent;
        if (p.children[0] === n && p.children.length > 1) {
          p.children.slice(1).forEach(function (v) {
            h += n.main ? '<span class="an__var an__var--block">' + line(v, true) + '</span>'
                        : '<span class="an__var">(' + line(v, true).trim() + ')</span> ';
          });
          needNum = true;
        }
        n = n.children[0];
      }
      return h;
    }
    var r = S.game.root;
    el.Moves.innerHTML = (r.comment ? '<span class="an__cmt">' + esc(r.comment) + '</span> ' : '') +
      (r.children[0] ? line(r.children[0], true) : '') +
      '<span class="an__res">' + esc(S.game.headers.Result || '') + '</span>';
  }

  // Letras inglesas → españolas (C, A, T, D, R) para el público local
  function figurine(san) { return san.replace(/^[NBRQK]/, function (c) { return { N: 'C', B: 'A', R: 'T', Q: 'D', K: 'R' }[c]; }).replace(/=([NBRQ])/, function (_, c) { return '=' + { N: 'C', B: 'A', R: 'T', Q: 'D' }[c]; }); }
  function labelEs(n) { return n.num + (n.color === 'w' ? '. ' : '… ') + figurine(n.san); }

  /* ---------- Mostrar una jugada ---------- */
  function show(n, instant) {
    var prev = S.cur;
    S.cur = n;
    drawPieces(n.pos, instant || !prev || Math.abs((prev.ply || 0) - n.ply) > 2 && prev.parent !== n && n.parent !== prev);
    drawMarks(n);

    var info = marks(n), h = '';
    if (!n.ply) {
      h = '<p class="an__nowmv">Posición inicial</p>' + (n.comment ? '<p>' + esc(n.comment) + '</p>' : '<p class="an__muted">Dale play para escuchar el análisis, o haz clic en cualquier jugada.</p>');
    } else {
      var badge = info.icon ? '<span class="an__chip" style="--c:' + ICONS[info.icon].c + '"><b>' + ICONS[info.icon].s + '</b>' + ICONS[info.icon].t + '</span>' : '';
      var main = n.parent.children[0];
      var tag = !n.main ? '<span class="an__vtag">Variante' + (n.isVarStart ? ' · en lugar de ' + esc(labelEs(main)) : '') + '</span>' : '';
      h = tag + '<p class="an__nowmv">' + esc(labelEs(n)) + ' ' + badge + '</p>';
      if (n.pre) h += '<p class="an__pre">' + esc(n.pre) + '</p>';
      if (n.comment) h += '<p>' + esc(n.comment) + '</p>';
      var alts = n.parent.children[0] === n ? n.parent.children.slice(1) : [];
      if (alts.length) h += '<p class="an__alts">' + (n.main ? 'Alternativa' : 'Otra opción') + (alts.length > 1 ? 's' : '') + ': ' +
        alts.map(function (v) { return '<button type="button" class="an__mv" data-node="' + v.id + '">' + esc(labelEs(v)) + '</button>'; }).join(' ') + '</p>';
      if (!n.pre && !n.comment && !alts.length) h += '<p class="an__muted">Sin comentario en esta jugada.</p>';
    }
    el.Now.innerHTML = h;

    var a = el.Moves.querySelector('.is-cur'); if (a) a.classList.remove('is-cur');
    var b = el.Moves.querySelector('.an__mv[data-node="' + n.id + '"]');
    if (b) {
      b.classList.add('is-cur');
      var top = b.offsetTop, M = el.Moves;          // desplaza solo la lista, nunca la página
      if (top < M.scrollTop + 20 || top > M.scrollTop + M.clientHeight - 50) M.scrollTo({ top: top - M.clientHeight / 3, behavior: 'smooth' });
    }
  }

  /* ---------- Línea de tiempo ---------- */
  function buildTimeline() {
    var byKey = {};
    S.game.nodes.forEach(function (n) { if (n.key) (byKey[n.key] = byKey[n.key] || []).push(n); });
    var prev = null, out = [];
    (S.data.tiempos || []).forEach(function (e) {
      var t = +e[0], lab = String(e[1]), n;
      if (/^inicio$/i.test(lab)) n = S.game.root;
      else {
        var c = byKey[P.norm(lab)] || [];
        n = c.filter(function (x) { return x.parent === prev; })[0] || c.filter(function (x) { return x.main; })[0] || c[0];
      }
      if (!n) { if (window.console) console.warn('[análisis] jugada no encontrada en tiempos:', lab); return; }
      out.push({ t: t, n: n }); prev = n;
    });
    if (!out.length) {                                              // sin tiempos: 4 s por jugada de la línea principal
      var x = S.game.root, t = 0;
      while (x) { out.push({ t: t, n: x }); t += 4; x = x.children[0]; }
    }
    out.sort(function (a, b) { return a.t - b.t; });
    S.line = out;
    S.dur = out[out.length - 1].t + 8;
  }

  function idxAt(t) {
    var i = -1;
    for (var k = 0; k < S.line.length; k++) { if (S.line[k].t <= t + 1e-6) i = k; else break; }
    return Math.max(0, i);
  }

  function sync(force) {
    var i = idxAt(S.t);
    if (force || i !== S.idx) { S.idx = i; if (S.line[i].n !== S.cur) show(S.line[i].n); }
    el.Time.textContent = fmt(S.t);
    el.Dur.textContent = fmt(S.dur);
    el.Seek.max = S.dur;
    el.Seek.value = S.t;
    el.Seek.style.setProperty('--p', (S.t / S.dur * 100).toFixed(2) + '%');
  }

  function seek(t) {
    S.t = clamp(t, 0, S.dur);
    if (S.audio) try { S.audio.currentTime = S.t; } catch (e) {}
    sync(true);
  }

  function tick(now) {
    if (!S.playing) return;
    if (S.audio) S.t = S.audio.currentTime;
    else S.t += Math.min(.25, (now - S.last) / 1000);
    S.last = now;
    if (S.t >= S.dur) { S.t = S.dur; setPlaying(false); }
    sync();
    if (S.playing) requestAnimationFrame(tick);
  }

  function setPlaying(on) {
    if (on && S.t >= S.dur - .05) seek(0);
    S.playing = on;
    el.Play.innerHTML = ico(on ? 'pause' : 'play');
    el.Play.setAttribute('aria-label', on ? 'Pausa' : 'Reproducir');
    el.root.classList.toggle('is-playing', on);
    if (S.audio) { if (on) { var pr = S.audio.play(); if (pr && pr.catch) pr.catch(function () { setPlaying(false); }); } else S.audio.pause(); }
    if (on) { S.last = performance.now(); requestAnimationFrame(tick); }
  }

  /* ---------- Navegación ---------- */
  function timeOf(n) {
    for (var k = 0; k < S.line.length; k++) if (S.line[k].n === n) return S.line[k].t;
    return null;
  }
  function goTo(n, fromClick) {
    if (!n) return;
    var t = timeOf(n);
    if (t !== null) { S.t = t; if (S.audio) try { S.audio.currentTime = t; } catch (e) {} S.idx = idxAt(t); sync(); }
    else if (fromClick) setPlaying(false);
    show(n);
  }
  function act(a) {
    var n = S.cur, i;
    switch (a) {
      case 'play': setPlaying(!S.playing); break;
      case 'back': seek(S.t - 10); break;
      case 'fwd': seek(S.t + 10); break;
      case 'first': seek(0); break;
      case 'last': setPlaying(false); seek(S.line[S.line.length - 1].t); break;
      case 'next':
        i = S.line[S.idx] && S.line[S.idx].n === n ? S.idx : -1;
        if (i >= 0 && i < S.line.length - 1) seek(S.line[i + 1].t);
        else if (n.children[0]) goTo(n.children[0], true);
        break;
      case 'prev':
        i = S.line[S.idx] && S.line[S.idx].n === n ? S.idx : -1;
        if (i > 0) seek(S.line[i - 1].t);
        else if (n.parent) goTo(n.parent, true);
        break;
      case 'flip':
        S.flipped = !S.flipped; drawCoords(); players(); drawPieces(S.cur.pos, true); drawMarks(S.cur); break;
    }
  }

  function players() {
    var h = S.game.headers, w = '<i class="an__dot an__dot--w"></i>' + esc(S.data.blancas || h.White || 'Blancas'), b = '<i class="an__dot an__dot--b"></i>' + esc(S.data.negras || h.Black || 'Negras');
    el.Top.innerHTML = S.flipped ? w : b;
    el.Bot.innerHTML = S.flipped ? b : w;
  }

  /* ---------- Abrir / cerrar ---------- */
  var lastFocus = null;
  function open(id, keep) {
    var data = (G.Partidas || {})[id];
    if (!data) { if (window.console) console.warn('[análisis] no existe la partida', id); return; }
    if (!el.root) build();
    if (!keep) lastFocus = document.activeElement;
    S.data = data;
    try { S.game = P.parse(data.pgn); }
    catch (err) { alert('No se pudo leer el PGN: ' + err.message); return; }
    S.cur = null; S.t = 0; S.idx = -1; S.flipped = false;
    S.marcas = {};
    Object.keys(data.marcas || {}).forEach(function (k) { S.marcas[P.norm(k)] = data.marcas[k]; });
    el.pcLayer.textContent = ''; pieceEls = {};

    var h = S.game.headers;
    var date = (h.Date || '').replace(/^(\d{4})\.(\d{2})\.(\d{2})$/, function (_, y, m, d) {
      return +d + ' ' + ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][+m - 1] + ' ' + y;
    });
    el.Eyebrow.textContent = ['Análisis', date, h.Site].filter(Boolean).join(' · ');
    el.Title.textContent = data.titulo || ((data.blancas || h.White || '?') + ' vs. ' + (data.negras || h.Black || '?'));
    el.Sub.textContent = [data.subtitulo, h.ECO, h.Result].filter(Boolean).join(' · ');
    var vers = versionsOf(id);
    el.Vers.innerHTML = vers.length > 1 ? vers.map(function (v) {
      var on = v.id === id;
      return '<button type="button" role="tab" aria-selected="' + on + '" class="an__ver' + (on ? ' is-on' : '') + '" data-version="' + v.id + '">' +
             esc(v.data.version || v.id) + (v.data.versionNota ? '<small>' + esc(v.data.versionNota) + '</small>' : '') + '</button>';
    }).join('') : '';
    S.id = id;
    el.Sum.textContent = data.resumen || '';
    el.By.textContent = data.comentarista ? 'Comenta: ' + data.comentarista : (h.Annotator ? 'Comenta: ' + h.Annotator : '');
    el.root.querySelector('.an__sum').open = window.innerWidth > 860;
    players(); drawCoords(); renderMoves(); buildTimeline();

    if (S.audio) { S.audio.pause(); S.audio = null; }
    if (data.audio) {
      S.audio = new Audio(data.audio);
      S.audio.preload = 'metadata';
      S.audio.addEventListener('loadedmetadata', function () { if (isFinite(S.audio.duration)) { S.dur = S.audio.duration; sync(); } });
      S.audio.addEventListener('ended', function () { setPlaying(false); });
      S.audio.addEventListener('error', function () { el.Note.textContent = 'No se pudo cargar el audio (' + data.audio + '). Reproducción simulada.'; S.audio = null; });
      el.Note.textContent = '';
    } else {
      el.Note.textContent = 'Audio del comentario: próximamente. Por ahora el play recorre la partida con los tiempos marcados.';
    }

    el.root.hidden = false;
    document.documentElement.classList.add('an-open');
    requestAnimationFrame(function () { el.root.classList.add('is-open'); });
    show(S.game.root, true); sync(true);
    if (!keep) el.box.focus({ preventScroll: true });
    if (history.replaceState) history.replaceState(null, '', '#analisis=' + id);
  }

  // Versiones del mismo análisis (mismo «grupo»)
  function versionsOf(id) {
    var all = G.Partidas || {}, g = all[id] && all[id].grupo;
    if (!g) return [{ id: id, data: all[id] }];
    return Object.keys(all).filter(function (k) { return all[k].grupo === g; })
      .map(function (k) { return { id: k, data: all[k] }; })
      .sort(function (a, b) { return (a.data.orden || 9) - (b.data.orden || 9); });
  }
  // Cambia de versión manteniendo la jugada de la línea principal en que vas
  function switchTo(id) {
    if (id === S.id) return;
    var ply = 0, x = S.cur;
    while (x && !x.main) x = x.parent;
    if (x) ply = x.ply;
    var was = S.playing;
    setPlaying(false);
    open(id, true);
    var n = S.game.root;
    while (n.children[0] && n.ply < ply) n = n.children[0];
    goTo(n);
    if (was) setPlaying(true);
  }

  function close() {
    if (!el.root || el.root.hidden) return;
    setPlaying(false);
    el.root.classList.remove('is-open');
    el.root.hidden = true;
    document.documentElement.classList.remove('an-open');
    if (history.replaceState) history.replaceState(null, '', location.pathname + location.search);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-analisis]');
    if (b) { e.preventDefault(); open(b.getAttribute('data-analisis')); }
  });
  function fromHash() { var m = /^#analisis=([\w-]+)/.exec(location.hash); if (m) open(m[1]); }
  function fromHashWhenReady() {
    if (!G.HomeDataPromise) return fromHash();
    G.HomeDataPromise.then(fromHash).catch(function (error) {
      if (window.console) console.error('[análisis] No se pudo cargar la partida enlazada:', error);
    });
  }
  window.addEventListener('hashchange', fromHashWhenReady);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fromHashWhenReady); else fromHashWhenReady();

  G.Analisis = { open: open, close: close };
})(window.GC = window.GC || {});
