const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

class Element {
  constructor() {
    this.children = [];
    this.attributes = {};
    this.listeners = {};
    this.hidden = false;
    this.open = false;
    this.checked = false;
    this.value = 'q';
    this._text = '';
    const classes = new Set();
    this.classList = {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      contains: name => classes.has(name),
      toggle: (name, force) => {
        const enabled = force === undefined ? !classes.has(name) : force;
        if (enabled) classes.add(name); else classes.delete(name);
        return enabled;
      }
    };
  }
  set textContent(value) { this._text = value; this.children = []; }
  get textContent() { return this._text; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name]; }
  addEventListener(name, callback) { this.listeners[name] = callback; }
  appendChild(child) { this.children.push(child); child.parent = this; }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this); }
  closest() { return this; }
  focus() {}
  showModal() { this.open = true; }
  close() { this.open = false; if (this.listeners.close) this.listeners.close(); }
  setPointerCapture() {}
  getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 800 }; }
  querySelector(selector) {
    const match = /^\[data-square="(\d+)"\]$/.exec(selector);
    if (match) return this.children.find(child => child.attributes['data-square'] === match[1]);
    const promotion = /^\[data-promotion="([qrbn])"\]$/.exec(selector);
    if (promotion) return this.children.find(child => child.attributes['data-promotion'] === promotion[1]);
    if (selector === 'img') return this.children[0];
    return null;
  }
  querySelectorAll(selector) { return selector === '[data-promotion]' ? this.children : []; }
}

