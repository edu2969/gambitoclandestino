(function (G) {
  'use strict';

  var sounds = {
    error: [[330, 0, .13], [220, .13, .22]],
    correct: [[523, 0, .12], [659, .12, .18]],
    victory: [[523, 0, .14], [659, .14, .14], [784, .28, .14], [1047, .42, .42]]
  };

  function create(reportError) {
    var context = null, muted = false, voices = [], generation = 0;

    function stop() {
      generation++;
      var active = voices;
      voices = [];
      active.forEach(function (voice) { voice.stop(); });
    }

    function fail(error) {
      console.error('[problema] No se pudo reproducir el sonido:', error);
      reportError('No se pudo reproducir el sonido en este navegador.');
    }

    function schedule(notes) {
      var start = context.currentTime;
      notes.forEach(function (note) {
        var oscillator = context.createOscillator(), gain = context.createGain();
        var at = start + note[1], end = at + note[2];
        oscillator.type = 'triangle';
        oscillator.frequency.setValueAtTime(note[0], at);
        gain.gain.setValueAtTime(.0001, at);
        gain.gain.exponentialRampToValueAtTime(.075, at + .015);
        gain.gain.exponentialRampToValueAtTime(.0001, end);
        oscillator.connect(gain); gain.connect(context.destination);
        oscillator.onended = function () {
          voices = voices.filter(function (voice) { return voice !== oscillator; });
          oscillator.disconnect(); gain.disconnect();
        };
        oscillator.start(at);
        oscillator.stop(end);
        voices.push(oscillator);
      });
    }

    function play(name) {
      if (muted) return;
      if (!sounds[name]) throw new Error('Sonido de problema desconocido: ' + name);
      stop();
      var request = generation;
      try {
        var AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) throw new Error('Web Audio no está disponible.');
        if (!context) context = new AudioContext();
        if (context.state === 'suspended') {
          context.resume().then(function () {
            if (!muted && generation === request) {
              try { schedule(sounds[name]); } catch (error) { stop(); fail(error); }
            }
          }, fail);
        } else {
          schedule(sounds[name]);
        }
      } catch (error) {
        stop();
        fail(error);
      }
    }

    return {
      play: play,
      stop: stop,
      setMuted: function (value) { muted = value; if (muted) stop(); }
    };
  }

  G.ProblemaSonido = { create: create };
})(window.GC = window.GC || {});
