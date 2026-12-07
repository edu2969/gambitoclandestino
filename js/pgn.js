/* ============================================================
   Gambito Clandestino — lector de PGN + reglas mínimas
   Sin dependencias. Convierte un PGN (con comentarios,
   variantes, NAGs y [%cal]/[%csl]) en un árbol de jugadas,
   cada una con su posición resultante.
   Casillas: 0 = a1 … 63 = h8.
   ============================================================ */
(function (G) {
  'use strict';

  var FILES = 'abcdefgh';
  var sqOf = function (n) { return FILES.indexOf(n[0]) + (parseInt(n[1], 10) - 1) * 8; };
  var nameOf = function (s) { return FILES[s & 7] + ((s >> 3) + 1); };
  var fx = function (s) { return s & 7; }, ry = function (s) { return s >> 3; };

  /* ---------- Posición ---------- */
  var nextId = 1;
  function startPos() {
    var b = new Array(64).fill(null), back = 'rnbqkbnr';
    for (var i = 0; i < 8; i++) {
      b[i] = { t: back[i], c: 'w', id: nextId++ };
      b[8 + i] = { t: 'p', c: 'w', id: nextId++ };
      b[48 + i] = { t: 'p', c: 'b', id: nextId++ };
      b[56 + i] = { t: back[i], c: 'b', id: nextId++ };
    }
    return { b: b, turn: 'w', castle: { K: 1, Q: 1, k: 1, q: 1 }, ep: -1 };
  }

  function fenPos(fen) {
    var fields = fen.trim().split(/\s+/), rows = fields[0].split('/'), b = new Array(64).fill(null);
    if (fields.length !== 6 || rows.length !== 8 || !/^[wb]$/.test(fields[1]) ||
        !/^(?:-|K?Q?k?q?)$/.test(fields[2]) || !/^(?:-|[a-h][36])$/.test(fields[3]) ||
        !/^\d+$/.test(fields[4]) || !/^[1-9]\d*$/.test(fields[5]) ||
        !Number.isSafeInteger(Number(fields[5])) || Number(fields[5]) > Math.floor(Number.MAX_SAFE_INTEGER / 2)) {
      throw new Error('Posición FEN inválida.');
    }
    var kings = { w: 0, b: 0 };
    rows.forEach(function (row, rank) {
      var file = 0;
      for (var i = 0; i < row.length; i++) {
        var ch = row[i];
        if (/^[1-8]$/.test(ch)) {
          file += Number(ch);
        } else if (/^[prnbqkPRNBQK]$/.test(ch) && file < 8) {
          var color = ch === ch.toUpperCase() ? 'w' : 'b', type = ch.toLowerCase();
          b[(7 - rank) * 8 + file++] = { t: type, c: color, id: nextId++ };
          if (type === 'k') kings[color]++;
        } else {
          throw new Error('Posición FEN inválida.');
        }
      }
      if (file !== 8) throw new Error('Posición FEN inválida.');
    });
    if (kings.w !== 1 || kings.b !== 1) throw new Error('Posición FEN inválida.');
    var ep = fields[3] === '-' ? -1 : sqOf(fields[3]);
    if (ep !== -1) {
      var pawn = b[ep + (fields[1] === 'w' ? -8 : 8)];
      if (b[ep] || (fields[1] === 'w' ? ry(ep) !== 5 : ry(ep) !== 2) ||
          !pawn || pawn.t !== 'p' || pawn.c === fields[1]) throw new Error('Posición FEN inválida.');
    }
    return {
      b: b, turn: fields[1],
      castle: { K: fields[2].indexOf('K') !== -1, Q: fields[2].indexOf('Q') !== -1,
        k: fields[2].indexOf('k') !== -1, q: fields[2].indexOf('q') !== -1 },
      ep: ep, fullmove: Number(fields[5])
    };
  }

  function pathClear(b, from, to) {
    var df = Math.sign(fx(to) - fx(from)), dr = Math.sign(ry(to) - ry(from));
    var f = fx(from) + df, r = ry(from) + dr;
    while (f !== fx(to) || r !== ry(to)) {
      if (b[r * 8 + f]) return false;
      f += df; r += dr;
    }
    return true;
  }

  // ¿La pieza en `from` ataca/alcanza `to`? (sin peones, sin legalidad)
  function reaches(b, t, from, to) {
    var df = Math.abs(fx(to) - fx(from)), dr = Math.abs(ry(to) - ry(from));
    if (!df && !dr) return false;
    switch (t) {
      case 'n': return (df === 1 && dr === 2) || (df === 2 && dr === 1);
      case 'k': return df <= 1 && dr <= 1;
      case 'b': return df === dr && pathClear(b, from, to);
      case 'r': return (!df || !dr) && pathClear(b, from, to);
      case 'q': return (df === dr || !df || !dr) && pathClear(b, from, to);
    }
    return false;
  }

  function attacked(b, s, by) {
    for (var i = 0; i < 64; i++) {
      var p = b[i];
      if (!p || p.c !== by) continue;
      if (p.t === 'p') {
        var dir = by === 'w' ? 1 : -1;
        if (ry(s) - ry(i) === dir && Math.abs(fx(s) - fx(i)) === 1) return true;
      } else if (reaches(b, p.t, i, s)) return true;
    }
    return false;
  }

  function kingSq(b, c) {
    for (var i = 0; i < 64; i++) if (b[i] && b[i].t === 'k' && b[i].c === c) return i;
    return -1;
  }

  function apply(pos, m) {
    var b = pos.b.slice(), p = b[m.from], c = pos.turn, o = c === 'w' ? 'b' : 'w';
    var castle = { K: pos.castle.K, Q: pos.castle.Q, k: pos.castle.k, q: pos.castle.q };
    var captured = b[m.to];
    if (p.t === 'p' && m.to === pos.ep) { var cs = m.to + (c === 'w' ? -8 : 8); captured = b[cs]; b[cs] = null; }
    b[m.to] = m.promo ? { t: m.promo, c: c, id: p.id } : p;
    b[m.from] = null;
    if (p.t === 'k' && Math.abs(m.to - m.from) === 2) {           // enroque: mover torre
      var rf = m.to > m.from ? m.from + 3 : m.from - 4, rt = m.to > m.from ? m.from + 1 : m.from - 1;
      b[rt] = b[rf]; b[rf] = null;
    }
    if (p.t === 'k') { if (c === 'w') castle.K = castle.Q = 0; else castle.k = castle.q = 0; }
    [[0, 'Q'], [7, 'K'], [56, 'q'], [63, 'k']].forEach(function (x) { if (m.from === x[0] || m.to === x[0]) castle[x[1]] = 0; });
    var ep = (p.t === 'p' && Math.abs(m.to - m.from) === 16) ? (m.from + m.to) / 2 : -1;
    return { b: b, turn: o, castle: castle, ep: ep, captured: captured || null };
  }

  function legal(pos, m) {
    var n = apply(pos, m);
    return !attacked(n.b, kingSq(n.b, pos.turn), n.turn);
  }

  var SAN_RE = /^([NBRQK])?([a-h])?([1-8])?x?([a-h][1-8])(?:=?([NBRQ]))?$/;

  // Traduce una jugada SAN a {from,to,promo}. Lanza error si no es legal.
  function resolveSan(pos, sanRaw) {
    var san = sanRaw.replace(/[+#!?]+$/g, '').replace(/0/g, 'O'), c = pos.turn;
    if (san === 'O-O' || san === 'O-O-O') {
      var k = c === 'w' ? 4 : 60, shortCastle = san === 'O-O';
      var rook = k + (shortCastle ? 3 : -4), step = shortCastle ? 1 : -1;
      var right = c === 'w' ? (shortCastle ? 'K' : 'Q') : (shortCastle ? 'k' : 'q');
      var opponent = c === 'w' ? 'b' : 'w';
      if (!pos.castle[right] || !pos.b[k] || pos.b[k].t !== 'k' || pos.b[k].c !== c ||
          !pos.b[rook] || pos.b[rook].t !== 'r' || pos.b[rook].c !== c ||
          !pathClear(pos.b, k, rook) || attacked(pos.b, k, opponent) ||
          attacked(pos.b, k + step, opponent) || !legal(pos, { from: k, to: k + 2 * step })) {
        throw new Error('Jugada ilegal: ' + sanRaw);
      }
      return { from: k, to: k + 2 * step };
    }
    var m = SAN_RE.exec(san);
    if (!m) throw new Error('Jugada ilegible: ' + sanRaw);
    var t = (m[1] || 'P').toLowerCase(), to = sqOf(m[4]), promo = m[5] ? m[5].toLowerCase() : null;
    var cands = [];
    for (var i = 0; i < 64; i++) {
      var p = pos.b[i];
      if (!p || p.c !== c || p.t !== t) continue;
      if (m[2] && FILES[fx(i)] !== m[2]) continue;
      if (m[3] && String(ry(i) + 1) !== m[3]) continue;
      var ok;
      if (t === 'p') {
        var dir = c === 'w' ? 1 : -1, d = ry(to) - ry(i);
        if (fx(to) === fx(i)) {
          ok = !pos.b[to] && (d === dir || (d === 2 * dir && ry(i) === (c === 'w' ? 1 : 6) && !pos.b[i + 8 * dir]));
        } else {
          ok = d === dir && Math.abs(fx(to) - fx(i)) === 1 && ((pos.b[to] && pos.b[to].c !== c) || to === pos.ep);
        }
      } else {
        ok = reaches(pos.b, t, i, to) && !(pos.b[to] && pos.b[to].c === c);
      }
      if (ok && legal(pos, { from: i, to: to, promo: promo })) cands.push(i);
    }
    if (cands.length !== 1) throw new Error((cands.length ? 'Jugada ambigua: ' : 'Jugada ilegal: ') + sanRaw);
    return { from: cands[0], to: to, promo: promo };
  }

  function canMove(pos, from, to, promo) {
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from > 63 || to < 0 || to > 63 || from === to) return false;
    var piece = pos.b[from], target = pos.b[to];
    if (!piece || piece.c !== pos.turn || (target && (target.c === piece.c || target.t === 'k'))) return false;
    var promotion = piece.t === 'p' && (ry(to) === 0 || ry(to) === 7);
    if (promotion ? !/^[qrbn]$/.test(promo || '') : !!promo) return false;
    var san = piece.t === 'k' && Math.abs(to - from) === 2
      ? (to > from ? 'O-O' : 'O-O-O')
      : (piece.t === 'p' ? '' : piece.t.toUpperCase()) + nameOf(from) + nameOf(to) + (promotion ? '=' + promo.toUpperCase() : '');
    try {
      var move = resolveSan(pos, san);
      return move.from === from && move.to === to;
    } catch (error) {
      if (error instanceof Error && /^Jugada (ilegal|ambigua|ilegible):/.test(error.message)) return false;
      throw error;
    }
  }

  function isCheckmate(pos) {
    var opponent = pos.turn === 'w' ? 'b' : 'w';
    if (!attacked(pos.b, kingSq(pos.b, pos.turn), opponent)) return false;
    for (var from = 0; from < 64; from++) {
      var piece = pos.b[from];
      if (!piece || piece.c !== pos.turn) continue;
      for (var to = 0; to < 64; to++) {
        var promo = piece.t === 'p' && (ry(to) === 0 || ry(to) === 7) ? 'q' : null;
        if (canMove(pos, from, to, promo)) return false;
      }
    }
    return true;
  }

  /* ---------- Lectura del PGN ---------- */
  var pendingArrows = null;
  var NAG_SYM = { '!': 1, '?': 2, '!!': 3, '??': 4, '!?': 5, '?!': 6 };

  // Extrae [%cal Ge2e4,Rd7d5] y [%csl Gd4] de un comentario.
  function readCmds(txt, node) {
    return txt.replace(/\[%(\w+)\s+([^\]]*)\]/g, function (_, cmd, arg) {
      if (cmd === 'cal' || cmd === 'csl') {
        arg.split(',').forEach(function (a) {
          a = a.trim();
          var col = { G: 'verde', R: 'rojo', Y: 'amarillo', B: 'azul' }[a[0]] || 'verde';
          if (cmd === 'cal' && a.length >= 5) node.arrows.push([a.substr(1, 2), a.substr(3, 2), col]);
          if (cmd === 'csl' && a.length >= 3) node.circles.push([a.substr(1, 2), col]);
        });
      }
      return '';
    }).replace(/\s+/g, ' ').trim();
  }

  function parse(pgn) {
    var headers = {};
    pendingArrows = null;
    pgn = pgn.replace(/\r/g, '').replace(/^\s*\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]\s*$/gm, function (_, k, v) { headers[k] = v; return ''; });

    var hasFen = Object.prototype.hasOwnProperty.call(headers, 'FEN');
    var initial = hasFen ? fenPos(headers.FEN) : startPos();
    var moveOffset = hasFen ? (initial.fullmove - 1) * 2 + (initial.turn === 'b' ? 1 : 0) : 0;
    var root = { ply: 0, pos: initial, parent: null, children: [], nags: [], comment: '', pre: '', arrows: [], circles: [] };
    var all = [root];
    var cur = root, stack = [], pendingPre = '', justOpened = false;
    var re = /\{([^}]*)\}|;[^\n]*|(\$\d+)|(\(|\))|(\d+\.+)|(1-0|0-1|1\/2-1\/2|\*)|([NBRQKa-hO0][^\s(){};$]*)/g, tok;

    while ((tok = re.exec(pgn))) {
      if (tok[1] !== undefined) {                                   // comentario
        var holder = { arrows: [], circles: [] };
        var txt = readCmds(tok[1], holder);
        var target = justOpened ? null : cur;
        if (!target) {                                              // comentario antes de la 1ª jugada de una variante
          pendingPre = (pendingPre ? pendingPre + ' ' : '') + txt;
          pendingArrows = (pendingArrows || []).concat(holder.arrows);
        } else {
          target.comment = (target.comment ? target.comment + ' ' : '') + txt;
          target.arrows = target.arrows.concat(holder.arrows);
          target.circles = target.circles.concat(holder.circles);
        }
      } else if (tok[2]) {
        cur.nags.push(parseInt(tok[2].slice(1), 10));
      } else if (tok[3] === '(') {
        if (!cur.parent) throw new Error('Variante PGN inválida.');
        stack.push(cur); cur = cur.parent; justOpened = true;
      } else if (tok[3] === ')') {
        if (!stack.length) throw new Error('Variante PGN inválida.');
        cur = stack.pop(); justOpened = false;
      } else if (tok[5]) {
        headers.Result = headers.Result || tok[5];
      } else if (tok[6]) {
        var raw = tok[6], suf = /([!?]+)$/.exec(raw), san = raw.replace(/[!?]+$/, '');
        var mv = resolveSan(cur.pos, san);
        var color = cur.pos.turn;
        var piece = cur.pos.b[mv.from];
        var node = {
          ply: cur.ply + 1, san: san, from: mv.from, to: mv.to, promo: mv.promo || null, color: color, piece: piece.t,
          pos: apply(cur.pos, mv), parent: cur, children: [], nags: [], comment: '', pre: pendingPre,
          arrows: pendingArrows || [], circles: [], isVarStart: cur.children.length > 0
        };
        if (suf && NAG_SYM[suf[1]]) node.nags.push(NAG_SYM[suf[1]]);
        node.num = Math.ceil((node.ply + moveOffset) / 2);
        node.label = node.num + (color === 'w' ? '.' : '...') + san;
        node.key = normLabel(node.label);
        node.id = all.length;
        cur.children.push(node);
        all.push(node);
        cur = node; pendingPre = ''; pendingArrows = null; justOpened = false;
      }
    }
    if (stack.length) throw new Error('Variante PGN sin cerrar.');
    // Profundidad de variante y si está en la línea principal
    all.forEach(function (n) {
      var d = 0, x = n;
      while (x.parent) { if (x.parent.children[0] !== x) d++; x = x.parent; }
      n.depth = d; n.main = d === 0;
    });
    return { headers: headers, root: root, nodes: all };
  }
  function normLabel(s) {
    return String(s).replace(/\s+/g, '').replace(/[+#!?]/g, '').replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O').replace(/…/g, '...');
  }

  G.PGN = { parse: parse, sq: sqOf, name: nameOf, norm: normLabel, startPos: startPos, canMove: canMove, isCheckmate: isCheckmate };
})(window.GC = window.GC || {});
