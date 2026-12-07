const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup(state = 'running') {
  const voices = [], errors = [];
  let resume;
  const param = () => ({ setValueAtTime() {}, exponentialRampToValueAtTime() {} });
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
  const window = { AudioContext };
  vm.runInNewContext(fs.readFileSync('js/problema-sonido.js', 'utf8'), { window, console });
  return { sound: window.GC.ProblemaSonido.create(message => errors.push(message)),
    voices, errors, resume: () => resume() };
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

test('notifica cuando Web Audio no está disponible', () => {
  const window = {}, errors = [];
  vm.runInNewContext(fs.readFileSync('js/problema-sonido.js', 'utf8'), { window, console: { error() {} } });
  window.GC.ProblemaSonido.create(message => errors.push(message)).play('correct');
  assert.match(errors[0], /No se pudo reproducir/);
});