async function setup(pgn = '1. e4! e5 2. Nf3!', fetchProblem, realSound = false) {
  const elements = {};
  for (const id of ['puzzleDialog', 'puzzlePlay', 'puzzleBoard', 'puzzleBoardSvg', 'puzzleSquares', 'puzzleTitle', 'puzzleStatus', 'puzzleNotice', 'puzzleHint',
    'puzzleHintDialog', 'puzzleHintClose', 'puzzleHintText', 'puzzleHintInstructions', 'puzzleReset', 'puzzlePromotion', 'puzzlePromotionCancel', 'puzzleMute', 'puzzleSoundStatus', 'puzzleOpen', 'puzzleClose',
    'puzzleCalendar', 'puzzleCalendarOpen', 'puzzleCalendarClose', 'puzzleCalendarPrev', 'puzzleCalendarNext', 'puzzleCalendarMonth', 'puzzleCalendarDays', 'puzzleCalendarStatus',
    'puzzleReward', 'puzzleRewardLabel', 'puzzleRewardCaption']) elements[id] = new Element();
  elements.puzzleSoundStatus.classList.add('sr-only');
  for (const type of ['q', 'r', 'b', 'n']) {
    const button = new Element(); button.setAttribute('data-promotion', type); button.appendChild(new Element());
    elements.puzzlePromotion.appendChild(button);
  }
  const document = { listeners: {}, getElementById: id => elements[id], createElement: () => new Element(),
    createElementNS: () => new Element(), addEventListener(type, cb) { this.listeners[type] = cb; } };
  const calls = [], clips = [];
  const cookieState = { accepted: false, saved: [] };
  const images = new Map(), badges = new Element();
  const window = { GC: {
    Cookies: { accepted: () => cookieState.accepted, readResult: () => null, saveResult: () => false,
      readSound: () => null, saveSound: muted => { cookieState.saved.push(muted); return true; } },
    ProblemaSonido: { create: () => ({
      play(name, onended) {
        const call = { type: 'sound', name };
        if (onended) call.onended = onended;
        calls.push(call);
      },
      stop() { calls.push({ type: 'sound-stop' }); },
      setMuted(muted) { calls.push({ type: 'mute', muted }); }
    }) },
    Tablero: { xy: square => ({ x: (square & 7) * 100, y: (7 - (square >> 3)) * 100 }), create: () => ({
      layers: { badges },
      clearPieces() {}, drawCoords() {}, drawPieces(pos, flipped) { calls.push({ type: 'draw', pos, flipped }); },
      dragPiece(pos, square, flipped, dx, dy) { calls.push({ type: 'drag', square, flipped, dx, dy }); },
      placePiece(pos, from, to) { calls.push({ type: 'place', from, to }); },
      releasePiece(pos, square) { calls.push({ type: 'release', square }); },
      pieceImage(pos, square) {
        const id = pos.b[square].id;
        if (!images.has(id)) images.set(id, new Element());
        return images.get(id);
      }
    }) }
  } };
  const problem = { problema_id: 1, titulo: 'Prueba', pista: 'Prueba', revision: 'a'.repeat(64), pgn };
  let now = 0, nextTimer = 0;
  const timers = new Map();
  const setTimeout = (fn, delay) => { const id = ++nextTimer; timers.set(id, { fn, at: now + delay }); return id; };
  const clearTimeout = id => timers.delete(id);
  function advance(ms) {
    const end = now + ms;
    while (true) {
      const next = [...timers.entries()].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      timers.delete(next[0]); now = next[1].at; next[1].fn();
    }
    now = end;
  }
  const context = vm.createContext({ window, document, console, setTimeout, clearTimeout, fetch: fetchProblem || (() => Promise.resolve({ ok: true, json: () => Promise.resolve({ problem }) })) });
  if (realSound) {
    window.Audio = class {
      constructor(src) { this.src = src; this.readyState = 1; this.currentTime = 0; this.paused = false; clips.push(this); }
      play() { return Promise.resolve(); }
      pause() { this.paused = true; }
      finish() { if (this.onended) this.onended(); }
    };
    vm.runInContext(fs.readFileSync('js/problema-sonido.js', 'utf8'), context);
  }
  for (const file of ['js/pgn.js', 'js/problema-reglas.js', 'js/problema.js']) vm.runInContext(fs.readFileSync(file, 'utf8'), context);
  elements.puzzleOpen.listeners.click();
  await new Promise(resolve => setImmediate(resolve));
  const click = square => {
    const button = elements.puzzleSquares.querySelector('[data-square="' + square + '"]');
    elements.puzzleSquares.listeners.click({ target: button });
  };
  const pointer = (name, square, x, y, extra = {}) => {
    const target = elements.puzzleSquares.querySelector('[data-square="' + square + '"]');
    elements.puzzleSquares.listeners[name]({ target, pointerId: 1, isPrimary: true, button: 0,
      clientX: x, clientY: y, preventDefault() {}, ...extra });
  };
  const choose = type => elements.puzzlePromotion.listeners.click({ target: elements.puzzlePromotion.querySelector('[data-promotion="' + type + '"]') });
  return { elements, calls, click, pointer, advance, badges, images, choose, cookieState, document, clips };
}

