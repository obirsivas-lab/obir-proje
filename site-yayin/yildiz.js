/* Obir Yıldız: test sonu kutlaması, yeni yıldız bildirimi, seviye atlama, tanıtım ve kurallar.
   Ödev portalından bağımsızdır (soru havuzu da aynı modülü kullanacak). Dışa açılan: window.ObirYildiz
   Bütün ekranlar sırayla gösterilir (üst üste binmez); her biri kapanınca çözülen bir Promise döner. */
(() => {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const rastgele = l => l[Math.floor(Math.random() * l.length)];
  const azHareket = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- seviyeler (şimdiye kadarki toplam yıldıza göre; yıldızlar silinmez) ----
  // Öğretmen portalının yıldız listesi (ogretmen.js YSEVIYE) aynı tabloyu kullanır: değişirse orayı da değiştirin.
  const SEVIYE = [
    {ad: 'Yıldız Tozu', alt: 0, renk: '#b9b6ab'},
    {ad: 'Kıvılcım', alt: 10, renk: '#f0a765'},
    {ad: 'Parlayan Yıldız', alt: 25, renk: '#F6D70C'},
    {ad: 'Takımyıldız', alt: 50, renk: '#3d6fd6'},
    {ad: 'Süpernova', alt: 90, renk: '#d2493c'},
    {ad: 'Galaksi', alt: 150, renk: '#7b5cd6'},
    {ad: 'Kuasar', alt: 250, renk: '#0f9bb5'},
    {ad: 'Kara Delik', alt: 400, renk: '#56618a'},
    {ad: 'Galaksi Kümesi', alt: 600, renk: '#c2468f'},
    {ad: 'Kozmik Fırtına', alt: 850, renk: '#1f8a5b'},
  ];
  function seviye(n) {
    let i = 0;
    while (i + 1 < SEVIYE.length && n >= SEVIYE[i + 1].alt) i++;
    const s = SEVIYE[i], sonraki = SEVIYE[i + 1] || null;
    return {i, ad: s.ad, renk: s.renk, sonraki, kalan: sonraki ? sonraki.alt - n : 0,
            oran: sonraki ? Math.max(0, Math.min(1, (n - s.alt) / (sonraki.alt - s.alt))) : 1};
  }

  // ---- çizimler ----
  const YILDIZ = 'M100 36L121.2 78.9L168.5 85.8L134.2 119.1L142.3 166.3L100 144L57.7 166.3L65.8 119.1L31.5 85.8L78.8 78.9Z';
  // gradyanlar ve küçük yıldız şekli tek yerde (display:none olursa gradyan çizilmez, o yüzden 0 boyutlu)
  function sprite() {
    if (document.getElementById('oySprite')) return;
    document.body.insertAdjacentHTML('beforeend', `<svg id="oySprite" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
      <linearGradient id="oyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFEB70"/><stop offset=".55" stop-color="#F6D70C"/><stop offset="1" stop-color="#E9B800"/></linearGradient>
      <linearGradient id="oyG2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <symbol id="oyY" viewBox="20 26 160 152"><path d="${YILDIZ}" fill="url(#oyG)" stroke="#F2C800" stroke-width="14" stroke-linejoin="round"/></symbol>
    </defs></svg>`);
  }
  const mini = (cls = '', st = '') => `<svg class="oy-mini-y ${cls}" style="${st}" viewBox="0 0 24 24" aria-hidden="true"><use href="#oyY" x="0" y="0" width="24" height="24"/></svg>`;

  // Maskot: yıldızın kolları ve bacakları kendi uçlarıdır. ek: sahneye özel aksesuar
  function maskot(ek = '') {
    const K = '#1D1D20';
    return `<svg class="oy-m" viewBox="0 -10 200 220" aria-hidden="true" focusable="false">
      <ellipse class="oy-golge" cx="100" cy="196" rx="48" ry="7" fill="rgba(0,0,0,.28)"/>
      <g class="oy-m-tum"><g class="oy-m-govde">
        <path d="${YILDIZ}" fill="url(#oyG)" stroke="url(#oyG)" stroke-width="18" stroke-linejoin="round"/>
        <path d="M70 74 Q76 64 86 60" stroke="url(#oyG2)" stroke-width="6" stroke-linecap="round" fill="none"/>
        <g class="oy-yuz">
          <g class="oy-goz-acik"><g class="oy-kirp">
            <ellipse cx="87" cy="100" rx="5.2" ry="7.4" fill="${K}"/><circle cx="88.8" cy="97.2" r="2" fill="#fff"/>
            <ellipse cx="113" cy="100" rx="5.2" ry="7.4" fill="${K}"/><circle cx="114.8" cy="97.2" r="2" fill="#fff"/>
          </g></g>
          <g class="oy-goz-mutlu" stroke="${K}" stroke-width="3.6" fill="none" stroke-linecap="round"><path d="M81 102q6-9 12 0"/><path d="M107 102q6-9 12 0"/></g>
          <g class="oy-goz-sikis" stroke="${K}" stroke-width="3.6" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M81 95l10 5-10 5"/><path d="M119 95l-10 5 10 5"/></g>
          <ellipse cx="75" cy="113" rx="6.5" ry="3.8" fill="#FF8A7A" opacity=".6"/><ellipse cx="125" cy="113" rx="6.5" ry="3.8" fill="#FF8A7A" opacity=".6"/>
          <path class="oy-agiz-gulus" d="M91 112q9 9 18 0" stroke="${K}" stroke-width="3.6" fill="none" stroke-linecap="round"/>
          <g class="oy-agiz-acik"><path d="M89 110.5q11 15 22 0z" fill="${K}" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><path d="M95 117.5q5 3.4 10 0" fill="#FF7B7B"/></g>
          <path class="oy-agiz-dalga" d="M89 115q2.75-4 5.5 0t5.5 0 5.5 0 5.5 0" stroke="${K}" stroke-width="3.2" fill="none" stroke-linecap="round"/>
        </g>
        ${ek}
      </g></g>
    </svg>`;
  }
  const GOZLUK = `<g class="oy-gozluk"><path d="M74 91h24a2 2 0 0 1 2 2v3a11 11 0 0 1-11 11h-6a11 11 0 0 1-11-11v-3a2 2 0 0 1 2-2zM102 91h24a2 2 0 0 1 2 2v3a11 11 0 0 1-11 11h-6a11 11 0 0 1-11-11v-3a2 2 0 0 1 2-2z" fill="#1D1D20"/>
    <path d="M98 94h4" stroke="#1D1D20" stroke-width="3"/><path d="M78 95l7 7M106 95l7 7" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".55"/></g>`;
  const KITAP = `<g class="oy-okuma-gozluk" stroke="#1D1D20" stroke-width="2.6" fill="rgba(255,255,255,.25)"><circle cx="87" cy="101" r="10"/><circle cx="113" cy="101" r="10"/><path d="M97 100h6" fill="none"/></g>
    <g class="oy-kitap"><path d="M58 132q21-9 42 0v36q-21-9-42 0z" fill="#fff" stroke="#1D1D20" stroke-width="3" stroke-linejoin="round"/>
      <path d="M100 132q21-9 42 0v36q-21-9-42 0z" fill="#fff" stroke="#1D1D20" stroke-width="3" stroke-linejoin="round"/>
      <path d="M66 141q13-5 26 0M66 149q13-5 26 0M108 141q13-5 26 0M108 149q13-5 26 0" stroke="#c9c5b8" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path class="oy-sayfa s1" d="M100 132q21-9 42 0v36q-21-9-42 0z" fill="#f3efe4" stroke="#1D1D20" stroke-width="2.4" stroke-linejoin="round"/>
      <path class="oy-sayfa s2" d="M100 132q21-9 42 0v36q-21-9-42 0z" fill="#fbf8f0" stroke="#1D1D20" stroke-width="2.4" stroke-linejoin="round"/></g>
    <g transform="translate(0 -16)"><g class="oy-ampul"><g class="oy-ampul-isik" stroke="#F6D70C" stroke-width="4" stroke-linecap="round"><path d="M100 -8v6M78 3l-5-5M122 3l5-5M70 22h-7M130 22h7"/></g>
      <circle cx="100" cy="22" r="13" fill="#FFF3A0" stroke="#1D1D20" stroke-width="3"/><path d="M95 24l5 5 5-5" stroke="#E9B800" stroke-width="2.4" fill="none"/><rect x="93.5" y="34" width="13" height="8" rx="2" fill="#8d8a80" stroke="#1D1D20" stroke-width="2.4"/></g></g>`;
  const DAMBIL = `<g class="oy-dambil"><rect x="24" y="80" width="152" height="7" rx="3.5" fill="#55555d"/><rect x="12" y="64" width="15" height="39" rx="4" fill="#1D1D20"/><rect x="1" y="70" width="11" height="27" rx="3" fill="#3a3a41"/>
    <rect x="173" y="64" width="15" height="39" rx="4" fill="#1D1D20"/><rect x="188" y="70" width="11" height="27" rx="3" fill="#3a3a41"/></g>
    <g class="oy-ter" fill="#7fc4ff"><path class="t1" d="M60 70q-4 7 0 9q4-2 0-9z"/><path class="t2" d="M142 66q-4 7 0 9q4-2 0-9z"/><path class="t3" d="M150 96q-4 7 0 9q4-2 0-9z"/></g>`;
  const KAYKAY = `<g class="oy-kaykay"><path d="M40 174h120q6 0 9-6" stroke="#3d6fd6" stroke-width="9" stroke-linecap="round" fill="none"/><circle cx="64" cy="187" r="7.5" fill="#1D1D20"/><circle cx="136" cy="187" r="7.5" fill="#1D1D20"/><circle cx="64" cy="187" r="2.6" fill="#c9c5b8"/><circle cx="136" cy="187" r="2.6" fill="#c9c5b8"/></g>`;
  const PANO = `<g class="oy-pano"><rect x="130" y="90" width="54" height="68" rx="7" fill="#fff" stroke="#1D1D20" stroke-width="3"/><rect x="145" y="84" width="24" height="11" rx="3" fill="#8d8a80" stroke="#1D1D20" stroke-width="2.4"/>
    <g fill="none" stroke="#c9c5b8" stroke-width="3" stroke-linecap="round"><path d="M154 107h22M154 123h22M154 139h18"/></g><g fill="none" stroke="#1D1D20" stroke-width="2.2"><rect x="137" y="101" width="11" height="11" rx="2"/><rect x="137" y="117" width="11" height="11" rx="2"/><rect x="137" y="133" width="11" height="11" rx="2"/></g>
    <g fill="none" stroke="#1f9d6a" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><path class="c c1" d="M138 106l4 4 8-9"/><path class="c c2" d="M138 122l4 4 8-9"/><path class="c c3" d="M138 138l4 4 8-9"/></g></g>`;
  const ZARF = `<g class="oy-zarf"><rect x="148" y="66" width="44" height="30" rx="4" fill="#fff" stroke="#1D1D20" stroke-width="3"/><path d="M149 68l21 16 21-16" stroke="#1D1D20" stroke-width="3" fill="none" stroke-linejoin="round"/><circle cx="182" cy="90" r="4" fill="#d2493c"/></g>`;

  // seviye rozetleri
  function rozet(i, boy = 64) {
    const s = SEVIYE[i] || SEVIYE[0], B = '#1D1D20';
    const ic = [
      `<g fill="#fff"><path d="M30 22q2 8 10 10q-8 2-10 10q-2-8-10-10q8-2 10-10z"/><path d="M52 38q1.4 5.6 7 7q-5.6 1.4-7 7q-1.4-5.6-7-7q5.6-1.4 7-7z"/><circle cx="48" cy="24" r="2.6"/><circle cx="30" cy="54" r="2.2"/></g>`,
      `<path d="M40 14q4 22 26 26q-22 4-26 26q-4-22-26-26q22-4 26-26z" fill="#fff"/><path d="M40 28q2 10 12 12q-10 2-12 12q-2-10-12-12q10-2 12-12z" fill="${s.renk}"/>`,
      `<g stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M40 8v6M40 66v6M8 40h6M66 40h6M17 17l4 4M59 59l4 4M63 17l-4 4M17 63l4-4"/></g><use href="#oyY" x="17" y="17" width="46" height="46"/>`,
      `<g stroke="#fff" stroke-width="2" opacity=".85"><path d="M20 52L34 28L50 40L62 22"/></g><use href="#oyY" x="12" y="44" width="16" height="16"/><use href="#oyY" x="26" y="20" width="16" height="16"/><use href="#oyY" x="42" y="32" width="16" height="16"/><use href="#oyY" x="54" y="14" width="16" height="16"/>`,
      `<path d="M40 8l6 18 18-8-8 18 18 6-18 6 8 18-18-8-6 18-6-18-18 8 8-18-18-6 18-6-8-18 18 8z" fill="#fff"/><circle cx="40" cy="40" r="11" fill="#F6D70C"/>`,
      `<path d="M40 40m-3 0a3 3 0 1 1 6 0a8 8 0 1 1-16 0a14 14 0 1 1 28 0a20 20 0 1 1-40 0a26 26 0 0 1 26-26" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="62" cy="20" r="2.6" fill="#fff"/><circle cx="16" cy="60" r="2.2" fill="#fff"/><circle cx="66" cy="58" r="1.8" fill="#fff"/>`,
      `<path d="M40 8L45 34H35zM40 72L45 46H35z" fill="#fff"/><ellipse cx="40" cy="40" rx="27" ry="9" fill="none" stroke="#fff" stroke-width="4" transform="rotate(-18 40 40)"/><circle cx="40" cy="40" r="8" fill="#F6D70C"/>`,
      `<circle cx="40" cy="40" r="19" fill="none" stroke="#f0a765" stroke-width="6"/><circle cx="40" cy="40" r="15" fill="#000"/><path d="M10 44Q40 60 70 36" fill="none" stroke="#F6D70C" stroke-width="5" stroke-linecap="round"/><circle cx="20" cy="20" r="2.2" fill="#fff"/><circle cx="60" cy="62" r="2.2" fill="#fff"/>`,
      `<g transform="translate(27 27) rotate(-25) scale(1)"><ellipse rx="14" ry="5.5" fill="none" stroke="#fff" stroke-width="3.4"/><circle r="4.2" fill="#F6D70C"/></g><g transform="translate(54 38) rotate(30) scale(0.95)"><ellipse rx="14" ry="5.5" fill="none" stroke="#fff" stroke-width="3.4"/><circle r="4.2" fill="#F6D70C"/></g><g transform="translate(30 55) rotate(12) scale(1.05)"><ellipse rx="14" ry="5.5" fill="none" stroke="#fff" stroke-width="3.4"/><circle r="4.2" fill="#F6D70C"/></g>`,
      `<g fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"><path d="M16 26H54a7 7 0 1 0-7-7"/><path d="M12 38H62"/><path d="M18 50H50a7 7 0 1 1-7 7"/></g><use href="#oyY" x="54" y="44" width="18" height="18"/>`,
    ][i] || '';
    return `<svg class="oy-rozet" width="${boy}" height="${boy}" viewBox="0 0 80 80" aria-hidden="true" focusable="false"><circle cx="40" cy="40" r="38" fill="${s.renk}"/><circle cx="40" cy="40" r="38" fill="none" stroke="${B}" stroke-opacity=".12" stroke-width="4"/><circle cx="40" cy="40" r="31" fill="rgba(0,0,0,.12)"/>${ic}</svg>`;
  }

  // ---- ses (Web Audio; dosya indirmez) ----
  let ctx = null;
  const sesAcik = () => { try { return localStorage.getItem('obir-ses') !== '0'; } catch (_) { return true; } };
  function baglam() {
    if (!sesAcik()) return null;
    try {
      if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A(); }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (_) { return null; }
  }
  // iPhone sesi ancak bir dokunuşla açar: ilk dokunuşta hazırla
  document.addEventListener('pointerdown', () => { if (sesAcik()) baglam(); }, {once: true, passive: true});
  function nota(f, bas, sure, {tip = 'sine', ses = .09, son = null} = {}) {
    const c = baglam(); if (!c) return;
    const t = c.currentTime + bas, o = c.createOscillator(), g = c.createGain();
    o.type = tip; o.frequency.setValueAtTime(f, t);
    if (son) o.frequency.exponentialRampToValueAtTime(son, t + sure);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(ses, t + .015); g.gain.exponentialRampToValueAtTime(0.0001, t + sure);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + sure + .05);
  }
  const SES = {
    ding: i => { const f = 880 * Math.pow(2, Math.min(i, 9) * 2 / 12); nota(f, 0, .32, {tip: 'triangle', ses: .1}); nota(f * 2, .02, .2, {ses: .03}); },
    fanfar: () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { nota(f, i * .11, .28, {tip: 'triangle', ses: .1}); if (i === 3) nota(f * 1.5, .44, .5, {ses: .05}); }),
    bonk: () => { nota(520, 0, .28, {tip: 'square', ses: .05, son: 140}); nota(90, 0, .12, {ses: .12}); },
    vuuu: () => nota(240, 0, .5, {tip: 'sawtooth', ses: .025, son: 900}),
    pling: () => { nota(1318.5, 0, .4, {tip: 'triangle', ses: .08}); nota(1975.5, .07, .35, {ses: .05}); },
    yumusak: () => [392, 493.88, 587.33].forEach((f, i) => nota(f, i * .14, .45, {ses: .07})),
    seviye: () => { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => nota(f, i * .09, .35, {tip: 'triangle', ses: .09})); [1046.5, 1318.5, 1568].forEach(f => nota(f, .5, .9, {ses: .04})); },
  };
  const titret = ms => { try { if (sesAcik() && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(ms); } catch (_) {} };

  // ---- ekran sırası ----
  let sira = Promise.resolve();
  let kusak = 0;                                   // çıkışta artar: önceki öğrencinin sıradaki ekranları açılmaz
  const sirala = f => { const g = kusak, calis = () => g === kusak ? f() : undefined; return (sira = sira.then(calis, calis)); };
  // sayfa kaydırma kilidi: açık ekran sayısına göre (art arda açılan ekranlar kilidi kalıcı bırakmasın)
  const acik = new Set();
  let kilit = 0;
  const kilitle = () => { if (kilit++ === 0) document.documentElement.style.overflow = 'hidden'; };
  const coz = () => { kilit = Math.max(0, kilit - 1); if (!kilit) document.documentElement.style.overflow = ''; };
  // çıkış / yeni giriş: açık bütün yıldız ekranlarını kapatır, sıradakileri iptal eder
  function temizle() {
    kusak++;
    [...acik].forEach(k => { k.son(); k.d.remove(); });
    document.querySelectorAll('.oy, .oy-pop').forEach(x => x.remove());
    kilit = 0; document.documentElement.style.overflow = '';
  }

  // ortak kabuk: sahne + panel. atla(): beklemeleri kısaltır, sahneyi son hâline getirir
  function kabuk(tur, sahneHtml, panelHtml, {vurgu = '#F6D70C', isik = false} = {}) {
    sprite();
    const d = document.createElement('div');
    d.className = `oy oy-${tur}`;
    d.style.setProperty('--oy-vurgu', vurgu);
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'oyBaslik');
    d.innerHTML = `<div class="oy-arka">${isik ? '<div class="oy-isik"></div>' : ''}</div>
      <div class="oy-ust"><button class="oy-ses" type="button" aria-pressed="${sesAcik()}" aria-label="Ses">${sesIkon()}</button><button class="oy-gec" type="button">Geç</button></div>
      <div class="oy-sahne">${sahneHtml}</div>
      <div class="oy-panel"><div class="oy-kart">${panelHtml}</div></div>`;
    document.body.appendChild(d);
    const eskiOdak = document.activeElement;
    kilitle();
    const k = {d, atlandi: azHareket(), bitti: null, zamanlar: new Set()};
    acik.add(k);
    if (k.atlandi) d.classList.add('atla');
    k.bekle = ms => k.atlandi ? Promise.resolve() : new Promise(r => { const z = setTimeout(() => { k.zamanlar.delete(z); r(); }, ms); k.zamanlar.add(z); k.zamanlar.add({r}); });
    k.atla = () => {
      if (k.atlandi) return; k.atlandi = true; d.classList.add('atla');
      k.zamanlar.forEach(z => { if (typeof z === 'object' && z.r) z.r(); else clearTimeout(z); }); k.zamanlar.clear();
    };
    k.kapat = () => new Promise(coz => {
      k.bitti = coz;
    });
    k.son = () => {
      if (k.kapandi) return; k.kapandi = true;     // iki kez kapanırsa kilit sayacı bozulmasın
      k.atla();
      d.classList.add('cikis');
      document.removeEventListener('keydown', tus, true);
      acik.delete(k); coz();
      setTimeout(() => { d.remove(); if (!acik.size && eskiOdak && eskiOdak.focus && document.contains(eskiOdak)) eskiOdak.focus({preventScroll: true}); }, k.atlandi && azHareket() ? 0 : 220);
      if (k.bitti) k.bitti();
    };
    const tus = e => {
      if (e.key === 'Escape') { e.preventDefault(); k.hazir ? k.son() : k.atla(); }
      else if (e.key === 'Tab') {            // odak pencerede kalsın
        const l = [...d.querySelectorAll('button:not([disabled])')]; if (!l.length) return;
        const i = l.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); l[l.length - 1].focus(); } else if (!e.shiftKey && i === l.length - 1) { e.preventDefault(); l[0].focus(); }
      }
    };
    document.addEventListener('keydown', tus, true);
    d.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b && b.classList.contains('oy-ses')) {
        const a = !sesAcik(); try { localStorage.setItem('obir-ses', a ? '1' : '0'); } catch (_) {}
        b.setAttribute('aria-pressed', a); b.innerHTML = sesIkon(); if (a) { baglam(); SES.ding(0); }
        return;
      }
      if (b && b.classList.contains('oy-gec')) { k.hazir ? k.son() : k.atla(); return; }
      if (b && b.dataset.oy === 'kapat') { k.son(); return; }
      if (!b && !k.hazir) k.atla();        // sahneye dokunmak hızlandırır
    });
    d.querySelector('.oy-gec').focus({preventScroll: true});
    return k;
  }
  const sesIkon = () => sesAcik()
    ? '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a4.5 4.5 0 0 1 0 7M18.5 6a8 8 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>'
    : '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  // sayaç: a'dan b'ye
  function say(k, el, a, b, ms = 450) {
    if (!el) return;
    if (k.atlandi || a === b) { el.textContent = b; return; }
    const t0 = performance.now();
    const adim = t => { const p = Math.min(1, (t - t0) / ms); el.textContent = Math.round(a + (b - a) * (1 - Math.pow(1 - p, 3))); if (p < 1 && !k.atlandi) requestAnimationFrame(adim); else el.textContent = b; };
    requestAnimationFrame(adim);
  }
  function konfeti(n = 46) {
    const R = ['#F6D70C', '#ffffff', '#3d6fd6', '#1f9d6a', '#d2493c', '#ff9ec4', '#9a86e6'];
    return '<div class="oy-konfeti" aria-hidden="true">' + Array.from({length: n}, (_, i) => {
      const a = (i / n) * Math.PI * 2 + Math.random() * .4, g = 120 + Math.random() * 190;
      return `<i style="--x:${Math.round(Math.cos(a) * g)}px;--y:${Math.round(Math.sin(a) * g * .8 - 60)}px;--r:${Math.round(Math.random() * 900 - 450)}deg;--c:${R[i % R.length]};--g:${(Math.random() * .25).toFixed(2)}s;--w:${6 + Math.round(Math.random() * 6)}px"></i>`;
    }).join('') + '</div>';
  }
  // yıldız ilerleme bölümü (sayaç + seviye çubuğu)
  function ilerlemeHtml(once, etiket) {
    const s = seviye(once);
    return `<div class="oy-toplam"><div class="oy-toplam-ust">${rozet(s.i, 46)}<div><small>${esc(etiket)}</small><b><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><use href="#oyY" width="24" height="24"/></svg><span class="oy-sayi">${once}</span></b></div></div>
      <div class="oy-sev"><span class="oy-sev-ad">${esc(s.ad)}</span><span class="oy-sev-kalan">${s.sonraki ? `${esc(s.sonraki.ad)} için ${s.kalan} yıldız` : 'En üst seviye!'}</span></div>
      <div class="oy-cubuk"><i style="width:${s.oran * 100}%"></i></div></div>`;
  }
  function ilerlet(k, sayi) {
    const d = k.d, s = seviye(sayi);
    d.querySelector('.oy-cubuk i').style.width = s.oran * 100 + '%';
    d.querySelector('.oy-sev-ad').textContent = s.ad;
    d.querySelector('.oy-sev-kalan').textContent = s.sonraki ? `${s.sonraki.ad} için ${s.kalan} yıldız` : 'En üst seviye!';
    const r = d.querySelector('.oy-toplam .oy-rozet');
    if (r && r.dataset.i !== String(s.i)) { r.outerHTML = rozet(s.i, 46); d.querySelector('.oy-toplam .oy-rozet').dataset.i = s.i; }
  }
  // kalemleri sırayla getirir, sayacı ilerletir
  async function kalemleriOyna(k, once) {
    let n = once, i = 0;
    for (const li of k.d.querySelectorAll('.oy-kalem li[data-y]')) {
      await k.bekle(i ? 380 : 120);
      const y = +li.dataset.y;
      li.classList.add('gel');
      if (!k.atlandi) { SES.ding(i); titret(12); }
      say(k, k.d.querySelector('.oy-sayi'), n, n + y, 360); n += y; i++;
      ilerlet(k, n);
    }
    k.d.querySelectorAll('.oy-kalem li').forEach(li => li.classList.add('gel'));
    if (k.atlandi) { const s = k.d.querySelector('.oy-sayi'); if (s) s.textContent = n; ilerlet(k, n); }
    return n;
  }
  function hazir(k, odak = '[data-oy="kapat"]') {
    k.hazir = true; k.d.classList.add('hazir');
    const g = k.d.querySelector('.oy-gec'); g.textContent = 'Kapat';
    const b = k.d.querySelector(odak); if (b) { b.disabled = false; b.focus({preventScroll: true}); }
  }
  const kalemLi = (l, ek = '') => l.map(x => `<li data-y="${x.y}"><span>${esc(x.ad)}${x.ref && ek ? `<small>${esc(x.ref)}</small>` : ''}</span><b>+${x.y}<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><use href="#oyY" width="24" height="24"/></svg></b></li>`).join('');

  // ---- test sonu kategorisi (ilk deneme) ----
  function kategori(s) {
    if (!s) return 'bekliyor';
    const hata = (s.yanlis || 0) + (s.bos || 0) + (s.yarim || 0);
    if (s.bekliyor && hata === 0) return 'bekliyor';
    if (hata === 0) return 'kusursuz';
    if (hata === 1) return 'bir';
    if (s.ilkYuzde !== null && s.ilkYuzde < 50) return 'tekrar';
    if (hata <= 3) return 'az';
    return 'cok';
  }
  const SAHNE = {
    kusursuz: {ek: GOZLUK, sure: 2500, vurgu: '#F6D70C', isik: true, konfeti: true,
      sozler: ['Kusursuz! Bu testte hata arayan eli boş döner.', 'Sıfır hata! Sorular sana teslim oldu.', 'Tam isabet! Yıldızlar sıraya girdi.', 'Hepsi doğru! Güneş gözlüğünü hak ettin.',
        'Kusursuz! Emeğin karşılığını tam aldın.', 'Hepsi doğru! Bu konu artık senin.', 'Mükemmel! Çalışmanın parladığı an bu.', 'Sıfır hata! Kendinle gurur duy.']},
    bir: {ek: '', sure: 2700, vurgu: '#6ea3e8',
      sozler: ['Bir kıl payı kusursuz!', 'Tek yanlış mı? O da seni yoklamak içindi.', 'Neredeyse kusursuz! Kaçan tek soruyu yakalamaya ne dersin?',
        'Çok yaklaştın! Tek bir adım kaldı.', 'Harika iş! Bir sorucuk seni bekliyor.', 'Mükemmele bir nefes kaldı!']},
    az: {ek: KAYKAY, sure: 2500, vurgu: '#4fc0b0',
      sozler: ['Çok iyi! Birkaç soru kaçtı, yakalamak senin elinde.', 'Sağlam iş! Kaçakları düzeltme hakkınla yakala.', 'Harika gidiyorsun; birkaç soru sadece nazlandı.',
        'Güzel bir sonuç! Hatalar sana yol gösteriyor.', 'İyi tempo! Biraz tekrar, tam isabet getirir.', 'Yolun büyük kısmı tamam, devam!']},
    cok: {ek: DAMBIL, sure: 2700, vurgu: '#f0a765',
      sozler: ['İyi gidiyorsun! Antrenman devam.', 'Isınma turu tamam; düzeltmelerle güçlen!', 'Yarıdan fazlası cepte! Kalanlar için tekrar zamanı.',
        'Her hata bir ders; sen öğreniyorsun!', 'Kaslar ısındı, şimdi tekrar zamanı.', 'Pes etmeyenler kazanır; sen de devam ediyorsun!']},
    tekrar: {ek: KITAP, sure: 2700, vurgu: '#a98ae0',
      sozler: ['Her usta bir zamanlar çıraktı.', 'Bu test zorladı ama sen pes etmedin, teslim ettin!', 'Fikirler ısınıyor! Biraz tekrarla çok daha iyi olacak.',
        'Zor sorular seni güçlendirir; çözümleri incele.', 'Bugün öğrendiğin, yarın kolaylaşacak.', 'Denemek cesarettir; sen bunu yaptın!']},
    bekliyor: {ek: ZARF, sure: 2300, vurgu: '#6ea3e8',
      sozler: ['Cevapların yola çıktı!', 'Yazılı cevapların inceleniyor; yıldızlar sırada.', 'Teslim edildi! Emeğin değerlendiriliyor.', 'Harika, cevapların bize ulaştı!']},
  };
  const BILDIR_SOZ = ['Yeni yıldızların var!', 'Yıldız yağmuru başladı!', 'Emeğin parlıyor!', 'Yıldız kutun doluyor!', 'Bak, kimler yıldız kazanmış!'];
  const PROGRAM_SOZ = ['Programından düştü, yükün hafifledi!', 'Portalda çözdüğün sorular sayıldı!', 'Bir adım daha! Programın küçülüyor.', 'Çalışkanlığın listene işlendi.',
    'Harika! Kalan iş giderek azalıyor.', 'Bugünün hedefine bir adım daha yaklaştın.', 'Soru çözdükçe program kısalıyor!', 'Düzenli çalışan kazanır; sen de kazanıyorsun!',
    'Her soru seni hedefe taşıyor.', 'Liste kısalıyor, sen büyüyorsun!'];
  const TAMAM_SOZ = ['Bugünün soruları tamam!', 'Hedef tamam! Bugün harika çalıştın.', 'Bugünkü programın soruları bitti, tebrikler!', 'Görev tamamlandı! Kendine güzel bir mola ver.'];
  function sahneSesi(tur, k) {
    if (k.atlandi) return;
    const z = (ms, f) => { const t = setTimeout(() => { if (!k.atlandi) f(); }, ms); k.zamanlar.add(t); };
    ({kusursuz: () => z(900, SES.fanfar), bir: () => z(1480, SES.bonk), az: () => { SES.vuuu(); z(1650, SES.pling); },
      cok: () => z(1950, SES.pling), tekrar: () => z(2000, SES.pling), bekliyor: () => z(1150, SES.vuuu), merhaba: () => z(500, SES.yumusak)}[tur] || (() => {}))();
  }
  function sahneHtml(tur, ek) {
    const ekstra = {
      bir: `<div class="oy-jongle">${mini('j1')}${mini('j2')}${mini('j3')}</div><div class="oy-tak" aria-hidden="true">TAK!</div>`,
      az: '<div class="oy-hiz" aria-hidden="true"><i></i><i></i><i></i></div>',
      bekliyor: '<div class="oy-iz" aria-hidden="true"></div>',
      merhaba: `<div class="oy-yagmur" aria-hidden="true">${Array.from({length: 9}, (_, i) => mini('', `--i:${i}`)).join('')}</div>`,
    }[tur] || '';
    return `<div class="oy-m-kutu s-${tur}">${maskot(ek)}${ekstra}</div>`;
  }

  /* Test sonu kutlaması.
     o: {sonuc, kalemler (bu testin yıldızları), once (toplam yıldız, test öncesi), sonra, tekrar (yeniden izleme)} */
  function kutla(o) {
    return sirala(async () => {
      const s = o.sonuc || {}, tur = kategori(s), S = SAHNE[tur];
      const hata = (s.yanlis || 0) + (s.bos || 0) + (s.yarim || 0);
      const ust = tur === 'bekliyor' ? 'Teslim edildi' : tur === 'kusursuz' ? '%100 · sıfır hata'
        : `${s.dogru || 0} doğru · ${hata} hata${s.ilkYuzde !== null && s.ilkYuzde !== undefined ? ` · %${s.ilkYuzde}` : ''}`;
      const ipucu = [];
      if (s.bekliyor) ipucu.push('Yazılı cevapların değerlendirilince başarı yıldızın eklenir.');
      if (s.duzHata > (s.duzeltilen || 0) && !s.cevaplarAcik) ipucu.push(`Hatalarının hepsini düzeltirsen <b>+1 yıldız</b> daha.`);
      const top = (o.kalemler || []).reduce((a, x) => a + x.y, 0);
      const k = kabuk('kutla', sahneHtml(tur, S.ek) + (S.konfeti ? konfeti() : ''),
        `<p class="oy-etiket">${esc(ust)}</p><h2 id="oyBaslik">${esc(rastgele(S.sozler))}</h2>
         <ul class="oy-kalem">${kalemLi(o.kalemler || [])}</ul>${ipucu.map(x => `<p class="oy-ipucu">${x}</p>`).join('')}
         ${ilerlemeHtml(o.once, `Bu testten +${top}`)}
         <button class="oy-btn" type="button" data-oy="kapat" disabled>${o.tekrar ? 'Kapat' : 'Sonuçlarımı gör'}</button>`,
        {vurgu: S.vurgu, isik: S.isik});
      k.d.classList.add('t-' + tur);
      const bitis = k.kapat();
      sahneSesi(tur, k);
      await k.bekle(S.sure);
      k.d.classList.add('panel-acik');
      await k.bekle(260);
      await kalemleriOyna(k, o.once);
      await k.bekle(250);
      hazir(k);
      await bitis;
    });
  }

  /* Ödev dışı yollardan gelen yeni yıldızlar (kitap kontrolü, tam hafta, değerlendirilen yazılı cevap, düzeltme).
     o: {kalemler: [{ad, y (artış), ref}], once, sonra, baslik} */
  function bildir(o) {
    return sirala(async () => {
      const top = o.kalemler.reduce((a, x) => a + x.y, 0);
      const k = kabuk('bildir', sahneHtml('merhaba', ''),
        `<p class="oy-etiket">+${top} yıldız</p><h2 id="oyBaslik">${esc(o.baslik || (top === 1 ? 'Yeni bir yıldızın var!' : rastgele(BILDIR_SOZ)))}</h2>
         <ul class="oy-kalem">${kalemLi(o.kalemler, true)}</ul>${ilerlemeHtml(o.once, 'Toplam')}
         <button class="oy-btn" type="button" data-oy="kapat" disabled>Harika!</button>`, {vurgu: '#F6D70C'});
      const bitis = k.kapat();
      sahneSesi('merhaba', k);
      await k.bekle(1300);
      k.d.classList.add('panel-acik');
      await k.bekle(240);
      await kalemleriOyna(k, o.once);
      hazir(k);
      await bitis;
    });
  }

  /* Çalışma programından düşen sorular.
     o: {satirlar: [{ad, hedef, once, sonra, alt}], kalanOnce, kalanSonra, cozulen} */
  function programDus(o) {
    return sirala(async () => {
      const tamam = o.kalanSonra <= 0 && (o.kalanEtiket || 'Bugün kalan') === 'Bugün kalan';
      const k = kabuk('dus', `<div class="oy-m-kutu s-liste">${maskot(PANO)}</div>${tamam ? konfeti() : ''}`,
        `<p class="oy-etiket">Programından ${o.cozulen} soru düştü</p><h2 id="oyBaslik">${esc(rastgele(tamam ? TAMAM_SOZ : PROGRAM_SOZ))}</h2>
         <ul class="oy-dus">${o.satirlar.map(s => `<li data-s="${s.sonra}" data-h="${s.hedef}"><div><b>${esc(s.ad)}</b>${s.alt ? `<small>${esc(s.alt)}</small>` : ''}</div>
           <span class="oy-dus-say"><em>${s.once}</em>/${s.hedef}</span><i><u style="width:${s.once / s.hedef * 100}%"></u></i></li>`).join('')}</ul>
         <div class="oy-kalan"><small>${esc(o.kalanEtiket || 'Bugün kalan')}</small><b><span class="oy-sayi">${o.kalanOnce}</span> soru</b></div>
         <p class="oy-ipucu">Portal dışında, kitabından ya da istediğin kaynaktan çözdüğün soruları da kontrol gününde rehber öğretmenine göstermeyi unutma!</p>
         <button class="oy-btn" type="button" data-oy="kapat" disabled>${tamam ? 'Süper!' : 'Devam'}</button>`, {vurgu: tamam ? '#F6D70C' : '#4fc0b0', isik: tamam});
      const bitis = k.kapat();
      if (!k.atlandi) { const z = setTimeout(() => { if (!k.atlandi) SES.pling(); }, 800); k.zamanlar.add(z); }
      await k.bekle(1700);
      k.d.classList.add('panel-acik');
      await k.bekle(320);
      let i = 0;
      for (const li of k.d.querySelectorAll('.oy-dus li')) {
        await k.bekle(i ? 360 : 80);
        li.classList.add('gel');
        li.querySelector('u').style.width = Math.min(100, +li.dataset.s / +li.dataset.h * 100) + '%';
        say(k, li.querySelector('em'), +li.querySelector('em').textContent, +li.dataset.s, 500);
        if (!k.atlandi) { SES.ding(i); titret(10); }
        i++;
      }
      k.d.querySelectorAll('.oy-dus li').forEach(li => { li.classList.add('gel'); if (k.atlandi) { li.querySelector('u').style.width = Math.min(100, +li.dataset.s / +li.dataset.h * 100) + '%'; li.querySelector('em').textContent = li.dataset.s; } });
      await k.bekle(200);
      say(k, k.d.querySelector('.oy-sayi'), o.kalanOnce, Math.max(0, o.kalanSonra), 700);
      if (tamam && !k.atlandi) { const z = setTimeout(() => { if (!k.atlandi) SES.fanfar(); }, 500); k.zamanlar.add(z); }
      await k.bekle(500);
      hazir(k);
      await bitis;
    });
  }

  // Seviye atlama
  function seviyeAtla(i) {
    return sirala(async () => {
      const s = SEVIYE[i], n = SEVIYE[i + 1];
      const k = kabuk('seviye', `<div class="oy-buyuk-rozet">${rozet(i, 170)}</div>${konfeti(56)}`,
        `<p class="oy-etiket">Yeni seviye</p><h2 id="oyBaslik">${esc(s.ad)}!</h2>
         <p class="oy-metin">${n ? `${s.alt} yıldıza ulaştın. Sıradaki durak: <b>${esc(n.ad)}</b> (${n.alt} yıldız).` : 'En üst seviyeye ulaştın. Gerçek bir yıldız avcısısın!'}</p>
         <button class="oy-btn" type="button" data-oy="kapat" disabled>Süper!</button>`, {vurgu: s.renk, isik: true});
      const bitis = k.kapat();
      if (!k.atlandi) { SES.seviye(); titret([20, 60, 30]); }
      await k.bekle(1500);
      k.d.classList.add('panel-acik');
      await k.bekle(300);
      hazir(k);
      await bitis;
    });
  }

  // İlk tanışma
  function tanit(o) {
    return sirala(async () => {
      const k = kabuk('tanit', sahneHtml('merhaba', ''),
        `<p class="oy-etiket">Yeni</p><h2 id="oyBaslik">Obir Yıldız'la tanış!</h2>
         <p class="oy-metin">Testlerini ve kitap ödevlerini yaptıkça yıldız toplarsın; yıldızlar seviyeni yükseltir. ${o.toplam ? 'Şimdiye kadar yaptıkların da sayıldı:' : 'İlk yıldızını ilk ödevinle kazan!'}</p>
         ${ilerlemeHtml(0, 'Toplam')}
         <div class="oy-ikili"><button class="oy-btn sade" type="button" data-oy="kurallar" disabled>Nasıl kazanırım?</button><button class="oy-btn" type="button" data-oy="kapat" disabled>Başlayalım</button></div>`, {vurgu: '#F6D70C'});
      const bitis = k.kapat();
      k.d.addEventListener('click', e => { if (e.target.closest('[data-oy="kurallar"]')) { k.son(); kurallar(o.toplam); } });
      sahneSesi('merhaba', k);
      await k.bekle(1300);
      k.d.classList.add('panel-acik');
      await k.bekle(300);
      if (o.toplam) { if (!k.atlandi) SES.ding(2); say(k, k.d.querySelector('.oy-sayi'), 0, o.toplam, 900); ilerlet(k, o.toplam); }
      await k.bekle(500);
      k.d.querySelector('[data-oy="kurallar"]').disabled = false;
      hazir(k);
      await bitis;
    });
  }

  // Kurallar ve seviye merdiveni
  // havuz: soru havuzu öğrenciye açıldığında true (o zamana kadar kural listesinde görünmez)
  let havuzAcik = false, etkinlikAcik = false, yaziliAcik = false;      // etkinlikAcik: öğrencinin sınıfında Etkinlikler sekmesi varsa
  function kurallar(toplam = 0) {
    return sirala(async () => {
      const s = seviye(toplam);
      const y = n => `<b class="oy-k-y">+${n}<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><use href="#oyY" width="24" height="24"/></svg></b>`;
      const k = kabuk('kurallar', '', `<h2 id="oyBaslik">Yıldız nasıl kazanılır?</h2>
        <h3>Online test</h3>
        <ul class="oy-kural"><li><span>Testi süresinde teslim et</span>${y(1)}</li>
          <li><span>İlk denemede %70 ve üstü</span>${y(1)}</li><li><span>İlk denemede %85 ve üstü</span>${y(2)}</li><li><span>Kusursuz: hepsi doğru</span>${y(3)}</li>
          <li><span>Yanlış ve boşlarının hepsini düzelt</span>${y(1)}</li></ul>
        <h3>Kitap ödevi ve hafta</h3>
        <ul class="oy-kural"><li><span>Kitap ödevini tam yap (öğretmenin “Yaptı” işaretler)</span>${y(1)}</li>
          <li><span>Tam hafta: haftanın bütün test ve kitap ödevleri yapıldı</span>${y(2)}</li></ul>
        <h3>Rehberlik çalışma programı <small>her kontrolde</small></h3>
        <ul class="oy-kural"><li><span>Programın %50'sini yap</span>${y(1)}</li><li><span>Programın %75'ini yap</span>${y(2)}</li><li><span>Programın %90'ını yap</span>${y(3)}</li></ul>
        ${havuzAcik ? `<h3>Soru havuzu</h3><ul class="oy-kural"><li><span>Her 15 soruyu doğru çöz (sayaç birikir; günde en çok 5 yıldız)</span>${y(1)}</li></ul>` : ''}
        ${yaziliAcik ? `<h3>Yazılıya Hazırlanıyorum</h3><ul class="oy-kural"><li><span>Çalışmayı bitir (ilk puanın en az 50 olsun)</span>${y(1)}</li><li><span>İlk puanın 70 ve üstü olsun</span>${y(1)}</li><li><span>İlk puanın 85 ve üstü olsun</span>${y(2)}</li><li><span>İlk puanın 100 olsun</span>${y(3)}</li><li><span>Düzelterek puanını yükselt ve 85'i bul</span>${y(1)}</li></ul>` : ''}
        ${etkinlikAcik ? `<h3>Etkinlikler</h3><ul class="oy-kural"><li><span>Bir istasyonu bitir, o oyunda ilk cevaplarının %80'i doğru olsun (istasyon başına bir kez)</span>${y(1)}</li></ul>` : ''}
        <h3>Canlı yarışma <small>yarışma olan sınıflarda</small></h3>
        <ul class="oy-kural"><li><span>Yarışmayı sonuna kadar bitir</span>${y(1)}</li><li><span>Her 5 doğru</span>${y(1)}</li><li><span>Altın Soruyu bil</span>${y(1)}</li>
          <li><span>Sınıfça %70 doğruya ulaşın (bitiren herkese)</span>${y(1)}</li><li><span>İlk üç: 1. olana 3, 2. olana 2, 3. olana 1 yıldız</span>${y(3)}</li></ul>
        <p class="oy-not">Başarı yıldızı ilk denemene göre verilir. Yazılı cevaplar değerlendirilince eklenir. Tam hafta yıldızı hafta bitince gelir. Program yıldızı, rehberlik öğretmenin kontrol yüzdesini girince gelir.</p>
        <h3>Seviyeler <small>yıldızların hiç silinmez</small></h3>
        <ol class="oy-merdiven">${SEVIYE.map((x, i) => `<li class="${i === s.i ? 'su' : i < s.i ? 'gecti' : ''}">${rozet(i, 38)}<span>${esc(x.ad)}</span><small>${x.alt} yıldız</small>${i === s.i ? '<em>Buradasın</em>' : ''}</li>`).join('')}</ol>
        <button class="oy-btn" type="button" data-oy="kapat">Anladım</button>`);
      const bitis = k.kapat();
      k.d.classList.add('panel-acik');
      hazir(k);
      await bitis;
    });
  }

  // Küçük, kendiliğinden kaybolan bildirim
  function pop(metin) {
    sprite();
    const p = document.createElement('div');
    p.className = 'oy-pop'; p.setAttribute('role', 'status');
    p.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><use href="#oyY" width="24" height="24"/></svg><span>${esc(metin)}</span>`;
    document.body.appendChild(p);
    SES.ding(3); titret(15);
    setTimeout(() => p.classList.add('git'), 2600);
    setTimeout(() => p.remove(), 3100);
  }

  window.ObirYildiz = {SEVIYE, seviye, rozet, kategori, kutla, bildir, seviyeAtla, tanit, kurallar, pop, programDus,
    havuzuAc: () => { havuzAcik = true; },   // soru havuzu ekranı yüklenince çağrılır
    etkinligiAc: () => { etkinlikAcik = true; },
    yaziliyiAc: () => { yaziliAcik = true; },
    bitince: () => sira,        // açık ve sıradaki bütün yıldız ekranları kapanınca çözülür
    temizle,                    // çıkışta / başka öğrenci girerken
    ikon: (boy = 18) => (sprite(), `<svg class="oy-ikon" viewBox="0 0 24 24" width="${boy}" height="${boy}" aria-hidden="true"><use href="#oyY" width="24" height="24"/></svg>`)};
})();
