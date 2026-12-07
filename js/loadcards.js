(function (G) {
  'use strict';

  var list = document.getElementById('activityCards');
  var staticGames = G.Partidas || {};
  var eventPieces = {
    'Copa Clandestina': 'rook',
    'Relámpago del Puerto': 'knight',
    'Junta Cerrando Mayo': 'queen',
    'Blitz en casa de Pedro': 'knight'
  };
  var versionNotes = {
    'Análisis serio': 'Técnico, con variantes',
    'Modo clandestino': 'Liviano, para disfrutar'
  };

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function addText(parent, tag, className, value) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = value || '';
    parent.appendChild(node);
    return node;
  }

  function formatDate(value) {
    var parts = String(value || '').split('-');
    var months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    if (parts.length !== 3) return value || '';
    return Number(parts[2]) + ' ' + months[Number(parts[1]) - 1] + ' ' + parts[0];
  }

  function safeLink(value) {
    if (!value) return null;
    try {
      var url = new URL(value, window.location.href);
      return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
    } catch (error) {
      return null;
    }
  }

  function gameId(row, index) {
    var match = Object.keys(staticGames).filter(function (id) {
      var source = staticGames[id];
      return source.grupo === row.grupo_version && source.version === row.nombre_version;
    })[0];
    return match || ('partida-' + String(row.id || index + 1));
  }

  function loadGames(rows) {
    var loaded = Object.create(null);
    var byActivity = Object.create(null);

    rows.forEach(function (row, index) {
      var id = gameId(row, index);
      var source = staticGames[id] || {};
      var game = Object.assign({}, source, {
        grupo: row.grupo_version || source.grupo || '',
        version: row.nombre_version || source.version || 'Análisis',
        versionNota: source.versionNota || versionNotes[row.nombre_version] || '',
        titulo: row.titulo || source.titulo || '',
        pgn: row.pgn,
        audio: safeLink(row.url_audio),
        orden: source.orden || index + 1
      });

      loaded[id] = game;
      if (row.actividad_id !== null) {
        var activityId = String(row.actividad_id);
        (byActivity[activityId] = byActivity[activityId] || []).push({
          id: id,
          version: game.version,
          versionNota: game.versionNota,
          orden: game.orden
        });
      }
    });

    G.Partidas = loaded;
    return byActivity;
  }

  function makeKind(activity) {
    var kind = document.createElement('span');
    kind.className = 'act__kind';

    if (activity.tipo === 'junta') {
      kind.classList.add('act__kind--dark');
      var dagger = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      dagger.setAttribute('viewBox', '0 0 24 60');
      dagger.setAttribute('aria-hidden', 'true');
      var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', '#dagger');
      dagger.appendChild(use);
      kind.appendChild(dagger);
      kind.appendChild(document.createTextNode('Junta clandestina'));
      return kind;
    }

    var piece = document.createElement('span');
    piece.className = 'act__ico';
    piece.setAttribute('data-piece', eventPieces[activity.titulo] || 'pawn');
    kind.appendChild(piece);

    var labels = {
      torneo: 'Torneo',
      partida_analizada: 'Partida analizada',
      clase: 'Curso',
      otro: 'Actividad'
    };
    kind.appendChild(document.createTextNode(labels[activity.tipo] || 'Actividad'));
    return kind;
  }

  function appendGameButtons(parent, games) {
    if (!games || !games.length) return;
    games.sort(function (a, b) { return a.orden - b.orden; });
    var buttons = document.createElement('div');
    buttons.className = 'act__btns';

    games.forEach(function (game, index) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = index ? 'act__btn act__btn--alt' : 'act__btn';
      button.setAttribute('data-analisis', game.id);
      var icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      icon.setAttribute('viewBox', '0 0 24 24');
      icon.setAttribute('fill', 'currentColor');
      icon.setAttribute('aria-hidden', 'true');
      var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'M8 5v14l11-7z');
      icon.appendChild(path);
      button.appendChild(icon);

      var text = document.createElement('span');
      text.appendChild(document.createTextNode(game.version));
      var note = document.createElement('small');
      note.textContent = game.versionNota;
      text.appendChild(note);
      button.appendChild(text);
      buttons.appendChild(button);
    });

    parent.appendChild(buttons);
  }

  function groupParticipants(rows) {
    var byActivity = Object.create(null);
    rows.forEach(function (row) {
      var id = String(row.actividad_id);
      (byActivity[id] = byActivity[id] || []).push(row);
    });
    return byActivity;
  }

  function appendParticipants(parent, participants) {
    if (!participants || !participants.length) return;
    var section = document.createElement('div');
    section.className = 'act__participants';
    addText(section, 'h4', 'act__participants-title', 'Participantes');
    var list = document.createElement('ul');
    list.className = 'act__participants-list';
    participants.forEach(function (participant) {
      var item = document.createElement('li');
      item.className = 'act__participant';
      var piece = document.createElement('span');
      piece.className = 'act__participant-piece';
      piece.setAttribute('data-piece', 'pawn');
      piece.setAttribute('data-member-username', participant.username);
      piece.setAttribute('aria-hidden', 'true');
      item.appendChild(piece);
      addText(item, 'span', 'act__participant-name', participant.nombre);
      if (participant.estado === 'ausente' || participant.estado === 'cancelado') {
        addText(item, 'span', 'act__participant-status', participant.estado === 'ausente' ? 'Ausente' : 'Cancelado');
      }
      list.appendChild(item);
    });
    section.appendChild(list);
    parent.appendChild(section);
  }

  function appendResources(parent, resources) {
    if (!resources || !resources.length) return;
    var section = document.createElement('div');
    section.className = 'act__resources';
    addText(section, 'h4', 'act__participants-title', 'Recursos');
    var list = document.createElement('ul');
    resources.forEach(function (resource) {
      if (typeof resource.url !== 'string' || !/^uploads\/recursos\/[a-f0-9]{32}\.[a-z0-9]+$/.test(resource.url)) return;
      var item = document.createElement('li');
      var link = document.createElement('a');
      link.href = resource.url;
      link.setAttribute('download', '');
      link.textContent = resource.titulo;
      item.appendChild(link);
      list.appendChild(item);
    });
    if (!list.firstChild) return;
    section.appendChild(list);
    parent.appendChild(section);
  }

  function renderActivities(activities, gamesByActivity, participantsByActivity, resourcesByActivity) {
    clear(list);

    if (!activities.length) {
      addText(list, 'li', 'loadcard__message', 'No hay actividades registradas.');
      list.setAttribute('aria-busy', 'false');
      return;
    }

    activities.forEach(function (activity, index) {
      var item = document.createElement('li');
      item.className = 'act rv' + (activity.tipo === 'partida_analizada' ? ' act--game' : '');
      item.setAttribute('data-from', index % 2 ? 'r' : 'l');

      var date = document.createElement('time');
      date.dateTime = activity.fecha;
      date.textContent = formatDate(activity.fecha);
      item.appendChild(date);

      var body = document.createElement('div');
      body.className = 'act__body';
      body.appendChild(makeKind(activity));
      addText(body, 'h3', '', activity.titulo);
      if (activity.descripcion) addText(body, 'p', '', activity.descripcion);
      if (activity.ubicacion_referencial) {
        addText(body, 'p', 'act__location', 'Ubicación referencial: ' + activity.ubicacion_referencial);
      }

      var href = safeLink(activity.url_referencia);
      if (href) {
        var link = document.createElement('a');
        link.href = href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = activity.titulo === 'Copa Clandestina'
          ? 'Publicación diario Concepción'
          : 'Ver más información';
        body.appendChild(link);
      }

      appendParticipants(body, participantsByActivity[String(activity.id)]);
      appendResources(body, resourcesByActivity[String(activity.id)]);
      appendGameButtons(body, gamesByActivity[String(activity.id)]);
      item.appendChild(body);
      list.appendChild(item);
    });

    list.setAttribute('aria-busy', 'false');
  }

  function showError() {
    clear(list);
    addText(list, 'li', 'loadcard__message', 'No se pudieron cargar las actividades. Intenta recargar la página.');
    list.setAttribute('aria-busy', 'false');
  }

  G.HomeDataPromise = fetch('api/home.php', {
    headers: { Accept: 'application/json' },
    cache: 'no-store'
  }).then(function (response) {
    return response.json().then(function (data) {
      if (!response.ok) throw new Error(data.error || 'Error HTTP ' + response.status);
      if (!data || !Array.isArray(data.members) || !Array.isArray(data.activities) ||
          !Array.isArray(data.participants) || !Array.isArray(data.games) || !Array.isArray(data.resources)) {
        throw new Error('La respuesta de la base de datos no tiene el formato esperado.');
      }
      return data;
    });
  }).then(function (data) {
    var gamesByActivity = loadGames(data.games);
    renderActivities(data.activities, gamesByActivity, groupParticipants(data.participants), groupParticipants(data.resources));
    return data;
  }).catch(function (error) {
    G.HomeDataError = error;
    if (window.console) console.error('[loadcards] No se pudieron cargar los datos:', error);
    showError();
    throw error;
  });
})(window.GC = window.GC || {});
