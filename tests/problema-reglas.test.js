const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const window = {};
const context = vm.createContext({ window });
for (const file of ['js/pgn.js', 'js/problema-reglas.js']) {
  vm.runInContext(fs.readFileSync(file, 'utf8'), context);
}
const P = window.GC.PGN;
const rules = window.GC.ProblemaReglas;

test('el ejemplo FEN distingue la respuesta correcta de una variante errónea', () => {
  const game = rules.parse('[FEN "7k/8/5KQ1/8/8/8/8/8 w - - 0 1"]\n1. Qg7#! (1. Qh6+? Kg8) *');
  assert.equal(rules.correct(game.root.children[0]), true);
  assert.equal(rules.correct(game.root.children[1]), false);
  assert.equal(P.canMove(game.root.pos, P.sq('g6'), P.sq('g7'), null), true);
  assert.equal(P.canMove(game.root.pos, P.sq('g6'), P.sq('e7'), null), false);
});

test('valida secuencias de varias jugadas y exige una respuesta correcta en cada turno', () => {
  assert.equal(rules.parse('1. e4! e5 2. Nf3!').nodes.length, 4);
  assert.throws(() => rules.parse('1. e4! e5 2. Nf3?'), /Falta una respuesta correcta/);
  assert.throws(() => rules.parse('1. e4 e5'), /primera jugada correcta/);
  assert.throws(() => rules.parse('1. e4 $1 $2'), /correcta y errónea/);
  assert.throws(() => rules.parse('1. e4! (1. d4!'), /Variante PGN sin cerrar/);
  assert.throws(() => rules.parse('1. e4! (1. e4?)'), /Jugada duplicada/);
});

test('comprueba promociones, enroque y jugadas ilegales sin penalizarlas', () => {
  const promotion = P.parse('[FEN "4k3/P7/8/8/8/8/8/4K3 w - - 0 1"]').root.pos;
  assert.equal(P.canMove(promotion, P.sq('a7'), P.sq('a8'), 'q'), true);
  assert.equal(P.canMove(promotion, P.sq('a7'), P.sq('a8'), null), false);
  assert.equal(P.canMove(promotion, P.sq('e1'), P.sq('e2'), 'q'), false);
  const castle = P.parse('[FEN "4k3/8/8/8/8/8/8/4K2R w K - 0 1"]').root.pos;
  assert.equal(P.canMove(castle, P.sq('e1'), P.sq('g1'), null), true);
  assert.equal(P.canMove(P.startPos(), P.sq('e2'), P.sq('e5'), null), false);
});

test('la escala premia con una estrella por cuatro errores y cero desde cinco', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(rules.stars), [5, 4, 3, 2, 1, 0]);
});

test('distingue jugada buena, brillante y mejor marcada en el PGN', () => {
  const game = rules.parse('1. e4! {[%mejor]} (1. d4!!) (1. Nf3!)');
  assert.deepEqual(Array.from(game.root.children, rules.quality), ['mejor', 'brillante', 'buena']);
  assert.throws(() => rules.parse('1. e4 {[%mejor]} (1. d4!)'), /requiere una jugada correcta/);
});
