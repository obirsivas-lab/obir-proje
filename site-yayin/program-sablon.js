/* Obir çalışma programı yazdırma şablonu (A4 yatay, bir sayfa = bir hafta). Öğretmen portalı (oluşturucu önizleme, toplu yazdırma)
   ve öğrenci portalı (Programı görüntüle / yazdır) birlikte kullanır. Dışa açılan: window.ObirProgram
   Gün verisi sunucudaki biçimdedir: {isler: [{ders, konu, soru, tur?}], yazili: [ders], yarin: [ders], kitap, cumle}
   Kurallar: ders "Paragraf" → paragraf, "Ödevlerini yap" → ödev, "Mola" → mola önerisi, "Not" → serbest not. */
(() => {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const GUN = ['PAZAR', 'PAZARTESİ', 'SALI', 'ÇARŞAMBA', 'PERŞEMBE', 'CUMA', 'CUMARTESİ'];
  const R = ['#c4511f', '#c0457a', '#2f8f63', '#3d6fd6', '#b5841c', '#7b5cd6', '#2b8a8a'];          // gününe göre (Pazar 0)
  const DR = [['türkçe', 'Tr', '#c0457a'], ['matematik', 'Mat', '#3d6fd6'], ['fen', 'Fen', '#1f9d6a'], ['sosyal', 'Sos', '#b5841c'], ['ingilizce', 'İng', '#7b5cd6'],
              ['din', 'Din', '#c4511f'], ['t.c.', 'İnk', '#8f2a20'], ['inkılap', 'İnk', '#8f2a20']];
  const SAYISAL = ['matematik', 'fen'];
  const kucuk = s => String(s || '').toLocaleLowerCase('tr');
  const dersBilgi = d => DR.find(x => kucuk(d).startsWith(x[0])) || null;
  const SVG = {
    kitap: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"><path d="M3 5c3-1.5 6-1.5 9 0v14c-3-1.5-6-1.5-9 0zM21 5c-3-1.5-6-1.5-9 0v14c3-1.5 6-1.5 9 0z"/></svg>',
    odev: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l4 4 10-10"/></svg>',
    yazili: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M12 7v6M12 17h.01"/><circle cx="12" cy="12" r="9.5"/></svg>',
    not: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M5 7h14M5 12h14M5 17h9"/></svg>',
    mola: '<svg viewBox="0 0 24 24" fill="none" stroke="#1D1D20" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3"/></svg>',
    yildiz: '<svg viewBox="0 0 200 200"><path d="M100 36L121.2 78.9L168.5 85.8L134.2 119.1L142.3 166.3L100 144L57.7 166.3L65.8 119.1L31.5 85.8L78.8 78.9Z" fill="#F6D70C" stroke="#F6D70C" stroke-width="18" stroke-linejoin="round"/><path d="M81 102q6-9 12 0M107 102q6-9 12 0" stroke="#1D1D20" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M89 111q11 15 22 0z" fill="#1D1D20"/></svg>',
  };
  const gunNo = t => { const [y, m, d] = t.split('-').map(Number); return new Date(y, m - 1, d, 12).getDay(); };
  const tarihK = t => `${t.slice(8, 10)}.${t.slice(5, 7)}`;
  // bir günün soru dağılımı
  function ozet(v) {
    let p = 0, s = 0, z = 0;
    ((v && v.isler) || []).forEach(x => {
      const n = +x.soru || 0, d = kucuk(x.ders);
      if (!n) return;
      if (d.startsWith('paragraf')) p += n; else if (SAYISAL.some(k => d.startsWith(k))) s += n; else z += n;
    });
    return {p, s, z, t: p + s + z};
  }
  function madde(x, cizgi) {
    const d = kucuk(x.ders);
    let sim, c, ad = x.ders, alt = x.konu || '', sag = '<i class="ps-kutu"></i>';
    const b = dersBilgi(x.ders);
    if (d.startsWith('paragraf')) { sim = '¶'; c = '#6d4fc2'; ad = 'Paragraf'; alt = alt || 'Soru çöz'; }
    else if (d.startsWith('ödevlerini') || d.startsWith('okul konular')) { sim = SVG.odev; c = '#55555d'; }
    else if (d === 'not') { sim = SVG.not; c = '#8d8a80'; ad = x.konu; alt = ''; }
    else if (b) { sim = b[1]; c = b[2]; }
    else { sim = SVG.not; c = '#8d8a80'; }
    if (+x.soru) sag = `<span class="ps-say"><b>${+x.soru}</b><small>soru</small></span>`;
    return `<li style="--c:${c}"><span class="ps-sim">${sim}</span><span class="ps-ad">${esc(ad)}${alt ? `<small>${esc(alt)}</small>` : ''}</span>${sag}</li>`;
  }
  function gunKart(t, v) {
    v = v || {isler: []};
    const r = R[gunNo(t)], o = ozet(v);
    const isler = (v.isler || []).filter(x => kucuk(x.ders) !== 'mola');
    const mola = (v.isler || []).find(x => kucuk(x.ders) === 'mola');
    const yaz = [...(v.yazili || []).map(d => [d, 'Bugün yazılı']), ...(v.yarin || []).map(d => [d, 'Yarın yazılı'])];
    return `<div class="ps-g" style="--r:${r}"><div class="ps-gb"><span>${GUN[gunNo(t)]}</span>${o.t ? `<b>${o.t} soru</b>` : ''}<em>${tarihK(t)}</em></div><ul>
      ${isler.map(x => madde(x)).join('')}
      ${v.kitap ? `<li style="--c:#2b8a8a"><span class="ps-sim">${SVG.kitap}</span><span class="ps-ad">Kitap oku<small>${esc(v.kitap)}<span class="ps-cizgi">Kitap<i></i>Sayfa<i style="width:2.5em"></i></span></small></span><i class="ps-kutu"></i></li>` : ''}
      ${yaz.map(([d, n]) => `<li class="ps-yaz" style="--c:#d2493c"><span class="ps-sim">${SVG.yazili}</span><span class="ps-ad">${esc(d)} yazılısı<small>${n}</small></span><i class="ps-kutu"></i></li>`).join('')}
      ${!isler.length && !v.kitap && !yaz.length ? '<li class="ps-bos"><span class="ps-ad">Dinlenme günü</span></li>' : ''}</ul>
      ${mola || v.cumle ? `<div class="ps-alt"><span class="ps-mola">${SVG.mola}</span><p>${esc(mola ? mola.konu : '')}${v.cumle ? `<small>${esc(v.cumle)}</small>` : ''}</p></div>` : ''}</div>`;
  }
  /* m: {baslik ("7. Sınıf"), hafta ("1. Hafta · 14 – 20 Aralık 2026"), ad, sinif, hoca, not}; gunler: [{t, v}] (7 gün) */
  function sayfa(m, gunler) {
    // haftanın tipik günü: en sık görülen günlük toplam (bir güne eklenen ek konu "günde X soru"yu yanıltmasın)
    const oz = gunler.map(g => ozet(g.v)).filter(o => o.t), sayac = {};
    oz.forEach(o => { sayac[o.t] = (sayac[o.t] || 0) + 1; });
    const t0 = oz.find(o => sayac[o.t] === Math.max(0, ...Object.values(sayac))) || {t: 0};
    return `<section class="ps-a4"><div class="ps-bas"><img src="assets/obir-logo.svg" alt="Obir"><div class="ps-bo"><h3>${esc(m.baslik || '')} <span>Çalışma Programı</span></h3><p>${esc(m.hafta || '')}</p></div>
      ${m.ad ? `<div class="ps-kim"><b>${esc(m.ad)}</b><small>${esc(m.sinif || '')}${m.sinif ? ' · ' : ''}Rehberlik Servisi</small></div>` : ''}</div>
      <div class="ps-gr">${gunler.map(g => gunKart(g.t, g.v)).join('')}
      <div class="ps-g ps-not">${SVG.yildiz}${t0.t ? `<b>Günde ${t0.t} soru</b><div class="ps-dag"><span>${t0.p} paragraf</span><span>${t0.s} sayısal</span><span>${t0.z} sözel</span></div>` : '<b>Haftan hazır!</b>'}
        <p>${esc(m.not || 'Önce ödevlerini ve tekrarlarını yap, sonra soru çözmeye başla. Bitirdiğin görevi işaretle!')}</p></div></div>
      <div class="ps-ayak"><span>Portalda çözdüğün test ve havuz soruları programından kendiliğinden düşer.</span><span class="ps-imza">${esc(m.hoca || 'Rehber Öğretmen')}<i></i></span></div></section>`;
  }
  // Yazdırma penceresi: sayfalar tek belgede, her biri ayrı A4 yatay sayfa ("PDF olarak kaydet" ile tek PDF)
  // pencere: tıklama anında açılmış pencere (veri beklenirken açılır pencere engelleyicisine takılmasın); yoksa burada açılır
  function pencereAc() { const w = window.open('', '_blank'); if (w) w.document.write('<p style="font:700 16px sans-serif;padding:24px">Program hazırlanıyor…</p>'); return w; }
  function yazdir(sayfalar, baslik, pencere) {
    const w = pencere || window.open('', '_blank');
    if (!w) return false;
    w.document.open();
    const css = [...document.querySelectorAll('link[rel=stylesheet]')].filter(l => /program-sablon\.css/.test(l.href)).map(l => `<link rel="stylesheet" href="${l.href}">`).join('');
    w.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${esc(baslik || 'Çalışma programı')}</title><base href="${location.href.replace(/[^/]*$/, '')}">
      <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800;900&display=swap" rel="stylesheet">${css}
      <style>body{margin:0;background:#e9e6dd}.ps-a4{margin:12px auto}@media print{body{background:#fff}.ps-a4{margin:0}}</style></head>
      <body class="ps-yazdir">${sayfalar.join('').split('assets/obir-logo.svg').join('assets/obir-logo-acik.svg')}<script>document.fonts.ready.then(()=>setTimeout(()=>print(),300))<\/script></body></html>`);
    w.document.close();
    return true;
  }
  window.ObirProgram = {sayfa, yazdir, ozet, pencereAc};
})();
