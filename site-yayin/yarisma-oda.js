/* Canlı yarışma odası (yarisma-oda.html). Portalın içinde çerçeve olarak açılır; oturumu üst sayfadan (ObirYarismaOrt) alır.
   Hangi soruda olunduğuna, puana ve doğru cevaba yalnız sunucu karar verir; bu ekran 3 saniyede bir ve her evre bitiminde sorar. */
(() => {
  'use strict';
  const {TEPKI, KEP, yuz, tepkiVer, tepkiBitir, konfeti, simge, oduller} = window.ObirLogo;
  const ORT = (() => { try { return window.parent !== window ? window.parent.ObirYarismaOrt : null; } catch (_) { return null; } })();
  const $ = i => document.getElementById(i), rs = a => a[Math.floor(Math.random() * a.length)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const IPUCU = ['✨ Altın Soru sürpriz belirir. Sakın kaçırma!', '🎉 Yarışmayı bitiren HERKES yıldız kazanır!', '🤝 Sınıfça %70 doğruya ulaşın, herkese +1 yıldız!', '🎯 Her 5 doğru 1 yıldız!', '⚡ Altın Soruyu doğru yapan HERKES yıldız kazanır!', '😎 Tepkini seç, arkadaşlarını güldür!', '👏 Arkadaşının logosuna dokun, ona alkış gönder!', '🧠 Acele etme, önce soruyu iyi oku!'];
  const IYI = ['gozluk', 'okcu', 'dans', 'roket', 'alkis', 'ates'];
  const simdi = () => performance.now();
  let V = null, Q = null, bit = 0, sahne = '', sec = null, kayitli = null, gonderiyor = false, hata = 0, zaman = null, istekte = false, bitti = false;
  let ipi = 0, av = 0, kutlama = 0, tepkiKilit = 0, kendiTepki = 0, tanidik = new Set(), gordum = {}, sonZ = 0;

  // ---- sunucu ----
  async function iste(islem, ek = {}, sure = 5000) {
    const f = new FormData(), j = ORT.jeton(), h = {};
    if (j) f.append('oturum', j); else h['X-Obir'] = '1';
    f.append('islem', islem); f.append('id', ORT.id);
    for (const k in ek) f.append(k, ek[k]);
    const a = new AbortController(), z = setTimeout(() => a.abort(), sure);      // takılan istek 20 saniye bekletmesin
    try {
      const r = await fetch('yarisma-api.php', {method: 'POST', body: f, headers: h, cache: 'no-store', credentials: 'same-origin', signal: a.signal});
      const c = await r.json();
      if (c.oturum && typeof c.oturum === 'string') ORT.jetonYaz(c.oturum);
      if (!c.ok) { const e = new Error(c.mesaj || ''); e.son = c.kapandi || c.oturum === true || c.giris; throw e; }
      return c;
    } finally { clearTimeout(z); }
  }
  async function yokla() {
    clearTimeout(zaman);
    if (istekte || bitti) return;
    istekte = true;
    let bekle = 1200;
    try {
      const v = await iste('durum', {var: Q ? Q.no : '', coz: Q && Q.cozum ? Q.no : ''});
      hata = 0; $('kopuk').hidden = true;
      isle(v);
      const k = bit - simdi();
      bekle = v.durdu || v.evre === 'son' ? (v.evre === 'son' ? 5000 : 3000) : Math.min(3000, Math.max(0, k) + 80 + Math.random() * 250);
      if (v.evre === 'son' && sonZ && simdi() - sonZ > 600000) bitti = true;
    } catch (e) {
      if (e.son) { bitti = true; return kapanis(e.message || 'Bu yarışma artık açık değil.'); }
      if (++hata > 1) $('kopuk').hidden = false;
    } finally { istekte = false; }
    if (!bitti) zaman = setTimeout(yokla, bekle);
  }
  function kapanis(m) {
    $('giris').hidden = $('oyun').hidden = $('altin').hidden = true; $('ara').hidden = true; $('son').hidden = false;
    $('son').innerHTML = `<h1>${esc(m)}</h1><p><button class="ana-btn" type="button" data-kapat>Portala dön</button></p>`;
  }

  // ---- gelen durum ----
  function isle(v) {
    if (v.evre === 'kapali') { bitti = true; return kapanis('Oda henüz açılmadı. Yarışmadan 5 dakika önce girebilirsin.'); }
    if (V && V.tur !== v.tur) { Q = null; sahne = ''; tanidik = new Set(); gordum = {}; sec = kayitli = null; }     // yarışma baştan kuruldu
    V = v; bit = simdi() + v.kalan;
    if (v.soru) { Q = {...v.soru, no: v.no}; sec = null; kayitli = null; }
    if (Q && Q.no === v.no && v.cozum) Q.cozum = v.cozum;
    if ('cevabim' in v && v.cevabim && !gonderiyor) { kayitli = v.cevabim; if (!sec) sec = v.cevabim; }
    $('baslik').textContent = v.baslik; $('rozet').hidden = !v.prova && !v.misafir; $('rozet').textContent = v.misafir ? 'Misafir öğretmen' : 'Prova';
    $('ara').hidden = !v.durdu;
    const ad = v.evre + ':' + v.no;
    if (ad !== sahne) { const ilk = sahne; sahne = ad; ekran(ilk); }
    katilanlar(); siralama(); tepkiler();
  }
  function ekran(onceki) {
    const e = V.evre;
    $('giris').hidden = e !== 'bekle'; $('son').hidden = e !== 'son'; $('oyun').hidden = e === 'son' || e === 'altin';
    $('altin').hidden = e !== 'altin'; $('soru').hidden = $('sirakart').hidden = !['soru', 'kontrol', 'sonuc'].includes(e);
    $('secim').hidden = !['bekle', 'sonuc'].includes(e);
    $('oyun').style.gridTemplateColumns = e === 'bekle' ? 'minmax(0,1fr)' : '';
    if (e === 'bekle') { ipucu(); $('oduller').innerHTML = oduller(); }
    if (e === 'altin') {
      $('altin').innerHTML = '<div class="kutu">🎁</div><h1>ALTIN SORU!</h1><p>Süre kısa. Doğru yapan herkes ⭐ kazanır!</p>';
      setTimeout(() => V.evre === 'altin' && konfeti(45, true), 1700);
    }
    if (['soru', 'kontrol', 'sonuc'].includes(e) && Q && Q.no === V.no) {
      if (e === 'soru' || !$('soru').dataset.no || +$('soru').dataset.no !== V.no) soruCiz();
      if (e === 'kontrol') secimDurum();
      if (e === 'sonuc') sonucCiz(onceki !== '');
    }
    if (e === 'son') sonCiz();
  }

  // ---- soru ----
  function soruCiz() {
    const q = Q, n = V.no + 1;
    document.querySelectorAll('.yagmur').forEach(y => y.remove());
    document.querySelectorAll('#kat .yuz,#hocalar .yuz').forEach(tepkiBitir);
    $('soru').dataset.no = V.no; $('soru').className = 'kart' + (q.ozel ? ' ozel' : '');
    $('soru').innerHTML = `<div class="ust"><div>${q.ozel ? '⭐ Altın Soru' : 'Soru ' + n} <small>${q.ozel ? 'Soru ' + n + ' · ' : ''}${esc(q.ders)} · toplam ${V.adet} soru</small></div><div class="sure" id="sure"></div></div><div class="cubuk"><i id="cubuk"></i></div><div id="karne"></div>${q.ozel ? '<div class="ozel-not">⚡ Doğru yapan herkes 1 yıldız kazanır!</div>' : ''}${q.metin ? `<div class="metin">${q.metin}</div>` : ''}${q.gorsel ? `<div class="resim"><div>${q.gorsel}</div><small></small></div>` : ''}<div class="kok">${q.kok}</div>${q.sec.map((s, i) => `<button type="button" class="sik" data-h="${'ABCDE'[i]}"><b>${'ABCDE'[i]}</b><span>${s}</span></button>`).join('')}<p class="kayit" id="kayit" role="status"></p><div id="coz"></div>`;
    const r = $('soru').querySelector('.resim'); if (r) r.onclick = () => r.classList.toggle('buyuk');
    $('soru').querySelectorAll('.sik').forEach(b => b.onclick = () => {
      if (V.evre !== 'soru' || V.misafir || V.durdu || bit - simdi() <= 0 || sec === b.dataset.h) return;
      sec = b.dataset.h; secimDurum(); gonder();
    });
    secimDurum(); window.scrollTo(0, 0);
  }
  function secimDurum() {
    const acik = V.evre === 'soru';
    $('soru').querySelectorAll('.sik').forEach(x => { x.classList.toggle('secili', x.dataset.h === sec); x.setAttribute('aria-pressed', x.dataset.h === sec); });
    const k = $('kayit'); if (!k) return;
    k.textContent = V.misafir ? 'Öğrenciler çözüyor; siz yalnız izliyorsunuz.' : !acik ? 'Süre doldu, cevaplar toplanıyor…' : !sec ? '' : sec === kayitli ? '✓ Cevabın kaydedildi. Süre bitene kadar değiştirebilirsin.' : 'Gönderiliyor…';
    k.className = 'kayit' + (sec && sec === kayitli && acik ? ' tamam' : '');
  }
  // Cevap sunucudan "alındı" gelene kadar yeniden gönderilir; en son seçilen şık geçerlidir
  async function gonder() {
    if (gonderiyor) return;
    gonderiyor = true;
    const no = Q.no;
    while (Q && Q.no === no && sec && sec !== kayitli && ['soru', 'kontrol'].includes(V.evre)) {
      const s = sec;
      try {
        const c = await iste('cevap', {no, sik: s}, 4000);
        if (!Q || Q.no !== no) break;
        if (c.alindi) kayitli = s;
        else { sec = kayitli; $('kayit').textContent = 'Süre dolmuştu, son seçimin kaydedilemedi.'; $('soru').querySelectorAll('.sik').forEach(x => x.classList.toggle('secili', x.dataset.h === sec)); break; }
      } catch (_) { await new Promise(r => setTimeout(r, 500)); }
      if (Q && Q.no === no && V.evre === 'soru') secimDurum();
    }
    gonderiyor = false;
    if (Q && Q.no !== no && sec && sec !== kayitli) gonder();
  }
  function sonucCiz(canli) {
    const q = Q, d = V.dogru, benim = V.cevabim, iyi = benim === d, t = V.oyuncular.filter(o => o.r).length;
    $('soru').querySelectorAll('.sik').forEach(b => { b.classList.remove('secili'); if (b.dataset.h === d) b.classList.add('dogru'); else if (b.dataset.h === benim) b.classList.add('yanlis'); });
    $('kayit').textContent = '';
    $('karne').innerHTML = V.misafir ? `<div class="karne"><div><b>${t} kişi doğru yaptı</b><p>Şimdi tepkinizi seçin, öğrenciler görsün!</p></div></div>`
      : `<div class="karne${iyi ? '' : ' olmadi'}">${yuz()}<div><b>${iyi ? (q.ozel ? 'Yıldızı kaptın! ⭐' : rs(['Harikasın!', 'Tam isabet!', 'Yakaladın!'])) : benim ? 'Az kaldı, sıradakini kap!' : 'Süre yetmedi, sıradakine yetiş!'}</b><p>${t} kişi doğru yaptı${iyi ? ', sınıf hedefine sen de katkı verdin' : ''}. Şimdi tepkini seç!</p></div></div>`;
    $('coz').innerHTML = `<div class="cozum"><b>Çözüm:</b> ${q.cozum || ''}</div>`;
    window.scrollTo(0, 0);
    const y = $('karne').querySelector('.yuz'); if (y) tepkiVer(y, iyi ? 'gozluk' : 'agla');
    if (iyi && canli) konfeti(55, !!q.ozel);
    if (canli) V.oyuncular.forEach(o => { if (o.r) setTimeout(() => V.evre === 'sonuc' && tepkiVer(yuzu(o.i), rs(IYI)), Math.random() * 5000); });
  }

  // ---- yarışmacılar, hocalar, sıralama ----
  const yuzu = i => { const b = document.querySelector(`[data-i="${i}"] .yuz`); return b; };
  const tepkiAcik = () => V && ['bekle', 'sonuc', 'son'].includes(V.evre);
  function katilanlar() {
    if (V.evre === 'son') return;
    const kat = $('kat'), son = V.evre === 'sonuc', L = [...V.oyuncular].sort((a, b) => (b.i === V.ben) - (a.i === V.ben) || a.i - b.i);
    L.forEach(o => {
      let b = kat.querySelector(`[data-i="${o.i}"]`);
      if (!b) {
        b = document.createElement('button'); b.type = 'button'; b.dataset.i = o.i; const ben = o.i === V.ben;
        b.setAttribute('aria-label', ben ? 'Tepkini seç' : o.ad + ': alkış gönder');
        b.innerHTML = yuz() + `<span>${ben ? 'Sen' : esc(o.ad)}</span>`;
        b.className = 'kisi'; if (ben) kat.prepend(b); else kat.append(b);
        if (tanidik.size) b.classList.add('yeni'); setTimeout(() => b.classList.remove('yeni'), 900);
      }
      const c = V.evre === 'bekle' ? 'hazir' : son ? (o.r ? 'dogru' : 'yanlis') : o.s || (o.i === V.ben && sec && V.evre === 'soru') ? 'isaret' : '';
      b.classList.toggle('ben', o.i === V.ben);
      ['hazir', 'isaret', 'dogru', 'yanlis'].forEach(x => b.classList.toggle(x, x === c));
    });
    kat.querySelectorAll('[data-i]').forEach(b => { if (!L.some(o => o.i === +b.dataset.i)) b.remove(); });
    L.forEach(o => tanidik.add(o.i));
    const n = L.length;
    $('katbas').textContent = ['soru', 'kontrol'].includes(V.evre) ? `${L.filter(o => o.s).length}/${n} kişi işaretledi` : V.evre === 'bekle' ? `${n} yarışmacı hazır!` : 'Yarışmacılar';
    $('katalt').textContent = ['soru', 'kontrol'].includes(V.evre) ? 'Tepkiler soru bitince açılır.' : V.misafir ? 'Aşağıdan tepkinizi seçin; öğrencinin logosuna dokunup alkış gönderin.' : 'Aşağıdan tepkini seç. Arkadaşının logosuna dokun, alkış gönder!';
    const H = V.hocalar; $('hocalar').hidden = !H.length;
    const im = H.map(h => h.i).join();
    if ($('hocalar').dataset.im !== im) {
      const eski = new Set(($('hocalar').dataset.im || '').split(',')); $('hocalar').dataset.im = im;
      const yeni = H.filter(h => !eski.has(String(h.i)));
      $('hocalar').innerHTML = `<h3>🎓 Misafir öğretmenler <small>${yeni.length === 1 ? esc(yeni[0].ad) + ' geldi, alkış! 👏' : 'bizi izliyor'}</small></h3><div>${H.map(h => `<button type="button" class="hoca${yeni.includes(h) ? ' yeni' : ''}" data-i="${h.i}" aria-label="${esc(h.ad)}: alkış gönder">${yuz(KEP)}<span>${esc(h.ad)}</span></button>`).join('')}</div>`;
    }
  }
  function siralama() {
    if (['bekle', 'altin', 'son'].includes(V.evre)) return;
    const L = V.oyuncular, ben = L.findIndex(o => o.i === V.ben), g = L.slice(0, 5); if (ben > 4) g.push(L[ben]);
    const kutu = $('sira');
    L.forEach(o => {
      let e = kutu.querySelector(`[data-s="${o.i}"]`);
      if (!e) { e = document.createElement('div'); e.className = 'satir'; e.dataset.s = o.i; kutu.append(e); }
      const r = g.indexOf(o); e.style.visibility = r < 0 ? 'hidden' : 'visible'; if (r < 0) return;
      e.style.top = r * 44 + 'px'; e.classList.toggle('ilk', r < 3); e.classList.toggle('ben', o.i === V.ben);
      const h = `<i>${['🥇', '🥈', '🥉'][r] || L.indexOf(o) + 1 + '.'}</i><span class="sad">${o.i === V.ben ? 'Sen' : esc(o.ad)}</span><em>${o.d} doğru</em><u>${o.y ? '⭐ ' + o.y : ''}</u>`;
      if (e._h !== h) e.innerHTML = e._h = h;
    });
    kutu.querySelectorAll('[data-s]').forEach(e => { if (!L.some(o => o.i === +e.dataset.s)) e.remove(); });
    kutu.style.height = g.length * 44 + 'px';
    const t = V.toplam, h = V.hedef, ok = h > 0 && t >= h;
    $('hedef').className = 'hedef' + (ok ? ' tamam' : '');
    $('hedef').innerHTML = `<b>${ok ? '🎉 Sınıf hedefi tamam! Herkese +1 ⭐' : '🤝 Sınıf hedefi: %70 doğru'}</b><div><i style="width:${h ? Math.min(100, t / h * 100) : 0}%"></i></div>${ok ? `Birlikte ${t} doğru yaptınız!` : `Birlikte ${t} doğru, hedefe ${h - t} kaldı. Her doğru sayılır!`}`;
  }

  // ---- tepkiler ----
  function tepkiler() {
    V.tepki.forEach(([i, t, z]) => {
      if ((gordum[i] || 0) >= z) return;
      gordum[i] = z;
      if (i === V.ben && simdi() - kendiTepki < 8000) return;          // kendi tepkim zaten oynadı
      if (tepkiAcik()) document.querySelectorAll(`[data-i="${i}"] .yuz`).forEach(y => tepkiVer(y, t));
    });
  }
  function tepkiGonder(t, kime) {
    if (!tepkiAcik() || simdi() < tepkiKilit) return;
    tepkiKilit = simdi() + 1500;
    const hedef = kime == null ? V.ben : kime;
    document.querySelectorAll(`[data-i="${hedef}"] .yuz`).forEach(y => tepkiVer(y, t));
    if (kime == null) { kendiTepki = simdi(); const y = document.querySelector('.karne .yuz'); if (y && V.evre === 'sonuc') tepkiVer(y, t); }
    iste('tepki', kime == null ? {t} : {t, kime}, 4000).catch(() => {});
  }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-kapat]')) return ORT.kapat();
    const t = e.target.closest('[data-t]'), k = e.target.closest('button[data-i]');
    if (t && t.closest('#secim')) tepkiGonder(t.dataset.t);
    else if (k && V && +k.dataset.i !== V.ben) tepkiGonder('alkis', +k.dataset.i);
  });
  $('secim').innerHTML = TEPKI.map(([t, a]) => `<button type="button" data-t="${t}">${yuz()}${a}</button>`).join('');
  $('secim').querySelectorAll('button').forEach(b => simge(b.querySelector('.yuz'), b.dataset.t));

  // ---- sonuç ----
  function sonCiz() {
    sonZ = simdi();
    const L = V.oyuncular, k = V.kazanc, top = k ? k.kalem.reduce((a, x) => a + x[1], 0) : 0, ht = V.tuttu;
    const ben = L.find(x => x.i === V.ben), esit = L.some((x, i) => i && i < 10 && x.d && x.d === L[i - 1].d) || (ben && ben.d && L.filter(x => x.d === ben.d).length > 1);     // eşit doğruda sırayı hız belirler; sebebi ekranda yazar (kullanıcı isteği 2026-12-30)
    const p = (i, c) => L[i] && L[i].d ? `<div class="${c}" data-i="${L[i].i}">${yuz()}<div class="ayak">${['🥇', '🥈', '🥉'][i]} ${L[i].i === V.ben ? 'Sen' : esc(L[i].ad)}<b>${L[i].d} doğru</b></div></div>` : '';
    $('son').innerHTML = `${k ? `<div class="kazanc"><h1>${V.prova ? 'Prova bitti! ' : ''}${top} ⭐ ${V.prova ? 'kazanılırdı' : 'kazandın!'}</h1><ul>${k.kalem.map(x => `<li>${esc(x[2])}: +${x[1]} ⭐</li>`).join('')}</ul></div>` : '<h1>Yarışma bitti! 🎉</h1>'}
      <p class="herkes">${ht ? `🎉 Sınıfça ${V.toplam} doğru yaptınız, hedef tamam! Bitiren herkes +1 ⭐ aldı.` : V.hedef ? `🤝 Sınıfça ${V.toplam} doğru yaptınız. Hedefe ${V.hedef - V.toplam} doğru kaldı, bir dahaki sefere!` : ''}</p>
      <h2>İşte şampiyonlar! 🏆</h2><div class="kursu">${p(1, 'iki')}${p(0, 'bir')}${p(2, 'uc')}</div>
      ${esit ? '<p class="herkes hiz">⏱️ Doğru sayısı eşit olanların sırasını hız belirledi: Doğru cevaplarını toplamda daha kısa sürede veren öne geçti.</p>' : ''}
      <p>${k && k.sira <= 10 ? `Sen ${k.sira}. oldun. ` : ''}Hepinize kocaman bir alkış! 👏</p>${V.hocalar.length ? `<div class="hocalar"><h3>🎓 Öğretmenleriniz sizi alkışlıyor!</h3><div>${V.hocalar.map(h => `<span class="hoca" data-i="${h.i}">${yuz(KEP)}<span>${esc(h.ad)}</span></span>`).join('')}</div></div>` : ''}
      <p><button class="ana-btn" type="button" data-kapat>Portala dön</button></p>`;
    ORT.bitti(); window.scrollTo(0, 0); kutlama = 0; kutla(); konfeti(110);
  }
  function kutla() {
    const s = $('son'), n = kutlama++, T = {bir: ['gozluk', 'okcu', 'roket'], iki: ['dans', 'okcu'], uc: ['alkis', 'dans']};
    Object.keys(T).forEach((c, i) => { const y = s.querySelector(`.kursu .${c} .yuz`); if (y) setTimeout(() => tepkiVer(y, T[c][n % T[c].length]), i * 450); });
    s.querySelectorAll('.hoca .yuz').forEach((y, i) => setTimeout(() => tepkiVer(y, 'alkis'), i * 350));
  }

  // ---- süren çizimler ----
  function ipucu() { $('ipucu').innerHTML = `<span>${IPUCU[ipi++ % IPUCU.length]}</span>`; }
  setInterval(() => {
    if (!V || bitti && V.evre !== 'son') return;
    const k = Math.max(0, V.durdu ? V.kalan : bit - simdi()), sn = Math.ceil(k / 1000);
    if (V.evre === 'bekle') { $('geri').textContent = String(Math.floor(sn / 60)).padStart(2, '0') + ':' + String(sn % 60).padStart(2, '0'); $('geri').classList.toggle('son10', sn <= 10); }
    const s = $('sure'), c = $('cubuk'); if (!s) return;
    if (V.evre === 'soru' || V.evre === 'kontrol') {
      const x = V.evre === 'kontrol' ? 0 : sn;
      s.textContent = Math.floor(x / 60) + ':' + String(x % 60).padStart(2, '0'); s.classList.toggle('az', x <= 10);
      c.style.transform = `scaleX(${V.evre === 'kontrol' ? 0 : Math.min(1, k / V.boy)})`;
    }
    if (V.evre === 'sonuc') { s.textContent = (V.no + 1 < V.adet ? 'Sıradaki ' : 'Sonuç ') + sn; s.classList.remove('az'); c.style.transform = `scaleX(${Math.min(1, k / V.boy)})`; }
  }, 150);
  setInterval(() => { if (V && V.evre === 'bekle') { ipucu(); document.querySelectorAll('.odul').forEach(o => tepkiVer(o.querySelector('.yuz'), o.dataset.t)); } }, 3600);
  setInterval(() => { if (V && V.evre === 'son' && !document.hidden) { kutla(); if (kutlama % 3 === 1) konfeti(45, kutlama % 2 === 1); } }, 4200);
  setInterval(() => {                                             // ısınma: düşen yıldızlar
    if (!V || V.evre !== 'bekle' || V.durdu || document.hidden) return;
    const y = document.createElement('button'); y.type = 'button'; y.className = 'dusen'; y.textContent = '⭐'; y.setAttribute('aria-label', 'Yıldızı yakala');
    y.style.left = 4 + Math.random() * 86 + '%'; y.style.animationDuration = 4 + Math.random() * 3 + 's';
    y.onpointerdown = () => { if (y.classList.contains('alindi')) return; y.style.top = y.offsetTop + 'px'; y.style.animationDuration = ''; y.classList.add('alindi'); $('yakala').textContent = ++av; };
    y.onanimationend = () => y.remove(); $('giris').append(y);
  }, 900);

  // ekran kararmasın; ekran yeniden açılınca hemen güncelle
  let kilit = null;
  const uyanik = async () => { try { if (navigator.wakeLock && !document.hidden) kilit = await navigator.wakeLock.request('screen'); } catch (_) {} };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { uyanik(); if (!bitti) yokla(); } });
  window.addEventListener('online', () => { if (!bitti) yokla(); });
  if (!ORT) { document.body.innerHTML = '<p style="padding:40px;text-align:center;font:700 18px Nunito,sans-serif">Yarışmaya öğrenci portalındaki Yarışma sekmesinden girilir.</p>'; return; }
  uyanik(); yokla();
})();
