(function (G) {
  'use strict';

  var sounds = {
    error: [[330, 0, .13], [220, .13, .22]],
    correct: [[523, 0, .12], [659, .12, .18]],
    victory: [[523, 0, .14], [659, .14, .14], [784, .28, .14], [1047, .42, .42]]
  };
  var audioFiles = {
    explosion: { src: 'assets/sounds/explosion_03.mp3', volume: .45 },
    explosionStrong: { src: 'assets/sounds/explosion_04.mp3', volume: .9 },
    capture: { src: 'assets/sounds/capture_01.mp3', volume: .75 },
    perfect: { src: 'assets/sounds/perfect.mp3', volume: .9 }
  };

  function create(reportError) {
    var context = null, muted = false, voices = [], clips = [], generation = 0;

    function track(voice, cleanup) {
      voice.onended = function () {
        voices = voices.filter(function (active) { return active !== voice; });
        cleanup();
      };
      voices.push(voice);
    }

    function stop(finishClips) {
      generation++;
      var active = voices;
      voices = [];
      active.forEach(function (voice) { voice.stop(); });
      var activeClips = clips;
      clips = [];
      activeClips.forEach(function (activeClip) {
        activeClip.audio.pause();
        if (activeClip.audio.readyState > 0) activeClip.audio.currentTime = 0;
        activeClip.audio.onended = null;
        if (finishClips) activeClip.finish(true);
      });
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
        track(oscillator, function () { oscillator.disconnect(); gain.disconnect(); });
        oscillator.start(at);
        oscillator.stop(end);
      });
    }

    function playClip(name, request, onended) {
      var source = audioFiles[name], clip = new window.Audio(source.src);
      var completed = false;
      var activeClip = { audio: clip, finish: finish };
      clips.push(activeClip);
      function finish(force) {
        if (completed || (!force && (muted || generation !== request))) return;
        completed = true;
        clips = clips.filter(function (active) { return active !== activeClip; });
        if (typeof onended === 'function') onended();
      }
      clip.preload = 'auto';
      clip.volume = source.volume;
      clip.onended = function () { finish(false); };
      if (clip.readyState > 0) clip.currentTime = 0;
      var playback = clip.play();
      if (playback && typeof playback.catch === 'function') {
        playback.catch(function (error) {
          if (!muted && generation === request) {
            fail(error);
            finish(false);
          }
        });
      }
    }

    function play(name, onended) {
      if (muted) {
        if (typeof onended === 'function') onended();
        return;
      }
      if (!sounds[name] && !audioFiles[name]) throw new Error('Sonido de problema desconocido: ' + name);
      stop();
      var request = generation;
      if (audioFiles[name]) {
        try { playClip(name, request, onended); } catch (error) {
          stop();
          fail(error);
          if (typeof onended === 'function') onended();
        }
        return;
      }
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
      setMuted: function (value) { muted = value; if (muted) stop(true); }
    };
  }

  G.ProblemaSonido = { create: create };
})(window.GC = window.GC || {});