test('el calendario salta meses vacíos y solo permite elegir fechas con problema', async () => {
  const requests = [];
  const problems = {
    '2025-01-03': { problema_id: 2, fecha: '2025-01-03', titulo: 'Enero', revision: 'b'.repeat(64), pgn: '1. d4!' },
    '2025-03-15': { problema_id: 3, fecha: '2025-03-15', titulo: 'Marzo', revision: 'c'.repeat(64), pgn: '1. e4!' }
  };
  const fetchProblem = url => {
    requests.push(url);
    const data = url.includes('fechas=1') ? { dates: ['2025-01-03', '2025-03-15', '2025-03-31'] } :
      { problem: problems[url.split('fecha=')[1]] || problems['2025-03-15'] };
    return Promise.resolve({ ok: true, json: () => Promise.resolve(data) });
  };
  const { elements } = await setup(undefined, fetchProblem);
  const flush = () => new Promise(resolve => setImmediate(resolve));
  elements.puzzleCalendarOpen.listeners.click();
  await flush();
  assert.equal(elements.puzzleCalendar.open, true);
  assert.match(elements.puzzleCalendarMonth.textContent, /marzo de 2025/i);
  assert.equal(elements.puzzleCalendarNext.disabled, true);
  const marchDays = elements.puzzleCalendarDays.children.filter(day => day.textContent);
  assert.equal(marchDays.length, 31);
  assert.equal(marchDays.filter(day => !day.disabled).length, 2);
  assert.equal(marchDays.find(day => day.textContent === '15').children[0].textContent, '★');
  assert.equal(marchDays.find(day => day.textContent === '14').disabled, true);
  elements.puzzleCalendarPrev.listeners.click();
  assert.match(elements.puzzleCalendarMonth.textContent, /enero de 2025/i);
  assert.equal(elements.puzzleCalendarPrev.disabled, true);
  const selected = elements.puzzleCalendarDays.children.find(day => day.getAttribute('data-date') === '2025-01-03');
  elements.puzzleCalendarDays.listeners.click({ target: selected });
  await flush();
  assert.equal(elements.puzzleCalendar.open, false);
  assert.equal(elements.puzzleCalendarOpen.getAttribute('aria-expanded'), 'false');
  assert.equal(requests.at(-1), 'api/problema.php?fecha=2025-01-03');
  assert.equal(elements.puzzleTitle.textContent, 'Enero');
});

test('el calendario informa ausencia y errores, y descarta respuestas después de cerrarse', async () => {
  let resolveDates;
  const fetchProblem = url => {
    if (!url.includes('fechas=1')) return Promise.resolve({ ok: true, json: () => Promise.resolve({ problem: null }) });
    return new Promise(resolve => { resolveDates = resolve; });
  };
  const { elements } = await setup(undefined, fetchProblem);
  const flush = () => new Promise(resolve => setImmediate(resolve));
  elements.puzzleCalendarOpen.listeners.click();
  elements.puzzleCalendarClose.listeners.click();
  resolveDates({ ok: true, json: () => Promise.resolve({ dates: ['2025-01-03'] }) });
  await flush();
  assert.equal(elements.puzzleCalendarDays.children.length, 0);
  elements.puzzleCalendarOpen.listeners.click();
  resolveDates({ ok: true, json: () => Promise.resolve({ dates: [] }) });
  await flush();
  assert.match(elements.puzzleCalendarStatus.textContent, /No hay problemas/);
  elements.puzzleCalendarClose.listeners.click();
  elements.puzzleCalendarOpen.listeners.click();
  resolveDates({ ok: false, status: 503, json: () => Promise.resolve({ error: 'Servicio no disponible' }) });
  await flush();
  assert.match(elements.puzzleCalendarStatus.textContent, /Servicio no disponible/);
  elements.puzzleClose.listeners.click();
  assert.equal(elements.puzzleCalendar.open, false);
});

test('la fecha seleccionada prevalece sobre una carga anterior pendiente', async () => {
  const requests = [];
  const fetchProblem = url => url.includes('fechas=1') ?
    Promise.resolve({ ok: true, json: () => Promise.resolve({ dates: ['2025-01-03'] }) }) :
    new Promise(resolve => requests.push({ url, resolve }));
  const { elements } = await setup(undefined, fetchProblem);
  const flush = () => new Promise(resolve => setImmediate(resolve));
  elements.puzzleCalendarOpen.listeners.click();
  await flush();
  const selected = elements.puzzleCalendarDays.children.find(day => day.getAttribute('data-date') === '2025-01-03');
  elements.puzzleCalendarDays.listeners.click({ target: selected });
  const selectedProblem = { problema_id: 2, fecha: '2025-01-03', titulo: 'Seleccionado', revision: 'b'.repeat(64), pgn: '1. e4!' };
  requests[1].resolve({ ok: true, json: () => Promise.resolve({ problem: selectedProblem }) });
  await flush();
  requests[0].resolve({ ok: true, json: () => Promise.resolve({ problem: { ...selectedProblem, problema_id: 1, titulo: 'Anterior' } }) });
  await flush();
  assert.equal(elements.puzzleTitle.textContent, 'Seleccionado');
});

