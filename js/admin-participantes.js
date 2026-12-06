(function () {
  'use strict';

  var editor = document.querySelector('[data-participants]');
  if (!editor) return;

  var input = editor.querySelector('#participant-search');
  var list = editor.querySelector('#participant-options');
  var options = Array.prototype.slice.call(list.querySelectorAll('[role="option"]'));
  var selected = editor.querySelector('[data-participant-selected]');
  var addButton = editor.querySelector('[data-participant-add]');
  var feedback = editor.querySelector('[data-participant-feedback]');
  var choice = null;
  var active = -1;
  var visible = [];

  function normalized(text) {
    return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().trim();
  }

  function alreadySelected(id) {
    return Array.prototype.some.call(selected.children, function (item) { return item.dataset.id === id; });
  }

  function close() {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    options.forEach(function (option) { option.setAttribute('aria-selected', 'false'); });
    active = -1;
  }

  function highlight(index) {
    if (!visible.length) return;
    active = (index + visible.length) % visible.length;
    options.forEach(function (option) { option.setAttribute('aria-selected', 'false'); });
    visible[active].setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', visible[active].id);
    visible[active].scrollIntoView({ block: 'nearest' });
  }

  function search() {
    var term = normalized(input.value);
    choice = null;
    visible = [];
    options.forEach(function (option) {
      var matches = term && normalized(option.dataset.search).indexOf(term) !== -1 && !alreadySelected(option.dataset.id);
      option.hidden = !matches;
      if (matches) visible.push(option);
    });
    close();
    feedback.textContent = term && !visible.length ? 'No se encontraron miembros disponibles.' : '';
    if (visible.length) {
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
    }
  }

  function choose(option) {
    choice = option;
    input.value = option.dataset.name;
    feedback.textContent = 'Seleccionado: ' + option.dataset.name + '. Pulsa Agregar o Enter.';
    close();
    input.focus();
  }

  function add() {
    if (!choice || alreadySelected(choice.dataset.id)) {
      feedback.textContent = 'Selecciona un miembro de los resultados.';
      input.focus();
      return;
    }
    var item = document.createElement('li');
    item.className = 'participant';
    item.dataset.id = choice.dataset.id;
    var hidden = document.createElement('input');
    hidden.type = 'hidden';
    hidden.name = 'participantes[]';
    hidden.value = choice.dataset.id;
    var name = document.createElement('span');
    name.textContent = choice.dataset.name;
    var remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'participant__remove';
    remove.setAttribute('aria-label', 'Quitar a ' + choice.dataset.name);
    remove.textContent = '×';
    item.appendChild(hidden);
    item.appendChild(choice.querySelector('.participant__avatar').cloneNode(true));
    item.appendChild(name);
    item.appendChild(remove);
    selected.appendChild(item);
    feedback.textContent = choice.dataset.name + ' agregado. Guarda la actividad para confirmar.';
    choice = null;
    input.value = '';
    close();
    input.focus();
  }

  input.addEventListener('input', search);
  input.addEventListener('keydown', function (event) {
    if (event.key === 'ArrowDown' && visible.length && !list.hidden) {
      event.preventDefault();
      highlight(active + 1);
    } else if (event.key === 'ArrowUp' && visible.length && !list.hidden) {
      event.preventDefault();
      highlight(active < 0 ? visible.length - 1 : active - 1);
    } else if (event.key === 'Escape') {
      close();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (!choice && !list.hidden && visible.length) choose(visible[active < 0 ? 0 : active]);
      add();
    }
  });
  list.addEventListener('mousedown', function (event) { event.preventDefault(); });
  list.addEventListener('click', function (event) {
    var option = event.target.closest('[role="option"]');
    if (option && !option.hidden) choose(option);
  });
  addButton.addEventListener('click', add);
  selected.addEventListener('click', function (event) {
    var button = event.target.closest('.participant__remove');
    if (!button) return;
    var item = button.closest('.participant');
    var name = button.getAttribute('aria-label').replace(/^Quitar a /, '');
    item.remove();
    feedback.textContent = name + ' quitado. Guarda la actividad para confirmar.';
  });
  editor.addEventListener('error', function (event) {
    if (event.target.tagName === 'IMG') event.target.hidden = true;
  }, true);
  Array.prototype.forEach.call(editor.querySelectorAll('.participant__avatar img'), function (image) {
    if (image.complete && !image.naturalWidth) image.hidden = true;
  });
}());
