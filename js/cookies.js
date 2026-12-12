(function (G) {
  'use strict';
  var banner = document.getElementById('cookieBanner');
  var status = document.getElementById('cookieStatus');
  var consentKey = 'gc_cookie_consent_v2', resultKey = 'gc_puzzle_result', soundKey = 'gc_puzzle_sound';
  var lifetime = 60 * 60 * 24 * 180;

  function read(name) {
    try {
      var match = document.cookie.split(/;\s*/).find(function (part) { return part.indexOf(name + '=') === 0; });
      return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
    }
    catch (error) {
      console.error('[cookies] Cookie inválida:', error);
      status.textContent = 'No se pudo leer una preferencia de cookies guardada.';
      return null;
    }
  }
  function write(name, value, maxAge) {
    try {
      document.cookie = name + '=' + encodeURIComponent(value) + '; Path=/; Max-Age=' + maxAge + '; SameSite=Lax' +
        (location.protocol === 'https:' ? '; Secure' : '');
      return maxAge === 0 ? read(name) === null : read(name) === value;
    } catch (error) {
      console.error('[cookies] No se pudo guardar la preferencia:', error);
      return false;
    }
  }
  function consent() { return read(consentKey); }
  function choose(value) {
    if (!write(consentKey, value, lifetime)) {
      status.textContent = 'El navegador no permitió guardar tu elección. Revisa la configuración de cookies.';
      return;
    }
    if (value === 'rejected') {
      var resultRemoved = write(resultKey, '', 0), soundRemoved = write(soundKey, '', 0);
      if (!resultRemoved || !soundRemoved) {
        status.textContent = 'No se pudieron eliminar las cookies opcionales; bórralas desde la configuración del navegador.';
        return;
      }
    }
    status.textContent = '';
    banner.hidden = true;
    document.dispatchEvent(new CustomEvent('gc:cookie-consent', { detail: value }));
  }
  document.getElementById('cookieAccept').addEventListener('click', function () { choose('accepted'); });
  document.getElementById('cookieReject').addEventListener('click', function () { choose('rejected'); });
  document.getElementById('cookieSettings').addEventListener('click', function () {
    banner.hidden = false;
    document.getElementById('cookieAccept').focus();
  });
  if (consent() !== 'accepted' && consent() !== 'rejected') banner.hidden = false;

  G.Cookies = {
    accepted: function () { return consent() === 'accepted'; },
    readResult: function () { return consent() === 'accepted' ? read(resultKey) : null; },
    saveResult: function (value) { return consent() === 'accepted' && write(resultKey, value, lifetime); },
    readSound: function () { return consent() === 'accepted' ? read(soundKey) : null; },
    saveSound: function (muted) { return consent() === 'accepted' && write(soundKey, muted ? 'muted' : 'on', lifetime); }
  };
})(window.GC = window.GC || {});