test('el indicador de carga respeta respuestas, errores y solicitudes anteriores', async () => {
  const requests = [];
  const fetchProblem = () => new Promise((resolve, reject) => requests.push({ resolve, reject }));
  const { elements } = await setup(undefined, fetchProblem);
  const loading = () => elements.puzzleNotice.classList.contains('is-loading');
  const flush = () => new Promise(resolve => setImmediate(resolve));
  assert.equal(loading(), true);
  assert.match(elements.puzzleStatus.textContent, /Cargando/);

  elements.puzzleClose.listeners.click();
  assert.equal(loading(), false);
  elements.puzzleOpen.listeners.click();
  assert.equal(loading(), true);
  requests[0].resolve({ ok: true, json: () => Promise.resolve({ problem: null }) });
  await flush();
  assert.equal(loading(), true);
  requests[1].resolve({ ok: true, json: () => Promise.resolve({ problem: null }) });
  await flush();
  assert.equal(loading(), false);
  assert.match(elements.puzzleStatus.textContent, /no hay un problema/);
  assert.match(elements.puzzleNotice.textContent, /no hay un problema/);

  elements.puzzleClose.listeners.click();
  elements.puzzleOpen.listeners.click();
  requests[2].resolve({ ok: true, json: () => Promise.resolve({ problem: {
    problema_id: 1, titulo: 'Prueba', revision: 'a'.repeat(64), pgn: '1. e4!'
  } }) });
  await flush();
  assert.equal(loading(), false);
  assert.equal(elements.puzzlePlay.hidden, false);

  elements.puzzleClose.listeners.click();
  elements.puzzleOpen.listeners.click();
  requests[3].resolve({ ok: false, status: 503, json: () => Promise.resolve({ error: 'Servicio no disponible' }) });
  await flush();
  assert.equal(loading(), false);
  assert.match(elements.puzzleStatus.textContent, /Servicio no disponible/);
  assert.match(elements.puzzleNotice.textContent, /Servicio no disponible/);
});

test('resolver varios pasos cuenta solo errores legales y mueve al rival', async () => {
  const { elements, click, advance } = await setup();
  assert.equal(elements.puzzleSquares.children.length, 64);
  assert.equal(elements.puzzleHintDialog.open, false);
  click(12); click(36);
  assert.match(elements.puzzleStatus.textContent, /no es legal/);
  advance(1070);
  click(11); click(27);
  assert.match(elements.puzzleStatus.textContent, /Errores: 1/);
  advance(1070);
  click(12); click(28);
  assert.match(elements.puzzleStatus.textContent, /Jugada buena/);
  advance(900);
  assert.match(elements.puzzleStatus.textContent, /Respuesta: 1\.\.\.e5/);
  click(6); click(21);
  assert.equal(elements.puzzleStatus.textContent, '');
  advance(1000);
  assert.match(elements.puzzleRewardLabel.textContent, /4 estrellas · 1 error/);
});

test('arrastrar respeta legalidad, cancelación y evita un segundo clic', async () => {
  const { elements, calls, click, pointer, advance, badges } = await setup();
  pointer('pointerdown', 12, 450, 650);
  pointer('pointermove', 12, 450, 350);
  assert.equal(calls.at(-1).type, 'drag');
  pointer('pointerup', 12, 450, 350);
  assert.match(elements.puzzleStatus.textContent, /no es legal/);
  assert.equal(calls.some(call => call.type === 'sound'), false);
  assert.equal(badges.children.length, 0);
  assert.ok(calls.some(call => call.type === 'release'));
  click(36);
  advance(1070);
  pointer('pointerdown', 11, 350, 650);
  pointer('pointermove', 11, 350, 450);
  pointer('pointercancel', 11, 350, 450);
  assert.doesNotMatch(elements.puzzleStatus.textContent, /Errores/);
  pointer('pointerdown', 12, 450, 650);
  pointer('pointermove', 12, 450, 450);
  pointer('lostpointercapture', 12, 450, 450);
  pointer('pointerup', 12, 450, 450);
  assert.match(elements.puzzleStatus.textContent, /Jugada buena/);
  click(28);
  advance(900);
  assert.match(elements.puzzleStatus.textContent, /Respuesta: 1\.\.\.e5/);
});

