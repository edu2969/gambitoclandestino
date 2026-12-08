(function (G) {
  'use strict';
  var P = G.PGN, rules = G.ProblemaReglas;
  var dialog = document.getElementById('puzzleDialog'), board = document.getElementById('puzzleBoard');
  var playArea = document.getElementById('puzzlePlay');
  var boardSvg = document.getElementById('puzzleBoardSvg'), squares = document.getElementById('puzzleSquares');
  var boardView = G.Tablero.create(boardSvg), drag = null, suppressClick = false;
  var title = document.getElementById('puzzleTitle'), intro = document.getElementById('puzzleIntro');
  var status = document.getElementById('puzzleStatus'), hint = document.getElementById('puzzleHint');
  var hintDialog = document.getElementById('puzzleHintDialog'), hintText = document.getElementById('puzzleHintText');
  var resetButton = document.getElementById('puzzleReset');
  var promotion = document.getElementById('puzzlePromotion'), promotionCancel = document.getElementById('puzzlePromotionCancel');
  var mute = document.getElementById('puzzleMute'), soundStatus = document.getElementById('puzzleSoundStatus');
  var reward = document.getElementById('puzzleReward'), rewardLabel = document.getElementById('puzzleRewardLabel');
  var problem = null, game = null, current = null, selected = null, errors = 0, solved = false, loadSerial = 0;
  var busy = false, effectTimer = null, feedbackTimer = null, pendingReply = null, pendingPromotion = null;
  var wrongImage = null, wrongBadge = null, goodBadge = null, kingImage = null;
  var names = { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' };
  var medals = ['', 'lata', 'cobre', 'bronce', 'plata', 'oro'];
  var qualities = {
    buena: { symbol: '!', color: '#5aa83a', text: 'Jugada buena' },
    brillante: { symbol: '!!', color: '#19b5a5', text: 'Jugada brillante' },
    mejor: { symbol: '★', color: '#c99519', text: 'La mejor jugada' }
  };
  var sound = G.ProblemaSonido.create(function (message) { soundStatus.textContent = message; });
  var soundDirty = false, soundPreference = G.Cookies.readSound();
  if (soundPreference !== null && soundPreference !== 'on' && soundPreference !== 'muted') {
    console.error('[problema] Preferencia de sonido inválida.');
    soundStatus.textContent = 'No se pudo leer la preferencia de sonido guardada.';
  }
  var muted = soundPreference === 'muted';
  function updateMute() {
    var label = muted ? 'Activar sonido' : 'Silenciar sonido';
    mute.setAttribute('aria-pressed', muted ? 'true' : 'false');
    mute.setAttribute('aria-label', label);
    mute.title = label;
    sound.setMuted(muted);
  }
  updateMute();

  function closeHint() {
    if (hintDialog.open) hintDialog.close();
    hint.setAttribute('aria-expanded', 'false');
  }

  function clearEffects() {
    if (effectTimer !== null) clearTimeout(effectTimer);
    if (feedbackTimer !== null) clearTimeout(feedbackTimer);
    effectTimer = null;
    feedbackTimer = null;
    pendingReply = null;
    pendingPromotion = null;
    promotion.hidden = true;
    busy = false;
    sound.stop();
    board.classList.remove('puzzle-board--shake-good', 'puzzle-board--shake-brilliant');
    if (wrongImage) wrongImage.classList.remove('puzzle-piece--wrong');
    if (wrongBadge) wrongBadge.remove();
    if (goodBadge) goodBadge.remove();
    if (kingImage) kingImage.classList.remove('puzzle-king--mate', 'puzzle-king--still');
    wrongImage = wrongBadge = goodBadge = kingImage = null;
    reward.hidden = true;
  }
  function showReward(instant) {
    var stars = rules.stars(errors);
    if (!stars) return;
    var medal = medals[stars];
    reward.setAttribute('data-medal', medal);
    rewardLabel.textContent = 'Copa de ' + medal + ' · ' + stars + (stars === 1 ? ' estrella' : ' estrellas');
    reward.classList.toggle('is-instant', instant);
    reward.hidden = false;
  }
  function fallKing(instant) {
    var square = current.pos.b.findIndex(function (piece) { return piece && piece.t === 'k' && piece.c === current.pos.turn; });
    kingImage = boardView.pieceImage(current.pos, square);
    kingImage.classList.toggle('puzzle-king--still', instant);
    kingImage.classList.add('puzzle-king--mate');
  }
  function celebrate() {
    var mate = P.isCheckmate(current.pos);
    if (mate) fallKing(false);
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    effectTimer = setTimeout(function () {
      effectTimer = null;
      showReward(false);
      sound.play('victory');
    }, 1000 + (mate && !reduced ? 900 : 0));
  }
  function makeBadge(to, symbol, color, className, outline) {
    var point = G.Tablero.xy(to, game.root.pos.turn === 'b');
    var ns = 'http://www.w3.org/2000/svg';
    var badge = document.createElementNS(ns, 'g');
    badge.setAttribute('class', outline ? 'puzzle-good-mark' : className);
    var text = document.createElementNS(ns, 'text');
    var x = outline ? point.x + 50 : Math.min(point.x + 82, 776);
    var y = outline ? point.y + 50 : Math.max(point.y + 18, 24);
    if (!outline) {
      var circle = document.createElementNS(ns, 'circle');
      circle.setAttribute('cx', x); circle.setAttribute('cy', y); circle.setAttribute('r', 25);
      circle.setAttribute('fill', color); circle.setAttribute('stroke', '#fff'); circle.setAttribute('stroke-width', 3);
      badge.appendChild(circle);
    } else {
      text.setAttribute('class', 'puzzle-good-mark__text');
      text.setAttribute('dominant-baseline', 'central');
    }
    text.setAttribute('x', x); text.setAttribute('y', outline ? y : y + 10); text.setAttribute('text-anchor', 'middle');
    text.textContent = symbol;
    badge.appendChild(text);
    boardView.layers.badges.appendChild(badge);
    return badge;
  }
  function shakeBoard(brilliant) {
    board.classList.remove('puzzle-board--shake-good', 'puzzle-board--shake-brilliant');
    board.getBoundingClientRect();
    board.classList.add(brilliant ? 'puzzle-board--shake-brilliant' : 'puzzle-board--shake-good');
  }
  function returnPiece(from, to) {
    draw(to);
    var flipped = game.root.pos.turn === 'b';
    boardView.placePiece(current.pos, from, to, flipped);
    boardView.releasePiece(current.pos, from);
    draw(from);
  }
  function showIllegalMove(from, to) {
    busy = true;
    returnPiece(from, to);
    effectTimer = setTimeout(function () { effectTimer = null; busy = false; }, 320);
  }
  function showWrongMove(from, to, capture) {
    busy = true;
    draw(to);
    boardView.placePiece(current.pos, from, to, game.root.pos.turn === 'b');
    wrongImage = boardView.pieceImage(current.pos, from);
    function showIncorrectMark() {
      wrongBadge = makeBadge(to, '✕', '#cf2027', 'puzzle-error-badge');
      wrongImage.classList.add('puzzle-piece--wrong');
      effectTimer = setTimeout(function () {
        wrongImage.classList.remove('puzzle-piece--wrong');
        wrongImage = null;
        wrongBadge.remove();
        wrongBadge = null;
        boardView.releasePiece(current.pos, from);
        draw(from);
        effectTimer = setTimeout(function () { effectTimer = null; busy = false; }, 320);
      }, 750);
    }
    if (capture) sound.play('capture', showIncorrectMark);
    else {
      sound.play('error');
      showIncorrectMark();
    }
  }
  function finishReply(animate) {
    var pending = pendingReply, reply = pending.node;
    pendingReply = null;
    busy = false;
    current = reply;
    solved = !current.children.length;
    if (solved) {
      showResult();
      save();
    } else {
      status.textContent = 'Correcto. Respuesta: ' + reply.label + '. Continúa.';
    }
    if (animate) draw(pending.focus); else draw();
    if (solved && animate) celebrate();
  }

  function showResult() {
    var stars = rules.stars(errors);
    status.textContent = '¡Resuelto! ' + stars + ' de 5 estrellas · ' + errors + (errors === 1 ? ' error.' : ' errores.');
  }
  function save() {
    if (!solved || !G.Cookies.accepted()) return;
    var result = JSON.stringify({ id: String(problem.problema_id), revision: problem.revision, errors: errors });
    if (!G.Cookies.saveResult(result)) status.textContent += ' No se pudo guardar el resultado en este navegador.';
  }
  function readResult() {
    var raw = G.Cookies.readResult();
    if (!raw) return;
    try {
      var result = JSON.parse(raw);
      if (result.id === String(problem.problema_id) && result.revision === problem.revision &&
          Number.isSafeInteger(result.errors) && result.errors >= 0) {
        errors = result.errors;
        solved = true;
        showResult();
        showReward(true);
      }
    } catch (error) {
      console.error('[problema] Resultado guardado inválido:', error);
      status.textContent = 'No se pudo leer el resultado guardado.';
    }
  }
  function draw(focusSquare) {
    squares.textContent = '';
    var flipped = game.root.pos.turn === 'b';
    boardView.drawCoords(flipped);
    boardView.drawPieces(current.pos, flipped, false);
    for (var row = 0; row < 8; row++) {
      for (var col = 0; col < 8; col++) {
        var file = flipped ? 7 - col : col, rank = flipped ? row : 7 - row;
        var square = rank * 8 + file, piece = current.pos.b[square];
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'puzzle-square';
        button.setAttribute('data-square', square);
        button.setAttribute('aria-pressed', square === selected ? 'true' : 'false');
        button.setAttribute('aria-label', P.name(square) + (piece ? ', ' + names[piece.t] + (piece.c === 'w' ? ' blanco' : ' negro') : ', vacía'));
        squares.appendChild(button);
      }
    }
    if (focusSquare !== undefined) {
      squares.querySelector('[data-square="' + focusSquare + '"]').focus({ preventScroll: true });
    }
  }
  function reset() {
    clearEffects();
    drag = null;
    current = game.root;
    selected = null;
    errors = 0;
    solved = false;
    closeHint();
    status.textContent = 'Arrastra una pieza o elige una pieza y luego su destino.';
    draw();
  }
  function move(square) {
    if (!game || solved || busy) return;
    var piece = current.pos.b[square];
    if (selected === null || (piece && piece.c === current.pos.turn)) {
      if (!piece || piece.c !== current.pos.turn) {
        status.textContent = 'Elige una pieza del bando que juega.';
        return;
      }
      selected = square;
      status.textContent = names[piece.t] + ' en ' + P.name(square) + '. Elige su destino.';
      draw(square);
      return;
    }
    var from = selected;
    selected = null;
    attemptMove(from, square);
  }
  function showPromotion(from, square) {
    pendingPromotion = { from: from, to: square };
    busy = true;
    draw(square);
    boardView.placePiece(current.pos, from, square, game.root.pos.turn === 'b');
    promotion.querySelectorAll('[data-promotion]').forEach(function (button) {
      var type = button.getAttribute('data-promotion');
      button.querySelector('img').src = 'assets/piezas/merida/' + current.pos.turn + type.toUpperCase() + '.svg';
    });
    promotion.hidden = false;
    status.textContent = 'Elige la pieza para coronar.';
    promotion.querySelector('[data-promotion="q"]').focus({ preventScroll: true });
  }
  function cancelPromotion() {
    if (!pendingPromotion) return;
    var from = pendingPromotion.from;
    pendingPromotion = null;
    promotion.hidden = true;
    busy = false;
    boardView.releasePiece(current.pos, from);
    draw(from);
    status.textContent = 'Promoción cancelada.';
  }
  function attemptMove(from, square, promote) {
    var moving = current.pos.b[from];
    var isPromotion = moving.t === 'p' && (square < 8 || square >= 56);
    if (isPromotion && !promote) {
      if (P.canMove(current.pos, from, square, 'q')) {
        showPromotion(from, square);
        return;
      }
      promote = 'q';
    }
    if (!isPromotion) promote = null;
    if (!P.canMove(current.pos, from, square, promote)) {
      status.textContent = 'Esa jugada no es legal. No cuenta como error.';
      showIllegalMove(from, square);
      return;
    }
    var capture = !!current.pos.b[square] || (moving.t === 'p' && square === current.pos.ep);
    var answer = current.children.find(function (node) {
      return node.from === from && node.to === square && node.promo === promote && rules.correct(node);
    });
    if (!answer) {
      errors++;
      status.textContent = 'Esa no es la solución. Errores: ' + errors + '. Inténtalo otra vez.';
      showWrongMove(from, square, capture);
      return;
    }
    current = answer;
    var qualityName = rules.quality(answer), quality = qualities[qualityName];
    var brilliant = answer.nags.indexOf(3) !== -1;
    if (capture) sound.play('capture');
    else sound.play(brilliant ? 'explosionStrong' : 'explosion');
    shakeBoard(brilliant);
    var reply = answer.children[0];
    solved = !reply;
    draw(square);
    goodBadge = makeBadge(square, quality.symbol, quality.color, 'puzzle-good-badge', qualityName === 'buena');
    if (reply) {
      pendingReply = { node: reply, focus: square };
      busy = true;
      status.textContent = quality.text + '. El rival responde…';
    } else {
      showResult();
      status.textContent += ' ' + quality.text + '.';
      save();
      celebrate();
    }
    feedbackTimer = setTimeout(function () {
      feedbackTimer = null;
      goodBadge.remove();
      goodBadge = null;
      if (pendingReply) finishReply(true);
    }, 900);
  }
  function setup(data) {
    if (!data || !data.problema_id || typeof data.pgn !== 'string' || typeof data.titulo !== 'string' ||
        typeof data.revision !== 'string' || !/^[a-f0-9]{64}$/.test(data.revision)) {
      throw new Error('La respuesta del problema no tiene el formato esperado.');
    }
    var parsed = rules.parse(data.pgn);
    problem = data;
    game = parsed;
    boardView.clearPieces();
    title.textContent = data.titulo;
    intro.textContent = 'Juegan ' + (game.root.pos.turn === 'w' ? 'blancas' : 'negras') + '. Arrastra una pieza o selecciona su origen y destino.';
    hint.hidden = !data.pista;
    hintText.textContent = data.pista || '';
    playArea.hidden = false;
    board.hidden = false;
    resetButton.hidden = false;
    reset();
    readResult();
  }
  function open() {
    dialog.showModal();
    var request = ++loadSerial;
    title.textContent = 'Problema del día';
    status.textContent = 'Cargando problema…';
    status.classList.add('is-loading');
    playArea.hidden = true;
    board.hidden = true;
    hint.hidden = true;
    promotion.hidden = true;
    resetButton.hidden = true;
    intro.textContent = '';
    fetch('api/problema.php', { headers: { Accept: 'application/json' }, cache: 'no-store' })
      .then(function (response) {
        return response.json().then(function (data) {
          if (!response.ok) throw new Error(data.error || 'Error HTTP ' + response.status);
          return data;
        });
      })
      .then(function (data) {
        if (request !== loadSerial || !dialog.open) return;
        if (!data || !Object.prototype.hasOwnProperty.call(data, 'problem')) throw new Error('Respuesta inválida.');
        status.classList.remove('is-loading');
        if (!data.problem) {
          problem = game = current = null;
          status.textContent = 'Hoy no hay un problema publicado. Vuelve más tarde.';
          return;
        }
        if (problem && problem.problema_id === data.problem.problema_id && problem.revision === data.problem.revision) {
          problem = data.problem;
          title.textContent = problem.titulo;
          intro.textContent = 'Juegan ' + (game.root.pos.turn === 'w' ? 'blancas' : 'negras') + '. Arrastra una pieza o selecciona su origen y destino.';
          playArea.hidden = false;
          board.hidden = false;
          hint.hidden = !problem.pista;
          hintText.textContent = problem.pista || '';
          resetButton.hidden = false;
          if (solved) showResult(); else status.textContent = 'Continúa el problema. Errores: ' + errors + '.';
          draw();
          if (solved) {
            if (P.isCheckmate(current.pos)) fallKing(true);
            showReward(true);
          }
          return;
        }
        setup(data.problem);
      }).catch(function (error) {
        if (request !== loadSerial || !dialog.open) return;
        status.classList.remove('is-loading');
        console.error('[problema] No se pudo cargar:', error);
        status.textContent = 'No se pudo cargar el problema: ' + error.message;
      });
  }
  document.getElementById('puzzleOpen').addEventListener('click', open);
  document.getElementById('puzzleClose').addEventListener('click', function () { dialog.close(); });
  dialog.addEventListener('close', function () {
    status.classList.remove('is-loading');
    drag = null;
    closeHint();
    if (pendingReply) {
      if (feedbackTimer !== null) clearTimeout(feedbackTimer);
      feedbackTimer = null;
      finishReply(false);
    }
    clearEffects();
    if (game && current && !solved) draw();
  });
  resetButton.addEventListener('click', reset);
  hint.addEventListener('click', function () {
    hintDialog.showModal();
    hint.setAttribute('aria-expanded', 'true');
  });
  document.getElementById('puzzleHintClose').addEventListener('click', closeHint);
  hintDialog.addEventListener('close', function () { hint.setAttribute('aria-expanded', 'false'); });
  hintDialog.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeHint();
    }
  });
  promotion.addEventListener('click', function (event) {
    var button = event.target.closest('[data-promotion]');
    if (!button || !pendingPromotion) return;
    var move = pendingPromotion;
    pendingPromotion = null;
    promotion.hidden = true;
    busy = false;
    attemptMove(move.from, move.to, button.getAttribute('data-promotion'));
  });
  promotion.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      cancelPromotion();
    }
  });
  promotionCancel.addEventListener('click', cancelPromotion);
  mute.addEventListener('click', function () {
    muted = !muted;
    updateMute();
    soundDirty = true;
    if (!G.Cookies.accepted()) {
      soundStatus.textContent = 'Sin cookies opcionales, la preferencia de sonido dura solo esta visita.';
    } else if (!G.Cookies.saveSound(muted)) {
      soundStatus.textContent = 'No se pudo guardar la preferencia de sonido en este navegador.';
    } else {
      soundDirty = false;
      soundStatus.textContent = '';
    }
  });
  squares.addEventListener('click', function (event) {
    if (suppressClick) { suppressClick = false; return; }
    var button = event.target.closest('[data-square]');
    if (button) move(Number(button.getAttribute('data-square')));
  });
  squares.addEventListener('pointerdown', function (event) {
    if (!game || solved || busy || !event.isPrimary || event.button !== 0 || drag) return;
    var button = event.target.closest('[data-square]');
    if (!button) return;
    var from = Number(button.getAttribute('data-square')), piece = current.pos.b[from];
    if (!piece || piece.c !== current.pos.turn) return;
    drag = { id: event.pointerId, from: from, x: event.clientX, y: event.clientY, active: false };
    button.setPointerCapture(event.pointerId);
  });
  squares.addEventListener('pointermove', function (event) {
    if (!drag || drag.id !== event.pointerId) return;
    var dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.active && Math.hypot(dx, dy) < 6) return;
    if (!drag.active) {
      drag.active = true;
      squares.setPointerCapture(event.pointerId);
    }
    var rect = boardSvg.getBoundingClientRect();
    boardView.dragPiece(current.pos, drag.from, game.root.pos.turn === 'b', dx * 856 / rect.width, dy * 856 / rect.height);
    event.preventDefault();
  });
  function endDrag(event, cancelled) {
    if (!drag || drag.id !== event.pointerId) return;
    var finished = drag;
    drag = null;
    if (!finished.active) return;
    suppressClick = true;
    setTimeout(function () { suppressClick = false; }, 0);
    var rect = squares.getBoundingClientRect();
    var col = Math.floor((event.clientX - rect.left) * 8 / rect.width);
    var row = Math.floor((event.clientY - rect.top) * 8 / rect.height);
    if (cancelled || col < 0 || col > 7 || row < 0 || row > 7) {
      draw();
      return;
    }
    var flipped = game.root.pos.turn === 'b';
    var to = (flipped ? row : 7 - row) * 8 + (flipped ? 7 - col : col);
    selected = null;
    if (to === finished.from) { draw(to); return; }
    attemptMove(finished.from, to);
  }
  squares.addEventListener('pointerup', function (event) { endDrag(event, false); });
  squares.addEventListener('pointercancel', function (event) { endDrag(event, true); });
  squares.addEventListener('lostpointercapture', function (event) {
    if (event.target === squares) endDrag(event, true);
  });
  document.addEventListener('gc:cookie-consent', function (event) {
    if (event.detail === 'accepted') {
      save();
      if (soundDirty) {
        if (G.Cookies.saveSound(muted)) { soundDirty = false; soundStatus.textContent = ''; }
        else soundStatus.textContent = 'No se pudo guardar la preferencia de sonido en este navegador.';
      }
    } else {
      soundDirty = true;
    }
  });
})(window.GC = window.GC || {});
