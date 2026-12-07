(function () {
  'use strict';
  var form = document.querySelector('[data-problem-editor]');
  if (!form) return;
  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var error = form.querySelector('[data-problem-error]');
    var submit = form.querySelector('button[type="submit"], button:not([type])');
    submit.disabled = true;
    var file = form.elements.archivo_pgn.files[0];
    var data = file ? file.text() : Promise.resolve(form.elements.pgn.value);
    data.then(function (pgn) {
      window.GC.ProblemaReglas.parse(pgn);
      error.textContent = '';
      form.submit();
    }).catch(function (failure) {
      submit.disabled = false;
      error.textContent = 'No se pudo validar el PGN: ' + failure.message;
      error.focus();
    });
  });
}());
