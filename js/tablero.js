(function (G) {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg', SQ = 100, FRAME = 28, nextBoard = 0;
  var PIECES = 'assets/piezas/merida/';

  function svg(tag, attrs, parent) {
    var element = document.createElementNS(NS, tag);
    for (var key in attrs) element.setAttribute(key, attrs[key]);
    if (parent) parent.appendChild(element);
    return element;
  }

  function xy(square, flipped) {
    var file = square & 7, rank = square >> 3;
    return flipped ? { x: (7 - file) * SQ, y: rank * SQ } : { x: file * SQ, y: (7 - rank) * SQ };
  }

  function create(board) {
    var pieceEls = {}, grain = 'boardGrain' + (++nextBoard);
    var defs = svg('defs', {}, board);
    var filter = svg('filter', { id: grain, x: 0, y: 0, width: '100%', height: '100%' }, defs);
    svg('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.006 0.09', numOctaves: 3, seed: 7, result: 'n' }, filter);
    svg('feColorMatrix', { in: 'n', type: 'matrix', values: '0 0 0 0 0.24  0 0 0 0 0.05  0 0 0 0 0.04  0 0 0 0.6 0', result: 'g' }, filter);
    svg('feComposite', { in: 'g', in2: 'SourceGraphic', operator: 'in', result: 'gm' }, filter);
    var merge = svg('feMerge', {}, filter);
    svg('feMergeNode', { in: 'SourceGraphic' }, merge);
    svg('feMergeNode', { in: 'gm' }, merge);
    svg('rect', { x: 0, y: 0, width: 856, height: 856, fill: '#7a2620', filter: 'url(#' + grain + ')' }, board);
    svg('rect', { x: FRAME - 1.5, y: FRAME - 1.5, width: 803, height: 803, fill: 'none', stroke: '#3d0f0c', 'stroke-width': 3 }, board);
    var coords = svg('g', { class: 'an__coords' }, board);
    var inner = svg('g', { transform: 'translate(' + FRAME + ' ' + FRAME + ')' }, board);
    svg('image', { href: 'assets/tablero-madera.jpg', x: 0, y: 0, width: 800, height: 800, preserveAspectRatio: 'none' }, inner);
    var layers = {
      highlights: svg('g', {}, inner),
      pieces: svg('g', {}, inner),
      arrows: svg('g', { class: 'an__arrows' }, inner),
      badges: svg('g', {}, inner)
    };

    function drawCoords(flipped) {
      coords.textContent = '';
      for (var i = 0; i < 8; i++) {
        var file = flipped ? 7 - i : i, rank = flipped ? i + 1 : 8 - i;
        svg('text', { x: FRAME + i * SQ + 50, y: 849, 'text-anchor': 'middle' }, coords).textContent = 'ABCDEFGH'[file];
        svg('text', { x: FRAME / 2, y: FRAME + i * SQ + 57, 'text-anchor': 'middle' }, coords).textContent = rank;
      }
    }

    function drawPieces(pos, flipped, instant) {
      var seen = {};
      for (var square = 0; square < 64; square++) {
        var piece = pos.b[square];
        if (!piece) continue;
        seen[piece.id] = true;
        var element = pieceEls[piece.id];
        if (!element || element._t !== piece.t + piece.c) {
          if (element) element.remove();
          element = svg('g', { class: 'an__pc' }, layers.pieces);
          svg('image', { href: PIECES + piece.c + piece.t.toUpperCase() + '.svg', x: 1, y: 1, width: 98, height: 98 }, element);
          element._t = piece.t + piece.c;
          pieceEls[piece.id] = element;
          element.style.transition = 'none';
        }
        var point = xy(square, flipped);
        if (instant) element.style.transition = 'none';
        element.style.transform = 'translate(' + point.x + 'px,' + point.y + 'px)';
        element.classList.remove('is-gone');
        if (instant || element.style.transition === 'none') {
          element.getBoundingClientRect();
          element.style.transition = '';
        }
      }
      Object.keys(pieceEls).forEach(function (id) {
        if (!seen[id]) pieceEls[id].classList.add('is-gone');
      });
    }

    function dragPiece(pos, square, flipped, dx, dy) {
      var piece = pos.b[square], element = piece && pieceEls[piece.id];
      if (!element) return;
      var point = xy(square, flipped);
      layers.pieces.appendChild(element);
      element.style.transition = 'none';
      element.style.transform = 'translate(' + (point.x + dx) + 'px,' + (point.y + dy) + 'px)';
    }

    function pieceImage(pos, square) {
      var piece = pos.b[square], element = piece && pieceEls[piece.id];
      if (!element) throw new Error('No se encontró la pieza en el tablero.');
      return element.firstElementChild;
    }

    function placePiece(pos, from, to, flipped) {
      var start = xy(from, flipped), end = xy(to, flipped);
      dragPiece(pos, from, flipped, end.x - start.x, end.y - start.y);
    }

    function releasePiece(pos, square) {
      var piece = pos.b[square], element = piece && pieceEls[piece.id];
      if (!element) throw new Error('No se encontró la pieza en el tablero.');
      element.getBoundingClientRect();
      element.style.transition = '';
    }

    function clearPieces() {
      layers.pieces.textContent = '';
      pieceEls = {};
    }

    return { layers: layers, drawCoords: drawCoords, drawPieces: drawPieces, dragPiece: dragPiece,
      placePiece: placePiece, releasePiece: releasePiece, pieceImage: pieceImage, clearPieces: clearPieces };
  }

  G.Tablero = { create: create, xy: xy };
})(window.GC = window.GC || {});
