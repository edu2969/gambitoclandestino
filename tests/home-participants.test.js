const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

class Element {
  constructor(tagName) {
    this.tagName = tagName;
    this.children = [];
    this.attributes = {};
    this.textContent = '';
    this.className = '';
  }
  appendChild(child) { this.children.push(child); return child; }
  removeChild(child) { this.children.splice(this.children.indexOf(child), 1); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  get firstChild() { return this.children[0] || null; }
}

function find(node, className) {
  if (node.className === className) return node;
  for (const child of node.children || []) {
    const result = find(child, className);
    if (result) return result;
  }
  return null;
}

async function render(data) {
  const list = new Element('ol');
  const document = {
    getElementById: () => list,
    createElement: tag => new Element(tag),
    createElementNS: (_, tag) => new Element(tag),
    createTextNode: text => ({ textContent: text })
  };
  const window = { GC: {}, location: { href: 'https://example.test/' }, console };
  const fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve(data) });
  vm.runInNewContext(fs.readFileSync('js/loadcards.js', 'utf8'), { window, document, fetch, URL });
  await window.GC.HomeDataPromise;
  return list;
}

test('muestra participantes en su actividad, con nombres seguros y estados relevantes', async () => {
  const list = await render({
    members: [],
    activities: [
      { id: 1, titulo: 'Con participantes', tipo: 'torneo', fecha: '2026-01-01' },
      { id: 2, titulo: 'Sin participantes', tipo: 'otro', fecha: '2026-01-02' }
    ],
    participants: [
      { actividad_id: 1, username: 'fundador-elias', nombre: '<b>Elías</b>', estado: 'asistio' },
      { actividad_id: 1, username: 'otro', nombre: 'Pedro', estado: 'cancelado' }
    ],
    games: [],
    resources: []
  });

  const group = find(list.children[0], 'act__participants-list');
  assert.equal(group.children.length, 2);
  assert.equal(find(group.children[0], 'act__participant-name').textContent, '<b>Elías</b>');
  assert.equal(find(group.children[0], 'act__participant-piece').attributes['data-member-username'], 'fundador-elias');
  assert.equal(find(group.children[1], 'act__participant-status').textContent, 'Cancelado');
  assert.equal(find(list.children[1], 'act__participants'), null);
});

test('muestra recursos locales seguros en la actividad correspondiente', async () => {
  const list = await render({
    members: [],
    activities: [{ id: 1, titulo: 'Con recursos', tipo: 'otro', fecha: '2026-01-01' }],
    participants: [],
    games: [],
    resources: [
      { actividad_id: 1, titulo: 'Guía', url: 'uploads/recursos/0123456789abcdef0123456789abcdef.pdf' },
      { actividad_id: 1, titulo: 'Inválido', url: 'javascript:alert(1)' }
    ]
  });
  const section = find(list.children[0], 'act__resources');
  const links = section.children[1].children;
  assert.equal(links.length, 1);
  assert.equal(links[0].children[0].textContent, 'Guía');
  assert.equal(links[0].children[0].href, 'uploads/recursos/0123456789abcdef0123456789abcdef.pdf');
});
