/* Obir ödev portalı: sonuc.html içinde çalışır. Girişte 'obir-giris' olayı ile başlar, çıkışta 'obir-cikis' ile temizlenir. */
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // soru metni işaretleri:  __altı çizili__   [[sözcük|I]] (altı çizili + altında numara)
  const bicim = s => esc(s).replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, '<span class="od-alti">$1<i>$2</i></span>').replace(/__(.+?)__/g, '<u>$1</u>');
  const AY = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
  const GUN = ['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'];
  const tarih = s => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return `${d} ${AY[m-1]} ${GUN[new Date(y, m-1, d).getDay()]}`; };
  const bitisYaz = s => `${tarih(s)} ${s.slice(11, 16).replace(':', '.')}`;
  const HARF = 'ABCDE';
  // ödev haftası: son günün bulunduğu Pazartesi–Pazar
  const gun = s => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m-1, d, 12); };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hafta = s => { const d = gun(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return iso(d); };
  const haftaYaz = h => { const a = gun(h), b = gun(h); b.setDate(b.getDate() + 6);
    return `${a.getDate()}${a.getMonth() === b.getMonth() ? '' : ' ' + AY[a.getMonth()]} – ${b.getDate()} ${AY[b.getMonth()]}`; };
  // 1. dönem Ağustos–Ocak, 2. dönem Şubat–Temmuz
  const donem = s => { const [y, m] = s.split('-').map(Number); return m >= 8 ? `${y}-1` : m === 1 ? `${y-1}-1` : `${y-1}-2`; };

  let oturum = '', nesil = 0, veri = null, t = null, zaman = null, sonKayit = Promise.resolve();

  async function iste(islem, ek = {}) {
    const v = new FormData();
    v.append('oturum', oturum); v.append('islem', islem);
    for (const k in ek) v.append(k, ek[k]);
    let c = null;
    const benim = nesil;
    try {
      const r = await fetch('odev-api.php', {method: 'POST', body: v, cache: 'no-store'});
      c = await r.json();
    } catch (_) { throw new Error('Bağlantı kurulamadı. İnternetinizi kontrol edip tekrar deneyin.'); }
    if (benim !== nesil) throw new Error('');          // bu arada çıkış yapılmış
    if (!c.ok) throw new Error(c.mesaj || 'Bir sorun oluştu. Lütfen tekrar deneyin.');
    if (c.oturum) oturum = c.oturum;
    return c;
  }

  // ---- iskelet ----
  const panel = el('panel');
  panel.querySelector('.ust').insertAdjacentHTML('afterend', `
    <nav class="od-sekmeler" id="odSekmeler" style="display:none" aria-label="Portal bölümleri"><div>
      <button class="od-sekme aktif" type="button" data-b="deneme">Denemeler</button>
      <button class="od-sekme" type="button" data-b="test">Testler <b id="odSayiT" hidden></b></button>
      <button class="od-sekme" type="button" data-b="kitap">Kitap Ödevleri <b id="odSayiK" hidden></b></button>
    </div></nav>
    <main id="odAlan"></main>`);
  document.body.insertAdjacentHTML('beforeend', `
    <section id="odTest" aria-label="Online test"></section>
    <dialog class="od-pencere" id="odPencere"></dialog>`);
  const alan = el('odAlan'), test = el('odTest'), pencere = el('odPencere');

  let acikSekme = 'deneme';
  function sekme(b) {
    acikSekme = b;
    panel.classList.toggle('od-acik', b !== 'deneme');
    document.querySelectorAll('.od-sekme').forEach(x => {
      x.classList.toggle('aktif', x.dataset.b === b);
      x.setAttribute('aria-current', x.dataset.b === b ? 'page' : 'false');
    });
    if (b !== 'deneme' && veri) listeCiz();
    window.scrollTo(0, 0);
    if (b === 'deneme') window.dispatchEvent(new Event('resize'));
  }
  el('odSekmeler').addEventListener('click', e => { const b = e.target.closest('.od-sekme'); if (b) sekme(b.dataset.b); });

  // ---- liste ----
  const bekleyenOnline = () => veri.online.filter(o => o.durum === 'bekliyor');
  const bekleyenKitap = () => veri.kitap.filter(o => !o.durum && o.kontrol >= veri.bugun);
  const ROZET = {yapti: ['Yaptı', 'iyi'], yarim: ['Yarım', 'orta'], yapmadi: ['Yapmadı', 'kotu'], gelmedi: ['Derse gelmedi', '']};

  const sonGun = o => o.bitis || o.kontrol;
  // biten ödevler: yapılmayan da sayılır. Derse gelmeyen ve sonucu henüz girilmeyen kitap ödevi yüzdeye girmez.
  const testler = () => veri.online.filter(o => o.durum !== 'bekliyor').map(o => ({t: o.bitis, y: o.durum === 'yapildi' ? 1 : 0}));
  const kitaplar = () => veri.kitap.filter(o => o.durum && o.durum !== 'gelmedi').map(o => ({t: o.kontrol, y: {yapti: 1, yarim: .5, yapmadi: 0}[o.durum]}));
  const yuzde = l => l.length ? Math.round(l.reduce((a, x) => a + x.y, 0) / l.length * 100) : null;
  const sayi = n => String(n).replace('.', ',');
  const renk = y => y >= 70 ? 'iyi' : y >= 50 ? 'orta' : 'kotu';

  function ozet() {
    const T = testler(), K = kitaplar(), bugun = veri.bugun, bd = donem(bugun);
    const puanli = veri.online.filter(o => o.durum === 'yapildi' && o.yuzde !== null);
    const hucre = l => { const y = yuzde(l), yapilan = l.reduce((a, x) => a + x.y, 0);
      return y === null ? '<td class="yok">–</td>' : `<td><b class="${renk(y)}">%${y}</b><small>${sayi(yapilan)}/${l.length} yapıldı</small></td>`; };
    const satir = (ad, f, kalin) => { const p = puanli.filter(o => f(o.bitis)), b = p.length ? Math.round(p.reduce((a, o) => a + o.yuzde, 0) / p.length) : null;
      const t = T.filter(x => f(x.t)), k = K.filter(x => f(x.t));
      return `<tr${kalin ? ' class="kalin"' : ''}><th scope="row">${ad}</th>${hucre(t)}${hucre(k)}${hucre([...t, ...k])}${b === null ? '<td class="yok">–</td>' : `<td><b>%${b}</b><small>${p.length} test</small></td>`}</tr>`; };
    const aylar = [...new Set([bugun.slice(0, 7), ...[...T, ...K].map(x => x.t.slice(0, 7))])].filter(a => donem(a) === bd && a <= bugun.slice(0, 7)).sort().reverse();
    const bh = hafta(bugun);
    return `<section class="od-karne"><h4>Ödev karnesi</h4><div class="od-tablo"><table><thead><tr><th></th><th>Test yapma</th><th>Kitap yapma</th><th>Genel</th><th>Test başarısı</th></tr></thead><tbody>${
      satir(`Bu hafta<small>${haftaYaz(bh)}</small>`, s => hafta(s) === bh)}${aylar.map(a => satir(AY[+a.slice(5) - 1], s => s.slice(0, 7) === a)).join('')}${
      satir(`${bd.slice(-1)}. dönem`, s => donem(s) === bd, true)}</tbody></table></div><p>Süresi dolan ve yapılmayan ödevler yüzdeye dahildir.</p></section>`;
  }

  function testKart(o) {
    const r = o.durum === 'yapildi' ? (o.yuzde === null ? '<span class="od-rozet">Değerlendiriliyor</span>' : `<span class="od-rozet ${renk(o.yuzde)}">%${o.yuzde} başarı</span>`)
      : o.durum === 'suresi' ? '<span class="od-rozet kotu">Yapılmadı</span>' : '<span class="od-rozet orta">Bekliyor</span>';
    const alt = o.durum === 'yapildi' ? [`${o.dogru} doğru`, o.yarim ? `${o.yarim} yarım` : '', `${o.yanlis} yanlış`, `${o.bos} boş`, o.bekliyorPuan ? `${o.bekliyorPuan} cevap değerlendiriliyor` : '', o.duzeltilen ? `${o.duzeltilen} soru düzeltildi` : ''].filter(Boolean).join(' · ')
      : o.durum === 'suresi' ? `Süresi ${bitisYaz(o.bitis)} itibarıyla doldu` : `${o.soru} soru · Son gün ${bitisYaz(o.bitis)}`;
    const d = o.durum === 'suresi' ? '' : `<button class="od-btn ${o.durum === 'bekliyor' ? 'sari' : 'sade'}" type="button" data-ac="${esc(o.id)}">${
      o.durum === 'yapildi' ? 'Sonucu incele' : o.isaretli ? `Devam et (${o.isaretli}/${o.soru})` : 'Teste başla'}</button>`;
    return `<article class="od-kart ${o.durum}"><div class="od-ust"><div><div class="od-ders">${esc(o.ders)}</div><h5>${esc(o.baslik)}</h5></div>${r}</div><p>${alt}</p>${o.not ? `<p>${esc(o.not)}</p>` : ''}${d}</article>`;
  }
  function kitapKart(o) {
    const bekler = !o.durum && o.kontrol >= veri.bugun;
    const r = o.durum ? ROZET[o.durum] : bekler ? ['Bekliyor', 'orta'] : ['Kontrol sonucu bekleniyor', ''];
    return `<article class="od-kart ${bekler ? 'bekliyor' : o.durum === 'yapmadi' ? 'suresi' : ''}"><div class="od-ust"><div><div class="od-ders">${esc(o.ders)}</div><h5>${esc(o.kitap)}</h5></div><span class="od-rozet ${r[1]}">${r[0]}</span></div>
      <p><b>${esc(o.bolum)}</b></p>${o.not ? `<p>${esc(o.not)}</p>` : ''}<p>Verildi: ${tarih(o.verildi)} · Kontrol: ${tarih(o.kontrol)}</p></article>`;
  }
  function haftalar(liste, kart, bitti, bos) {
    if (!liste.length) return `<div class="od-bos">${bos}</div>`;
    const g = {}, bh = hafta(veri.bugun);
    liste.forEach(o => (g[hafta(sonGun(o))] = g[hafta(sonGun(o))] || []).push(o));
    return Object.keys(g).sort().reverse().map(h => {
      const b = bitti.filter(x => hafta(x.t) === h), y = yuzde(b);
      return `<section class="od-hafta${h === bh ? ' bu' : ''}"><div class="od-bas"><h4>${haftaYaz(h)} ödev haftası</h4>${h === bh ? '<span class="od-rozet koyu">Bu hafta</span>' : ''}${
        y === null ? '' : `<span class="od-rozet ${renk(y)}">${sayi(b.reduce((a, x) => a + x.y, 0))}/${b.length} yapıldı · %${y}</span>`}</div><div class="od-liste">${g[h].map(kart).join('')}</div></section>`;
    }).join('');
  }
  function listeCiz() {
    [['odSayiT', bekleyenOnline().length], ['odSayiK', bekleyenKitap().length]].forEach(([i, n]) => { el(i).hidden = !n; el(i).textContent = n; });
    alan.innerHTML = ozet() + (acikSekme === 'kitap'
      ? haftalar(veri.kitap, kitapKart, kitaplar(), 'Henüz kitap ödevi verilmedi.')
      : haftalar(veri.online, testKart, testler(), 'Henüz test verilmedi.'));
  }
  alan.addEventListener('click', e => { const b = e.target.closest('[data-ac]'); if (b) testAc(b.dataset.ac, b); else if (e.target.closest('[data-yenile]')) listeGetir(false); });

  async function listeGetir(uyar) {
    try {
      const c = await iste('liste');
      if (!c.acik) { el('odSekmeler').style.display = 'none'; return; }
      veri = c;
      el('odSekmeler').style.display = '';
      listeCiz();
      if (uyar && (bekleyenOnline().length || bekleyenKitap().length)) uyariAc();
    } catch (h) {
      if (!h.message) return;
      el('odSekmeler').style.display = '';
      alan.innerHTML = `<div class="od-bos">${esc(h.message)}<br><br><button class="od-btn sade" type="button" data-yenile>Tekrar dene</button></div>`;
    }
  }

  // ---- pencereler ----
  function uyariAc() {
    const o = bekleyenOnline(), k = bekleyenKitap(), n = o.length + k.length;
    pencere.innerHTML = `<h2>${n === 1 ? 'Bekleyen bir ödevin var' : `Bekleyen ${n} ödevin var`}</h2><ul>${
      o.map(x => `<li>${esc(x.ders)}: ${esc(x.baslik)}<small>${haftaYaz(hafta(x.bitis))} ödev haftası</small><small>${x.soru} soruluk test · Son gün ${bitisYaz(x.bitis)}</small></li>`).join('')}${
      k.map(x => `<li>${esc(x.kitap)}<small>${haftaYaz(hafta(x.kontrol))} ödev haftası</small><small>${esc(x.bolum)} · Kontrol ${tarih(x.kontrol)}</small></li>`).join('')}</ul>
      <div class="od-dugmeler"><button class="od-btn sari" type="button" data-p="git">${o.length ? 'Testlere git' : 'Kitap ödevlerine git'}</button><button class="od-btn sade" type="button" data-p="kapat">Sonra</button></div>`;
    pencere.onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; pencere.close(); if (b.dataset.p === 'git') sekme(o.length ? 'test' : 'kitap'); };
    pencere.showModal();
  }
  function sor(baslik, metin, evet, hayir) {
    return new Promise(coz => {
      pencere.innerHTML = `<h2>${esc(baslik)}</h2><p>${esc(metin)}</p><div class="od-dugmeler"><button class="od-btn sari" type="button" data-p="1">${esc(evet)}</button><button class="od-btn sade" type="button" data-p="0">${esc(hayir)}</button></div>`;
      let r = false;
      pencere.onclick = e => { const b = e.target.closest('[data-p]'); if (b) { r = b.dataset.p === '1'; pencere.close(); } };
      pencere.addEventListener('close', () => coz(r), {once: true});
      pencere.showModal();
    });
  }

  // ---- test ----
  async function testAc(id, dugme) {
    if (dugme) { dugme.disabled = true; }
    try {
      const c = await iste('ac', {id});
      t = {id, bilgi: c.test, sorular: c.sorular, cevap: {...(c.taslak || {})}, sonuc: c.sonuc || null, i: 0, degisti: false, duzelt: null};
      if (!t.sonuc) { const ilk = t.sorular.findIndex((_, i) => !t.cevap[i+1]); t.i = ilk < 0 ? 0 : ilk; }
      else t.i = -1;                                   // -1: sonuç özeti
      test.classList.add('acik');
      document.body.style.overflow = 'hidden';
      testCiz();
    } catch (h) {
      if (h.message) await sor('Test açılamadı', h.message, 'Tamam', 'Kapat');
    } finally { if (dugme) dugme.disabled = false; }
  }
  async function testKapat() {
    clearTimeout(zaman);
    if (t && !t.sonuc && t.degisti) {
      await kaydet();
      if (t && t.degisti && !await sor('Kaydedilemedi', 'Son cevapların kaydedilemedi. Yine de çıkmak istiyor musun?', 'Çık', 'Testte kal')) return;
    }
    ekraniKapat();
    if (veri) listeGetir(false);
  }
  function ekraniKapat() { t = null; test.classList.remove('acik'); test.innerHTML = ''; document.body.style.overflow = ''; }

  function durumYaz(m, hata) { const d = el('odtDurum'); if (d) { d.textContent = m; d.classList.toggle('hata', !!hata); } }
  function kaydet() {                                  // kayıtlar sırayla gider, eskisi yenisini ezmez
    sonKayit = sonKayit.then(async () => {
      if (!t || t.sonuc || !t.degisti) return;
      const benim = t, g = JSON.stringify(t.cevap);
      try {
        await iste('taslak', {id: t.id, cevaplar: g});
        if (benim === t && JSON.stringify(t.cevap) === g) { t.degisti = false; durumYaz('Kaydedildi'); }
      } catch (h) { if (benim === t && h.message) durumYaz(h.message, true); }
    });
    return sonKayit;
  }

  const harfSayisi = () => Object.keys(t.cevap).length;
  function nolar() {
    return t.sorular.map((_, i) => {
      let s = t.i === i ? ' su' : '', ek = '';
      if (t.sonuc) { const r = t.sonuc.satir[i]; const k = r.duzeldi ? 'duzeldi' : r.durum; s += {dogru: ' d', duzeldi: ' d', yarim: ' h', yanlis: ' y', bos: ' b', bekliyor: ' w'}[k]; ek = {dogru: ', doğru', duzeldi: ', düzeltildi', yarim: ', yarım doğru', yanlis: ', yanlış', bos: ', boş', bekliyor: ', değerlendiriliyor'}[k]; }
      else if (t.cevap[i+1]) { s += ' dolu'; ek = ', işaretli'; }
      return `<button class="od-no${s}" type="button" data-no="${i}" aria-label="${i+1}. soru${ek}">${i+1}</button>`;
    }).join('');
  }
  function soruGovde(i) {
    const s = t.sorular[i], r = t.sonuc && t.sonuc.satir[i];
    const hatali = r && (r.durum === 'yanlis' || r.durum === 'bos' || r.durum === 'yarim');
    const acikDuzelt = hatali && s.tip !== 'acik' && !r.duzeltme && !t.sonuc.cevaplarAcik;
    let govde;
    if (s.tip !== 'sec') {
      const uzun = s.tip === 'kisa' ? 100 : 1500, v = esc(t.cevap[i+1] || '');
      if (!r) govde = `<label class="od-etiket" for="odtYazi">${s.tip === 'kisa' ? 'Cevabını yaz' : 'Cevabını yaz'}</label>` + (s.tip === 'kisa'
        ? `<input class="od-yazi" id="odtYazi" maxlength="${uzun}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${v}">`
        : `<textarea class="od-yazi" id="odtYazi" maxlength="${uzun}" rows="6" spellcheck="false">${v}</textarea>`);
      else {
        const e = {dogru: ['dogru', 'Doğru'], yarim: ['yarim', 'Yarım doğru'], yanlis: ['yanlis', 'Yanlış'], bos: ['', 'Boş bıraktın'], bekliyor: ['', 'Değerlendiriliyor']}[r.durum];
        govde = `<div class="od-cevap ${e[0]}"><small>Senin cevabın · ${e[1]}</small>${r.c ? esc(r.c) : '–'}</div>`
          + (r.duzeltme ? `<div class="od-cevap ${r.duzeldi ? 'dogru' : 'yanlis'}"><small>${r.duzeldi ? 'Düzelttin' : '2. deneme'}</small>${esc(r.duzeltme)}</div>` : '')
          + (s.tip === 'kisa' && r.dogru && r.durum !== 'dogru' && !r.duzeldi ? `<div class="od-cevap dogru"><small>Doğru cevap</small>${esc(r.dogru)}</div>` : '')
          + (r.not ? `<div class="od-kutu"><b>Değerlendirme</b>${esc(r.not)}</div>` : '')
          + (acikDuzelt ? `<label class="od-etiket" for="odtYeni">Yeni cevabın</label><input class="od-yazi" id="odtYeni" maxlength="${uzun}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(t.duzelt || '')}">` : '');
      }
    } else govde = '<div class="od-secler">' + s.sec.map((x, j) => {
      const h = HARF[j];
      let c = '', em = '', kapali = false;
      if (!r) c = t.cevap[i+1] === h ? ' secili' : '';
      else {
        kapali = !acikDuzelt || h === r.c;
        if (r.dogru === h) { c = ' dogru'; em = r.c === h ? 'Doğru' : 'Doğru cevap'; }
        else if (r.c === h) { c = ' yanlis'; em = 'Senin cevabın'; }
        else if (r.duzeltme === h) { c = ' yanlis'; em = '2. deneme'; }
        else if (acikDuzelt && t.duzelt === h) c = ' secili';
        if (r.duzeldi && r.duzeltme === h) em = 'Düzelttin';
      }
      return `<button class="od-sec${c}" type="button" data-h="${h}"${kapali ? ' disabled' : ''}${!r ? ` aria-pressed="${t.cevap[i+1] === h}"` : ''}><i>${h}</i><span>${bicim(x)}</span>${em ? `<em>${em}</em>` : ''}</button>`;
    }).join('') + '</div>';
    let alt = '';
    if (r) {
      if (hatali && !r.duzeldi) alt += `<div class="od-kutu"><b>Tekrar et: ${esc(r.kazanim)}</b>${esc(r.hatirlatma)}</div>`;
      if (r.cozum) alt += `<div class="od-kutu yesil"><b>${s.tip === 'acik' ? 'Örnek cevap' : 'Çözüm'}</b>${esc(r.cozum)}</div>`;
      if (acikDuzelt) alt += `<div class="od-kutu"><b>Bir düzeltme hakkın var</b>İpucunu okuyup yeni cevabını ver.<br><br><button class="od-btn" type="button" id="odtDuzelt"${t.duzelt ? '' : ' disabled'}>Düzeltmeyi gönder</button></div>`;
      else if (hatali && r.duzeltme && !r.duzeldi && !t.sonuc.cevaplarAcik) alt += `<div class="od-kutu">Düzeltme hakkını kullandın. Doğru cevap ${bitisYaz(t.sonuc.bitis)} itibarıyla açılacak.</div>`;
    }
    return `<div class="odt-soru"><div class="kafa"><b>${i+1}</b><span>Soru ${i+1} / ${t.sorular.length}</span></div><div class="odt-govde">
      ${s.metin ? `<div class="odt-metin${/\[\[/.test(s.metin) ? ' numarali' : ''}">${bicim(s.metin)}</div>` : ''}<div class="odt-kok">${bicim(s.kok)}</div>${govde}${alt}</div></div>`;
  }
  function ozetGovde() {
    const s = t.sonuc, tekrar = {};
    s.satir.forEach((r, i) => { if (['yanlis', 'bos', 'yarim'].includes(r.durum) && !r.duzeldi) (tekrar[r.kazanim] = tekrar[r.kazanim] || []).push(i+1); });
    const ks = Object.keys(tekrar);
    const bas = s.yuzde === null ? 'Cevapların bize ulaştı' : s.yuzde === 100 ? 'Hepsi doğru, harika!' : s.yuzde >= 70 ? 'Çok iyi iş çıkardın' : s.yuzde >= 50 ? 'İyi gidiyorsun' : 'Tekrarla daha iyi olacak';
    return `<div class="odt-karne"><div class="odt-halka" style="--y:${s.yuzde || 0}"><span>${s.yuzde === null ? '–' : '%' + s.yuzde}</span></div><div><h3>${bas}</h3><p>${s.dogru} doğru · ${s.yarim ? s.yarim + ' yarım · ' : ''}${s.yanlis} yanlış · ${s.bos} boş</p>${s.duzeltilen ? `<p>${s.duzeltilen} soru düzelttin: %${s.ilkYuzde} → %${s.yuzde}</p>` : ''}${s.bekliyor ? `<p>${s.bekliyor} yazılı cevabın değerlendiriliyor; başarı yüzden sonra güncellenir.</p>` : ''}</div></div>
      ${ks.length ? `<div class="odt-tekrar"><h4>Tekrar etmen gereken kazanımlar</h4><ul>${ks.map(k => `<li>${esc(k)}<small>${tekrar[k].join(', ')}. soru</small></li>`).join('')}</ul></div>
      <p class="od-kutu">${s.cevaplarAcik ? 'Soru numaralarına dokunarak doğru cevapları ve çözümleri görebilirsin.' : `Kırmızı ve gri numaralara dokun: her yanlış ya da boş soru için bir düzeltme hakkın var (açık uçlu sorular hariç). Düzelttiğin her soru yarım puan kazandırır. Doğru cevapların tamamı ${bitisYaz(s.bitis)} itibarıyla açılacak.`}</p>` : ''}`;
  }
  function testCiz(yukari = true) {
    const n = t.sorular.length, son = t.i === n - 1;
    const dolu = t.sonuc ? n : harfSayisi();
    const alt = t.sonuc
      ? `<button class="od-btn sade" type="button" data-g="geri"${t.i < 0 ? ' disabled' : ''}>${t.i === 0 ? 'Özet' : 'Geri'}</button><span class="durum"></span><button class="od-btn" type="button" data-g="ileri"${son ? ' disabled' : ''}>${t.i < 0 ? 'Soruları incele' : 'İleri'}</button>`
      : `<button class="od-btn sade" type="button" data-g="geri"${t.i === 0 ? ' disabled' : ''}>Geri</button><span class="durum" id="odtDurum" role="status"></span>${
        son || harfSayisi() === n ? '<button class="od-btn sari" type="button" data-g="bitir">Testi bitir</button>' : ''}${son ? '' : '<button class="od-btn" type="button" data-g="ileri">İleri</button>'}`;
    test.innerHTML = `<div class="odt-ust"><div><img src="assets/logo-obir.png" alt="Obir"><div class="ad">${esc(t.bilgi.baslik)}<small id="odtSay">${esc(t.bilgi.ders)} · ${t.sonuc ? 'Sonuç' : `${harfSayisi()}/${n} cevaplandı`}</small></div><button class="odt-kapat" type="button" data-g="kapat">${t.sonuc ? 'Kapat' : 'Kaydet ve çık'}</button></div><div class="odt-cubuk"><i style="width:${dolu / n * 100}%"></i></div></div>
      <div class="odt-ic"><div class="odt-nolar">${nolar()}</div>${t.i < 0 ? ozetGovde() : soruGovde(t.i)}${t.bilgi.kaynak ? `<p class="odt-kaynak">Kaynak: ${esc(t.bilgi.kaynak)}</p>` : ''}</div><div class="odt-alt"><div>${alt}</div></div>`;
    if (yukari) test.scrollTop = 0;
  }
  function git(i) { t.i = i; t.duzelt = null; testCiz(); }

  test.addEventListener('click', async e => {
    if (!t) return;
    const no = e.target.closest('[data-no]'), sec = e.target.closest('.od-sec'), g = e.target.closest('[data-g]');
    if (no) return git(+no.dataset.no);
    if (sec && !sec.disabled) {
      const h = sec.dataset.h;
      if (t.sonuc) { t.duzelt = t.duzelt === h ? null : h; }
      else {
        if (t.cevap[t.i+1] === h) delete t.cevap[t.i+1]; else t.cevap[t.i+1] = h;   // aynı şıkka dokunmak boşaltır
        t.degisti = true;
        clearTimeout(zaman); zaman = setTimeout(kaydet, 700);
      }
      const y = test.scrollTop; testCiz(false); test.scrollTop = y;
      test.querySelector(`.od-sec[data-h="${h}"]`)?.focus({preventScroll: true});
      return;
    }
    if (e.target.closest('#odtDuzelt') && t.duzelt) {
      const b = e.target.closest('#odtDuzelt'); b.disabled = true;
      try { const c = await iste('duzelt', {id: t.id, soru: t.i + 1, cevap: t.duzelt}); t.sonuc = c.sonuc; t.duzelt = null; testCiz(false); }
      catch (h) { if (h.message && t) { await sor('Gönderilemedi', h.message, 'Tamam', 'Kapat'); b.disabled = false; } }
      return;
    }
    if (!g || g.disabled) return;
    if (g.dataset.g === 'geri') git(t.i - 1);
    else if (g.dataset.g === 'ileri') git(t.i + 1);
    else if (g.dataset.g === 'kapat') testKapat();
    else if (g.dataset.g === 'bitir') bitir(g);
  });
  // yazarken ekran yeniden çizilmez (imleç kaybolmasın)
  test.addEventListener('input', e => {
    if (!t) return;
    if (e.target.id === 'odtYeni') { t.duzelt = e.target.value.trim() || null; el('odtDuzelt').disabled = !t.duzelt; return; }
    if (e.target.id !== 'odtYazi') return;
    if (e.target.value.trim()) t.cevap[t.i+1] = e.target.value; else delete t.cevap[t.i+1];
    t.degisti = true;
    test.querySelector(`[data-no="${t.i}"]`).classList.toggle('dolu', !!t.cevap[t.i+1]);
    el('odtSay').textContent = `${t.bilgi.ders} · ${harfSayisi()}/${t.sorular.length} cevaplandı`;
    test.querySelector('.odt-cubuk i').style.width = harfSayisi() / t.sorular.length * 100 + '%';
    clearTimeout(zaman); zaman = setTimeout(kaydet, 900);
  });
  async function bitir(b) {
    const bos = t.sorular.length - harfSayisi();
    if (!harfSayisi()) { await sor('Henüz cevap yok', 'En az bir soruyu cevaplamalısın.', 'Tamam', 'Kapat'); return; }
    if (!await sor('Testi bitir', bos ? `${bos} soruyu boş bıraktın. Bitirdikten sonra cevapların değişmez.` : 'Bitirdikten sonra cevapların değişmez.', 'Bitir ve sonucu gör', 'Geri dön')) return;
    clearTimeout(zaman); b.disabled = true;
    await sonKayit;
    try {
      const c = await iste('bitir', {id: t.id, cevaplar: JSON.stringify(t.cevap)});
      t.sonuc = c.sonuc; t.degisti = false; t.i = -1; testCiz();
    } catch (h) { if (h.message && t) { durumYaz(h.message, true); b.disabled = false; } }
  }
  pencere.addEventListener('cancel', () => {});
  document.addEventListener('visibilitychange', () => { if (document.hidden && t && !t.sonuc && t.degisti) kaydet(); });
  window.addEventListener('beforeunload', e => { if (t && !t.sonuc && t.degisti) e.preventDefault(); });

  // ---- giriş / çıkış ----
  function temizle() {
    nesil++; oturum = ''; veri = null; clearTimeout(zaman);
    if (pencere.open) pencere.close();
    ekraniKapat(); alan.innerHTML = ''; el('odSayiT').hidden = el('odSayiK').hidden = true;
    el('odSekmeler').style.display = 'none'; sekme('deneme');
  }
  window.addEventListener('obir-giris', e => { temizle(); oturum = e.detail || ''; if (oturum) listeGetir(true); });
  window.addEventListener('obir-cikis', temizle);
})();
