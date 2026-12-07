(function (G) {
  'use strict';

  function correct(node) {
    return (node.nags.indexOf(1) !== -1 || node.nags.indexOf(3) !== -1) &&
      node.nags.indexOf(2) === -1 && node.nags.indexOf(4) === -1;
  }

  function quality(node) {
    if (node.comment.indexOf('[%mejor]') !== -1) return 'mejor';
    return node.nags.indexOf(3) !== -1 ? 'brillante' : 'buena';
  }

  function parse(pgn) {
    var game = G.PGN.parse(pgn);
    game.nodes.slice(1).forEach(function (node) {
      if (!G.PGN.canMove(node.parent.pos, node.from, node.to, node.promo)) {
        throw new Error('Jugada ilegal en el problema: ' + node.label);
      }
      if (node.nags.some(function (n) { return n === 1 || n === 3; }) &&
          node.nags.some(function (n) { return n === 2 || n === 4; })) {
        throw new Error('Una jugada no puede ser correcta y errónea a la vez: ' + node.label);
      }
      if (node.comment.indexOf('[%mejor]') !== -1 && !correct(node)) {
        throw new Error('La marca [%mejor] requiere una jugada correcta marcada con ! o !!: ' + node.label);
      }
    });
    game.nodes.forEach(function (node) {
      var seen = Object.create(null);
      node.children.forEach(function (child) {
        var key = child.from + ':' + child.to + ':' + (child.promo || '');
        if (seen[key]) throw new Error('Jugada duplicada en la misma posición: ' + child.label);
        seen[key] = true;
      });
    });
    if (!game.root.children.some(correct)) throw new Error('Marca al menos una primera jugada correcta con ! o !!.');
    function checkTurn(node) {
      var answers = node.children.filter(correct);
      if (node.children.length && !answers.length) throw new Error('Falta una respuesta correcta después de ' + (node.label || 'la posición inicial') + '.');
      answers.forEach(function (answer) {
        if (answer.children.length) checkTurn(answer.children[0]);
      });
    }
    checkTurn(game.root);
    return game;
  }

  function stars(errors) {
    return errors > 4 ? 0 : 5 - errors;
  }

  G.ProblemaReglas = { parse: parse, correct: correct, quality: quality, stars: stars };
})(window.GC = window.GC || {});
