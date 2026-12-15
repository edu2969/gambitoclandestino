(function (G) {
  'use strict';
  var P = G.PGN, rules = G.ProblemaReglas;
  var dialog = document.getElementById('puzzleDialog'), board = document.getElementById('puzzleBoard');
  var playArea = document.getElementById('puzzlePlay');
  var boardSvg = document.getElementById('puzzleBoardSvg'), squares = document.getElementById('puzzleSquares');
  var boardView = G.Tablero.create(boardSvg), drag = null, suppressClick = false;
  var title = document.getElementById('puzzleTitle');
  var status = document.getElementById('puzzleStatus'), hint = document.getElementById('puzzleHint');
  var notice = document.getElementById('puzzleNotice');
  var hintDialog = document.getElementById('puzzleHintDialog'), hintText = document.getElementById('puzzleHintText');
  var hintInstructions = document.getElementById('puzzleHintInstructions');
  var resetButton = document.getElementById('puzzleReset');
  var promotion = document.getElementById('puzzlePromotion'), promotionCancel = document.getElementById('puzzlePromotionCancel');
  var mute = document.getElementById('puzzleMute'), soundStatus = document.getElementById('puzzleSoundStatus');
  var reward = document.getElementById('puzzleReward'), rewardLabel = document.getElementById('puzzleRewardLabel');
  var rewardCaption = document.getElementById('puzzleRewardCaption');
  var calendar = document.getElementById('puzzleCalendar'), calendarOpen = document.getElementById('puzzleCalendarOpen');
  var calendarMonth = document.getElementById('puzzleCalendarMonth'), calendarDays = document.getElementById('puzzleCalendarDays');
  var calendarStatus = document.getElementById('puzzleCalendarStatus');
  var calendarPrev = document.getElementById('puzzleCalendarPrev'), calendarNext = document.getElementById('puzzleCalendarNext');
  var dates = [], months = [], monthIndex = 0, calendarSerial = 0;
  var problem = null, game = null, current = null, selected = null, errors = 0, solved = false, loadSerial = 0;
  var busy = false, effectTimer = null, feedbackTimer = null, pendingReply = null, pendingPromotion = null;
  var wrongImage = null, wrongBadge = null, goodBadge = null, kingImage = null;
  var names = { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' };
  var medals = ['', 'lata', 'cobre', 'bronce', 'plata', 'oro'];
  var trophyShapes = ['', 'peón', 'caballo', 'dama', 'rey', 'megacopa clandestina'];
  var rewardCaptions = ['Resuelto', 'Resuelto', 'Pudiste', 'Bien', 'Muy bien', 'Perfecto'];
  var qualities = {
    buena: { symbol: '!', color: '#1976d2', text: 'Jugada buena' },
    brillante: { symbol: '!!', color: '#19b5a5', text: 'Jugada brillante' },
    mejor: { symbol: '★', color: '#c99519', text: 'La mejor jugada' }
  };
  function setSoundStatus(message, visible) {
    soundStatus.textContent = message;
    soundStatus.classList.toggle('sr-only', !visible);
  }
  var sound = G.ProblemaSonido.create(function (message) { setSoundStatus(message, true); });
  var soundDirty = false, soundPreference = G.Cookies.readSound();
  if (soundPreference !== null && soundPreference !== 'on' && soundPreference !== 'muted') {
    console.error('[problema] Preferencia de sonido inválida.');
    setSoundStatus('No se pudo leer la preferencia de sonido guardada.', true);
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
    var medal = medals[stars] || 'none';
    reward.setAttribute('data-medal', medal);
    rewardCaption.textContent = rewardCaptions[stars];
    rewardLabel.textContent = rewardCaptions[stars] + '. ' + (stars ? 'Copa de ' + medal + ', ' + trophyShapes[stars] + '. ' : '') +
      stars + (stars === 1 ? ' estrella' : ' estrellas') + ' · ' + errors + (errors === 1 ? ' error.' : ' errores.');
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
      sound.play(rules.stars(errors) === 5 ? 'perfect' : 'victory');
    }, 1000 + (mate && !reduced ? 900 : 0));
  }
  function makeBadge(to, symbol, color, className) {
    var point = G.Tablero.xy(to, game.root.pos.turn === 'b');
    var ns = 'http://www.w3.org/2000/svg';
    var badge = document.createElementNS(ns, 'g');
    badge.setAttribute('class', className);
    var circle = document.createElementNS(ns, 'circle'), text = document.createElementNS(ns, 'text');
    var x = Math.min(point.x + 82, 776), y = Math.max(point.y + 18, 24);
    circle.setAttribute('cx', x); circle.setAttribute('cy', y); circle.setAttribute('r', 25);
    circle.setAttribute('fill', color); circle.setAttribute('stroke', '#fff'); circle.setAttribute('stroke-width', 3);
    text.setAttribute('x', x); text.setAttribute('y', y + 10); text.setAttribute('text-anchor', 'middle');
    text.textContent = symbol;
    badge.appendChild(circle); badge.appendChild(text);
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
    if (capture) sound.play('capture', function () {
      sound.play('error');
      showIncorrectMark();
    });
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
    status.textContent = '';
  }
  function save() {
    if (!solved || !G.Cookies.accepted()) return;
    var result = JSON.stringify({ id: String(problem.problema_id), revision: problem.revision, errors: errors });
    if (!G.Cookies.saveResult(result)) {
      status.textContent = 'No se pudo guardar el resultado en este navegador.';
      notice.textContent = status.textContent;
    }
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
      notice.textContent = status.textContent;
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
    status.textContent = '';
    notice.textContent = '';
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
    if (capture) sound.play('capture', function () {
      sound.play(brilliant ? 'explosionStrong' : 'explosion');
    });
    else sound.play(brilliant ? 'explosionStrong' : 'explosion');
    shakeBoard(brilliant);
    var reply = answer.children[0];
    solved = !reply;
    draw(square);
    goodBadge = makeBadge(square, quality.symbol, quality.color, 'puzzle-good-badge');
    if (reply) {
      pendingReply = { node: reply, focus: square };
      busy = true;
      status.textContent = quality.text + '. El rival responde…';
    } else {
      showResult();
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
    hintInstructions.textContent = 'Juegan ' + (game.root.pos.turn === 'w' ? 'blancas' : 'negras') + '. Arrastra una pieza o selecciona su origen y destino.';
    hint.hidden = false;
    hintText.textContent = data.pista || '';
    playArea.hidden = false;
    board.hidden = false;
    resetButton.hidden = false;
    reset();
    readResult();
  }
  function readResponse(response) {
    return response.json().then(function (data) {
      if (!response.ok) throw new Error(data.error || 'Error HTTP ' + response.status);
      return data;
    });
  }
  function loadProblem(date) {
    if (G.Visitas) G.Visitas.clearProblemView();
    var request = ++loadSerial;
    if (pendingReply) {
      if (feedbackTimer !== null) clearTimeout(feedbackTimer);
      feedbackTimer = null;
      finishReply(false);
    }
    clearEffects();
    closeHint();
    drag = null;
    title.textContent = 'Problema del día';
    status.textContent = 'Cargando problema…';
    notice.textContent = status.textContent;
    notice.classList.add('is-loading');
    playArea.hidden = true;
    board.hidden = true;
    hint.hidden = true;
    promotion.hidden = true;
    resetButton.hidden = true;
    fetch('api/problema.php' + (date ? '?fecha=' + encodeURIComponent(date) : ''), { headers: { Accept: 'application/json' }, cache: 'no-store' })
      .then(readResponse)
      .then(function (data) {
        if (request !== loadSerial || !dialog.open) return;
        if (!data || !Object.prototype.hasOwnProperty.call(data, 'problem')) throw new Error('Respuesta inválida.');
        notice.classList.remove('is-loading');
        notice.textContent = '';
        if (!data.problem) {
          problem = game = current = null;
          status.textContent = 'Hoy no hay un problema publicado. Vuelve más tarde.';
          notice.textContent = status.textContent;
          return;
        }
        if (problem && problem.problema_id === data.problem.problema_id && problem.revision === data.problem.revision) {
          problem = data.problem;
          title.textContent = problem.titulo;
          hintInstructions.textContent = 'Juegan ' + (game.root.pos.turn === 'w' ? 'blancas' : 'negras') + '. Arrastra una pieza o selecciona su origen y destino.';
          playArea.hidden = false;
          board.hidden = false;
          hint.hidden = false;
          hintText.textContent = problem.pista || '';
          resetButton.hidden = false;
          if (solved) showResult(); else status.textContent = 'Continúa el problema. Errores: ' + errors + '.';
          draw();
          if (solved) {
            if (P.isCheckmate(current.pos)) fallKing(true);
            showReward(true);
          }
          if (G.Visitas) G.Visitas.showProblem(problem.problema_id);
          return;
        }
        setup(data.problem);
        if (G.Visitas) G.Visitas.showProblem(problem.problema_id);
      }).catch(function (error) {
        if (request !== loadSerial || !dialog.open) return;
        notice.classList.remove('is-loading');
        console.error('[problema] No se pudo cargar:', error);
        status.textContent = 'No se pudo cargar el problema: ' + error.message;
        notice.textContent = status.textContent;
      });
  }
  function open() {
    dialog.showModal();
    loadProblem();
  }
  function renderCalendar() {
    var month = months[monthIndex], parts = month.split('-');
    var year = Number(parts[0]), number = Number(parts[1]);
    var first = new Date(Date.UTC(year, number - 1, 1));
    var count = new Date(Date.UTC(year, number, 0)).getUTCDate();
    calendarMonth.textContent = first.toLocaleDateString('es-CL', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    calendarPrev.disabled = monthIndex === 0;
    calendarNext.disabled = monthIndex === months.length - 1;
    calendarDays.textContent = '';
    for (var blank = (first.getUTCDay() + 6) % 7; blank > 0; blank--) {
      calendarDays.appendChild(document.createElement('span'));
    }
    for (var day = 1; day <= count; day++) {
      var date = month + '-' + String(day).padStart(2, '0');
      var button = document.createElement('button');
      button.type = 'button';
      button.textContent = String(day);
      button.disabled = dates.indexOf(date) === -1;
      if (!button.disabled) {
        button.setAttribute('data-date', date);
        button.setAttribute('aria-label', day + ' de ' + calendarMonth.textContent + ', problema disponible');
        var star = document.createElement('span');
        star.className = 'puzzle-calendar__star';
        star.setAttribute('aria-hidden', 'true');
        star.textContent = '★';
        button.appendChild(star);
      }
      calendarDays.appendChild(button);
    }
  }
  function openCalendar() {
    calendar.showModal();
    calendarOpen.setAttribute('aria-expanded', 'true');
    var request = ++calendarSerial;
    calendarDays.textContent = '';
    calendarMonth.textContent = '';
    calendarPrev.disabled = calendarNext.disabled = true;
    calendarStatus.textContent = 'Cargando fechas…';
    fetch('api/problema.php?fechas=1', { headers: { Accept: 'application/json' }, cache: 'no-store' })
      .then(readResponse)
      .then(function (data) {
        if (request !== calendarSerial || !calendar.open) return;
        if (!data || !Array.isArray(data.dates) || data.dates.some(function (date) {
          if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return true;
          var parsed = new Date(date + 'T00:00:00Z');
          return isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date || Number(date.slice(0, 4)) < 100;
        })) throw new Error('Las fechas recibidas no son válidas.');
        dates = data.dates.slice().sort();
        months = dates.map(function (date) { return date.slice(0, 7); }).filter(function (month, index, list) {
          return index === 0 || month !== list[index - 1];
        });
        if (!months.length) {
          calendarStatus.textContent = 'No hay problemas disponibles.';
          return;
        }
        var selectedMonth = problem && problem.fecha ? problem.fecha.slice(0, 7) : '';
        monthIndex = months.indexOf(selectedMonth);
        if (monthIndex === -1) monthIndex = months.length - 1;
        calendarStatus.textContent = 'Selecciona un día marcado con una estrella.';
        renderCalendar();
      }).catch(function (error) {
        if (request !== calendarSerial || !calendar.open) return;
        console.error('[problema] No se pudieron cargar las fechas:', error);
        calendarStatus.textContent = 'No se pudieron cargar las fechas: ' + error.message;
      });
  }
  calendarOpen.addEventListener('click', openCalendar);
  document.getElementById('puzzleCalendarClose').addEventListener('click', function () { calendar.close(); });
  calendar.addEventListener('close', function () {
    if (calendar.open) return;
    calendarSerial++;
    calendarOpen.setAttribute('aria-expanded', 'false');
  });
  calendar.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      calendar.close();
    }
  });
  calendarPrev.addEventListener('click', function () { if (monthIndex > 0) { monthIndex--; renderCalendar(); } });
  calendarNext.addEventListener('click', function () { if (monthIndex < months.length - 1) { monthIndex++; renderCalendar(); } });
  calendarDays.addEventListener('click', function (event) {
    var button = event.target.closest('[data-date]');
    if (!button || button.disabled) return;
    var date = button.getAttribute('data-date');
    calendar.close();
    loadProblem(date);
  });
  document.getElementById('puzzleOpen').addEventListener('click', open);
  document.getElementById('puzzleClose').addEventListener('click', function () { dialog.close(); });
  dialog.addEventListener('close', function () {
    loadSerial++;
    if (calendar.open) calendar.close();
    notice.classList.remove('is-loading');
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
      setSoundStatus('Sin cookies opcionales, la preferencia de sonido dura solo esta visita.', false);
    } else if (!G.Cookies.saveSound(muted)) {
      setSoundStatus('No se pudo guardar la preferencia de sonido en este navegador.', true);
    } else {
      soundDirty = false;
      setSoundStatus('', false);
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
        if (G.Cookies.saveSound(muted)) { soundDirty = false; setSoundStatus('', false); }
        else setSoundStatus('No se pudo guardar la preferencia de sonido en este navegador.', true);
      }
    } else {
      soundDirty = true;
    }
  });
})(window.GC = window.GC || {});
