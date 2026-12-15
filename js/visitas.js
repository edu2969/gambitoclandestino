(function (G) {
  'use strict';
  var site = document.getElementById('siteVisits');
  var puzzle = document.getElementById('puzzleVisits');
  var dialog = document.getElementById('puzzleDialog');
  var problemId = null;
  var queue = Promise.resolve();

  function display(element, total, label) {
    if (typeof total !== 'string' || !/^[0-9]+$/.test(total)) throw new Error('Total de visitas inválido.');
    var digits = element.querySelector('.visit-counter__digits');
    digits.textContent = '';
    total.padStart(6, '0').split('').forEach(function (number) {
      var digit = document.createElement('span');
      digit.className = 'visit-counter__digit';
      digit.textContent = number;
      digits.appendChild(digit);
    });
    element.querySelector('.visit-counter__accessible').textContent = label + ': ' + total + '.';
    element.querySelector('.visit-counter__error').textContent = '';
  }

  function request(scope, id, element, label) {
    queue = queue.then(function () {
      var params = new URLSearchParams({ scope: scope });
      if (id !== null) params.set('id', String(id));
      var options = { headers: { Accept: 'application/json' }, cache: 'no-store' };
      var url = 'api/visitas.php';
      if (scope === 'clear' || G.Cookies.accepted()) {
        options.method = 'POST';
        options.body = params;
      } else {
        url += '?' + params.toString();
      }
      return fetch(url, options).then(function (response) {
        return response.json().then(function (data) {
          if (!response.ok) throw new Error(data.error || 'Error HTTP ' + response.status);
          return data;
        });
      }).then(function (data) {
        if (scope !== 'clear' && (scope !== 'problem' || String(problemId) === String(id))) {
          display(element, data.total, label);
        }
      }).catch(function (error) {
        console.error('[visitas] ' + error.message);
        if (scope === 'problem' && String(problemId) !== String(id)) return;
        element.querySelector('.visit-counter__digits').textContent = '';
        element.querySelector('.visit-counter__accessible').textContent = '';
        element.querySelector('.visit-counter__error').textContent = scope === 'clear'
          ? 'No se pudieron eliminar las cookies de visitas. Revisa la configuración del navegador.'
          : 'No se pudo cargar el contador de visitas.';
      });
    });
  }

  function showProblem(id) {
    problemId = String(id);
    puzzle.hidden = false;
    request('problem', problemId, puzzle, 'Visitante clandestino número');
  }

  G.Visitas = {
    showProblem: showProblem,
    clearProblemView: function () {
      problemId = null;
      puzzle.hidden = true;
      puzzle.querySelector('.visit-counter__digits').textContent = '';
      puzzle.querySelector('.visit-counter__error').textContent = '';
      puzzle.querySelector('.visit-counter__accessible').textContent = 'Cargando visitas al problema.';
    }
  };
  document.addEventListener('gc:cookie-consent', function (event) {
    if (event.detail === 'accepted') {
      request('site', null, site, 'Visitas al sitio');
      if (dialog.open && problemId !== null) showProblem(problemId);
    } else {
      request('clear', null, site, '');
    }
  });
  request('site', null, site, 'Visitas al sitio');
})(window.GC = window.GC || {});