test('arrastrar funciona con negras y soltar fuera no cuenta como error', async () => {
  const { elements, calls, pointer } = await setup('[FEN "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1"]\n1... e5!');
  pointer('pointerdown', 52, 350, 650);
  pointer('pointermove', 52, 900, 450);
  pointer('pointerup', 52, 900, 450);
  assert.doesNotMatch(elements.puzzleStatus.textContent, /error/i);
  pointer('pointerdown', 52, 350, 650);
  pointer('pointermove', 52, 350, 450);
  assert.equal(calls.at(-1).flipped, true);
  pointer('pointerup', 52, 350, 450);
  assert.equal(elements.puzzleStatus.textContent, '');
});

test('arrastrar una promoción permite elegir la pieza al coronar', async () => {
  const { elements, calls, pointer, advance, choose } = await setup('[FEN "7k/P7/8/8/8/8/8/7K w - - 0 1"]\n1. a8=N!');
  assert.equal(elements.puzzlePromotion.hidden, true);
  pointer('pointerdown', 48, 50, 150);
  pointer('pointermove', 48, 50, 50);
  pointer('pointerup', 48, 50, 50);
  assert.equal(elements.puzzlePromotion.hidden, false);
  choose('q');
  assert.match(elements.puzzleStatus.textContent, /Errores: 1/);
  advance(1070);
  pointer('pointerdown', 48, 50, 150);
  pointer('pointermove', 48, 50, 50);
  pointer('pointerup', 48, 50, 50);
  choose('n');
  assert.equal(elements.puzzlePromotion.hidden, true);
  assert.equal(elements.puzzleStatus.textContent, '');
  assert.equal(calls.at(-1).pos.b[56].t, 'n');
});

test('cancelar promoción restaura el peón sin contar error', async () => {
  const { elements, click, choose } = await setup('[FEN "7k/P7/8/8/8/8/8/7K w - - 0 1"]\n1. a8=N!');
  click(48); click(56);
  assert.equal(elements.puzzlePromotion.hidden, false);
  elements.puzzlePromotionCancel.listeners.click();
  assert.equal(elements.puzzlePromotion.hidden, true);
  assert.match(elements.puzzleStatus.textContent, /cancelada/);
  click(48); click(56); choose('n');
  assert.equal(elements.puzzleStatus.textContent, '');
});

