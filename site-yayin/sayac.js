/* Obir ziyaretçi sayacı: çerezsiz, kimliksiz; yalnızca toplam sayı tutulur (sayac.php). */
(function () {
  'use strict';
  window.obirSay = function () {};
  try { if (localStorage.getItem('obir_sayma') === '1') return; } catch (e) {}
  if (!/^(www\.)?obirkurs\.com\.tr$/.test(location.hostname)) return;
  var q = new URLSearchParams(location.search);
  var k = (q.get('k') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30);
  var host = '';
  try { host = new URL(document.referrer).hostname; } catch (e) {}
  var ic = /(^|\.)obirkurs\.com\.tr$/.test(host);
  var kaynak = k || (ic ? 'site-ici'
    : /instagram\./.test(host) ? 'instagram'
    : /facebook\.|fb\./.test(host) ? 'facebook'
    : /google\./.test(host) ? 'google'
    : /whatsapp|wa\.me/.test(host) ? 'whatsapp'
    : q.has('fbclid') ? 'meta' : host ? 'diger' : 'dogrudan');
  var ad = location.pathname.split('/').pop().replace(/\.html$/, '');
  var sayfa = { '': 'ana', index: 'ana', bursluluk: 'bursluluk', sonuc: 'sonuc', kvkk: 'kvkk' }[ad] || 'diger';
  function say(olay) {
    var v = new URLSearchParams({ o: olay, s: sayfa, k: kaynak });
    try { if (navigator.sendBeacon && navigator.sendBeacon('sayac.php', v)) return; } catch (e) {}
    try { fetch('sayac.php', { method: 'POST', body: v, keepalive: true }).catch(function () {}); } catch (e) {}
  }
  window.obirSay = say;
  say(ic ? 'sayfa' : 'ziyaret');
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var h = a.getAttribute('href') || '';
    if (h.indexOf('https://wa.me/') === 0) say('wa');
    else if (h.indexOf('tel:') === 0) say('tel');
  }, true);
})();
