const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup(blocked = false, initialCookies = []) {
  const store = new Map(initialCookies), events = {};
  const elements = {};
  for (const id of ['cookieBanner', 'cookieStatus', 'cookieAccept', 'cookieReject', 'cookieSettings']) {
    elements[id] = { hidden: id === 'cookieBanner', textContent: '', addEventListener(type, cb) { this[type] = cb; }, focus() {} };
  }
  const document = {
    getElementById: id => elements[id],
    dispatchEvent: event => { events[event.type] = event.detail; },
    get cookie() { return Array.from(store, ([k, v]) => k + '=' + v).join('; '); },
    set cookie(value) {
      if (blocked) return;
      const [pair, ...attrs] = value.split(';');
      const index = pair.indexOf('='), key = pair.slice(0, index), content = pair.slice(index + 1);
      if (attrs.some(a => a.trim() === 'Max-Age=0')) store.delete(key);
      else store.set(key, content);
    }
  };
  const window = {};
  class CustomEvent { constructor(type, data) { this.type = type; this.detail = data.detail; } }
  vm.runInNewContext(fs.readFileSync('js/cookies.js', 'utf8'), { window, document, CustomEvent, location: { protocol: 'https:' }, console });
  return { elements, store, cookies: window.GC.Cookies, events };
}

test('sin consentimiento no guarda resultados; rechazar guarda solo la elección', () => {
  const { elements, store, cookies } = setup();
  assert.equal(elements.cookieBanner.hidden, false);
  assert.equal(cookies.saveResult('resultado'), false);
  assert.equal(cookies.saveSound(true), false);
  assert.equal(cookies.readSound(), null);
  assert.equal(store.size, 0);
  elements.cookieReject.click();
  assert.equal(cookies.accepted(), false);
  assert.equal(store.has('gc_cookie_consent_v2'), true);
  assert.equal(store.has('gc_puzzle_result'), false);
});

test('aceptar permite guardar resultados y revocar los elimina', () => {
  const { elements, store, cookies, events } = setup();
  elements.cookieAccept.click();
  assert.equal(events['gc:cookie-consent'], 'accepted');
  assert.equal(cookies.saveResult('resultado'), true);
  assert.equal(cookies.readResult(), 'resultado');
  assert.equal(cookies.saveSound(true), true);
  assert.equal(cookies.readSound(), 'muted');
  assert.equal(cookies.saveSound(false), true);
  assert.equal(cookies.readSound(), 'on');
  elements.cookieSettings.click();
  elements.cookieReject.click();
  assert.equal(store.has('gc_puzzle_result'), false);
  assert.equal(store.has('gc_puzzle_sound'), false);
  assert.equal(cookies.readResult(), null);
  assert.equal(cookies.readSound(), null);
});

test('informa si el navegador bloquea guardar la elección', () => {
  const { elements, cookies } = setup(true);
  elements.cookieAccept.click();
  assert.equal(elements.cookieBanner.hidden, false);
  assert.match(elements.cookieStatus.textContent, /no permitió/);
  assert.equal(cookies.accepted(), false);
});

test('solicita consentimiento nuevamente para el nuevo uso de visitas', () => {
  const { elements, cookies } = setup(false, [['gc_cookie_consent', 'accepted']]);
  assert.equal(elements.cookieBanner.hidden, false);
  assert.equal(cookies.accepted(), false);
});
