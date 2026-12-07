const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const window = {};
vm.runInNewContext(fs.readFileSync('js/pgn.js', 'utf8'), { window });
const PGN = window.GC.PGN;

test('lee una posición FEN y numera correctamente al comenzar con negras', () => {
  const game = PGN.parse('[FEN "4k3/8/8/8/8/8/4P3/4K3 b - - 0 23"]\n23... Kf7 24. e4');
  assert.equal(game.root.pos.turn, 'b');
  assert.equal(game.nodes[1].label, '23...Kf7');
  assert.equal(game.nodes[2].label, '24.e4');
  assert.equal(game.nodes[2].pos.b[PGN.sq('e4')].t, 'p');
});

test('conserva la numeración y posición inicial de partidas sin FEN', () => {
  const game = PGN.parse('1. e4 e5 2. Nf3');
  assert.equal(game.nodes[3].label, '2.Nf3');
  assert.equal(game.root.pos.b[PGN.sq('e2')].t, 'p');
});

test('admite captura al paso y anotaciones en variantes desde FEN', () => {
  const game = PGN.parse('[FEN "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 20"]\n20. exd6! (20. Kf2?)');
  assert.equal(game.nodes[1].pos.b[PGN.sq('d5')], null);
  assert.equal(game.nodes[1].nags[0], 1);
  assert.equal(game.root.children[1].nags[0], 2);
});

test('rechaza FEN mal formado y sin reyes', () => {
  assert.throws(() => PGN.parse('[FEN ""]'), /FEN inválida/);
  assert.throws(() => PGN.parse('[FEN "8/8/8/8/8/8/8/8 w - - 0 1"]'), /FEN inválida/);
  assert.throws(() => PGN.parse('[FEN "4k3/8/8/8/8/8/8/4K4 w - - 0 1"]'), /FEN inválida/);
  assert.throws(() => PGN.parse('[FEN "4k3/8/8/8/8/8/8/4K3 b - e6 0 1"]'), /FEN inválida/);
  assert.throws(() => PGN.parse('[FEN "4k3/8/8/8/8/8/8/4K3 w - d6 0 1"]'), /FEN inválida/);
});

test('respeta derechos y casillas atacadas al enrocar desde FEN', () => {
  const valid = PGN.parse('[FEN "4k3/8/8/8/8/8/8/4K2R w K - 0 1"]\n1. O-O');
  assert.equal(valid.nodes[1].pos.b[PGN.sq('g1')].t, 'k');
  assert.equal(valid.nodes[1].pos.b[PGN.sq('f1')].t, 'r');
  assert.throws(() => PGN.parse('[FEN "4k3/8/8/8/8/8/8/4K2R w - - 0 1"]\n1. O-O'), /Jugada ilegal/);
  assert.throws(() => PGN.parse('[FEN "4kr2/8/8/8/8/8/8/4K2R w K - 0 1"]\n1. O-O'), /Jugada ilegal/);
});

test('distingue jaque mate real de jaque con escape y ahogado', () => {
  const mate = PGN.parse('[FEN "7k/8/5KQ1/8/8/8/8/8 w - - 0 1"]\n1. Qg7!');
  const check = PGN.parse('[FEN "4k3/8/8/8/8/8/4R3/4K3 b - - 0 1"]');
  const stalemate = PGN.parse('[FEN "7k/5K2/6Q1/8/8/8/8/8 b - - 0 1"]');
  assert.equal(PGN.isCheckmate(mate.nodes[1].pos), true);
  assert.equal(PGN.isCheckmate(check.root.pos), false);
  assert.equal(PGN.isCheckmate(stalemate.root.pos), false);
});
