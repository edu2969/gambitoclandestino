const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup(state = 'running') {
  const voices = [], errors = [], clips = [];
  let resume;
  const param = () => ({ setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  class Audio {
    constructor(src) {
      this.src = src;
      this.readyState = 1;
      this.currentTime = 0;
      this.paused = 0;
      this.played = 0;
      this.onended = null;
      clips.push(this);
    }
    play() { this.played++; return Promise.resolve(); }
    pause() { this.paused++; }
    finish() { if (this.onended) this.onended(); }
  }
  class AudioContext {
    constructor() { this.state = state; this.currentTime = 0; this.destination = {}; }
    createOscillator() {
      const voice = { frequency: param(), stopped: 0, connect() {}, disconnect() {}, start() {},
        stop() { this.stopped++; } };
      voices.push(voice);
      return voice;
    }
    createGain() { return { gain: param(), connect() {}, disconnect() {} }; }
    resume() { return new Promise(resolve => { resume = resolve; }); }
  }
  const window = { Audio, AudioContext };
  vm.runInNewContext(fs.readFileSync('js/problema-sonido.js', 'utf8'), { window, console });
  return { sound: window.GC.ProblemaSonido.create(message => errors.push(message)),
    voices, errors, clips, resume: () => resume() };
}

test('reproduce efectos distintos y mute detiene y bloquea los sonidos', () => {
  const { sound, voices } = setup();
  sound.play('error');
  assert.equal(voices.length, 2);
  sound.play('correct');
  assert.equal(voices.length, 4);
  assert.equal(voices[0].stopped, 2);
  sound.play('victory');
  assert.equal(voices.length, 8);
  sound.setMuted(true);
  assert.equal(voices[7].stopped, 2);
  sound.play('correct');
  assert.equal(voices.length, 8);
  sound.setMuted(false);
  sound.play('correct');
  assert.equal(voices.length, 10);
});

test('mute cancela sonidos pendientes de reanudar el contexto', async () => {
  const { sound, voices, resume } = setup('suspended');
  sound.play('victory');
  sound.setMuted(true);
  resume();
  await Promise.resolve();
  assert.equal(voices.length, 0);
});

test('reproduce los archivos de explosión con volumen distinto y mute los detiene', () => {
  const { sound, clips } = setup();
  sound.play('explosion');
  assert.equal(clips.length, 1);
  assert.equal(clips[0].src, 'assets/sounds/explosion_03.mp3');
  assert.equal(clips[0].volume, .45);
  sound.play('explosionStrong');
  assert.equal(clips.length, 2);
  assert.equal(clips[1].src, 'assets/sounds/explosion_04.mp3');
  assert.equal(clips[1].volume, .9);
  assert.equal(clips[0].paused, 1);
  assert.equal(clips[0].currentTime, 0);
  sound.setMuted(true);
  assert.equal(clips[1].paused, 1);
  assert.equal(clips[1].currentTime, 0);
});

test('capture usa su mp3 y espera a que termine antes de ejecutar el callback', () => {
  const { sound, clips } = setup();
  let completed = 0;
  sound.play('capture', () => { completed++; });
  assert.equal(clips[0].src, 'assets/sounds/capture_01.mp3');
  assert.equal(completed, 0);
  clips[0].finish();
  assert.equal(completed, 1);

  sound.play('capture', () => { completed++; });
  sound.setMuted(true);
  assert.equal(completed, 2);
});

test('perfect usa el audio de la megacopa y respeta silencio', () => {
  const { sound, clips } = setup();
  sound.play('perfect');
  assert.equal(clips[0].src, 'assets/sounds/perfect.mp3');
  assert.equal(clips[0].played, 1);
  sound.setMuted(true);
  assert.equal(clips[0].paused, 1);
  sound.play('perfect');
  assert.equal(clips.length, 1);
});

test('notifica cuando Web Audio no está disponible', () => {
  const window = {}, errors = [];
  vm.runInNewContext(fs.readFileSync('js/problema-sonido.js', 'utf8'), { window, console: { error() {} } });
  window.GC.ProblemaSonido.create(message => errors.push(message)).play('correct');
  assert.match(errors[0], /No se pudo reproducir/);
});