test('pista y mute son controles independientes y la preferencia espera consentimiento', async () => {
  const { elements, cookieState, document, calls } = await setup();
  assert.equal(elements.puzzleHintDialog.open, false);
  assert.equal(elements.puzzleHint.hidden, false);
  assert.match(elements.puzzleHintInstructions.textContent, /Juegan blancas.*Arrastra/);
  assert.equal(elements.puzzleHintText.textContent, 'Prueba');
  elements.puzzleHint.listeners.click();
  assert.equal(elements.puzzleHintDialog.open, true);
  assert.equal(elements.puzzleHint.getAttribute('aria-expanded'), 'true');
  elements.puzzleHintClose.listeners.click();
  assert.equal(elements.puzzleHintDialog.open, false);
  assert.equal(elements.puzzleHint.getAttribute('aria-expanded'), 'false');
  elements.puzzleHint.listeners.click();
  elements.puzzleHintDialog.listeners.keydown({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
  assert.equal(elements.puzzleHintDialog.open, false);
  assert.equal(elements.puzzleHint.getAttribute('aria-expanded'), 'false');
  elements.puzzleHint.listeners.click();
  elements.puzzleReset.listeners.click();
  assert.equal(elements.puzzleHintDialog.open, false);
  assert.equal(elements.puzzleHint.getAttribute('aria-expanded'), 'false');
  assert.equal(elements.puzzleMute.getAttribute('aria-label'), 'Silenciar sonido');
  elements.puzzleMute.listeners.click();
  assert.equal(elements.puzzleMute.getAttribute('aria-pressed'), 'true');
  assert.equal(elements.puzzleMute.getAttribute('aria-label'), 'Activar sonido');
  assert.equal(cookieState.saved.length, 0);
  assert.match(elements.puzzleSoundStatus.textContent, /solo esta visita/);
  assert.equal(elements.puzzleSoundStatus.classList.contains('sr-only'), true);
  assert.equal(calls.at(-1).muted, true);
  cookieState.accepted = true;
  document.listeners['gc:cookie-consent']({ detail: 'accepted' });
  assert.deepEqual(cookieState.saved, [true]);
  elements.puzzleMute.listeners.click();
  assert.equal(elements.puzzleMute.getAttribute('aria-pressed'), 'false');
  assert.equal(elements.puzzleMute.getAttribute('aria-label'), 'Silenciar sonido');
  assert.deepEqual(cookieState.saved, [true, false]);
});

test('las instrucciones siguen disponibles cuando no hay pista adicional', async () => {
  const problem = { problema_id: 1, titulo: 'Sin pista', pista: null, revision: 'a'.repeat(64), pgn: '1. e4!' };
  const { elements } = await setup(undefined, () => Promise.resolve({ ok: true, json: () => Promise.resolve({ problem }) }));
  assert.equal(elements.puzzleHint.hidden, false);
  assert.match(elements.puzzleHintInstructions.textContent, /Juegan blancas.*Arrastra/);
  assert.equal(elements.puzzleHintText.textContent, '');
});

test('un error al guardar el resultado sigue siendo visible', async () => {
  const { elements, click, cookieState, advance } = await setup('1. e4!');
  cookieState.accepted = true;
  click(12); click(28);
  assert.match(elements.puzzleStatus.textContent, /No se pudo guardar/);
  assert.match(elements.puzzleNotice.textContent, /No se pudo guardar/);
  advance(1000);
  assert.equal(elements.puzzleRewardCaption.textContent, 'Perfecto');
  assert.match(elements.puzzleStatus.textContent, /No se pudo guardar/);
});

test('los errores de audio se muestran aunque la información normal esté oculta', async () => {
  const { elements, click } = await setup('1. e4!', undefined, true);
  click(11); click(27);
  assert.match(elements.puzzleSoundStatus.textContent, /No se pudo reproducir/);
  assert.equal(elements.puzzleSoundStatus.classList.contains('sr-only'), false);
});

test('una jugada equivocada muestra la cruz y se sacude antes de volver', async () => {
  const { elements, calls, click, advance, badges, images } = await setup();
  click(11); click(27);
  const placeIndex = calls.findIndex(call => call.type === 'place');
  const releaseIndex = calls.findIndex(call => call.type === 'release');
  assert.ok(placeIndex !== -1 && releaseIndex === -1);
  assert.equal(badges.children.length, 1);
  assert.equal(badges.children[0].children[1].textContent, '✕');
  assert.ok([...images.values()][0].classList.contains('puzzle-piece--wrong'));
  click(12); click(28);
  assert.match(elements.puzzleStatus.textContent, /Errores: 1/);
  advance(749);
  assert.equal(badges.children.length, 1);
  assert.equal(calls.some(call => call.type === 'release'), false);
  advance(1);
  assert.equal(badges.children.length, 0);
  assert.ok(calls.some(call => call.type === 'release'));
  advance(320);
  click(12); click(28);
  assert.match(elements.puzzleStatus.textContent, /Jugada buena/);
});

test('una captura equivocada reproduce captura y luego error antes de mostrar la cruz', async () => {
  const pgn = '[FEN "7k/8/8/3p1p2/4P3/8/8/7K w - - 0 1"]\n1. exd5!';
  const { calls, click, badges, advance, images } = await setup(pgn);
  click(28); click(37);
  const capture = calls.find(call => call.type === 'sound' && call.name === 'capture');
  assert.ok(capture);
  assert.deepEqual(calls.filter(call => call.type === 'sound').map(call => call.name), ['capture']);
  assert.equal(badges.children.length, 0);
  assert.equal(calls.some(call => call.type === 'release'), false);
  capture.onended();
  assert.deepEqual(calls.filter(call => call.type === 'sound').map(call => call.name), ['capture', 'error']);
  assert.equal(badges.children.length, 1);
  assert.equal(badges.children[0].children[1].textContent, '✕');
  assert.ok([...images.values()][0].classList.contains('puzzle-piece--wrong'));
  advance(749);
  assert.equal(calls.some(call => call.type === 'release'), false);
  advance(1);
  assert.equal(badges.children.length, 0);
  assert.ok(calls.some(call => call.type === 'release'));
});

test('una captura correcta reproduce captura y luego el sonido de su valoración', async () => {
  for (const [annotation, evaluation] of [['!', 'explosion'], ['!!', 'explosionStrong']]) {
    const pgn = '[FEN "7k/8/8/3p1p2/4P3/8/8/7K w - - 0 1"]\n1. exd5' + annotation;
    const { calls, click } = await setup(pgn);
    click(28); click(35);
    const capture = calls.find(call => call.type === 'sound' && call.name === 'capture');
    assert.ok(capture);
    assert.deepEqual(calls.filter(call => call.type === 'sound').map(call => call.name), ['capture']);
    capture.onended();
    assert.deepEqual(calls.filter(call => call.type === 'sound').map(call => call.name), ['capture', evaluation]);
  }
});

test('el módulo de audio reproduce la captura completa antes de la explosión', async () => {
  for (const [annotation, explosion] of [['!', 'explosion_03.mp3'], ['!!', 'explosion_04.mp3']]) {
    const pgn = '[FEN "7k/8/8/3p4/4P3/8/8/7K w - - 0 1"]\n1. exd5' + annotation;
    const { click, clips } = await setup(pgn, undefined, true);
    click(28); click(35);
    assert.equal(clips.length, 1);
    assert.match(clips[0].src, /capture_01\.mp3$/);
    assert.equal(clips[0].paused, false);
    clips[0].finish();
    assert.equal(clips.length, 2);
    assert.ok(clips[1].src.endsWith(explosion));
  }
});

test('muestra la valoración correcta antes de la respuesta del rival', async () => {
  for (const [annotation, symbol, label] of [['!', '!', 'Jugada buena'], ['!!', '!!', 'Jugada brillante'], ['! {[%mejor]}', '★', 'La mejor jugada']]) {
    const { elements, calls, click, advance, badges } = await setup('1. e4' + annotation + ' e5 2. Nf3!');
    click(12); click(28);
    assert.match(elements.puzzleStatus.textContent, new RegExp(label));
    if (annotation === '!') {
      assert.equal(badges.children[0].getAttribute('class'), 'puzzle-good-badge');
      assert.equal(badges.children[0].children.length, 2);
      assert.equal(badges.children[0].children[0].getAttribute('fill'), '#1976d2');
      assert.equal(badges.children[0].children[1].textContent, symbol);
    } else {
      assert.equal(badges.children[0].children[1].textContent, symbol);
    }
    const brilliant = annotation === '!!';
    assert.ok(calls.some(call => call.type === 'sound' && call.name === (brilliant ? 'explosionStrong' : 'explosion')));
    assert.equal(elements.puzzleBoard.classList.contains('puzzle-board--shake-brilliant'), brilliant);
    assert.equal(elements.puzzleBoard.classList.contains('puzzle-board--shake-good'), !brilliant);
    advance(899);
    assert.match(elements.puzzleStatus.textContent, /rival responde/);
    advance(1);
    assert.equal(badges.children.length, 0);
    assert.match(elements.puzzleStatus.textContent, /Respuesta: 1\.\.\.e5/);
  }
});

test('cerrar durante la valoración completa la respuesta sin perder el progreso', async () => {
  const { elements, click, advance, badges } = await setup();
  click(12); click(28);
  elements.puzzleDialog.listeners.close();
  assert.equal(badges.children.length, 0);
  assert.match(elements.puzzleStatus.textContent, /Respuesta: 1\.\.\.e5/);
  advance(1000);
  click(6); click(21);
  assert.equal(elements.puzzleStatus.textContent, '');
  advance(1000);
  assert.match(elements.puzzleRewardLabel.textContent, /5 estrellas/);
});

test('el mate derriba al rey y las copas corresponden a las estrellas', async () => {
  const pgn = '[FEN "7k/8/5KQ1/8/8/8/8/8 w - - 0 1"]\n1. Qg7!';
  for (const [errors, medal, shape, caption] of [[0, 'oro', 'megacopa clandestina', 'Perfecto'], [1, 'plata', 'rey', 'Muy bien'], [2, 'bronce', 'dama', 'Bien'], [3, 'cobre', 'caballo', 'Pudiste'], [4, 'lata', 'peón', 'Resuelto'], [5, null, null, 'Resuelto']]) {
    const { elements, click, advance, images, calls } = await setup(pgn);
    for (let i = 0; i < errors; i++) { click(46); click(47); advance(1070); }
    click(46); click(54);
    assert.ok([...images.values()].some(image => image.classList.contains('puzzle-king--mate')));
    assert.equal(elements.puzzleReward.hidden, true);
    advance(1899);
    assert.equal(elements.puzzleReward.hidden, true);
    advance(1);
    assert.equal(elements.puzzleReward.hidden, false);
    assert.equal(elements.puzzleRewardCaption.textContent, caption);
    assert.equal(elements.puzzleStatus.textContent, '');
    if (medal) {
      assert.equal(elements.puzzleReward.getAttribute('data-medal'), medal);
      assert.match(elements.puzzleRewardLabel.textContent, new RegExp('Copa de ' + medal + ', ' + shape));
    } else {
      assert.equal(elements.puzzleReward.getAttribute('data-medal'), 'none');
    }
    assert.equal(calls.filter(call => call.type === 'sound').at(-1).name, errors === 0 ? 'perfect' : 'victory');
  }
});

test('reiniciar o cerrar cancela las animaciones y recompensas pendientes', async () => {
  const pgn = '[FEN "7k/8/5KQ1/8/8/8/8/8 w - - 0 1"]\n1. Qg7!';
  const { elements, click, advance, badges } = await setup(pgn);
  click(46); click(47);
  elements.puzzleReset.listeners.click();
  advance(2000);
  assert.equal(badges.children.length, 0);
  assert.equal(elements.puzzleStatus.textContent, '');
  click(46); click(54);
  elements.puzzleDialog.listeners.close();
  advance(2000);
  assert.equal(elements.puzzleReward.hidden, true);
});

test('una solución sin mate recibe copa sin derribar al rey', async () => {
  const { elements, click, advance, images } = await setup('1. e4!');
  click(12); click(36);
  assert.match(elements.puzzleStatus.textContent, /no es legal/);
  advance(1070);
  click(12); click(28);
  assert.equal(elements.puzzleStatus.textContent, '');
  assert.ok(![...images.values()].some(image => image.classList.contains('puzzle-king--mate')));
  advance(999);
  assert.equal(elements.puzzleReward.hidden, true);
  advance(1);
  assert.match(elements.puzzleRewardLabel.textContent, /Copa de oro/);
});
