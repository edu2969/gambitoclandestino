const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

async function setup() {
  function element() {
    const parts = {
      '.visit-counter__digits': { textContent: '', children: [], appendChild(child) { this.children.push(child); } },
      '.visit-counter__accessible': { textContent: '' },
      '.visit-counter__error': { textContent: '' }
    };
    return { hidden: false, parts, querySelector: selector => parts[selector] };
  }
  const site = element(), puzzle = element(), dialog = { open: false };
  const listeners = {}, calls = [];
  let accepted = false, fail = false;
  const document = {
    getElementById: id => ({ siteVisits: site, puzzleVisits: puzzle, puzzleDialog: dialog })[id],
    createElement: () => ({}),
    addEventListener: (type, cb) => { listeners[type] = cb; }
  };
  const window = { GC: { Cookies: { accepted: () => accepted } } };
  const fetch = async (url, options) => {
    const params = options.body || new URLSearchParams(url.split('?')[1]);
    calls.push({ method: options.method || 'GET', scope: params.get('scope'), id: params.get('id') });
    if (fail) throw new Error('red');
    return { ok: true, json: async () => ({ total: '12', cleared: true }) };
  };
  vm.runInNewContext(fs.readFileSync('js/visitas.js', 'utf8'), { window, document, fetch, URLSearchParams, console });
  const flush = () => new Promise(resolve => setImmediate(resolve));
  await flush();
  return {
    site, puzzle, dialog, calls, visitas: window.GC.Visitas, flush,
    choose(value) { accepted = value === 'accepted'; listeners['gc:cookie-consent']({ detail: value }); },
    fail() { fail = true; }
  };
}

test('muestra totales sin contar hasta aceptar y cuenta el problema abierto', async () => {
  const s = await setup();
  assert.equal(s.calls[0].method, 'GET');
  assert.equal(s.site.parts['.visit-counter__accessible'].textContent, 'Visitas al sitio: 12.');
  assert.equal(s.site.parts['.visit-counter__digits'].children.map(d => d.textContent).join(''), '000012');
  s.dialog.open = true;
  s.visitas.showProblem(42);
  await s.flush();
  assert.deepEqual(s.calls[1], { method: 'GET', scope: 'problem', id: '42' });
  assert.equal(s.puzzle.parts['.visit-counter__accessible'].textContent, 'Visitante clandestino número: 12.');
  s.choose('accepted');
  await s.flush();
  assert.deepEqual(s.calls.slice(2), [
    { method: 'POST', scope: 'site', id: null },
    { method: 'POST', scope: 'problem', id: '42' }
  ]);
  s.choose('rejected');
  await s.flush();
  assert.deepEqual(s.calls[4], { method: 'POST', scope: 'clear', id: null });
});

test('oculta el contador anterior y muestra errores en lugar de cifras incorrectas', async () => {
  const s = await setup();
  s.visitas.showProblem(1);
  await s.flush();
  s.visitas.clearProblemView();
  assert.equal(s.puzzle.hidden, true);
  s.fail();
  s.visitas.showProblem(2);
  await s.flush();
  assert.match(s.puzzle.parts['.visit-counter__error'].textContent, /No se pudo cargar/);
});
