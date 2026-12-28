/* Obir öğretmen portalı */
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const kok = el('kok'), pencere = el('pencere');
  const PANEL = document.body.dataset.panel === 'yonetim';      // yonetim.html: aynı kod, gruplu menü (2026-12-22)
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const AY = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
  const GUN = ['', 'Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi','Pazar'];
  const gn = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m-1, d, 12); };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const no = d => d.getDay() || 7;
  const tarih = s => { const d = gn(s); return `${d.getDate()} ${AY[d.getMonth()]} ${GUN[no(d)]}`; };
  const foto = (k, c = '') => k.foto ? `<img class="foto ${c}" src="${esc(k.foto)}" alt="">` : `<span class="foto ${c}" aria-hidden="true">${esc(k.ad.split(' ').map(x => x[0]).slice(0, 2).join(''))}</span>`;
  let ben = null, aktif = '', gecerli = 0, bildZ = null;

  async function iste(islem, ek = {}, api = 'ogretmen-api.php') {
    let c = null;
    try {
      const r = await fetch(api, {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Obir': '1'}, body: JSON.stringify({islem, ...ek}), cache: 'no-store', credentials: 'same-origin'});
      c = await r.json();
    } catch (_) { throw new Error('Bağlantı kurulamadı. İnterneti kontrol edip tekrar deneyin.'); }
    if (!c.ok) {
      if (c.giris && ben) { ben = null; girisCiz(); bildir('Oturum kapandı, yeniden giriş yapın.', true); }
      const h = new Error(c.mesaj || 'Bir sorun oluştu.'); h.giris = c.giris; h.c = c; throw h;
    }
    return c;
  }
  function bildir(m, kotu) { const b = el('bildirim'); b.textContent = m; b.className = 'acik' + (kotu ? ' kotu' : ''); clearTimeout(bildZ); bildZ = setTimeout(() => b.className = '', kotu ? 4500 : 2200); }
  function sor(baslik, metin, evet) {
    return new Promise(coz => {
      pencere.innerHTML = `<h2>${esc(baslik)}</h2><p>${esc(metin)}</p><div class="dugmeler"><button class="btn sari" data-e="1">${esc(evet)}</button><button class="btn sade" data-e="0">Vazgeç</button></div>`;
      let r = false;
      pencere.onclick = e => { const b = e.target.closest('[data-e]'); if (b) { r = b.dataset.e === '1'; pencere.close(); } };
      pencere.addEventListener('close', () => { pencere.onclick = null; coz(r); }, {once: true});
      pencere.showModal();
    });
  }

  // ---------------- giriş ----------------
  // Bu cihazda giriş yapan öğretmen: yalnız kendi adı ve fotoğrafı, yalnız bu cihazda tutulur
  const tanidik = () => { try { const k = JSON.parse(localStorage.getItem('obir-ogretmen')); return k && k.ad ? k : null; } catch (_) { return null; } };
  const tani = k => { try { k ? localStorage.setItem('obir-ogretmen', JSON.stringify({ad: k.ad, foto: k.foto, gorev: k.gorev})) : localStorage.removeItem('obir-ogretmen'); } catch (_) {} };
  function girisCiz(kur = false) {
    gecerli++;
    const k = kur ? null : tanidik();
    kok.innerHTML = `<div class="giris"><div><a href="index.html" class="logo-a" aria-label="Ana sayfaya dön"><img class="logo" src="assets/obir-logo.svg" alt="Obir Kurs Merkezi"></a><h1>${PANEL ? 'Yönetim Paneli' : 'Öğretmen Girişi'}</h1><p class="alt">${kur ? 'İlk girişte size verilen davet kodu gerekir' : PANEL ? 'Yalnız kurum yönetimi içindir' : 'Yalnız kurum öğretmenleri içindir'}</p>
      <form class="sifre-kutu" id="gf" novalidate>${k ? `${foto(k)}<h2>${esc(k.ad)}</h2><input type="text" name="username" autocomplete="username" value="${esc(k.ad)}" hidden>`
        : '<label for="ad" style="margin-top:0">Adınız</label><input id="ad" name="username" autocomplete="username" autocapitalize="words" spellcheck="false" maxlength="80">'}
      ${kur ? `<label for="kod">Davet kodu</label><input id="kod" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false">
        <label for="sf">Yeni şifreniz (en az 8 karakter)</label><input id="sf" type="password" autocomplete="new-password"><label for="sf2">Şifre (tekrar)</label><input id="sf2" type="password" autocomplete="new-password">`
      : '<label for="sf">Şifre</label><input id="sf" type="password" name="password" autocomplete="current-password">'}
      <p class="hata" id="gh" role="alert"></p><button class="btn sari tam" id="gb">${kur ? 'Şifremi belirle' : 'Giriş yap'}</button>
      ${k ? '<button class="geri-link" type="button" id="gb0">Ben değilim</button><br>' : ''}<button class="geri-link" type="button" id="gk">${kur ? 'Şifreyle gir' : 'İlk kez giriyorum, davet kodum var'}</button>
      ${kur ? '' : '<p class="unuttum">Şifrenizi unuttuysanız kurumdan yeni davet kodu isteyin.</p>'}</form></div></div>`;
    (el('ad') || el('sf')).focus({preventScroll: true});
    if (el('gb0')) el('gb0').onclick = () => { tani(null); girisCiz(); };
    el('gk').onclick = () => girisCiz(!kur);
    el('gf').onsubmit = async e => {
      e.preventDefault();
      const ad = k ? k.ad : el('ad').value.trim(), s = el('sf').value;
      if (!ad) return el('gh').textContent = 'Adınızı yazın.';
      if (kur && !el('kod').value.trim()) return el('gh').textContent = 'Davet kodunu yazın.';
      if (!s) return el('gh').textContent = 'Şifreyi yazın.';
      if (kur && s.length < 8) return el('gh').textContent = 'Şifre en az 8 karakter olmalı.';
      if (kur && s !== el('sf2').value) return el('gh').textContent = 'Şifreler aynı değil.';
      el('gb').disabled = true; el('gh').textContent = '';
      try { await iste(kur ? 'kur' : 'giris', {ad, sifre: s, kod: kur ? el('kod').value : undefined}); await basla(); }
      catch (h) { if (el('gh')) { el('gh').textContent = h.message; el('gb').disabled = false; } }
    };
  }
  async function basla() {
    ben = await iste('ben');
    tani(ben.kisi);
    const r = ben.kisi.roller, s = [], yon = r.includes('yonetim');
    // Yönetim, öğretmen portalının dışında: yönetim sekmeleri yalnız yonetim.html'de (2026-12-22). Öğretmen rolü olmayan yönetici panele gider.
    if (PANEL && !yon) return location.replace('ogretmen.html');
    if (!PANEL && yon && !r.includes('ogretmen')) return location.replace('yonetim.html');
    if (PANEL) {
      s.push(['bugun', 'Bugün', 'bugun']);
      if (r.includes('devamsizlik')) s.push(['devam', 'Devamsızlık', 'ogrenci']);
      s.push(['dnot', 'Ders Özetleri', 'ogrenci'], ['etut', 'Etütler', 'ogrenci']);
      if (ben.ozd) s.push(['ozel', 'Özel Dersler', 'ogrenci']);
      s.push(['eksik', 'Eksik Ödevler', 'akademik'], ['analiz', 'Deneme Analizi', 'akademik'],
             ['hvh', 'Havuz Hareketleri', 'akademik'], ['proje', 'Proje ve Bursluluk', 'akademik'], ['etkt', 'Etkinlikler', 'akademik'], ['yzl', 'Yazılı Çalışmaları', 'akademik'], ['yildiz', 'Yıldızlar', 'akademik']);
      if (ben.siniflar.length) s.push(['kitap', 'Kitap Ödevleri', 'akademik'], ['test', 'Online Testler', 'akademik']);
      if (ben.havuz) s.push(['havuz', 'Soru Havuzu', 'akademik']);
      s.push(['tum', 'Tüm Program', 'program'], ['program', 'Programım', 'program'], ['prg', 'Çalışma Programı', 'program'], ['burs', 'Bursluluk', 'etkinlik'], ['yarisma', 'Yarışma', 'etkinlik']);
      finYetki = '';
      try { finYetki = (await iste('durum', {}, 'finans-api.php')).yetki || ''; } catch (_) {}   // sunucu izin vermezse grup hiç çıkmaz
      // 2026-12-27: Müjgan Hanım Finans Özeti dışında hepsini görür; Finans Özeti en sonda
      if (finYetki) s.push(['geciken', 'Gecikmiş Ödemeler', 'finans']);
      // K12'deki gibi birbirine bağlı ayrı sekmeler: Kurum Kayıt, Kayıt Sözleşmeleri, Tahsilat (karar 2026-12-26)
      if (finYetki) s.push(['kurum', 'Kurum Kayıt', 'finans'], ['sozler', 'Kayıt Sözleşmeleri', 'finans'], ['tahsilat', 'Tahsilat', 'finans'], ['kayit', 'Yeni Kayıt', 'finans']);
      if (finYetki) s.push(['ucret', 'Ücret Kalemleri', 'finans']);
      if (finYetki === 'tam') s.push(['finans', 'Finans Özeti', 'finans']);
    } else {
      s.push(['bugun', 'Bugün']);
      if (r.includes('devamsizlik')) s.push(['devam', 'Devamsızlık']);
      if (ben.dersler.some(x => !x.ozel)) s.push(['dnot', 'Ders Notları']);
      if (ben.siniflar.length) s.push(['kitap', 'Kitap Ödevi']);
      if (ben.siniflar.length) s.push(['test', 'Online Test']);
      if (ben.siniflar.length || r.includes('rehberlik') || yon) s.push(['analiz', 'Deneme Analizi']);
      if (ben.siniflar.length || r.includes('rehberlik') || yon) s.push(['etut', 'Etütler']);
      if (ben.ozd) s.push(['ozel', 'Özel Dersler']);
      if (r.includes('rehberlik')) s.push(['prg', 'Çalışma Programı']);
      if (ben.havuz) s.push(['havuz', 'Soru Havuzu']);
      if (r.includes('rehberlik')) s.push(['hvh', 'Havuz Hareketleri']);
      s.push(['yarisma', 'Yarışma']);
      s.push(['program', 'Programım']);
    }
    sekmeListe = s;
    const gecis = PANEL ? (r.includes('ogretmen') ? '<a class="gecis" href="ogretmen.html">Öğretmen<span class="gu"> portalı</span></a>' : '')
                        : (yon ? '<a class="gecis" href="yonetim.html">Yönetim<span class="gu"> paneli</span></a>' : '');
    kok.innerHTML = `<header class="ust"><div><a href="ogretmen.html" class="ana-logo" aria-label="Portal ana sayfasına dön"><img class="logo" src="assets/obir-logo-kucuk.svg" alt="Obir"></a><div class="bosluk"></div>${foto(ben.kisi)}<div class="ad">${esc(ben.kisi.ad)}<small>${esc(ben.kisi.gorev)}</small></div>${gecis}<button class="cikis" id="cikis">Çıkış</button></div></header>
      ${PANEL ? `<nav class="gruplar" aria-label="Bölüm grupları"><div>${GRUPLAR.filter(g => s.some(x => x[2] === g[0])).map(g => `<button class="grup" data-g="${g[0]}">${g[1]}</button>`).join('')}</div></nav>` : ''}
      <nav class="sekmeler" aria-label="Bölümler"><div>${PANEL ? '' : s.map(x => `<button class="sekme" data-s="${x[0]}">${x[1]}</button>`).join('')}</div></nav><div id="ozhat" role="status" hidden></div><main id="ic"></main>`;
    kok.querySelector('.sekmeler').onclick = e => { const b = e.target.closest('[data-s]'); if (b) ac(b.dataset.s); };
    if (PANEL) { aktifGrup = ''; kok.querySelector('.gruplar').onclick = e => { const b = e.target.closest('[data-g]'); if (b) ac(s.find(x => x[2] === b.dataset.g)[0]); }; }
    kok.querySelector('.ana-logo').onclick = e => { e.preventDefault(); ac('bugun'); window.scrollTo(0, 0); };
    el('cikis').onclick = async () => { try { await iste('cikis'); } catch (_) {} ben = null; girisCiz(); };
    ozHat = []; document.title = BASLIK;
    el('ozhat').onclick = e => { if (e.target.closest('button')) { ozBol = 'ders'; ac('ozel'); } };
    ac('bugun'); ozHatirlat(true);
  }
  // sekme uzun süre açık kaldıysa yeni sürüm uyarısı
  const SURUM = ((document.currentScript || document.querySelector('script[src*="ogretmen.js"]')).src.match(/v=(\d+)/) || [])[1];
  let surumZ = 0;
  async function surumBak() {
    if (Date.now() - surumZ < 60000) return;
    surumZ = Date.now();
    try {
      const m = /ogretmen\.js\?v=(\d+)/.exec(await (await fetch(PANEL ? 'yonetim.html' : 'ogretmen.html', {cache: 'no-store'})).text());
      if (m && m[1] !== SURUM && !el('surum')) { const d = document.createElement('div'); d.id = 'surum'; d.innerHTML = '<span>Portalın yeni sürümü var.</span><button class="btn sari kucuk">Yenile</button>'; d.querySelector('button').onclick = () => location.reload(); document.body.append(d); }
    } catch (_) {}
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ben) surumBak(); });
  function ac(s) {
    surumBak();
    const ce = el('cer'); if (ce) { ce.remove(); document.body.style.overflow = ''; }
    aktif = s; gecerli++;
    if (PANEL) altSekmeler(s);
    document.querySelectorAll('.sekme').forEach(x => { x.classList.toggle('aktif', x.dataset.s === s); x.setAttribute('aria-current', x.dataset.s === s ? 'page' : 'false'); });
    window.scrollTo(0, 0);
    const ak = document.querySelector('.sekme.aktif'); if (ak) ak.parentElement.scrollLeft = ak.offsetLeft - 40;
    ozHatCiz();
    ({bugun: bugunCiz, devam: devamCiz, kitap: kitapCiz, test: testCiz, eksik: eksikCiz, havuz: havuzCiz, hvh: hvhCiz, proje: () => projeCiz(), etkt: () => projeCiz(true), yzl: yaziliCiz, yildiz: yildizCiz, burs: bursCiz, analiz: analizCiz, etut: etutCiz, dnot: dnCiz, ozel: ozelCiz, prg: prgCiz, yarisma: yarismaCiz, finans: () => finansCiz('ozet'), geciken: () => finansCiz('geciken'), tahsilat: () => finansCiz('tahsilat'), kurum: () => finansCiz('kurum'), sozler: () => finansCiz('sozler'), kayit: () => finansCiz('kayit'), ucret: () => finansCiz('ucret'), program: () => programCiz(ben.dersler, 'Ders programım', false), tum: () => programCiz(ben.tumDersler, 'Tüm ders programı', true)})[s]();
  }
  const ic = () => el('ic');
  // ---- Yönetim paneli: üstte 6 grup, altta seçili grubun sekmeleri ----
  const GRUPLAR = [['bugun', 'Bugün'], ['ogrenci', 'Öğrenciler'], ['akademik', 'Akademik Takip'], ['program', 'Program ve Kadro'], ['etkinlik', 'Etkinlik ve Tanıtım'], ['finans', 'Finans']];
  let sekmeListe = [], aktifGrup = '', finYetki = '';
  function altSekmeler(s) {
    const x = sekmeListe.find(y => y[0] === s); if (!x) return;
    document.querySelectorAll('.grup').forEach(b => { b.classList.toggle('aktif', b.dataset.g === x[2]); b.setAttribute('aria-current', b.dataset.g === x[2] ? 'page' : 'false'); });
    const ag = document.querySelector('.grup.aktif'); if (ag) ag.parentElement.scrollLeft = ag.offsetLeft - 40;
    if (x[2] === aktifGrup) return;
    aktifGrup = x[2];
    const l = sekmeListe.filter(y => y[2] === x[2]), nav = document.querySelector('.sekmeler');
    nav.hidden = l.length < 2;                                   // tek sekmeli grupta ikinci satır yok
    nav.firstElementChild.innerHTML = l.map(y => `<button class="sekme" data-s="${y[0]}">${y[1]}</button>`).join('');
  }
  // Finans: veriler yalnız finans-api.php'den gelir; sunucu kişiye göre izin verir (tam: Fırat Bey, giris: Müjgan Hanım). Menüde görünmemek kilit değildir.
  // Deneme dönemi (2026-12-22'den): veri K12net'ten aktarılan kopyadır, yalnız okunur; tahsilat K12net'e girilir.
  const ftl = x => { const n = Number(x || 0); return n.toLocaleString('tr-TR', {minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2}) + ' TL'; };
  const ayAd = a => { const [y, m] = a.split('-').map(Number); return `${AY[m - 1]} ${y}`; };
  const kisaT = s => { const d = gn(s); return `${d.getDate()} ${AY[d.getMonth()]} ${d.getFullYear()}`; };
  const zamanAd = s => { if (!s) return ''; const d = new Date(s); return isNaN(d) ? s : `${d.getDate()} ${AY[d.getMonth()]} ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`; };
  // Eğitim yılı: varsayılan içinde bulunduğumuz yıl (Eylül'de değişir); elle seçilen yıl sayfa açık kaldıkça bütün Finans ekranlarında sürer (kullanıcı isteği 2026-12-22)
  const egitimYili = (n = 0) => { const d = new Date(), y = d.getFullYear() + n - (d.getMonth() < 8 ? 1 : 0); return `${y}-${y + 1}`; };
  let finYil = '', finYillar = [];
  function finBant(c) {
    const yS = `<div class="secim fin-yil"><span class="fin-s">Eğitim yılı:</span>${finYillar.map(y => `<button type="button" data-yil="${y}" aria-pressed="${y === finYil}" title="${y === egitimYili() ? 'İçinde bulunduğumuz yıl' : 'Elle seçilir; sayfa yenilenince içinde bulunduğumuz yıla döner'}">${y.replace('-', '–')}${y === egitimYili() ? ' ●' : ''}</button>`).join('')}</div>`;
    if (c.kayit) return yS;
    return `${yS}<p class="fin-bant"><b>Deneme dönemi:</b> veriler K12net'ten aktarılan kopyadır (veri tarihi ${esc(zamanAd(c.olusturma))}). Bu tarihten sonra K12net'e girilen ödemeler burada görünmez; esas kayıt K12net'tir.</p>`;
  }
  function finYilBagla(bol) { ic().querySelectorAll('[data-yil]').forEach(b => b.onclick = () => { finYil = b.dataset.yil; finansCiz(bol); }); }
  async function finansCiz(bol) {
    const g = bekle();
    try {
      const d = await iste('durum', {}, 'finans-api.php');
      if (g !== gecerli || !ben) return;
      if (!d.hazir) { ic().innerHTML = `<h2 class="bas">Finans</h2><div class="bos">Finans verisi henüz yüklenmedi.</div>`; return; }
      finYillar = [...new Set([...d.yillar, egitimYili(), egitimYili(1)])].sort().reverse();
      if (!finYil) finYil = egitimYili();
      if (bol === 'kayit') return await finKayit(g);
      if (bol === 'kurum') return finKurum(g, d);
      if (bol === 'sozler') return finSozler(g, d);
      if (bol === 'ucret') return await finUcret(g);
      if (bol === 'ozet') return await finOzet(g);
      if (bol === 'geciken') return await finGeciken(g);
      return finTahsilat(g, d);
    } catch (h) { hataCiz(g, h); }
  }
  async function finOzet(g) {
    const c = await iste('ozet', {yil: finYil}, 'finans-api.php');
    if (g !== gecerli || !ben) return;
    const T = c.toplam, kt = (b, x, alt = '', cls = '') => `<div class="fin-k ${cls}"><small>${b}</small><b>${x}</b>${alt ? `<span>${alt}</span>` : ''}</div>`;
    const sv = c.seviye, top = k => sv.reduce((a, r) => a + Number(r[k]), 0);
    ic().innerHTML = `<div class="fin-ust"><h2 class="bas">Finans Özeti · ${c.yil.replace('-', '–')}</h2><button class="btn sade kucuk yazdir-gizle" id="fy">Yazdır / PDF</button></div>${finBant(c)}${c.portalBekleyen.adet ? `<p class="fin-bant">Bu özete portalda alınıp K12 aktarımında henüz görünmeyen <b>${c.portalBekleyen.adet} tahsilat (${ftl(c.portalBekleyen.tutar)})</b> dahildir; K12 kurucu raporundan bu kadar farklı olabilir.</p>` : ''}
      <p class="yl-baski">Kurucu raporu · ${c.yil.replace('-', '–')} · ${kisaT(c.bugun)}</p>
      <div class="fin-kartlar">${kt('Ciro (net sözleşme)', ftl(T.ciro), `${T.sozlesme} aktif sözleşme${T.pasif ? ` · ${T.pasif} pasif` : ''}`)}${kt('Tahsilat', ftl(T.tahsilat), `Bu ay ${ftl(T.buAy)}`, 'iyi')}${kt('İade', ftl(T.iade))}${kt('Kalan alacak', ftl(T.kalan))}${kt('Geciken', ftl(T.geciken), `${T.gecikenOgr} öğrenci`, T.geciken > 0 ? 'kotu' : '')}${kt('İndirim', ftl(T.indirim), `Liste ${ftl(T.liste)}`)}</div>
      <h3 class="fin-b">Sınıf seviyelerine göre</h3><div class="ozet-kap"><table class="ozet fin-t"><thead><tr><th>Sınıf</th><th>Kayıt</th><th>Ücretli</th><th>Ücretsiz</th><th>Ciro</th><th>Ortalama</th><th>Tahsilat</th><th>Kalan</th><th>Geciken</th></tr></thead><tbody>
        ${sv.map(r => `<tr><td>${esc(String(r.sinif).replace(/^0/, ''))}. sınıf</td><td>${r.kayit}</td><td>${r.ucretli}</td><td>${r.ucretsiz}</td><td>${ftl(r.ciro)}</td><td>${ftl(Math.round(r.ort))}</td><td>${ftl(r.tahsilat)}</td><td>${ftl(r.kalan)}</td><td class="${r.geciken > 0 ? 'n' : 'hic'}">${ftl(r.geciken)}</td></tr>`).join('')}
        <tr class="fin-top"><td>Toplam</td><td>${top('kayit')}</td><td>${top('ucretli')}</td><td>${top('ucretsiz')}</td><td>${ftl(top('ciro'))}</td><td>${top('ucretli') ? ftl(Math.round(top('ciro') / top('ucretli'))) : '–'}</td><td>${ftl(top('tahsilat'))}</td><td>${ftl(top('kalan'))}</td><td>${ftl(top('geciken'))}</td></tr></tbody></table></div>
      <p class="fin-not">Tablo aktif sözleşmeleri gösterir${T.pasif ? `; ayrılan öğrencilerin ${T.pasif} pasif sözleşmesi (ciro, iade ve tahsilatı) üstteki toplamlara dahildir` : ''}.</p>
      <div class="fin-iki"><div><h3 class="fin-b">Beklenen ödemeler (aylara göre)</h3><table class="ozet fin-t"><tbody>${c.beklenen.map(r => `<tr><td>${ayAd(r.ay)}</td><td>${ftl(r.tutar)}</td></tr>`).join('') || '<tr><td>Bekleyen taksit yok</td><td></td></tr>'}${T.geciken > 0 ? `<tr><td class="n">Vadesi geçmiş</td><td class="n">${ftl(T.geciken)}</td></tr>` : ''}</tbody></table></div>
        <div><h3 class="fin-b">Kasalara göre tahsilat</h3><table class="ozet fin-t"><tbody>${c.kasalar.map(r => `<tr><td>${esc(r.ad)}</td><td>${ftl(r.tutar)}</td></tr>`).join('')}</tbody></table>
        <h3 class="fin-b">Aylık tahsilat</h3><table class="ozet fin-t"><tbody>${c.aylik.map(r => `<tr><td>${ayAd(r.ay)}</td><td>${ftl(r.tutar)}</td></tr>`).join('')}</tbody></table></div></div>
      <h3 class="fin-b">Son tahsilatlar</h3><table class="ozet fin-t"><tbody>${c.son.map(r => `<tr><td>${kisaT(r.tarih)}</td><td>${esc(r.ad)}</td><td>${ftl(r.tutar)}</td><td class="g">${esc(r.kasa)}</td></tr>`).join('')}</tbody></table>`;
    el('fy').onclick = () => window.print();
    finYilBagla('ozet');
  }
  // WhatsApp: mesaj elle gönderilir (karar 2026-12-22); düğme yalnız hazır metinli sohbeti açar ve kim/ne zaman izini tutar
  const waMetin = (r, v) => `Değerli Velimiz, Obir Kurs Merkezi'nden yazıyoruz. ${r.ad} adına ${r.taksitler.map(t => kisaT(t.vade)).join(', ')} vadeli ${r.adet === 1 ? 'taksit' : r.adet + ' taksit'} için toplam ${ftl(r.tutar)} gecikmiş ödemeniz bulunmaktadır. Ödemeyi yaptıysanız bu mesajı dikkate almayınız. Bilgilerinize sunar, iyi günler dileriz.`;
  async function finGeciken(g) {
    const c = await iste('geciken', {yil: finYil}, 'finans-api.php');
    if (g !== gecerli || !ben) return;
    const eski = Math.round((gn(c.bugun) - gn(String(c.olusturma).slice(0, 10))) / 864e5);   // aktarımdan bu yana gün
    const hat = h => h ? `Son hatırlatma: ${esc(zamanAd(h.zaman))} · ${esc(h.kim)}` : 'Henüz hatırlatma yapılmadı';
    ic().innerHTML = `<h2 class="bas">Gecikmiş Ödemeler</h2>${finBant(c)}${eski > 0 ? `<p class="fin-eski"><b>Dikkat:</b> liste ${eski} gün önceki veriye göre. O günden sonra ödeyen veliler de burada gecikmiş görünür; mesaj göndermeden önce K12net'ten kontrol edin ya da veriyi yeniden aktarın.</p>` : ''}
      <p class="fin-ozet-s">${c.liste.length ? `<b>${c.liste.length}</b> öğrenci · toplam <b>${ftl(c.toplam)}</b> · en eski vade üstte` : 'Vadesi geçmiş ödenmemiş taksit yok.'}</p>
      <div id="fgl">${c.liste.map((r, i) => `<div class="kart fin-g"><div class="fin-g-ust"><div><h4>${esc(r.ad)}</h4><small>${esc(String(r.sinif).replace(/^0/, ''))}. sınıf${r.sube ? ' · ' + esc(r.sube) : ''}${r.no ? ' · No ' + esc(r.no) : ''}</small></div><b class="fin-tutar">${ftl(r.tutar)}</b></div>
        <p>${r.taksitler.map(t => `${t.no}. taksit · ${kisaT(t.vade)} · ${ftl(t.kalan)}`).join('<br>')}<br><span class="fin-s">En eski ${r.gun} gün gecikmiş · sözleşmede kalan toplam ${ftl(r.kalan)}</span></p>
        <div class="dugmeler">${r.veliler.map((v, j) => v.wa ? `<button class="btn wa kucuk" data-i="${i}" data-j="${j}">WhatsApp · ${esc(v.ad)}${v.yakinlik ? ' (' + esc(v.yakinlik) + ')' : ''}</button>` : `<span class="fin-s">${esc(v.ad)}: telefon yok</span>`).join('') || '<span class="fin-s">Veli kaydı yok</span>'}</div>
        <p class="fin-s fin-hat" id="fh${i}">${hat(r.hatirlatma)}</p></div>`).join('')}</div>`;
    el('fgl').onclick = async e => {
      const b = e.target.closest('[data-i]'); if (!b) return;
      const r = c.liste[+b.dataset.i], v = r.veliler[+b.dataset.j];
      if (eski > 0 && !confirm(`Liste ${eski} gün önceki veriye göre. ${r.ad} için ödemenin hâlâ yapılmadığını K12net'ten kontrol ettiniz mi?`)) return;   // senkron: açılır pencere engellenmesin
      window.open(`https://wa.me/${v.wa}?text=${encodeURIComponent(waMetin(r, v))}`, '_blank', 'noopener');
      try { const s = await iste('hatirlatma_yaz', {yil: finYil, soz: r.soz}, 'finans-api.php'); r.hatirlatma = s.son; const p = el('fh' + b.dataset.i); if (p) p.innerHTML = hat(s.son); }
      catch (h) { bildir(h.message, true); }
    };
    finYilBagla('geciken');
  }
  // Tahsilat: öğrenci ara → sözleşme/taksitler → "Tahsilat al" (deneme döneminde ödeme K12net'e de girilir; portal kendi makbuzunu basar)
  const DURUM_AD = {k12: ['K12\'de var', 'b'], bekliyor: ['K12 aktarımı bekleniyor', 'g'], eksik: ['K12\'de YOK', 'n'], iptal: ['İptal', 'n']};
  function finDagit(s, tutar) {                          // sunucudaki fin_dagit ile aynı kural: vadesi en eski ödenmemiş taksitten başla
    let kal = Math.round(tutar * 100) / 100; const l = [];
    for (const t of [...s.taksitler].sort((a, b) => a.vade.localeCompare(b.vade) || a.no - b.no)) {
      if (kal <= 0.009) break; if (t.kalan <= 0.009) continue;
      const x = Math.round(Math.min(kal, t.kalan) * 100) / 100; l.push({t, x}); kal = Math.round((kal - x) * 100) / 100;
    }
    return [l, kal];
  }
  // ---------------- Yeni Kayıt / Kayıt Yenileme (2026-12-22) ----------------
  // T.C. ile sorgu: kayıtlı öğrenciyse (yenileme) bilgiler ve son ücret kendiliğinden gelir, ekran ücret adımına atlar.
  // T.C. sunucuda saklanmaz (öğrenci numarasına çevrilir); sözleşme çıktısında T.C. ve adres elle yazılır.
  const SINIFLAR = ['04', '05', '06', '07', '08'];
  const OB_AD = {pesin: 'Peşin (nakit / havale)', kk_tek: 'Kredi kartı tek çekim', kk_taksit: 'Kredi kartı taksitli (banka)', kurum: 'Kurum taksiti'};
  // tutar kutuları (data-tl): yazarken binlik nokta, kuruş için virgül ve sonda ₺ kendiliğinden gelir (kullanıcı isteği 2026-12-26)
  const tlGos = v => { const n = typeof v === 'number' ? v : tlSayi(v); if (v === '' || v == null || isNaN(n)) return ''; const [a, b] = n.toFixed(2).split('.'); return a.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (b !== '00' ? ',' + b : '') + ' ₺'; };
  document.addEventListener('input', e => {
    const t = e.target; if (!t.matches || !t.matches('input[data-tl]')) return;
    const v = t.value, c = t.selectionStart == null ? v.length : t.selectionStart, once = v.slice(0, c).replace(/[^\d,]/g, '').length;
    const x = v.replace(/[^\d,]/g, ''), i = x.indexOf(',');
    const tam = (i < 0 ? x : x.slice(0, i)).replace(/^0+(?=\d)/, ''), kr = i < 0 ? null : x.slice(i + 1).replace(/,/g, '').slice(0, 2);
    const y = tam.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (kr !== null ? ',' + kr : '') + (tam || kr !== null ? ' ₺' : '');
    t.value = y;
    let p = 0, say = 0; while (p < y.length && say < once) { if (/[\d,]/.test(y[p])) say++; p++; }
    try { t.setSelectionRange(p, p); } catch (_) {}
  }, true);
  const tlSayi = v => { const x = String(v == null ? '' : v).trim().replace(/\s|₺|TL/gi, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); return /^\d+(\.\d{1,2})?$/.test(x) ? +x : NaN; };
  const ayEkle = (t, n) => { const [y, a, g] = t.split('-').map(Number); const d = new Date(y, a - 1 + n, 1); const son = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(Math.min(g, son)).padStart(2, '0')}`; };
  async function finKayit(g) {
    const h = await iste('kayit_hazirlik', {yil: finYil}, 'finans-api.php');
    if (g !== gecerli) return;
    if (!h.kayitYillari.includes(finYil)) { ic().innerHTML = `<h2 class="bas">Yeni Kayıt / Kayıt Yenileme</h2>${finBant({kayit: 1})}<div class="bos">${esc(finYil)} eğitim yılına kayıt yapılamaz; yalnız ${h.kayitYillari.join(' ve ')} için kayıt açılır. Üstten yılı değiştirin.</div>`; return finYilBagla('kayit'); }
    ic().innerHTML = `<h2 class="bas">Yeni Kayıt / Kayıt Yenileme · ${esc(finYil.replace('-', '–'))}</h2>${finBant({kayit: 1})}
      <div class="fin-bant">Deneme dönemi: kayıt K12net'e de girilir. Sözleşme çıktısında T.C. ve adres elle yazılır (sunucuda saklanmaz).${h.anahtar ? '' : ' <b class="fin-r">Öğrenci numarası anahtarı sunucuda yok; kayıt yapılamaz.</b>'}</div>
      <div class="kart tf" id="ks">
        <label>Öğrencinin T.C. kimlik numarası<input id="ktc" inputmode="numeric" maxlength="11" autocomplete="off" placeholder="11 hane"></label>
        <div class="dugmeler"><button class="btn sari" id="ksor">Devam</button></div><div id="ksm" class="tf-o"></div></div>
      <div id="kf"></div>`;
    const tcOk = t => { if (!/^[1-9]\d{10}$/.test(t)) return false; const d = [...t].map(Number); const o = ((d[0] + d[2] + d[4] + d[6] + d[8]) * 7 - (d[1] + d[3] + d[5] + d[7])) % 10; return ((o % 10) + 10) % 10 === d[9] && d.slice(0, 10).reduce((a, b) => a + b, 0) % 10 === d[10]; };
    finYilBagla('kayit');
    el('ktc').onkeydown = e => { if (e.key === 'Enter') el('ksor').click(); };
    el('ksor').onclick = async () => {
      const tc = el('ktc').value.replace(/\D/g, ''), yil = finYil;
      if (!tcOk(tc)) return bildir('T.C. kimlik numarası geçerli değil.', true);
      el('ksor').disabled = true;
      try {
        const c = await iste('kayit_kontrol', {yil, tc}, 'finans-api.php');
        if (g !== gecerli) return;
        if (c.buYil) { el('ksm').innerHTML = `<span class="fin-r">Bu öğrencinin ${esc(yil)} için aktif sözleşmesi zaten var.</span>`; el('kf').innerHTML = ''; return; }
        el('ksm').innerHTML = c.mevcut ? `<span class="fin-y">Kayıtlı öğrenci: ${esc(c.ogrenci.ad)}${c.ogrenci.no ? ' · No ' + esc(c.ogrenci.no) : ''}. Kayıt yenileme: bilgiler geldi, ücret adımına geçildi.</span>` : 'Yeni öğrenci. Öğrenci numarası kendiliğinden verilecek.';
        kayitForm(g, h, c, yil, tc);
      } catch (x) { bildir(x.message, true); } finally { el('ksor').disabled = false; }
    };
  }
  // Ücret Kalemleri (finans yetkisi olan herkes): yıl + sınıf tarifesi; kayıt ekranında seçilir
  async function finUcret(g) {
    const h = await iste('kayit_hazirlik', {yil: finYil}, 'finans-api.php');
    if (g !== gecerli) return;
    const P = h.programlar, sinifS = v => `<select aria-label="Sınıf"><option value="hepsi"${v === 'hepsi' ? ' selected' : ''}>Sınıfsız (hepsi)</option>${SINIFLAR.map(x => `<option value="${x}"${x === v ? ' selected' : ''}>${+x}. sınıf</option>`).join('')}</select>`;
    const satir = (k = {program: 'genel', sinif: 'hepsi', kdv: 10, aktif: true}) => `<tr data-id="${esc(k.id || '')}"><td><input value="${esc(k.ad || '')}" placeholder="Örn. 6. SINIF GENEL PROGRAM KURS BEDELİ" style="width:100%;min-width:330px"></td>
      <td><select aria-label="Program">${Object.entries(P).map(([a, b]) => `<option value="${a}"${a === k.program ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select></td><td>${sinifS(k.sinif)}</td>
      <td><input inputmode="decimal" data-tl value="${tlGos(k.fiyat)}" style="width:110px"></td><td><select aria-label="KDV">${[10, 20, 1, 0].map(x => `<option${x === k.kdv ? ' selected' : ''}>${x}</option>`).join('')}</select></td>
      <td><input type="checkbox"${k.aktif ? ' checked' : ''} aria-label="Aktif"></td><td><button type="button" class="geri-link" data-sil>Sil</button></td></tr>`;
    ic().innerHTML = `<h2 class="bas">Ücret Kalemleri · ${esc(finYil.replace('-', '–'))}</h2>${finBant({kayit: 1})}
      ${h.tarife.taslak ? `<p class="fin-eski">${esc(finYil)} tarifesi henüz kaydedilmedi: kalemler K12'deki ${finYil === egitimYili() ? 'mevcut' : 'bu yılın'} fiyatlarıyla öneri olarak geldi. Fiyatları ve adları düzenleyip kaydedin.</p>` : `<p class="fin-s">Son güncelleme: ${esc(zamanAd(h.tarife.guncelleme))}${h.tarife.yapan ? ' · ' + esc(h.tarife.yapan) : ''}</p>`}
      <p class="fin-s">Kayıt ekranında öğrencinin sınıfına ait kalemlerle sınıfsız kalemler listelenir. Yenilemede genel program, kulüp ve ödev yardımı üst sınıfın kalemiyle kendiliğinden gelir; yaz kursu gelmez. Fiyat değişikliği yalnız yeni kayıtları etkiler, açılmış sözleşmeler değişmez.</p>
      <div class="kart"><div style="overflow-x:auto"><table class="fin-t" style="min-width:900px"><thead><tr><th>Kalem adı</th><th>Program</th><th>Sınıf</th><th>Fiyat (TL, KDV dahil)</th><th>KDV %</th><th>Aktif</th><th></th></tr></thead><tbody id="uct">${h.tarife.kalemler.map(satir).join('')}</tbody></table></div>
      <div class="dugmeler"><button class="btn sade" id="uce">+ Kalem ekle</button><button class="btn sari" id="uck">Kaydet</button></div></div>`;
    finYilBagla('ucret');
    el('uce').onclick = () => el('uct').insertAdjacentHTML('beforeend', satir());
    el('uct').onclick = e => { if (e.target.dataset.sil != null) e.target.closest('tr').remove(); };
    el('uck').onclick = async () => {
      const kalemler = [...el('uct').children].map(r => { const i = r.querySelectorAll('input, select'); return {id: r.dataset.id, ad: i[0].value.trim(), program: i[1].value, sinif: i[2].value, fiyat: tlSayi(i[3].value), kdv: +i[4].value, aktif: i[5].checked}; });
      if (kalemler.some(k => !k.ad || !(k.fiyat >= 0))) return bildir('Her satırda ad ve fiyat olmalı.', true);
      if (!await sor('Ücret kalemleri kaydedilsin mi?', `${finYil} için ${kalemler.length} kalem. Açılmış sözleşmeler değişmez.`, 'Kaydet')) return;
      try { await iste('ucret_yaz', {yil: finYil, kalemler}, 'finans-api.php'); bildir('Kaydedildi.'); finansCiz('ucret'); } catch (x) { bildir(x.message, true); }
    };
  }
  function kayitForm(g, h, c, yil, tc) {
    const o = c.ogrenci || {}, yen = c.mevcut, son = c.sonSozlesme;
    const adP = String(o.ad || '').trim().split(/\s+/), soyad = adP.length > 1 ? adP.pop() : '', ad = adP.join(' ');
    let sinif = o.sinif || '';
    if (yen && sinif && c.bilgiYil && c.bilgiYil < yil) sinif = String(Math.min(8, +sinif + 1)).padStart(2, '0');   // yeni yıla geçen öğrencinin sınıfı bir artar
    const veliS = (v = {}) => `<div class="tf-s kv"><input placeholder="Veli adı soyadı" value="${esc(v.ad || '')}"><input placeholder="Yakınlığı (Annesi…)" value="${esc(v.yakinlik || '')}"><input inputmode="tel" placeholder="05xx xxx xx xx" value="${esc(v.wa ? '0' + String(v.wa).replace(/^90/, '') : '')}"></div>`;
    const kalemS = (k = {}) => `<div class="tf-s kk"><input list="kkl" placeholder="Ücret kalemi" value="${esc(k.ad || '')}"><input inputmode="decimal" data-tl placeholder="Liste fiyatı" value="${tlGos(k.liste)}"><input placeholder="İndirim (TL ya da %15)" value="${k.indTutar ? k.indTutar : ''}"></div>`;
    const dtV = !c.portalda;   // portalda olmayan öğrencinin portal girişi için doğum tarihi gerekir
    el('kf').innerHTML = `<datalist id="kkl">${h.kalemler.map(k => `<option value="${esc(k.ad)}">`).join('')}</datalist><datalist id="kokl">${h.okullar.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <details class="kart" id="kob"${yen ? '' : ' open'}><summary><b>1. Öğrenci ve veli</b> ${yen ? `<span class="fin-s">${esc(o.ad)} · ${esc(+sinif || '')}. sınıf · değiştirmek için açın</span>` : ''}</summary><div class="tf">
        <label>Adı<input id="kad" value="${esc(ad)}"></label><label>Soyadı<input id="ksoy" value="${esc(soyad)}"></label>
        ${dtV ? `<label>Doğum tarihi (portal girişi için)<input id="kdg" placeholder="GG.AA.YYYY" maxlength="10"></label>` : ''}
        <label>Sınıf seviyesi<select id="ksin"><option value="">Seçin</option>${SINIFLAR.map(x => `<option value="${x}"${x === sinif ? ' selected' : ''}>${+x}. sınıf</option>`).join('')}</select></label>
        <label>Şube / grup<select id="kgr"><option value="">Seçin</option>${h.gruplar.map(x => `<option value="${esc(x.grup)}"${x.grup === c.portalGrup && !(c.bilgiYil && c.bilgiYil < yil) ? ' selected' : ''}>${esc(x.ad)}</option>`).join('')}</select></label>
        <label>Okulu<input id="kok" list="kokl" value="${esc(o.okul || '')}"></label>
        <label>Cinsiyet<select id="kcin"><option value="">–</option><option>Kız</option><option>Erkek</option></select></label>
        ${yen ? '' : `<label>Bizi nereden duydu<input id="kner" maxlength="60" placeholder="Örn. arkadaş, Instagram"></label>`}
        <b>Veliler</b><div id="kvl">${(o.veliler && o.veliler.length ? o.veliler : [{}]).map(veliS).join('')}</div><button type="button" class="geri-link" id="kve">+ Veli ekle</button></div></details>
      <div class="kart tf" id="kuc"><b>2. Ücret kalemleri <span class="fin-s">(${esc(yil)} tarifesi; birden çok seçilebilir)</span></b>
        ${h.tarife.taslak ? `<p class="fin-eski">${esc(yil)} fiyatları henüz girilmedi; görünen fiyatlar geçen yılınki. ${finYetki ? 'Finans > Ücret Kalemleri ekranından güncelleyin.' : 'Fırat Bey\'e haber verin.'}</p>` : ''}
        ${yen && son ? `<p class="fin-s">Geçen kayıt (${esc(son.yil)}): ${son.kalemler.map(k => esc(k.ad)).join(', ')}. Aynı programlar ${esc(yil)} tarifesinden, yeni sınıfın kalemiyle işaretlendi; indirim oranı korundu.</p>` : ''}
        <div id="ktar"></div>
        <div id="kkal"></div><button type="button" class="geri-link" id="kke">+ Tarifede olmayan kalem ekle</button>
        <label>İndirim nedeni<input id="kina" maxlength="120" placeholder="Örn. kardeş indirimi"></label>
        <b>3. Ödeme biçimi</b><select id="kob2">${Object.entries(OB_AD).map(([k, a]) => `<option value="${k}"${son && son.odemeBicimi === k ? ' selected' : ''}>${a}</option>`).join('')}</select>
        <div id="kpl"></div><div id="kto" class="tf-o"></div>
        <label>Not (isteğe bağlı)<input id="knot" maxlength="300"></label>
        <div class="dugmeler"><button class="btn sari" id="kkay">Kaydı oluştur</button></div></div>`;
    if (yen) setTimeout(() => el('kuc').scrollIntoView({behavior: 'smooth', block: 'start'}), 50);
    el('kve').onclick = () => { if (el('kvl').children.length < 3) el('kvl').insertAdjacentHTML('beforeend', veliS()); };
    el('kke').onclick = () => { if (el('kkal').children.length < 4) el('kkal').insertAdjacentHTML('beforeend', kalemS()); };
    // Tarife: seçilen sınıfın kalemleri + sınıfsız (hepsi) kalemler. Sınıf değişince işaretler programa göre yeni sınıfın kalemine geçer.
    const tarife = h.tarife.kalemler.filter(k => k.aktif);
    const indMetin = (k, liste) => k.indOran ? '%' + String(k.indOran).replace('.', ',') : k.indTutar ? String(k.indTutar) : '';
    let isaret = {};   // program -> {indirim metni}
    if (yen && son) for (const k of son.kalemler) if (['genel', 'kulup', 'odev'].includes(k.program)) isaret[k.program] = {ind: indMetin(k)};
    const tarifeCiz = () => {
      const sv = el('ksin').value;
      const l = tarife.filter(k => k.sinif === 'hepsi' || k.sinif === sv);
      el('ktar').innerHTML = !sv ? '<p class="fin-s">Kalemler için önce sınıf seviyesini seçin (1. bölüm).</p>' : !l.length ? '<p class="fin-s">Bu sınıf için tarifede kalem yok.</p>'
        : l.map(k => { const s0 = isaret[k.program] && (k.sinif !== 'hepsi' || !l.some(x => x !== k && x.program === k.program && x.sinif === sv)); return `<div class="tf-s kt" data-id="${esc(k.id)}"><label style="flex:2"><input type="checkbox"${s0 ? ' checked' : ''}> ${esc(k.ad)}</label><input inputmode="decimal" data-tl aria-label="Liste fiyatı" value="${tlGos(k.fiyat)}"><input aria-label="İndirim" placeholder="İndirim (TL ya da %15)" value="${s0 ? esc(isaret[k.program].ind || '') : ''}"></div>`; }).join('');
    };
    el('ksin').addEventListener('change', () => {
      // işaretli programları koru
      const yeni = {};
      el('ktar').querySelectorAll('.kt').forEach(r => { const k = tarife.find(x => x.id === r.dataset.id); if (k && r.querySelector('input[type=checkbox]').checked) yeni[k.program] = {ind: r.querySelectorAll('input')[2].value}; });
      if (el('ktar').children.length) isaret = yeni;
      tarifeCiz(); ciz();
    });
    const indHesap = (L, iv) => { iv = String(iv || '').trim(); return !iv ? 0 : /%/.test(iv) ? Math.round(L * tlSayi(iv.replace('%', ''))) / 100 : tlSayi(iv); };
    const kalemler = () => [...el('ktar').querySelectorAll('.kt')].filter(r => r.querySelector('input[type=checkbox]').checked).map(r => { const k = tarife.find(x => x.id === r.dataset.id); const [, l, i] = r.querySelectorAll('input'); const L = tlSayi(l.value); return {ad: k.ad, program: k.program, kdv: k.kdv, liste: L, indirim: indHesap(L, i.value)}; })
      .concat([...el('kkal').children].map(r => { const [a, l, i] = r.querySelectorAll('input'); const L = tlSayi(l.value); return {ad: a.value.trim(), program: '', kdv: 10, liste: L, indirim: indHesap(L, i.value), bos: !a.value.trim() && !l.value.trim()}; }).filter(x => !x.bos));
    // eski kayıtta tarifeyle eşleşmeyen kalem (diğer) serbest satır olarak gelir
    if (yen && son) for (const k of son.kalemler) if (!['genel', 'kulup', 'odev', 'yaz', 'yaz-erken'].includes(k.program)) el('kkal').insertAdjacentHTML('beforeend', kalemS(k));
    tarifeCiz();
    let plan = [];
    const netH = () => { const k = kalemler(); return Math.round(k.reduce((a, x) => a + (x.liste || 0) - (x.indirim || 0), 0) * 100) / 100; };
    const planCiz = () => {
      const ob = el('kob2').value;
      if (ob !== 'kurum') { el('kpl').innerHTML = `<label>Ödeme tarihi (ileri tarihli ödeme olabilir)<input type="date" id="kpt" value="${h.bugun}"></label>`; return; }
      el('kpl').innerHTML = `<div class="tf-s"><label>Peşinat (TL)<input id="kpp" inputmode="decimal" data-tl value="0 ₺"></label><label>Peşinat tarihi<input type="date" id="kppt" value="${h.bugun}"></label></div>
        <div class="tf-s"><label>Taksit sayısı<input id="kts" type="number" min="1" max="11" value="${son && son.odemeBicimi === 'kurum' ? Math.max(1, Math.min(11, son.taksitSayisi - 1)) : 8}"></label><label>İlk taksit tarihi<input type="date" id="kti" value="${ayEkle(h.bugun, 1)}"></label></div>
        <table class="fin-t"><thead><tr><th>No</th><th>Vade</th><th>Tutar</th></tr></thead><tbody id="ktb"></tbody></table><span class="fin-s">Kalan tam lira eşit bölünür, fark son taksite. Bir taksiti değiştirince sonrakiler kalan tutara yeniden bölünür; vadeleri de değiştirebilirsiniz.</span>`;
    };
    const planHesap = () => {
      const net = netH(), ob = el('kob2').value;
      if (ob !== 'kurum') { plan = [{vade: el('kpt').value, tutar: net}]; return; }
      const pp = tlSayi(el('kpp').value) || 0, n = Math.max(1, Math.min(11, +el('kts').value || 1)), kal = Math.round((net - pp) * 100) / 100;
      const esit = Math.round(kal / n);
      plan = (pp > 0 ? [{vade: el('kppt').value, tutar: pp}] : []).concat([...Array(n)].map((_, i) => ({vade: ayEkle(el('kti').value || h.bugun, i), tutar: i === n - 1 ? Math.round((kal - esit * (n - 1)) * 100) / 100 : esit})));
      el('ktb').innerHTML = plan.map((t, i) => `<tr><td>${i + 1}${pp > 0 && !i ? ' (Peşinat)' : ''}</td><td><input type="date" data-i="${i}" data-a="vade" value="${t.vade}"></td><td><input inputmode="decimal" data-tl data-i="${i}" data-a="tutar" value="${tlGos(t.tutar)}"></td></tr>`).join('');
    };
    const ozet = () => {
      const net = netH(), k = kalemler(), top = Math.round(plan.reduce((a, t) => a + (+t.tutar || 0), 0) * 100) / 100;
      const hata = !k.length ? 'Ücret kalemi girin.' : k.some(x => !x.ad || !(x.liste >= 0) || !(x.indirim >= 0) || x.indirim > x.liste) ? 'Ücret satırında eksik ya da hatalı değer var.' : Math.abs(top - net) > 0.009 ? `Ödeme planı toplamı (${ftl(top)}) ödenecek tutara (${ftl(net)}) eşit değil.` : plan.some(t => !t.vade || !(t.tutar >= 0)) ? 'Ödeme planında tarih ya da tutar eksik.' : '';
      const liste = k.reduce((a, x) => a + (x.liste || 0), 0);
      el('kto').innerHTML = `Liste ${ftl(liste)} · İndirim ${ftl(liste - net)} · <b>Ödenecek ${ftl(net)}</b> · ${plan.length} ödeme${hata ? `<br><span class="fin-r">${esc(hata)}</span>` : ''}`;
      el('kkay').disabled = !!hata || !h.anahtar;
    };
    const ciz = () => { planHesap(); ozet(); };
    el('kob2').onchange = () => { planCiz(); ciz(); };
    el('kuc').oninput = e => {
      if (e.target.dataset && e.target.dataset.i != null) {
        const i = +e.target.dataset.i, t = plan[i];
        if (!t) return;
        if (e.target.dataset.a !== 'tutar') { t.vade = e.target.value; return ozet(); }
        t.tutar = tlSayi(e.target.value);
        // K12 gibi: elle değiştirilen taksitten sonrakiler kalan tutara eşit bölünür (tam lira, fark son taksite)
        const sonra = plan.length - i - 1;
        if (sonra > 0 && t.tutar >= 0) {
          const kal = Math.round((netH() - plan.slice(0, i + 1).reduce((a, x) => a + (+x.tutar || 0), 0)) * 100) / 100, e2 = Math.round(kal / sonra);
          for (let j = i + 1; j < plan.length; j++) { plan[j].tutar = j === plan.length - 1 ? Math.round((kal - e2 * (sonra - 1)) * 100) / 100 : e2; const inp = el('ktb').querySelector(`[data-i="${j}"][data-a="tutar"]`); if (inp) inp.value = tlGos(plan[j].tutar); }
        }
        return ozet();
      }
      if (e.target.id === 'knot' || e.target.id === 'kina') return;
      ciz();
    };
    planCiz(); ciz();
    const istek = Math.random().toString(36).slice(2) + Date.now().toString(36);
    el('kkay').onclick = async () => {
      const veliler = [...el('kvl').children].map(r => { const [a, y, t] = r.querySelectorAll('input'); return {ad: a.value.trim(), yakinlik: y.value.trim(), tel: t.value}; }).filter(x => x.ad);
      const v = {yil, tc, istek, ad: el('kad').value.trim(), soyad: el('ksoy').value.trim(), dogum: el('kdg') ? el('kdg').value.trim() : '', sinif: el('ksin').value, grup: el('kgr').value,
        okul: el('kok').value, cinsiyet: el('kcin').value, nereden: el('kner') ? el('kner').value : '', veliler,
        kalemler: kalemler().map(x => ({ad: x.ad, program: x.program, kdv: x.kdv, liste: x.liste, indirim: x.indirim})), indirimAciklama: el('kina').value, odemeBicimi: el('kob2').value,
        taksitler: plan.map(t => ({vade: t.vade, tutar: t.tutar})), aciklama: el('knot').value};
      const eksik = !v.ad || !v.soyad ? 'Öğrencinin adı ve soyadı' : !v.sinif ? 'Sınıf seviyesi' : !v.grup ? 'Şube / grup' : !veliler.length ? 'En az bir veli' : (el('kdg') && !/^\d{2}\.\d{2}\.\d{4}$/.test(v.dogum)) ? 'Doğum tarihi (GG.AA.YYYY)' : '';
      if (eksik) { el('kob').open = true; return bildir(eksik + ' eksik.', true); }
      if (!await sor(yen ? 'Kayıt yenilensin mi?' : 'Kayıt oluşturulsun mu?', `${v.ad} ${v.soyad} · ${+v.sinif}. sınıf · ${yil} · ödenecek ${ftl(netH())} · ${OB_AD[v.odemeBicimi]} (${plan.length} ödeme). Deneme döneminde kaydı K12net'e de girin.`, 'Kaydet')) return;
      el('kkay').disabled = true;
      try {
        const r = await iste('kayit_yaz', v, 'finans-api.php');
        if (g !== gecerli) return;
        const pd = {acildi: 'Öğrenci portalı açıldı: öğrenci ve veli T.C. + doğum tarihiyle girebilir.', zaten: 'Öğrenci portalda zaten var; yeni yıl kaydıyla erişimi sürer.', eylul: 'Öğrenci portalı eğitim yılı başlayınca (Eylül) kendiliğinden açılır.', hata: 'Portal girişi açılamadı; Fırat Bey\'e haber verin.'}[r.portal] || '';
        el('ks').remove();
        el('kf').innerHTML = `<div class="kart fin-tamam"><b>${yen ? 'Kayıt yenilendi' : 'Kayıt oluşturuldu'}: ${esc(v.ad)} ${esc(v.soyad)}</b><br>Öğrenci no ${esc(r.no)} · Sözleşme ${esc(r.soz)}<br><span class="${r.portal === 'hata' ? 'fin-r' : 'fin-y'}">${esc(pd)}</span>
          <div class="dugmeler"><a class="btn sari" href="sozlesme.html?yil=${encodeURIComponent(yil)}&id=${encodeURIComponent(r.soz)}" target="_blank" rel="noopener">Sözleşmeyi yazdır</a><button class="btn sade" id="kyeni">Yeni kayıt</button></div></div>`;
        el('kyeni').onclick = () => finansCiz('kayit');
      } catch (x) { bildir(x.message, true); el('kkay').disabled = false; }
    };
  }

  function finTahsilat(g, d) {
    const tam = !!d.yetki;   // düzeltme/silme finans yetkisi olan herkeste (2026-12-27)
    ic().innerHTML = `<h2 class="bas">Tahsilat</h2>${finBant({yillar: d.yillar, yil: finYil, olusturma: (d.veri || {}).olusturma})}
      <p class="fin-not">Deneme döneminde ödeme <b>önce K12net'e, sonra buraya</b> girilir. Portal kendi makbuzunu basar (P ile başlayan numara); K12 verisi yenilenince ikisi eşleştirilir.</p>
      ${tam ? '<div id="fe"></div>' : ''}
      <input id="fa" type="search" class="fin-ara" placeholder="Öğrenci adı ya da numarası" autocomplete="off" spellcheck="false" aria-label="Öğrenci ara"><div id="fl"></div><div id="fd"></div><div id="ftl"></div>`;
    finYilBagla('tahsilat');
    if (tam) eslesmeCiz(g);
    tahListe(g, 1, '', 'hepsi');
    let z = null, sira = 0;
    el('fa').oninput = () => { clearTimeout(z); z = setTimeout(async () => {
      const q = el('fa').value.trim(), n = ++sira;
      if (q.length < 2 && !/^\d+$/.test(q)) { el('fl').innerHTML = ''; return; }
      try {
        const c = await iste('ogrenci_ara', {yil: finYil, q}, 'finans-api.php');
        if (n !== sira || g !== gecerli) return;
        el('fl').innerHTML = c.liste.length ? `<div class="fin-sonuc">${c.liste.map(o => `<button type="button" data-oid="${esc(o.oid)}"><b>${esc(o.ad)}</b><small>${esc(String(o.sinif).replace(/^0/, ''))}. sınıf${o.sube ? ' · ' + esc(o.sube) : ''} · No ${esc(o.no)}</small></button>`).join('')}</div>` : '<p class="fin-s">Bulunamadı.</p>';
      } catch (h) { bildir(h.message, true); }
    }, 250); };
    el('fl').onclick = e => { const b = e.target.closest('[data-oid]'); if (b) { el('fl').innerHTML = ''; finOgr(g, b.dataset.oid, tam); } };
  }
  // sayfalı listelerin ortak parçaları
  const sayfaDug = (c, n) => c.sayfaSayisi > 1 ? `<div class="dugmeler"><button class="btn sade kucuk" data-sy="${c.sayfa - 1}"${c.sayfa <= 1 ? ' disabled' : ''}>‹ Önceki ${n}</button><span class="fin-s">${c.sayfa}/${c.sayfaSayisi}</span><button class="btn sade kucuk" data-sy="${c.sayfa + 1}"${c.sayfa >= c.sayfaSayisi ? ' disabled' : ''}>Sonraki ${n} ›</button></div>` : '';
  const sinifYaz = x => `${esc(String(x.sinif || '').replace(/^0/, ''))}${x.sinif ? '. sınıf' : ''}${x.sube ? ' · ' + esc(x.sube) : ''}`;
  const kaynakYaz = p => p ? '<span class="fin-y">Portal</span>' : '<span class="fin-s">K12</span>';
  async function ogrAc(g, oid, odak) {   // listeden öğrenci kartına: kayıt + sözleşmeler + ödemeler
    await finOgr(g, oid, !!finYetki);
    const fd = el('fd'); if (!fd) return;
    const h = odak && fd.querySelector(odak);
    (h || fd).scrollIntoView({behavior: 'smooth', block: 'start'});
    return h;
  }
  function aramaBagla(id, yap) { let z = null; el(id).oninput = () => { clearTimeout(z); z = setTimeout(yap, 300); }; }
  // Tahsilat ekranının altı: bütün tahsilatlar (K12 + portal), 10'ar 10'ar; düzeltme yalnız tam yetki
  async function tahListe(g, sayfa, q, kaynak) {
    const kutu = el('ftl'); if (!kutu) return;
    const tam = !!finYetki;
    let c;
    try { c = await iste('tahsilat_liste', {yil: finYil, sayfa, q, kaynak}, 'finans-api.php'); } catch (h) { kutu.innerHTML = `<p class="fin-r">${esc(h.message)}</p>`; return; }
    if (g !== gecerli || !el('ftl')) return;
    kutu.innerHTML = `<h3 class="fin-b">Bütün tahsilatlar</h3>
      <div class="tf-s"><input id="ftq" type="search" class="fin-ara" placeholder="Listede ara: öğrenci adı, numarası ya da makbuz no" value="${esc(q)}" autocomplete="off" spellcheck="false">
      <select id="ftk" aria-label="Kaynak">${[['hepsi', 'Hepsi'], ['portal', 'Portalda alınan'], ['k12', 'K12 aktarımı']].map(([k, a]) => `<option value="${k}"${k === kaynak ? ' selected' : ''}>${a}</option>`).join('')}</select></div>
      <p class="fin-s">${c.toplam} tahsilat${c.toplamTutar != null ? ` · iptaller hariç toplam ${ftl(c.toplamTutar)}` : ''}</p>
      ${c.liste.length ? `<div class="ozet-kap"><table class="ozet fin-t"><thead><tr><th>Makbuz</th><th>Ödeme</th><th>Öğrenci</th><th>Tutar</th><th>Ödeme şekli</th><th>Durum</th><th>Giren</th><th></th></tr></thead><tbody>${c.liste.map(m => { const dA = m.portal ? (DURUM_AD[m.iptal ? 'iptal' : m.durum] || ['', '']) : ['K12', 'g']; return `<tr><td>${esc(m.no)}</td><td>${kisaT(m.tarih)}${m.saat ? ' ' + esc(m.saat) : ''}</td><td><button type="button" class="geri-link" data-ac="${esc(m.oid)}">${esc(m.ad)}</button> <small>${esc(m.ogrNo)}</small></td><td>${ftl(m.tutar)}</td><td class="g">${esc(m.kasa)}${m.duzeltme ? ' <span class="fin-s">(düzeltildi)</span>' : ''}</td><td class="${dA[1]}">${dA[0]}</td><td class="g">${esc(m.alan)}</td><td>${m.portal ? makLink(m.no) : ''}${tam && m.portal && !m.iptal ? ` <button class="fin-iptal" data-ac="${esc(m.oid)}" data-lduz="${esc(m.no)}">Düzelt</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>` : '<div class="bos">Tahsilat yok.</div>'}
      ${sayfaDug(c, 10)}`;
    aramaBagla('ftq', () => tahListe(g, 1, el('ftq').value.trim(), el('ftk').value));
    el('ftk').onchange = () => tahListe(g, 1, el('ftq').value.trim(), el('ftk').value);
    kutu.onclick = async e => {
      const sy = e.target.closest('[data-sy]'), ac = e.target.closest('[data-ac]');
      if (sy && !sy.disabled) return tahListe(g, +sy.dataset.sy, q, kaynak);
      if (ac) { const duz = ac.dataset.lduz, b = await ogrAc(g, ac.dataset.ac, duz ? `[data-duz="${CSS.escape(duz)}"]` : ''); if (duz && b) b.click(); }
    };
    if (q) { const i = el('ftq'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
  }
  // Kurum Kayıt: yılın bütün öğrenci kayıtları
  function finKurum(g, d) {
    const tam = !!d.yetki;   // düzeltme/silme finans yetkisi olan herkeste (2026-12-27)
    ic().innerHTML = `<h2 class="bas">Kurum Kayıt</h2>${finBant({yillar: d.yillar, yil: finYil, olusturma: (d.veri || {}).olusturma})}
      <p class="fin-not">Yılın bütün öğrenci kayıtları. Öğrenciye tıklayınca kaydı, sözleşmeleri ve ödemeleri açılır.${tam ? ' Portalda açılan kayıtlar burada düzeltilir; K12net\'ten gelenler K12net\'te düzeltilir.' : ''}</p>
      <div class="tf-s"><input id="kq" type="search" class="fin-ara" placeholder="Ara: ad, numara, veli ya da okul" autocomplete="off" spellcheck="false"><select id="ks" aria-label="Sınıf"><option value="">Bütün sınıflar</option></select></div><div id="kl"></div><div id="fd"></div>`;
    finYilBagla('kurum');
    let sinif = '', q = '', ilk = true;
    const yukle = async sayfa => {
      let c;
      try { c = await iste('kayit_liste', {yil: finYil, q, sinif, sayfa}, 'finans-api.php'); } catch (h) { return bildir(h.message, true); }
      if (g !== gecerli || !el('kl')) return;
      if (ilk) { el('ks').insertAdjacentHTML('beforeend', c.siniflar.map(x => `<option value="${esc(x)}">${esc(x.replace(/^0/, ''))}. sınıf</option>`).join('')); ilk = false; }
      el('kl').innerHTML = `<p class="fin-s">${c.toplam} öğrenci</p>${c.liste.length ? `<div class="ozet-kap"><table class="ozet fin-t"><thead><tr><th>No</th><th>Öğrenci</th><th>Sınıf</th><th>Okul</th><th>Veli</th><th>Sözleşme</th><th>Kalan</th><th>Kaynak</th></tr></thead><tbody>${c.liste.map(o => `<tr><td>${esc(o.no)}</td><td><button type="button" class="geri-link" data-ac="${esc(o.oid)}">${esc(o.ad)}</button></td><td>${sinifYaz(o)}</td><td class="g">${esc(o.okul)}</td><td class="g">${esc(o.veli)}</td><td>${o.soz ? `${o.aktif} aktif${o.soz > o.aktif ? ' / ' + o.soz : ''}` : '<span class="fin-r">yok</span>'}</td><td>${ftl(o.kalan)}</td><td>${kaynakYaz(o.panel)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="bos">Kayıt bulunamadı.</div>'}${sayfaDug(c, 20)}`;
      el('kl').onclick = e => { const sy = e.target.closest('[data-sy]'), ac = e.target.closest('[data-ac]'); if (sy && !sy.disabled) yukle(+sy.dataset.sy); if (ac) ogrAc(g, ac.dataset.ac); };
    };
    aramaBagla('kq', () => { q = el('kq').value.trim(); yukle(1); });
    el('ks').onchange = () => { sinif = el('ks').value; yukle(1); };
    yukle(1);
  }
  // Kayıt Sözleşmeleri: yılın bütün sözleşmeleri
  function finSozler(g, d) {
    const tam = !!d.yetki;   // düzeltme/silme finans yetkisi olan herkeste (2026-12-27)
    ic().innerHTML = `<h2 class="bas">Kayıt Sözleşmeleri</h2>${finBant({yillar: d.yillar, yil: finYil, olusturma: (d.veri || {}).olusturma})}
      <p class="fin-not">Yılın bütün sözleşmeleri. Tıklayınca öğrencinin kartında sözleşme, ödeme planı ve ödemeleri açılır.${tam ? ' Portalda açılan sözleşmeler (S ile başlayan) orada düzeltilir ya da iptal edilir.' : ''}</p>
      <div class="tf-s"><input id="sq" type="search" class="fin-ara" placeholder="Ara: öğrenci, numara, sözleşme no ya da kalem" autocomplete="off" spellcheck="false"><select id="sd" aria-label="Durum"><option value="">Bütün durumlar</option><option value="aktif">Aktif</option><option value="pasif">Pasif</option><option value="iptal">İptal</option></select></div><div id="sl"></div><div id="fd"></div>`;
    finYilBagla('sozler');
    let q = '', durum = '';
    const yukle = async sayfa => {
      let c;
      try { c = await iste('soz_liste', {yil: finYil, q, durum, sayfa}, 'finans-api.php'); } catch (h) { return bildir(h.message, true); }
      if (g !== gecerli || !el('sl')) return;
      el('sl').innerHTML = `<p class="fin-s">${c.toplam} sözleşme</p>${c.liste.length ? `<div class="ozet-kap"><table class="ozet fin-t"><thead><tr><th>Sözleşme</th><th>Tarih</th><th>Öğrenci</th><th>Kalemler</th><th>Tutar</th><th>Kalan</th><th>Geciken</th><th>Durum</th><th>Kaynak</th></tr></thead><tbody>${c.liste.map(x => `<tr><td><button type="button" class="geri-link" data-ac="${esc(x.oid)}" data-sz="${esc(x.id)}">${esc(x.id)}</button></td><td>${kisaT(x.tarih)}</td><td><button type="button" class="geri-link" data-ac="${esc(x.oid)}">${esc(x.ad)}</button> <small>${esc(x.no)}</small></td><td class="g">${esc(x.kalemler)}</td><td>${ftl(x.net)}</td><td>${ftl(x.kalan)}</td><td class="${x.geciken > 0 ? 'n' : 'hic'}">${ftl(x.geciken)}</td><td class="${x.durum === 'aktif' ? '' : 'n'}">${esc(x.durum)}</td><td>${kaynakYaz(x.panel)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="bos">Sözleşme bulunamadı.</div>'}${sayfaDug(c, 20)}`;
      el('sl').onclick = e => { const sy = e.target.closest('[data-sy]'), ac = e.target.closest('[data-ac]'); if (sy && !sy.disabled) yukle(+sy.dataset.sy); if (ac) ogrAc(g, ac.dataset.ac, ac.dataset.sz ? `[data-szid="${CSS.escape(ac.dataset.sz)}"]` : ''); };
    };
    aramaBagla('sq', () => { q = el('sq').value.trim(); yukle(1); });
    el('sd').onchange = () => { durum = el('sd').value; yukle(1); };
    yukle(1);
  }
  // portalda açılan öğrenci kaydını düzeltir (K12'den gelenler K12'de)
  async function ogrDuzeltForm(g, c, tam) {
    const kutu = el('odz'); if (!kutu) return;
    let h; try { h = await iste('kayit_hazirlik', {yil: finYil}, 'finans-api.php'); } catch (x) { return bildir(x.message, true); }
    const o = c.ogrenci, vl = [...o.veliler, {}, {}, {}].slice(0, 3);
    kutu.innerHTML = `<div class="kart tf"><h4>Öğrenci bilgilerini düzelt</h4>
      <label>Ad soyad<input id="oda" maxlength="80" value="${esc(o.ad)}"></label>
      <div class="tf-s"><label>Sınıf<select id="ods">${['04', '05', '06', '07', '08'].map(x => `<option value="${x}"${x === o.sinif ? ' selected' : ''}>${+x}. sınıf</option>`).join('')}</select></label>
      <label>Şube<select id="odg"><option value="">Değişmesin</option>${h.gruplar.map(x => `<option value="${esc(x.grup)}"${x.grup === o.grup ? ' selected' : ''}>${esc(x.ad)}</option>`).join('')}</select></label></div>
      <label>Okul<input id="odo" maxlength="80" value="${esc(o.okul)}"></label>
      ${vl.map((v, i) => `<div class="tf-s odv"><input placeholder="${i + 1}. veli adı soyadı" value="${esc(v.ad || '')}"><input placeholder="Yakınlığı" value="${esc(v.yakinlik || '')}"><input inputmode="tel" placeholder="05xx xxx xx xx" value="${esc(v.wa ? '0' + String(v.wa).replace(/^90/, '') : '')}"></div>`).join('')}
      <p class="fin-s">Deneme döneminde aynı düzeltmeyi K12net'te de yapın.</p>
      <div class="dugmeler"><button class="btn sari" id="odk">Kaydet</button><button class="btn sade" id="odv">Vazgeç</button></div></div>`;
    kutu.scrollIntoView({behavior: 'smooth', block: 'center'});
    el('odv').onclick = () => { kutu.innerHTML = ''; };
    el('odk').onclick = async () => {
      const veliler = [...kutu.querySelectorAll('.odv')].map(r => { const i = r.querySelectorAll('input'); return {ad: i[0].value.trim(), yakinlik: i[1].value.trim(), wa: i[2].value.trim()}; }).filter(x => x.ad);
      el('odk').disabled = true;
      try { await iste('ogr_duzelt', {yil: finYil, oid: c.oid, ad: el('oda').value, sinif: el('ods').value, grup: el('odg').value, okul: el('odo').value, veliler}, 'finans-api.php'); bildir('Öğrenci bilgileri düzeltildi.'); finOgr(g, c.oid, tam); }
      catch (x) { bildir(x.message, true); el('odk').disabled = false; }
    };
  }
  // portalda açılan sözleşmenin tarihi, ödeme planı ve notları (toplam değişmez; kalem değişikliği için iptal + yeni kayıt)
  function sozDuzeltForm(g, c, s, kutu, tam) {
    const satir = (t = {}) => `<tr><td><input type="date" value="${esc(t.vade || '')}"></td><td><input inputmode="decimal" data-tl value="${tlGos(t.tutar)}"></td><td><button type="button" class="fin-iptal" data-sil>Sil</button></td></tr>`;
    kutu.innerHTML = `<div class="tf"><h4>${esc(s.id)} sözleşmesini düzelt</h4>
      <label>Sözleşme tarihi<input type="date" id="szt" value="${s.tarih}" max="${c.bugun}"></label>
      <table class="fin-t"><thead><tr><th>Vade</th><th>Tutar (TL)</th><th></th></tr></thead><tbody id="szp">${s.taksitler.map(satir).join('')}</tbody></table>
      <button type="button" class="geri-link" id="sze">+ Ödeme satırı ekle</button><p id="szo" class="fin-s"></p>
      <label>İndirim açıklaması<input id="szi" maxlength="120" value="${esc(s.indirimAciklama || '')}"></label>
      <label>Not<input id="sza" maxlength="300" value="${esc(s.aciklama || '')}"></label>
      <p class="fin-s">Sözleşme tutarı (${ftl(s.net)}) değişmez; plan toplamı ona eşit olmalı. Alınmış ödemeler yeni plana tarih sırasıyla yeniden dağıtılır. Kalem ya da fiyat değişecekse sözleşmeyi iptal edip Yeni Kayıt'tan yeniden açın.</p>
      <div class="dugmeler"><button class="btn sari" id="szk">Kaydet</button><button class="btn sade" id="szv">Vazgeç</button></div></div>`;
    const sayi = tlSayi;
    const oku = () => [...el('szp').querySelectorAll('tr')].map(r => { const i = r.querySelectorAll('input'); return {vade: i[0].value, tutar: sayi(i[1].value)}; });
    const ozet = () => { const top = oku().reduce((a, x) => a + (x.tutar || 0), 0), f = Math.round((s.net - top) * 100) / 100; el('szo').innerHTML = `Plan toplamı ${ftl(top)}${Math.abs(f) > 0.009 ? ` · <span class="fin-r">${f > 0 ? ftl(f) + ' eksik' : ftl(-f) + ' fazla'}</span>` : ' · <span class="fin-y">tutuyor</span>'}`; };
    kutu.oninput = ozet; ozet();
    el('sze').onclick = () => { if (el('szp').children.length < 12) { el('szp').insertAdjacentHTML('beforeend', satir()); ozet(); } };
    el('szp').onclick = e => { if (e.target.closest('[data-sil]') && el('szp').children.length > 1) { e.target.closest('tr').remove(); ozet(); } };
    el('szv').onclick = () => finOgr(g, c.oid, tam);
    el('szk').onclick = async () => {
      const t = oku();
      if (t.some(x => !x.vade || !(x.tutar > 0))) return bildir('Her satırda vade ve geçerli tutar olmalı.', true);
      el('szk').disabled = true;
      try { await iste('soz_duzelt', {yil: finYil, id: s.id, tarih: el('szt').value, taksitler: t, aciklama: el('sza').value, indirimAciklama: el('szi').value}, 'finans-api.php'); bildir('Sözleşme düzeltildi. Deneme döneminde K12net\'te de düzeltin.'); finOgr(g, c.oid, tam); }
      catch (x) { bildir(x.message, true); el('szk').disabled = false; }
    };
    kutu.scrollIntoView({behavior: 'smooth', block: 'center'});
  }
  const makLink = (no, yazi = 'Makbuz') => `<a class="fin-mak" href="makbuz.html?yil=${encodeURIComponent(finYil)}&no=${encodeURIComponent(no)}" target="_blank" rel="noopener">${yazi}</a>`;
  async function eslesmeCiz(g) {
    try {
      const c = await iste('eslesme', {yil: finYil}, 'finans-api.php');
      if (g !== gecerli || !el('fe') || !c.portal.length) return;
      const say = k => c.portal.filter(x => x.durum === k).length, eks = c.portal.filter(x => x.durum === 'eksik');
      el('fe').innerHTML = `<div class="kart fin-es"><h4>Portal – K12 eşleşmesi</h4><p>${c.portal.length} portal makbuzu · <span class="fin-y">${say('k12')} K12'de var</span> · ${say('bekliyor')} aktarım bekleniyor · <span class="${eks.length ? 'fin-r' : ''}">${eks.length} K12'de yok</span>${say('iptal') ? ' · ' + say('iptal') + ' iptal' : ''}</p>
        ${eks.length ? `<p class="fin-r">K12'ye girilmemiş görünenler: ${eks.map(x => `${esc(x.ad)} ${ftl(x.tutar)} (${kisaT(x.tarih)}, ${makLink(x.no, esc(x.no))})`).join(' · ')}</p>` : ''}
        ${c.portaldaYok.length ? `<p class="fin-r">K12'de olup portala girilmemiş (${kisaT(c.ilk)} sonrası): ${c.portaldaYok.map(x => `${esc(x.ad)} ${ftl(x.tutar)} (${kisaT(x.tarih)})`).join(' · ')}</p>` : '<p class="fin-s">Portal başladığından beri K12\'deki bütün ödemeler portala da girilmiş.</p>'}</div>`;
    } catch (_) {}
  }
  async function finOgr(g, oid, tam, yeniNo) {
    el('fd').innerHTML = '<p class="yukleniyor">Yükleniyor…</p>';
    let c;
    try { c = await iste('ogrenci', {yil: finYil, oid}, 'finans-api.php'); } catch (h) { el('fd').innerHTML = ''; return bildir(h.message, true); }
    if (g !== gecerli) return;
    const o = c.ogrenci;
    el('fd').innerHTML = `${yeniNo ? `<div class="kart fin-tamam"><b>Tahsilat kaydedildi: ${esc(yeniNo)}</b>${makLink(yeniNo, 'Makbuzu aç / yazdır')}</div>` : ''}
      <div class="kart"><div class="fin-g-ust"><h4>${esc(o.ad)}</h4>${kaynakYaz(o.panel)}</div><p>${esc(String(o.sinif).replace(/^0/, ''))}. sınıf${o.sube ? ' · ' + esc(o.sube) : ''} · No ${esc(o.no)}${o.okul ? ' · ' + esc(o.okul) : ''}<br>${o.veliler.map(v => `Veli: ${esc(v.ad)}${v.yakinlik ? ' (' + esc(v.yakinlik) + ')' : ''}${v.wa ? ' · +' + esc(v.wa) : ''}`).join('<br>')}</p>${tam && o.panel ? '<div class="dugmeler"><button class="btn sade kucuk" data-odz>Bilgileri düzelt</button></div>' : ''}<div id="odz"></div></div>
      ${(c.panelSoz || []).length ? `<p class="fin-s">Portalda açılan sözleşme: ${c.panelSoz.map(x => `<a class="fin-mak" href="sozlesme.html?yil=${encodeURIComponent(finYil)}&id=${encodeURIComponent(x.id)}" target="_blank" rel="noopener">${esc(x.id)} yazdır</a>`).join(' · ')}</p>` : ''}
      ${c.sozlesmeler.map((s, i) => `<div class="kart" data-szid="${esc(s.id)}"><div class="fin-g-ust"><div><h4>Sözleşme ${s.panel ? esc(s.id) + ' ' : ''}· ${kisaT(s.tarih)}${s.durum !== 'aktif' ? ' · <span class="fin-r">' + esc(s.durum) + '</span>' : ''}</h4><small>${s.kalemler.map(k => esc(k.ad)).join(', ')}</small></div><b class="fin-tutar">${ftl(s.net)}</b></div>
        <p>Liste ${ftl(s.liste)} · İndirim ${ftl(s.indirim)}${s.indirimAciklama ? ' (' + esc(s.indirimAciklama) + ')' : ''}${s.iade ? ' · İade ' + ftl(s.iade) : ''} · <b>Kalan ${ftl(s.kalan)}</b>${s.geciken ? ` · <span class="fin-r">Geciken ${ftl(s.geciken)}</span>` : ''}${s.aciklama ? '<br><span class="fin-s">' + esc(s.aciklama) + '</span>' : ''}</p>
        ${s.taksitler.length ? `<div class="ozet-kap"><table class="ozet fin-t"><thead><tr><th>Taksit</th><th>Vade</th><th>Tutar</th><th>Ödenen</th><th>Kalan</th></tr></thead><tbody>${s.taksitler.map(t => `<tr><td>${t.no}.</td><td>${kisaT(t.vade)}</td><td>${ftl(t.tutar)}</td><td>${ftl(t.odenen)}</td><td class="${t.kalan <= 0 ? 'b' : t.vade < c.bugun ? 'n' : ''}">${t.kalan <= 0 ? 'Ödendi' : ftl(t.kalan)}</td></tr>`).join('')}</tbody></table></div>` : ''}
        ${s.iptal ? `<p class="fin-r">İptal edildi: ${esc(zamanAd(s.iptal.zaman))} · ${esc(s.iptal.kim)} · ${esc(s.iptal.neden)}</p>` : ''}
        <div class="dugmeler">${s.durum === 'aktif' && s.kalan > 0.009 ? `<button class="btn sari kucuk" data-al="${i}">Tahsilat al</button>` : ''}${s.panel ? `<a class="btn sade kucuk" href="sozlesme.html?yil=${encodeURIComponent(finYil)}&id=${encodeURIComponent(s.id)}" target="_blank" rel="noopener">Yazdır</a>` : ''}${tam && s.panel && s.durum !== 'iptal' ? `<button class="btn sade kucuk" data-szd="${i}">Sözleşmeyi düzelt</button><button class="fin-iptal" data-szi="${i}">Sözleşmeyi iptal et</button>` : ''}</div><div id="tf${i}"></div></div>`).join('') || '<div class="bos">Bu yıl için sözleşme yok.</div>'}
      ${c.portal.length ? `<h3 class="fin-b">Portal makbuzları</h3><table class="ozet fin-t"><tbody>${c.portal.map(m => { const dA = DURUM_AD[m.iptal ? 'iptal' : m.durum] || ['', '']; return `<tr><td>${esc(m.no)}</td><td>${kisaT(m.tarih)}${m.saat ? ' ' + esc(m.saat) : ''}</td><td>${ftl(m.tutar)}</td><td class="g">${m.satirlar.map(x => esc(x.kasa)).join(' + ')}${m.duzeltme ? ' <span class="fin-s">(düzeltildi)</span>' : ''}</td><td class="${dA[1]}">${dA[0]}${m.k12 ? ' · ' + esc(m.k12) : ''}</td><td>${makLink(m.no)}${tam && !m.iptal ? ` <button class="fin-iptal fin-duz" data-duz="${esc(m.no)}">Düzelt</button> <button class="fin-iptal" data-iptal="${esc(m.no)}">Sil</button>` : ''}</td></tr>`; }).join('')}</tbody></table><div id="pdz"></div>` : ''}
      <h3 class="fin-b">Ödemeler</h3>${c.tahsilatlar.length ? `<table class="ozet fin-t"><tbody>${c.tahsilatlar.map(t => `<tr><td>${kisaT(t.tarih)}</td><td>${ftl(t.tutar)}</td><td class="g">${esc(t.kasa)}</td><td class="g">${t.portal ? 'Portal ' : 'Makbuz '}${esc(t.makbuz)}</td></tr>`).join('')}</tbody></table>` : '<div class="bos">Ödeme yok.</div>'}
      ${c.iadeler.length ? `<h3 class="fin-b">İadeler</h3><table class="ozet fin-t"><tbody>${c.iadeler.map(t => `<tr><td>${kisaT(t.tarih)}</td><td>${ftl(t.tutar)}</td><td class="g">${esc(t.aciklama)}</td></tr>`).join('')}</tbody></table>` : ''}`;
    el('fd').onclick = async e => {
      const a = e.target.closest('[data-al]'), ip = e.target.closest('[data-iptal]'), dz = e.target.closest('[data-duz]'), szd = e.target.closest('[data-szd]'), szi = e.target.closest('[data-szi]');
      if (e.target.closest('[data-odz]')) return ogrDuzeltForm(g, c, tam);
      if (szd) return sozDuzeltForm(g, c, c.sozlesmeler[+szd.dataset.szd], el('tf' + szd.dataset.szd), tam);
      if (szi) {
        const s = c.sozlesmeler[+szi.dataset.szi];
        const neden = (prompt(`${s.id} sözleşmesi iptal edilsin mi? Öğrencinin bu yılki kaydı kapanır (portal erişimi de). İptal nedenini yazın:`) || '').trim();
        if (!neden) return;
        try { await iste('soz_iptal', {yil: finYil, id: s.id, neden}, 'finans-api.php'); bildir('Sözleşme iptal edildi. Deneme döneminde K12net\'te de iptal edin.'); finOgr(g, oid, tam); }
        catch (h) { bildir(h.message, true); }
        return;
      }
      if (dz) return duzeltForm(g, c, c.portal.find(m => m.no === dz.dataset.duz), tam);
      if (a) { if (el('tft')) return bildir('Önce açık tahsilat formunu kaydedin ya da vazgeçin.', true); a.parentElement.hidden = true; tahsilatForm(g, c, c.sozlesmeler[+a.dataset.al], el('tf' + a.dataset.al), tam); }
      if (ip) {
        const neden = (prompt(`${ip.dataset.iptal} numaralı makbuz silinsin mi? Ödeme hiçbir hesapta sayılmaz; makbuz "İPTAL" damgasıyla saklanır. Silme nedenini yazın:`) || '').trim();
        if (!neden) return;
        try { await iste('tahsilat_iptal', {yil: finYil, no: ip.dataset.iptal, neden}, 'finans-api.php'); bildir('Makbuz silindi (iptal). K12net\'teki kaydı da düzeltmeyi unutmayın.'); finOgr(g, oid, tam); if (el('fe')) eslesmeCiz(g); if (el('ftl')) tahListe(g, 1, '', 'hepsi'); }
        catch (h) { bildir(h.message, true); }
      }
    };
  }
  const yilBas = () => String(finYil).slice(0, 4) + '-06-01';
  const simdi = () => new Date().toTimeString().slice(0, 5);
  // yanlış girilen portal makbuzunu düzeltir (tarih, saat, ödeme şekli/tutar, not); eski hali sunucuda saklanır
  function duzeltForm(g, c, m, tam) {
    const kutu = el('pdz');
    if (!m || !kutu) return;
    const satir = (x = {}) => `<div class="tf-s"><select aria-label="Ödeme şekli"><option value="">Ödeme şekli</option>${c.kasalar.map(k => `<option value="${k.id}"${k.id === x.kasaId ? ' selected' : ''}>${esc(k.ad)}</option>`).join('')}</select><input type="text" inputmode="decimal" data-tl placeholder="Tutar" aria-label="Tutar" value="${tlGos(x.tutar)}"><button type="button" class="fin-iptal" data-ssil title="Bu ödeme satırını sil" aria-label="Satırı sil">×</button></div>`;
    kutu.innerHTML = `<div class="kart tf"><h4>${esc(m.no)} numaralı makbuzu düzelt</h4>
      <div class="tf-s"><label>Ödeme tarihi<input type="date" id="dzt" value="${m.tarih}" min="${yilBas()}" max="${c.bugun}"></label><label>Saat<input type="time" id="dzz" value="${esc(m.saat || '')}"></label></div>
      <div id="dzs">${m.satirlar.map(satir).join('')}</div><button type="button" class="geri-link" id="dze">+ Başka ödeme şekli ekle</button>
      <label>Not<input type="text" id="dza" maxlength="200" value="${esc(m.aciklama || '')}"></label>
      <p class="fin-s">Tutar değişirse ödeme taksitlere yeniden dağıtılır. Makbuz numarası aynı kalır, eski hali kayıtta saklanır.</p>
      <div class="dugmeler"><button class="btn sari" id="dzk">Düzeltmeyi kaydet</button><button class="btn sade" id="dzv">Vazgeç</button></div></div>`;
    kutu.scrollIntoView({behavior: 'smooth', block: 'center'});
    const sayi = tlSayi;
    el('dze').onclick = () => { if (kutu.querySelectorAll('#dzs .tf-s').length < 5) el('dzs').insertAdjacentHTML('beforeend', satir()); };
    el('dzs').onclick = e => { const b = e.target.closest('[data-ssil]'); if (b && el('dzs').children.length > 1) b.parentElement.remove(); };
    el('dzv').onclick = () => { kutu.innerHTML = ''; };
    el('dzk').onclick = async () => {
      const l = [...kutu.querySelectorAll('#dzs .tf-s')].map(r => ({kasa: r.querySelector('select').value, tutar: sayi(r.querySelector('input').value), bos: !r.querySelector('input').value.trim()})).filter(x => !(x.bos && !x.kasa));
      if (!l.length || l.some(x => !x.kasa || !(x.tutar > 0))) return bildir('Her satırda ödeme şekli ve geçerli tutar olmalı.', true);
      const top = l.reduce((a, x) => a + x.tutar, 0);
      if (!await sor('Makbuz düzeltilsin mi?', `${m.no} · ${kisaT(el('dzt').value)}${el('dzz').value ? ' ' + el('dzz').value : ''} · ${ftl(top)} · ${l.map(x => (c.kasalar.find(k => k.id === x.kasa) || {}).ad).join(' + ')}. Deneme döneminde K12net'teki kaydı da aynı şekilde düzeltin.`, 'Kaydet')) return;
      el('dzk').disabled = true;
      try {
        await iste('tahsilat_duzelt', {yil: finYil, no: m.no, tarih: el('dzt').value, saat: el('dzz').value, satirlar: l.map(x => ({kasa: x.kasa, tutar: x.tutar})), aciklama: el('dza').value}, 'finans-api.php');
        bildir('Makbuz düzeltildi.'); finOgr(g, c.oid, tam); if (el('fe')) eslesmeCiz(g); if (el('ftl')) tahListe(g, 1, '', 'hepsi');
      } catch (h) { bildir(h.message, true); el('dzk').disabled = false; }
    };
  }
  function tahsilatForm(g, c, s, kutu, tam) {
    const satir = () => `<div class="tf-s"><select aria-label="Ödeme şekli"><option value="">Ödeme şekli</option>${c.kasalar.map(k => `<option value="${k.id}">${esc(k.ad)}</option>`).join('')}</select><input type="text" inputmode="decimal" data-tl placeholder="Tutar" aria-label="Tutar"><button type="button" class="fin-iptal" data-ssil title="Bu ödeme satırını sil" aria-label="Satırı sil">×</button></div>`;
    kutu.innerHTML = `<div class="tf"><div class="tf-s"><label>Ödeme tarihi<input type="date" id="tft" value="${c.bugun}" min="${yilBas()}" max="${c.bugun}"></label><label>Saat<input type="time" id="tfz" value="${simdi()}"></label></div>
      <div id="tfs">${satir()}</div><button type="button" class="geri-link" id="tfe">+ Başka ödeme şekli ekle (karma ödeme)</button>
      <label>Not (isteğe bağlı)<input type="text" id="tfa" maxlength="200" placeholder="Örn. kalan kısmı ay sonunda ödeyecek"></label>
      <div id="tfo" class="tf-o"></div>
      <div class="dugmeler"><button class="btn sari" id="tfk" disabled>Kaydet ve makbuz ver</button><button class="btn sade" id="tfv">Vazgeç</button></div></div>`;
    const sayi = tlSayi;
    const oku = () => [...kutu.querySelectorAll('#tfs .tf-s')].map(r => ({kasa: r.querySelector('select').value, tutar: sayi(r.querySelector('input').value), bos: !r.querySelector('input').value.trim()})).filter(x => !(x.bos && !x.kasa));
    const onizle = () => {
      const l = oku(), top = l.reduce((a, x) => a + (x.tutar || 0), 0), hata = l.some(x => !x.kasa || !(x.tutar > 0)) || !l.length;
      const [dag, art] = finDagit(s, top);
      el('tfo').innerHTML = !top ? '' : art > 0.009 ? `<span class="fin-r">Toplam ${ftl(top)}, sözleşmenin kalan borcunu (${ftl(s.kalan)}) aşıyor.</span>`
        : `<b>Toplam ${ftl(top)}</b> şu taksitlere düşer:<br>${dag.map(({t, x}) => `${t.no}. taksit (${kisaT(t.vade)}): ${ftl(x)}${x < t.kalan - 0.009 ? ` <span class="fin-s">kısmi, ${ftl(t.kalan - x)} kalır</span>` : ' <span class="fin-y">tamamı</span>'}`).join('<br>')}<br><span class="fin-s">Ödemeden sonra kalan borç: ${ftl(s.kalan - top)}</span>`;
      el('tfk').disabled = hata || art > 0.009;
      // Kaydet neden kapalı: ödeme şekli seçilmemişse açıkça söyle, kutuyu işaretle
      const sek = l.some(x => !x.kasa && x.tutar > 0);
      kutu.querySelectorAll('#tfs .tf-s').forEach(r => r.querySelector('select').classList.toggle('fin-eksik', !r.querySelector('select').value && !!r.querySelector('input').value.trim()));
      if (sek) el('tfo').insertAdjacentHTML('afterbegin', '<span class="fin-r"><b>Kaydetmek için ödeme şeklini seçin</b> (Nakit, POS, İBAN…).</span><br>');
    };
    kutu.oninput = onizle; kutu.onchange = onizle;
    el('tfe').onclick = () => { if (kutu.querySelectorAll('#tfs .tf-s').length < 5) el('tfs').insertAdjacentHTML('beforeend', satir()); };
    el('tfs').onclick = e => { const b = e.target.closest('[data-ssil]'); if (!b) return; if (el('tfs').children.length > 1) b.parentElement.remove(); else { const r = b.parentElement; r.querySelector('select').value = ''; r.querySelector('input').value = ''; } onizle(); };
    el('tfv').onclick = () => finOgr(g, kutu.dataset.oid, tam);
    el('tfk').onclick = async () => {
      const l = oku(), top = l.reduce((a, x) => a + x.tutar, 0);
      if (!await sor('Tahsilat kaydedilsin mi?', `${c.ogrenci.ad} · ${ftl(top)} · ${l.map(x => (c.kasalar.find(k => k.id === x.kasa) || {}).ad).join(' + ')}. Deneme döneminde bu ödemeyi K12net'e de girdiğinizden emin olun.`, 'Kaydet')) return;
      el('tfk').disabled = true;
      try {
        const veri = {yil: finYil, oid: kutu.dataset.oid, soz: s.id, tarih: el('tft').value, saat: el('tfz').value, satirlar: l.map(x => ({kasa: x.kasa, tutar: x.tutar})), aciklama: el('tfa').value, istek: kutu.dataset.istek};
        let r;
        try { r = await iste('tahsilat_yaz', veri, 'finans-api.php'); }
        catch (h) {
          if (!h.c || h.c.soru !== 'ayni') throw h;
          // K12 aktarımında aynı tutarlı yakın tarihli ödeme var: aynı ödemeyse ikinci kez sayılmasın
          if (!await sor('Bu ödeme zaten K12 aktarımında olabilir', h.message + ' Bu, aynı ödeme değil de yeni bir ödemeyse kaydedin.', 'Yeni ödeme, kaydet')) { bildir('Kaydedilmedi: ödeme K12 aktarımında zaten var.'); el('tfk').disabled = false; return; }
          r = await iste('tahsilat_yaz', {...veri, ayniDegil: true}, 'finans-api.php');
        }
        bildir('Tahsilat kaydedildi.'); finOgr(g, kutu.dataset.oid, tam, r.no); if (el('fe')) eslesmeCiz(g); if (el('ftl')) tahListe(g, 1, '', 'hepsi');
      } catch (h) { bildir(h.message, true); el('tfk').disabled = false; }
    };
    kutu.dataset.oid = c.oid; kutu.dataset.istek = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
    // tutar kendiliğinden: gecikmiş taksit varsa gecikenlerin toplamı, yoksa sıradaki taksitin kalanı; farklıysa elle değiştirilir (kullanıcı isteği 2026-12-26)
    const sira = [...s.taksitler].filter(t => t.kalan > 0.009).sort((a, b) => a.vade.localeCompare(b.vade) || a.no - b.no);
    const gec = sira.filter(t => t.vade < c.bugun), oneri = Math.round((gec.length ? gec.reduce((x, t) => x + t.kalan, 0) : (sira[0] ? sira[0].kalan : 0)) * 100) / 100;
    if (oneri > 0) {
      kutu.querySelector('#tfs input').value = tlGos(oneri);
      el('tfo').insertAdjacentHTML('beforebegin', `<p class="fin-s" id="tfon">${gec.length ? `Gecikmiş ${gec.length} taksitin toplamı yazıldı` : `Sıradaki taksit (${kisaT(sira[0].vade)}) yazıldı`}; farklı ödendiyse tutarı değiştirin.</p>`);
      onizle();
    }
    kutu.querySelector('select').focus();
  }
  // canlı yarışma: ekran yarisma-hoca.js'te
  function yarismaCiz() { const g = bekle(); window.ObirYarismaHoca.ciz({ic, esc, sor, bildir, yonetim: ben.kisi.roller.includes('yonetim'), gecerli: () => g === gecerli && !!ben}); }
  const bekle = () => { ic().innerHTML = '<p class="yukleniyor">Yükleniyor…</p>'; return gecerli; };
  const hataCiz = (g, h) => { if (g === gecerli && ben) ic().innerHTML = `<div class="bos">${esc(h.message)}<div class="dugmeler" style="justify-content:center"><button class="btn sade" id="tekrar">Tekrar dene</button></div></div>`, el('tekrar').onclick = () => ac(aktif); };
  const sinifAd = g => (ben.siniflar.find(x => x.grup === g) || {}).ad || g;
  // ödev listeleri için ortak: sınıf düzeyi filtresi (5/6/7/8/Kulüpler) ve hafta başlıkları
  const duzey = g => /^\d_[A-Z]$/.test(g) ? g[0] : 'kulup';
  const filtreAl = () => { try { return localStorage.getItem('obir-ogr-filtre') || 'hepsi'; } catch (_) { return 'hepsi'; } };
  const filtreYaz = f => { try { localStorage.setItem('obir-ogr-filtre', f); } catch (_) {} };
  const filtreUyar = (gruplar, f) => f === 'hepsi' || gruplar.some(g => duzey(g) === f);
  function filtreSecenek(liste, f) {
    const var_ = new Set(liste.flatMap(o => o.grup.map(duzey)));
    const l = [['hepsi', 'Tümü'], ...['5', '6', '7', '8'].filter(x => var_.has(x)).map(x => [x, x + '. sınıf']), ...(var_.has('kulup') ? [['kulup', 'Kulüpler']] : [])];
    return l.length > 2 ? `<div class="secim">${l.map(x => `<button type="button" data-filtre="${x[0]}" aria-pressed="${x[0] === f}">${x[1]}</button>`).join('')}</div>` : '';
  }
  // PDF / yazdır: ekranda seçili sınıf ve görünüm basılır; eski bölümler açılır (tarayıcıda "PDF olarak kaydet")
  const filtreAd = f => f === 'hepsi' ? 'Tüm sınıflar' : f === 'kulup' ? 'Kulüpler' : f + '. sınıf';
  const baskiBas = m => `<p class="yl-baski">${esc(m)} · ${ben.bugun.split('-').reverse().join('.')}</p>`;
  function yazdir() { const k = [...document.querySelectorAll('#ic details.eski:not([open]),#ic details.eski-h:not([open])')]; k.forEach(d => d.open = true); window.print(); k.forEach(d => d.open = false); }
  const haftaBas = s => { const d = gn(s.slice(0, 10)); d.setDate(d.getDate() - no(d) + 1); return iso(d); };
  const haftaEt = h => { const b = haftaBas(ben.bugun), g = (d => { d.setDate(d.getDate() - 7); return iso(d); })(gn(b)); return h === b ? `Bu hafta (${haftaAd(h)})` : h === g ? `Geçen hafta (${haftaAd(h)})` : h > b ? `Gelecek hafta (${haftaAd(h)})` : haftaAd(h); };
  const haftaAd = p => { const a = gn(p), b = gn(p); b.setDate(b.getDate() + 6); return a.getMonth() === b.getMonth() ? `${a.getDate()} – ${b.getDate()} ${AY[b.getMonth()]}` : `${a.getDate()} ${AY[a.getMonth()]} – ${b.getDate()} ${AY[b.getMonth()]}`; };
  // geçmiş ödevler: kapalı bölüm, içinde her hafta ayrıca katlanır (en yeni hafta üstte ve açık). Açık/kapalı durumu saklanır;
  // sonuç ya da kontrol ekranından dönünce bölüm kapanmaz. uyari(liste): başlıkta kırmızı rozet metni ('' = yok)
  const gecAcik = {};
  function gecmisBolum(tur, l, tarihi, kart, uyari = () => '', ek = () => '') {
    if (!l.length) return '';
    const hf = {}; l.forEach(o => (hf[haftaBas(tarihi(o))] = hf[haftaBas(tarihi(o))] || []).push(o));
    const acik = (k, ilk) => `data-gec="${k}"${(k in gecAcik ? gecAcik[k] : ilk) ? ' open' : ''}`, rz = x => { const m = uyari(x); return m ? `<span class="rozet kotu">${m}</span>` : ''; };
    return `<details class="eski" ${acik(tur, false)}><summary><span>Geçmiş ödevler (${l.length})</span>${rz(l)}</summary>${Object.keys(hf).sort().reverse().map((h, i) =>
      `<details class="eski-h" ${acik(tur + h, !i)}><summary><span>${haftaAd(h)} (${hf[h].length})</span>${rz(hf[h])}</summary>${ek(h)}${hf[h].map(kart).join('')}</details>`).join('')}</details>`;
  }
  document.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.gec; if (k) gecAcik[k] = e.target.open; }, true);
  // haftası geçmiş ama kontrolü işaretlenmemiş kitap ödevleri: tek kartta, tek dokunuşla kontrole
  // öğretmen kontrol gününden 14 gün sonrasına kadar işaretleyebilir (sunucu kuralı, kontrol_yaz); yapamayacağı iş hatırlatılmaz
  const kontrolsuz = o => o.gecmis && o.isaretli < o.ogrenci && (ben.kisi.roller.includes('yonetim') || gunEk(o.kontrol, 14) >= ben.bugun);
  const gecKontrol = l => !l.length ? '' : `<div class="kart gec-k"><h4>Geçmiş haftalardan ${l.length} kitap ödevinin kontrolü bekliyor</h4>${l.map(o =>
    `<div class="gec-s"><div><b>${esc(o.grupAd)} · ${esc(o.kitap)}</b><small>${esc(o.bolum)} · Kontrol: ${tarih(o.kontrol)} · ${o.isaretli}/${o.ogrenci} işaretli</small></div><button class="btn sari kucuk" data-kontrol="${esc(o.id)}">Kontrol et</button></div>`).join('')}</div>`;

  // ---------------- bugün ----------------
  const dersSatir = d => `<div class="ders"><time>${d.saat.replace(':', '.')}</time><div><b>${d.ozel ? esc(d.ad) : esc(sinifAd(d.grup))}</b><span>${d.ozel ? 'Özel ders' : esc(d.ders)}${d.hoca ? ` · ${esc(d.hoca)}` : ''}</span></div>${d.ozel ? '<span class="rozet orta" style="margin-left:auto">Özel</span>' : ''}</div>`;
  async function bugunCiz() {
    const g = bekle(), n = no(gn(ben.bugun));
    const d = ben.dersler.filter(x => x.g === n).sort((a, b) => a.saat < b.saat ? -1 : 1);
    const ro = ben.kisi.roller, yon = ro.includes('yonetim'), sn = ben.siniflar.length > 0, genis = sn || ro.includes('rehberlik') || yon;
    const selam = `<h2 class="bas">Merhaba, ${esc(ben.kisi.ad.split(' ')[0])}</h2>`;
    const dersler = `<h3 class="ara">Bugünkü derslerim · ${tarih(ben.bugun)}</h3>${d.map(dersSatir).join('') || '<div class="bos">Bugün dersiniz yok.</div>'}`;
    // selam ve bugünkü dersler beklemeden görünür; hatırlatma kartları gelince araya girer
    ic().innerHTML = `${selam}<p class="yukleniyor">Hatırlatmalar yükleniyor…</p>${dersler}`;
    try {
      // istekler sırayla değil aynı anda gider (sırayla ~10 gidiş-dönüş, ara ara biri 10 sn takılınca 20 sn'yi buluyordu)
      const [k, dv, ek, tl, ol, hl, an, et, oz, dn] = await Promise.all([
        sn ? iste('kitap_liste') : {odevler: []},
        ro.includes('devamsizlik') ? iste('devam_ozet') : null,
        yon ? iste('eksik') : null,
        sn ? iste('test_liste') : null,
        sn || yon ? iste('onay_liste').catch(() => ({testler: []})) : null,
        ben.havuz ? iste('havuz_liste') : null,
        genis ? iste('analiz').catch(() => null) : null,
        genis ? iste('etut_liste').catch(() => null) : null,
        ben.ozd ? iste('ozd_liste').catch(() => null) : null,
        yon || sn ? iste('dn_liste').catch(() => null) : null,
      ]);
      if (g !== gecerli) return;
      const ts = tl ? tl.testler.filter(x => x.supheli && (x.benim || yon)) : [];
      const oy = ol ? ol.testler.filter(x => x.benim || !yon || x.durum === 'bekliyor') : [];
      const hv = hl ? hl.havuzlar.filter(x => x.yetki === 'onay' && x.bekliyor) : [];
      const ozB = oz ? oz.bekleyen.filter(x => !x.sonra).length : 0, ozV = oz && oz.yonetim ? oz.ogrenciler.filter(o => o.hesap.vade).length : 0;
      const etB = et ? et.etutler.filter(x => x.durum === 'planli' && x.tarih === ben.bugun && (x.benim || et.planlar)) : [], etBek = et && et.planlar ? et.etutler.filter(x => x.durum === 'bekliyor').length : 0;
      const etY = et ? et.etutler.filter(x => x.durum === 'planli' && x.tarih < ben.bugun && x.tarih >= gunEk(ben.bugun, -14) && x.benim && x.ogr.some(o => !o.d)).length : 0;
      // ders notları: yönetim panelinde hazır görseller, öğretmende yazılmamış notlar (hafta bitmeden, Cumartesi'den itibaren hatırlatılır)
      const dnHaz = dn && PANEL ? dn.siniflar.filter(s => s.dolu && !s.kalan && (!s.gitti || s.gitti.degisti)) : [];
      const dnBek = dn && !PANEL && (n >= 6 || n <= 2) ? dn.siniflar.flatMap(s => s.dersler.filter(d => d.benim && !d.metin && !d.yok).map(d => s.ad)) : [];
      const bek = k.odevler.filter(o => o.kontrol <= k.bugun && o.isaretli < o.ogrenci && (o.benim || !ben.kisi.roller.includes('yonetim')));
      const eksik = dv ? dv.gunler.flatMap(x => x.siniflar.filter(s => !s.bitti).map(s => ({...s, t: x.t, gun: x.ad}))) : [];
      const mesaj = dv ? dv.gunler.reduce((a, x) => a + x.siniflar.reduce((b, s) => b + s.mesajsiz, 0), 0) : 0;
      ic().innerHTML = `${selam}
        ${eksik.length || mesaj ? `<div class="kart"><h4>Devamsızlık</h4><p>${eksik.length ? `${eksik.length} sınıfın yoklaması bekliyor` : 'Yoklamalar tamam'}${mesaj ? ` · ${mesaj} veli mesajı gönderilmedi` : ''}</p><div class="dugmeler"><button class="btn sari" data-git="devam">Devamsızlığa git</button></div></div>` : ''}
        ${ek && ek.toplam ? `<div class="kart"${ek.gecti ? ' style="border-color:#d2493c"' : ''}><h4>${ek.gecti ? 'Pazartesi 12.00 geçti: eksik ödev var' : 'Bu haftanın ödev yüklemeleri'}</h4><p>${ek.ogretmenler.filter(x => x.eksik).length} öğretmende toplam ${ek.toplam} eksik</p><div class="dugmeler"><button class="btn ${ek.gecti ? 'sari' : 'sade'}" data-git="eksik">Eksikleri gör</button></div></div>` : ''}
        ${dnHaz.length ? `<div class="kart"><h4>Haftalık ders özetleri</h4><p>${dnHaz.length} sınıfın görseli veli grubuna gönderilmeye hazır: ${esc(dnHaz.map(s => s.ad).join(', '))}</p><div class="dugmeler"><button class="btn sari" data-git="dnot">Görsellere git</button></div></div>` : ''}
        ${dnBek.length ? `<div class="kart"><h4>Haftalık ders notları</h4><p>${dnBek.length} ders notunuz bekliyor: ${esc([...new Set(dnBek)].join(', '))}</p><div class="dugmeler"><button class="btn sari" data-git="dnot">Notları yaz</button></div></div>` : ''}
        ${dn && !PANEL && dn.raporum.length ? `<div class="kart"><h4>Aylık ders işleyiş raporu</h4><p>${esc(dn.raporum.map(x => drAyAd(x.ay)).join(', '))} raporunuz kontrol ve onayınızı bekliyor</p><div class="dugmeler"><button class="btn sari" data-git="dnot" data-rapor-ay="${dn.raporum[0].ay}">Raporu aç</button></div></div>` : ''}
        ${dn && PANEL && dn.raporlar.length ? `<div class="kart"><h4>Aylık ders işleyiş raporu</h4><p>${dn.raporlar.map(x => `${drAyAd(x.ay)}: ${x.say} öğretmenin onayı bekleniyor`).join(' · ')}</p><div class="dugmeler"><button class="btn sade" data-git="dnot" data-rapor-ay="${dn.raporlar[0].ay}">Rapora git</button></div></div>` : ''}
        ${etB.length || etBek || etY ? `<div class="kart"><h4>Etütler</h4>${etB.map(x => `<p><b>${nokta(x.bas)} – ${nokta(x.bit)}</b> · ${esc(x.ders)}${x.konu ? ` · ${esc(x.konu)}` : ''} · ${esc(x.ogr.map(o => o.ad).join(', '))}${x.benim ? '' : ` · ${esc(x.hocaAd)}`}</p>`).join('')}${etBek ? `<p>${etBek} etüt isteği gün bekliyor</p>` : ''}${etY ? `<p>${etY} etüdünüzün yoklaması bekliyor</p>` : ''}<div class="dugmeler"><button class="btn ${etBek || etY ? 'sari' : 'sade'}" data-git="etut">Etütlere git</button></div></div>` : ''}
        ${ozB || ozV ? `<div class="kart"><h4>Özel dersler</h4>${ozB ? `<p>${ozB} ders işaretlenmeyi bekliyor: ${esc([...new Set(oz.bekleyen.filter(x => !x.sonra).reverse().map(x => x.ad))].slice(0, 4).join(', '))}</p>` : ''}${ozV ? `<p>${ozV} öğrencinin ödeme zamanı geldi</p>` : ''}<div class="dugmeler"><button class="btn sari" data-git="ozel">Özel derslere git</button></div></div>` : ''}
        ${an && an.bekleyen ? `<div class="kart" style="border-color:#d2493c"><h4>Deneme analizi: ${an.bekleyen} konu önlem bekliyor</h4><p>${esc(an.kartlar.filter(k => !k.onlem && k.ogrenciler.length).slice(0, 3).map(k => `${k.grupAd} ${k.konu}`).join(' · '))}</p><div class="dugmeler"><button class="btn sari" data-git="analiz">Analize git</button></div></div>` : ''}
        ${oy.map(onayKart).join('')}
        ${hv.map(x => `<div class="kart"><h4>Soru havuzu: ${esc(x.ad)}</h4><p>${x.bekliyor} soru onayınızı bekliyor</p><div class="dugmeler"><button class="btn sari" data-git="havuz">Soruları incele</button></div></div>`).join('')}
        ${ts.map(x => `<div class="kart" style="border-color:#d2493c"><h4>Cevap anahtarı şüpheli: ${esc(x.baslik)}</h4><p>${esc(x.grupAd)} · ${x.supheli} soru</p><div class="dugmeler"><button class="btn sari" data-rapor="${esc(x.id)}">İncele</button></div></div>`).join('')}
        ${gecKontrol(bek.filter(kontrolsuz))}${bek.filter(o => !kontrolsuz(o)).map(o => `<div class="kart"><div class="satir"><div><h4>${esc(o.grupAd)} · ${esc(o.kitap)}</h4><p>${esc(o.bolum)} · Kontrol: ${tarih(o.kontrol)}</p></div><span class="rozet ${o.isaretli ? 'orta' : 'kotu'}">${o.isaretli}/${o.ogrenci}</span></div><div class="dugmeler"><button class="btn sari" data-kontrol="${esc(o.id)}">Kontrole başla</button></div></div>`).join('')}
        ${dersler}`;
      ic().onclick = e => { const a = e.target.closest('[data-git]'), b = e.target.closest('[data-kontrol]'); if (a && a.dataset.git === 'dnot') { dnAylik = !!a.dataset.raporAy; drAy = a.dataset.raporAy || ''; } const rp = e.target.closest('[data-rapor]'); if (rp) return raporCiz(rp.dataset.rapor); const oc = e.target.closest('[data-onay]'); if (oc) return onayCiz(oc.dataset.onay); if (a) ac(a.dataset.git); if (b) { aktif = 'kitap'; kontrolCiz(b.dataset.kontrol); } };
    } catch (h) { hataCiz(g, h); }
  }

  // ---------------- haftalık ders notları (2026-12-28) ----------------
  // Öğretmen sınıf sınıf ne işlediğini yazar; sınıfın dersleri tamamlanınca ders-notu.js tek görsel çizer, yönetim veli grubuna gönderir.
  // Konu seçimi aylık rapor içindir (sunucu: _ders-rapor.php, baskı: ders-raporu.js); velilere giden görsele girmez.
  let dnHafta = '', dnGorsel = new Map(), dnAylik = false, drAy = '', drGor = 'sinif';
  const dnUst = () => `<h2 class="bas">${dnAylik ? 'Aylık ders işleyiş raporu' : PANEL ? 'Haftalık ders özetleri' : 'Haftalık ders notları'}</h2><div class="secim dn-hafta"><button type="button" data-gor="h" aria-pressed="${!dnAylik}">Haftalık</button><button type="button" data-gor="a" aria-pressed="${dnAylik}">Aylık rapor</button></div>`;
  const dnGecis = e => { const b = e.target.closest('[data-gor]'); if (!b) return false; dnAylik = b.dataset.gor === 'a'; dnCiz(); return true; };
  // Konu seçici: plan varsa o haftanın çevresindeki konular düğme olur; planı olmayan derste konu adı yazılır
  function konuSecici(kutu, plan, hafta, bas) {
    let k = [...(bas.k || [])], tek = !!bas.tek, yzl = !!bas.yzl, hepsi = false;
    const ek = (t, n) => { const x = gn(t); x.setDate(x.getDate() + n * 7); return iso(x); }, bu = x => x[2] <= hafta && x[3] >= hafta;
    kutu.innerHTML = `${plan ? '<div class="secim dn-konu"></div>' : ''}<div class="dn-elle"${plan && !bas.ks ? ' hidden' : ''}><label for="dks">${plan ? 'Listede olmayan konu' : 'İşlenen konunun kısa adı'}</label><input id="dks" maxlength="80" value="${esc(bas.ks || '')}" placeholder="Örn. ${plan ? 'Geçen dönemin konusu' : 'Söz sanatları'}" autocomplete="off"></div>${plan ? '' : '<div class="secim dn-konu"></div>'}`;
    const ciz = () => {
      const l = (plan || []).filter(x => hepsi || k.includes(x[0]) || (x[2] <= ek(hafta, 2) && x[3] >= ek(hafta, -3)));
      kutu.querySelector('.dn-konu').innerHTML = l.map(x => `<button type="button" data-k="${esc(x[0])}" aria-pressed="${k.includes(x[0])}">${esc(x[1])}${bu(x) ? '<small>Planda sırası</small>' : ''}</button>`).join('')
        + `<button type="button" data-tek aria-pressed="${tek}">Tekrar ve soru çözümü</button><button type="button" data-yzl aria-pressed="${yzl}">Yazılıya hazırlık</button>` + (plan && !hepsi ? '<button type="button" class="et-link" data-hepsi>Bütün konular</button>' : '');
    };
    ciz();
    kutu.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.k) k = k.includes(b.dataset.k) ? k.filter(x => x !== b.dataset.k) : [...k, b.dataset.k];
      else if ('tek' in b.dataset) tek = !tek;
      else if ('yzl' in b.dataset) yzl = !yzl;
      else { hepsi = true; kutu.querySelector('.dn-elle').hidden = false; }
      ciz();
    };
    const al = () => ({k: [...k], ks: kutu.querySelector('input').value.trim(), tek, yzl});
    const ilk = JSON.stringify(al());
    return {al, dolu: () => { const a = al(); return !!(a.k.length || a.ks || a.tek || a.yzl); }, degisti: () => JSON.stringify(al()) !== ilk};
  }
  const dnHaftaSec = c => `<div class="secim dn-hafta">${c.haftalar.map((h, i) => `<button type="button" data-h="${esc(h.t)}" aria-pressed="${c.hafta === h.t}">${i ? i === 1 ? 'Geçen hafta' : 'Önceki hafta' : 'Bu hafta'} · ${esc(ObirDersNotu.aralik(h.t, h.son).replace(/ \d{4}$/, ''))}</button>`).join('')}</div>`;
  const dnDurum = d => d.metin ? '<span class="rozet iyi">Yazıldı</span>' : d.yok ? '<span class="rozet">Ders işlenmedi</span>' : '<span class="rozet kotu">Bekliyor</span>';
  async function dnCiz() {
    if (dnAylik) return drCiz();
    const g = bekle();
    let c;
    try { c = await iste('dn_liste', {hafta: dnHafta}); } catch (h) { return hataCiz(g, h); }
    if (g !== gecerli) return;
    dnHafta = c.hafta;
    (PANEL ? dnPanel : dnOgretmen)(c);
  }
  function dnOgretmen(c) {
    const l = c.siniflar.flatMap(s => s.dersler.filter(d => d.benim).map(d => ({...d, grup: s.grup, ad: s.ad, s})));
    const kalan = l.filter(d => !d.metin && !d.yok).length;
    ic().innerHTML = `${dnUst()}<div class="kart"><p>Bu hafta sınıfta ne işlediğinizi kısaca yazın. Sınıfın bütün dersleri tamamlanınca velilere tek bir görsel olarak gönderilir; gruba ayrıca mesaj atmanız gerekmez.</p></div>${dnHaftaSec(c)}
      <p class="dn-ozet">${!l.length ? '' : kalan ? `${l.length} dersten ${kalan} tanesi bekliyor` : 'Bu haftanın bütün notlarını yazdınız. Teşekkürler!'}</p>
      ${l.map((d, i) => `<div class="kart"><div class="satir"><h4>${esc(d.ad)} · ${esc(d.ders)}</h4>${dnDurum(d)}</div>${d.metin ? `<p class="dn-metin">${esc(d.metin)}</p>` : ''}${d.metin && !d.kilit ? `<p class="kim">${esc(ObirDersRaporu.konu(d, c.planlar[d.plan])) ? `Konu: ${esc(ObirDersRaporu.konu(d, c.planlar[d.plan]))}` : '<b class="uyari">Konu seçilmedi</b>'}</p>` : ''}<p class="kim">${esc(d.ad)}: ${d.s.dersler.length} dersin ${d.s.dersler.length - d.s.kalan} tanesi tamam${d.s.gitti ? ' · velilere gönderildi' : ''}</p><div class="dugmeler"><button class="btn ${d.metin || d.yok ? 'sade' : 'sari'} kucuk" data-y="${i}">${d.metin || d.yok ? 'Düzelt' : 'Notu yaz'}</button></div></div>`).join('') || '<div class="bos">Ders programında size ait sınıf dersi görünmüyor.</div>'}`;
    ic().onclick = e => {
      if (dnGecis(e)) return;
      const h = e.target.closest('[data-h]'), y = e.target.closest('[data-y]');
      if (h) { dnHafta = h.dataset.h; dnCiz(); } else if (y) dnForm(c, l[y.dataset.y]);
    };
  }
  // d: {grup, ad, ders, pid, hoca, metin, yok}; aynı öğretmenin aynı dersi verdiği öbür sınıflara da birlikte yazılabilir
  function dnForm(c, d) {
    gecerli++;
    const ayni = c.siniflar.flatMap(s => s.dersler.filter(x => x.pid === d.pid && x.ders === d.ders && x.plan === d.plan && x.kilit === d.kilit).map(x => ({...x, grup: s.grup, ad: s.ad})));
    let sec = [d.grup];
    ic().innerHTML = `<button class="geri" id="geri">‹ Geri</button><h2 class="bas">${esc(d.ders)}${d.benim ? '' : ` · ${esc(d.hoca)}`}</h2><div class="kart">
      <div class="alan"><span class="et">Sınıf${ayni.length > 1 ? ' (aynı konuyu işlediyseniz birden çok seçebilirsiniz)' : ''}</span><div class="secim" id="ds"></div></div>
      <div class="alan"><label for="dm">Bu hafta ne işlendi, ne yapıldı?</label><textarea id="dm" maxlength="${c.boy}" rows="5" placeholder="Örn. Dikdörtgenin çevresi ve alanı işlendi, yazılıya hazırlık soruları çözüldü.">${esc(d.metin)}</textarea><p class="kim"><span id="dk"></span> · Selamlama ve ad yazmanıza gerek yok, görselde zaten var. Velinin anlayacağı sade cümleler yeterli.</p></div>
      ${d.kilit ? '<p class="kim">Bu haftanın aylık raporu onaylandı; yalnız not metnini düzeltebilirsiniz.</p>' : '<div class="alan"><span class="et">İşlenen konu (aylık rapor için, velilere gitmez)</span><div id="dko"></div></div>'}
      <p class="uyari" id="du" role="alert"></p><button class="btn sari tam" id="dg">Kaydet</button>
      ${d.kilit ? '' : `<div class="dugmeler"><button class="btn sade kucuk" id="dy">Bu hafta ders işlenmedi</button>${d.metin || d.yok ? '<button class="btn sade kucuk" id="dz">Notu sil</button>' : ''}</div>`}</div>`;
    const ks = d.kilit ? null : konuSecici(el('dko'), c.planlar[d.plan], c.hafta, d);
    const ciz = () => { el('ds').innerHTML = ayni.map(x => `<button type="button" data-v="${esc(x.grup)}" aria-pressed="${sec.includes(x.grup)}">${esc(x.ad)}${x.grup !== d.grup && x.metin ? ' ✓' : ''}</button>`).join(''); };
    const say = () => { el('dk').textContent = `${el('dm').value.length}/${c.boy}`; };
    ciz(); say(); el('dm').oninput = say; el('dm').focus({preventScroll: true});
    el('geri').onclick = async () => { if ((el('dm').value.trim() === d.metin && !(ks && ks.degisti())) || await sor('Not kaydedilmedi', 'Kaydetmeden çıkarsanız yazdıklarınız silinir.', 'Çık')) dnCiz(); };
    el('ds').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { const v = b.dataset.v; sec = sec.includes(v) ? sec.filter(x => x !== v) : [...sec, v]; ciz(); } };
    const yaz = async ek => {
      if (!sec.length) return el('du').textContent = 'Sınıf seçin.';
      const ez = ayni.filter(x => x.grup !== d.grup && sec.includes(x.grup) && (x.metin || x.yok));
      if (ez.length && !await sor('Önceki not değişecek', `${ez.map(x => x.ad).join(', ')} için yazılmış not bununla değiştirilsin mi?`, 'Değiştir')) return;
      el('du').textContent = ''; const dg = [...ic().querySelectorAll('.btn')]; dg.forEach(b => b.disabled = true);
      try { await iste('dn_yaz', {hafta: c.hafta, grup: sec, ders: d.ders, pid: d.pid, ...ek}); bildir('Kaydedildi'); dnCiz(); }
      catch (h) { if (el('du')) { el('du').textContent = h.message; dg.forEach(b => b.disabled = false); } }
    };
    el('dg').onclick = () => { const m = el('dm').value.trim(); if (!m) { el('du').textContent = 'Notu yazın ya da “Bu hafta ders işlenmedi”yi seçin.'; return; } if (ks && d.benim && !ks.dolu()) { el('du').textContent = 'İşlenen konuyu da seçin. Yeni konu işlemediyseniz “Tekrar ve soru çözümü” ya da “Yazılıya hazırlık” düğmesine basın.'; return; } yaz({metin: m, ...(ks ? {konu: ks.al()} : {})}); };
    if (el('dy')) el('dy').onclick = () => yaz({yok: true});
    if (el('dz')) el('dz').onclick = async () => { sec = [d.grup]; if (await sor('Not silinsin mi?', `${d.ad} · ${d.ders}`, 'Sil')) yaz({metin: ''}); };
  }
  // Yönetim: tamamlanan sınıfın görseli önceden hazırlanır; paylaşım penceresi yalnız dokunuş anında açılabildiği için düğmede beklenmez
  const dnPaylasir = f => { try { return !!(navigator.canShare && navigator.canShare({files: [f]})); } catch (_) { return false; } };
  const dnBilgisayar = matchMedia('(hover:hover) and (pointer:fine)').matches;
  function dnPanel(c) {
    const g = gecerli, zorla = new Set(), son = c.haftalar.find(h => h.t === c.hafta).son;
    const anahtar = s => JSON.stringify([c.hafta, s.ad, s.dersler.map(d => [d.ders, d.hoca, d.metin])]);
    const hazir = s => s.dolu > 0 && (!s.kalan || zorla.has(s.grup));
    const kart = s => {
      const eksik = s.dersler.filter(d => !d.metin && !d.yok), v = dnGorsel.get(anahtar(s)), gt = s.gitti;
      return `<div class="kart" data-kart="${esc(s.grup)}"><div class="satir"><h4>${esc(s.ad)}</h4><span class="rozet ${gt ? gt.degisti ? 'orta' : 'iyi' : s.kalan ? 'kotu' : 'orta'}">${gt ? gt.degisti ? 'Gönderildikten sonra not değişti' : 'Veli grubuna gönderildi' : s.kalan ? `${s.dersler.length - s.kalan}/${s.dersler.length} ders` : s.dolu ? 'Gönderilmeye hazır' : 'Bu hafta ders yok'}</span></div>
        ${eksik.length ? `<p>Bekleyen: ${esc(eksik.map(d => `${d.ders} (${d.hoca})`).join(', '))}</p>` : ''}
        ${gt ? `<p class="kim">${esc(gt.kim)} · ${zamanAd(gt.z)}</p>` : ''}
        ${hazir(s) ? v ? v.hata ? `<p class="uyari">${esc(v.hata)}</p>` : `<a class="dn-gorsel" href="${v.url}" target="_blank" rel="noopener"><img src="${v.url}" alt="${esc(s.ad)} haftalık ders özeti"></a>
          <div class="dugmeler">${dnPaylasir(v.f) ? `<button class="btn wa" data-is="paylas">Veli grubuna gönder</button>` : ''}${dnBilgisayar || !dnPaylasir(v.f) ? '<button class="btn sade" data-is="kopya">Kopyala</button>' : ''}<a class="btn sade" href="${v.url}" download="${esc(v.f.name)}">İndir</a><button class="btn sade" data-is="gitti">${gt ? 'İşareti kaldır' : 'Gönderdim, işaretle'}</button>${gt && gt.degisti ? '<button class="btn sade" data-is="yeniden">Yeni halini gönderdim</button>' : ''}</div>` : '<p class="kim">Görsel hazırlanıyor…</p>'
        : s.dolu && s.kalan ? '<div class="dugmeler"><button class="btn sade kucuk" data-is="zorla">Eksik haliyle hazırla</button></div>' : ''}
        <details class="dn-notlar"><summary>Notları gör ve düzelt</summary>${ObirDersNotu.sirala(s.dersler).map(d => `<div class="dn-satir"><div><b>${esc(d.ders)}</b> · ${esc(d.hoca)} ${dnDurum(d)}${d.metin ? `<p>${esc(d.metin)}</p>` : ''}</div><button class="btn sade kucuk" data-d="${s.dersler.indexOf(d)}">${d.metin || d.yok ? 'Düzelt' : 'Yaz'}</button></div>`).join('')}</details></div>`;
    };
    const ciz = () => {
      const sr = s => s.gitti && !s.gitti.degisti ? 3 : hazir(s) ? 0 : s.kalan ? 1 : 2;
      const l = [...c.siniflar].sort((a, b) => sr(a) - sr(b)), hz = l.filter(s => sr(s) === 0).length, gd = l.filter(s => sr(s) === 3).length;
      const acik = new Set([...document.querySelectorAll('.dn-notlar[open]')].map(x => x.closest('[data-kart]').dataset.kart));
      ic().innerHTML = `${dnUst()}${dnHaftaSec(c)}<p class="dn-ozet">${hz} sınıf gönderilmeye hazır · ${l.filter(s => s.kalan && sr(s) === 1).length} sınıfta eksik not var · ${gd} sınıf gönderildi</p>${l.map(kart).join('') || '<div class="bos">Ders programı boş.</div>'}`;
      acik.forEach(gr => { const k = [...ic().querySelectorAll('[data-kart]')].find(x => x.dataset.kart === gr); if (k) k.querySelector('.dn-notlar').open = true; });
    };
    const hazirla = async () => {
      for (const s of c.siniflar) {
        const a = anahtar(s);
        if (!hazir(s) || dnGorsel.has(a)) continue;
        let v;
        try { const f = await ObirDersNotu.dosya({ad: s.ad, bas: c.hafta, son, dersler: s.dersler}); v = {f, url: URL.createObjectURL(f)}; }
        catch (_) { v = {hata: 'Görsel hazırlanamadı. Sayfayı yenileyip tekrar deneyin.'}; }
        if (!v.hata) dnGorsel.set(a, v);
        if (g !== gecerli) return;
        if (v.hata) { bildir(v.hata, true); return; }
        ciz();
      }
    };
    const isaretle = async (s, geri) => {
      try { const r = await iste('dn_gitti', {hafta: c.hafta, grup: s.grup, geri}); if (g !== gecerli) return; c.siniflar = r.siniflar; ciz(); hazirla(); } catch (h) { bildir(h.message, true); }
    };
    ciz(); hazirla();
    ic().onclick = async e => {
      if (dnGecis(e)) return;
      const h = e.target.closest('[data-h]'); if (h) { dnHafta = h.dataset.h; return dnCiz(); }
      const k = e.target.closest('[data-kart]'); if (!k) return;
      const s = c.siniflar.find(x => x.grup === k.dataset.kart), d = e.target.closest('[data-d]'), b = e.target.closest('[data-is]');
      if (d) return dnForm(c, {...s.dersler[d.dataset.d], grup: s.grup, ad: s.ad});
      if (!b) return;
      const v = dnGorsel.get(anahtar(s)), is = b.dataset.is;
      if (is === 'zorla') { zorla.add(s.grup); ciz(); return hazirla(); }
      if (is === 'gitti') return isaretle(s, !!s.gitti);
      if (is === 'yeniden') return isaretle(s, false);
      try {
        if (is === 'paylas') await navigator.share({files: [v.f]});            // beklemeden: dokunuş izni kaybolmasın
        else { await navigator.clipboard.write([new ClipboardItem({'image/png': v.f})]); bildir('Görsel kopyalandı; WhatsApp grubunda Ctrl+V ile yapıştırın.'); return; }
      } catch (x) { if (x.name !== 'AbortError') bildir(is === 'paylas' ? 'Paylaşım açılamadı. Görseli indirip gruba ekleyin.' : 'Kopyalanamadı. Görseli indirip gruba ekleyin.', true); return; }
      // Paylaşım penceresinin kapanması gönderildiği anlamına gelmez; işareti kişi koyar
      if (g === gecerli && await sor(`${s.ad} veli grubuna gönderildi mi?`, 'Görsel gruba ulaştıysa işaretleyin; listede “gönderildi” görünür.', 'Evet, gönderdim')) isaretle(s, false);
    };
  }

  // ---------------- aylık ders işleyiş raporu (2026-12-28) ----------------
  const drAyAd = a => `${AY[+a.slice(5) - 1]} ${a.slice(0, 4)}`;
  async function drCiz() {
    const g = bekle();
    let c;
    try { c = await iste('dr_liste', {ay: drAy}); } catch (h) { return hataCiz(g, h); }
    if (g !== gecerli) return;
    if (!c.aylar.length) {
      ic().innerHTML = `${dnUst()}<div class="kart"><h4>İlk rapor: ${drAyAd(c.ilk)}</h4><p>Rapor, haftalık notlarda seçilen konulardan kendiliğinden oluşur. ${PANEL ? 'Öğretmenler ay sonunda kontrol edip onaylar; siz sınıf sınıf ve öğretmen öğretmen yazdırırsınız.' : 'Ay sonunda burada kontrol edip onaylarsınız.'}</p></div>`;
      ic().onclick = dnGecis; return;
    }
    drAy = c.ay; drGoster(c, g);
  }
  function drGoster(c, g) {
    const R = ObirDersRaporu, acikKart = new Set(), benimSimdi = () => c.satirlar.filter(s => s.pid === ben.kisi.pid);
    const eksik = l => l.reduce((a, s) => a + (s.eski ? 0 : s.h.filter(h => !h.dolu && !h.tatil && h.t <= c.bugun).length), 0);
    const grupla = f => { const m = new Map(); c.satirlar.forEach(s => { const a = s[f]; if (!m.has(a)) m.set(a, []); m.get(a).push(s); }); return [...m.values()]; };
    const bas = l => ({ay: drAyAd(c.ay), haftalar: c.haftalar, bugun: c.bugun, planlar: c.planlar, onay: c.onay, raporlar: l});
    const yazdir = l => { if (!R.yazdir(bas(l))) bildir('Yazdırma penceresi açılamadı. Tarayıcının açılır pencere iznini verin.', true); };
    const rapor = (l, hoca) => ({etiket: hoca ? l[0].hoca : l[0].ad, hoca, satirlar: l});
    const satir = (s, hoca) => {
      const i = c.satirlar.indexOf(s), kilit = !!c.onay[s.pid], d = s.durum[0];
      return `<div class="dr-ders" data-i="${i}"><div class="satir"><h4>${esc(hoca ? `${s.ad} · ${s.ders}` : `${s.ders} · ${s.hoca}`)}</h4>${['ayni', 'geri', 'ileri', 'bekle'].includes(d) ? `<span class="rozet ${d === 'ayni' ? 'iyi' : d === 'geri' ? 'kotu' : 'orta'}">${R.durum(s.durum)}</span>` : ''}</div>
        ${s.h.map((h, n) => { const k = R.konu(h, c.planlar[s.plan]), gel = h.t > c.bugun; return `<div class="dn-satir"><div><small>${R.hafta(c.haftalar[n])}</small><p>${k ? esc(k) : gel ? 'Henüz gelmedi' : s.eski || h.tatil ? '–' : '<b class="uyari">Konu girilmedi</b>'}</p>${h.meb ? `<p class="kim">MEB: ${esc(h.meb)}</p>` : ''}</div>${kilit || gel ? '' : `<button class="btn ${k || s.eski || h.tatil ? 'sade' : 'sari'} kucuk" data-duz="${n}">${k ? 'Düzelt' : 'Gir'}</button>`}</div>`; }).join('')}
        ${d === 'geri' || s.neden ? `<div class="dr-neden"><b>Geride kalma nedeni</b>${s.neden ? `<p>${esc(s.neden)}</p>` : `<p class="uyari">${kilit ? '–' : 'Onaydan önce kısaca yazılmalı.'}</p>`}${kilit ? '' : `<button class="btn ${s.neden ? 'sade' : 'sari'} kucuk" data-neden>${s.neden ? 'Düzelt' : 'Nedeni yaz'}</button>`}</div>` : ''}</div>`;
    };
    const ogretmen = () => {
      const benOnay = c.onay[ben.kisi.pid], benim = benimSimdi();
      const e = eksik(benim), nd = benim.filter(s => s.durum[0] === 'geri' && !s.neden).length;
      return `${benim.length ? `<div class="kart"><h4>${benOnay ? `Onayladınız · ${tarih(benOnay.slice(0, 10))}` : c.acik ? 'Onayınızı bekliyor' : `Onay ${tarih(c.acilis)} günü açılır`}</h4><p>${benOnay ? 'Rapor kilitlendi. Değişiklik gerekiyorsa yönetimden yeniden açmasını isteyin.' : 'Konular haftalık notlarınızdan geldi. Eksik haftaları tamamlayın, yanlış seçilen konu varsa düzeltin. Durumu sistem hesaplar.'}</p>${benOnay ? '' : `<p class="dn-ozet">${[e ? `${e} haftanın konusu eksik` : '', nd ? `${nd} derste geride kalma nedeni yazılmalı` : ''].filter(Boolean).join(' · ') || 'Eksik yok'}</p>`}
        <div class="dugmeler">${benOnay || !c.acik ? '' : `<button class="btn sari" data-onayla${e || nd ? ' disabled' : ''}>Raporu onayla</button>`}<button class="btn sade" data-yaz="ben">Yazdır</button></div></div>` : '<div class="bos">Bu ay raporunuzda ders görünmüyor.</div>'}
        ${benim.map(s => `<div class="kart">${satir(s, true)}</div>`).join('')}`;
    };
    const yonetim = () => {
      const hoca = drGor === 'hoca', gr = grupla(hoca ? 'pid' : 'grup').sort((a, b) => hoca ? a[0].hoca.localeCompare(b[0].hoca, 'tr') : 0), pl = [...new Set(c.satirlar.filter(s => !s.eski).map(s => s.pid))], on = pl.filter(p => c.onay[p]).length;
      return `<div class="secim dn-hafta"><button type="button" data-bak="sinif" aria-pressed="${!hoca}">Sınıf sınıf</button><button type="button" data-bak="hoca" aria-pressed="${hoca}">Öğretmen öğretmen</button></div>
        <p class="dn-ozet">${on}/${pl.length} öğretmen onayladı${c.acik ? '' : ` · onay ${tarih(c.acilis)} günü açılır`}</p><div class="dugmeler dn-hafta"><button class="btn sade" data-yaz="hepsi">${hoca ? 'Bütün öğretmenleri' : 'Bütün sınıfları'} yazdır</button></div>
        ${gr.map((l, n) => { const e = eksik(l), ge = l.filter(s => s.durum[0] === 'geri'), z = c.onay[l[0].pid];
          return `<div class="kart"><div class="satir"><h4>${esc(hoca ? l[0].hoca : l[0].ad)}</h4>${hoca ? `<span class="rozet ${z ? 'iyi' : 'orta'}">${z ? `Onayladı · ${tarih(z.slice(0, 10))}` : 'Onay bekliyor'}</span>` : ''}</div>
            <p>${[e ? `${e} haftanın konusu eksik` : 'Konular tamam', ge.length ? `geride: ${ge.map(s => `${hoca ? s.ad : s.ders} (${s.durum[1]} hafta)`).join(', ')}` : ''].filter(Boolean).map(esc).join(' · ')}</p>
            <div class="dugmeler"><button class="btn sade kucuk" data-yaz="${n}">Yazdır</button>${hoca && z ? `<button class="btn sade kucuk" data-ac="${esc(l[0].pid)}">Onayı geri aç</button>` : ''}</div>
            <details class="dn-notlar" data-kart="${esc(drGor + l[0][hoca ? 'pid' : 'grup'])}"${acikKart.has(drGor + l[0][hoca ? 'pid' : 'grup']) ? ' open' : ''}><summary>Hafta hafta gör ve düzelt</summary>${l.map(s => satir(s, hoca)).join('')}</details></div>`; }).join('')}`;
    };
    const ciz = () => {
      document.querySelectorAll('.dn-notlar[data-kart]').forEach(x => acikKart[x.open ? 'add' : 'delete'](x.dataset.kart));
      ic().innerHTML = `${dnUst()}${c.aylar.length > 1 ? `<div class="secim dn-hafta">${c.aylar.map(a => `<button type="button" data-ay="${a}" aria-pressed="${a === c.ay}">${drAyAd(a)}</button>`).join('')}</div>` : `<p class="dn-ozet">${drAyAd(c.ay)}</p>`}${PANEL ? yonetim() : ogretmen()}`;
    };
    const gonder = async (is, ek) => { const r = await iste(is, {ay: c.ay, ...ek}); if (g === gecerli) { c = r; ciz(); } };
    const dene = async (is, ek, m) => { try { await gonder(is, ek); bildir(m); } catch (h) { bildir(h.message, true); } };
    // Düzeltme, açılan satırın içinde yapılır; sayfanın yeri kaybolmaz
    const duzelt = (s, n, kutu) => {
      const h = s.h[n];
      kutu.innerHTML = `<div class="dr-form"><small>${R.hafta(c.haftalar[n])}</small>${h.metin ? `<p class="kim">Veli notu: ${esc(h.metin)}</p>` : ''}<div id="dko"></div><p class="uyari" role="alert"></p><div class="dugmeler"><button class="btn sari kucuk" data-tamam>Kaydet</button>${h.metin ? '' : '<button class="btn sade kucuk" data-yok>Ders işlenmedi</button>'}<button class="btn sade kucuk" data-vaz>Vazgeç</button></div></div>`;
      const ks = konuSecici(kutu.querySelector('#dko'), c.planlar[s.plan], h.t, h), yaz = async ek => { try { await gonder('dr_konu', {hafta: h.t, grup: s.grup, ders: s.ders, pid: s.pid, ...ek}); bildir('Kaydedildi'); } catch (x) { const u = kutu.querySelector('.uyari'); if (u) u.textContent = x.message; } };
      kutu.querySelector('[data-tamam]').onclick = () => { if (!ks.dolu()) return kutu.querySelector('.uyari').textContent = 'Konu seçin ya da yazın.'; yaz({konu: ks.al()}); };
      if (kutu.querySelector('[data-yok]')) kutu.querySelector('[data-yok]').onclick = () => yaz({yok: true});
      kutu.querySelector('[data-vaz]').onclick = ciz;
    };
    ciz();
    ic().onclick = async e => {
      if (dnGecis(e)) return;
      const b = e.target.closest('button'); if (!b) return;
      const v = b.dataset, dd = b.closest('.dr-ders'), s = dd && c.satirlar[dd.dataset.i];
      if (v.ay) { drAy = v.ay; return drCiz(); }
      if (v.bak) { drGor = v.bak; return ciz(); }
      if (v.yaz === 'ben') return yazdir([rapor(benimSimdi(), true)]);
      if (v.yaz) { const hoca = drGor === 'hoca', gr = grupla(hoca ? 'pid' : 'grup').sort((a, x) => hoca ? a[0].hoca.localeCompare(x[0].hoca, 'tr') : 0); return yazdir((v.yaz === 'hepsi' ? gr : [gr[v.yaz]]).map(l => rapor(l, hoca))); }
      if ('duz' in v) return ic().querySelector('.dr-form') && !await sor('Açık düzeltme var', 'Kaydetmeden geçerseniz seçiminiz silinir.', 'Geç') ? null : (ciz(), duzelt(s, +v.duz, ic().querySelector(`[data-i="${dd.dataset.i}"]`).querySelectorAll('.dn-satir')[v.duz]));
      if ('neden' in v) {
        const k = b.closest('.dr-neden');
        k.innerHTML = `<div class="dr-form"><label for="dne">Geride kalma nedeni</label><input id="dne" maxlength="${c.nedenBoy}" value="${esc(s.neden)}" placeholder="Örn. Yazılı haftası nedeniyle tekrar yapıldı."><div class="dugmeler"><button class="btn sari kucuk">Kaydet</button></div></div>`;
        const y = k.querySelector('input'); y.focus();
        k.querySelector('button').onclick = x => { x.stopPropagation(); dene('dr_neden', {grup: s.grup, ders: s.ders, pid: s.pid, neden: y.value.trim()}, 'Kaydedildi'); };
        return;
      }
      if ('onayla' in v) { if (await sor(`${drAyAd(c.ay)} raporu onaylansın mı?`, 'Onaydan sonra rapor kilitlenir; değişikliği yalnız yönetim açabilir.', 'Onayla')) dene('dr_onay', {}, 'Rapor onaylandı'); return; }
      if (v.ac && await sor('Onay geri açılsın mı?', 'Öğretmen raporu düzeltip yeniden onaylar.', 'Geri aç')) dene('dr_ac', {pid: v.ac}, 'Rapor yeniden açıldı');
    };
  }

  // ---------------- ders programı ----------------
  function programCiz(dersler, baslik, hepsi) {
    const gunler = [1,2,3,4,5,6,7].filter(x => dersler.some(d => d.g === x));
    let secili = gunler.includes(no(gn(ben.bugun))) ? no(gn(ben.bugun)) : gunler[0];
    const ciz = () => {
      const l = dersler.filter(d => d.g === secili).sort((a, b) => (a.saat + (a.grup || 'z')) < (b.saat + (b.grup || 'z')) ? -1 : 1);
      ic().innerHTML = `<h2 class="bas">${baslik}</h2>${gunler.length ? `<div class="gunsec">${gunler.map(x => `<button data-g="${x}" aria-pressed="${x === secili}">${GUN[x]}</button>`).join('')}</div>` : '<div class="bos">Kayıtlı ders yok.</div>'}${l.map(dersSatir).join('')}`;
    };
    ic().onclick = e => { const b = e.target.closest('[data-g]'); if (b) { secili = +b.dataset.g; ciz(); } };
    ciz();
  }

  // ---------------- çalışma programı oluşturucu (rehberlik / yönetim) ----------------
  // Oluşturucunun gün satırları: {tur: ders|paragraf|kitap|odev|yazili|not, ders, konu, soru, ne (yazılı: bugun|yarin)}; gün: {t, isler, soz, mola}.
  // Kaydederken sunucu biçimine çevrilir (program-sablon.js ve öğrenci "Bugünün programı" bu biçimi okur).
  const PB_DERS = ['Türkçe', 'Matematik', 'Fen Bilimleri', 'Sosyal Bilgiler', 'İngilizce', 'Din Kültürü', 'T.C. İnkılap Tarihi'];
  const PB_TUR = {ders: 'Ders', paragraf: 'Paragraf', kitap: 'Kitap okuma', odev: 'Ödev / tekrar', yazili: 'Yazılı uyarısı', not: 'Serbest not'};
  const PB_SOZ = ['Hedefin net, planın hazır. Şimdi sıra disiplinde.', 'Büyük başarılar, her gün tekrarlanan küçük işlerden doğar.', 'Zorlandığın konu, en çok gelişeceğin konudur.',
    'Vazgeçmek kolaydır; devam etmek seni farklı kılar.', 'Düzenli çalışan, şansa değil emeğe güvenir.', 'Küçük adımlar bir araya gelince büyük başarı olur.', 'Haftayı tamamladın, kendinle gurur duy!'];
  const PB_MOLA = ['Çalışma bitince sevdiğin bir atıştırmalıkla kendini ödüllendir.', 'Kısa bir yürüyüşle zihnini tazele.', 'Sevdiğin müziği dinleyip kendine zaman ayır.',
    'Sevdiğin bir dizi ya da filmden bir bölüm izle.', 'Ailenle güzel bir akşam yemeğinin tadını çıkar.', 'Arkadaşlarınla ya da ailenle oyun oyna, bol bol gül!', 'Bugün güzelce dinlen; yeni hafta için enerji topla.'];
  // Mine Hoca'nın Kasım 2026 programlarındaki günlük düzen (paragraf + sayısal + sözel)
  const PB_SABLON = {4: [15, 15, 0], 5: [20, 25, 20], 6: [20, 30, 25], 7: [20, 35, 30], 8: [20, 40, 35], 3: [10, 10, 0]};
  const kucukT = s => String(s || '').toLocaleLowerCase('tr');
  const pbGunler = (bas, n) => Array.from({length: n}, (_, i) => { const d = gn(bas); d.setDate(d.getDate() + i); return iso(d); });
  function pbSablonGun(t, sinif) {
    const [p, s, z] = PB_SABLON[sinif] || PB_SABLON[7], i = no(gn(t)) - 1;
    const isler = [{tur: 'odev', konu: 'Okul konularını tekrar et'}, {tur: 'paragraf', konu: '', soru: p}];
    if (sinif <= 4) isler.push({tur: 'ders', ders: ['Matematik', 'Türkçe', 'Fen Bilimleri', 'Sosyal Bilgiler', 'İngilizce', 'Matematik', 'Türkçe'][i], konu: '', soru: s});
    else { isler.push({tur: 'ders', ders: i % 2 ? 'Fen Bilimleri' : 'Matematik', konu: 'Konu tekrarı', soru: s});
           isler.push({tur: 'ders', ders: (sinif === 8 ? ['Türkçe', 'T.C. İnkılap Tarihi', 'İngilizce', 'Din Kültürü'] : ['Türkçe', 'Sosyal Bilgiler', 'İngilizce', 'Din Kültürü'])[i % 4], konu: 'Konu tekrarı', soru: z}); }
    isler.push({tur: 'kitap', konu: '30-45 dakika'});
    return {t, isler, soz: PB_SOZ[i], mola: PB_MOLA[i]};
  }
  function pbSunucu(g) {                         // oluşturucu günü → sunucu günü
    const v = {isler: [], yazili: [], yarin: [], kitap: '', cumle: g.soz || ''};
    g.isler.forEach(x => {
      if (x.tur === 'ders' && x.ders) v.isler.push({ders: x.ders, konu: x.konu || '', soru: +x.soru || 0});
      else if (x.tur === 'paragraf') v.isler.push({ders: 'Paragraf', konu: x.konu || '', soru: +x.soru || 0});
      else if (x.tur === 'odev') v.isler.push({ders: 'Ödevlerini yap', konu: x.konu || '', soru: 0});
      else if (x.tur === 'kitap') v.kitap = x.konu || '30-45 dakika';
      else if (x.tur === 'yazili' && x.ders) (x.ne === 'bugun' ? v.yazili : v.yarin).push(x.ders);
      else if (x.tur === 'not' && x.konu) v.isler.push({ders: 'Not', konu: x.konu, soru: 0});
    });
    if (g.mola) v.isler.push({ders: 'Mola', konu: g.mola, soru: 0});
    return v;
  }
  function pbOlusturucu(t, v) {                  // sunucu günü → oluşturucu günü
    const g = {t, isler: [], soz: (v && v.cumle) || '', mola: ''};
    ((v && v.isler) || []).forEach(x => {
      const d = kucukT(x.ders);
      if (d === 'mola') g.mola = x.konu;
      else if (d.startsWith('paragraf')) g.isler.push({tur: 'paragraf', konu: x.konu, soru: x.soru});
      else if (d.startsWith('ödevlerini') || d.startsWith('okul konular')) g.isler.push({tur: 'odev', konu: x.konu});
      else if (d === 'not') g.isler.push({tur: 'not', konu: x.konu});
      else g.isler.push({tur: 'ders', ders: PB_DERS.find(k => kucukT(k).startsWith(d.slice(0, 4))) || x.ders, konu: x.konu, soru: x.soru});
    });
    if (v && v.kitap) g.isler.push({tur: 'kitap', konu: v.kitap});
    ((v && v.yazili) || []).forEach(d => g.isler.push({tur: 'yazili', ders: d, ne: 'bugun'}));
    ((v && v.yarin) || []).forEach(d => g.isler.push({tur: 'yazili', ders: d, ne: 'yarin'}));
    return g;
  }
  const pbOzet = g => window.ObirProgram ? window.ObirProgram.ozet(pbSunucu(g)) : {p: 0, s: 0, z: 0, t: 0};
  const haftaAralik = (bas, son) => { const a = gn(bas), b = gn(son); return `${a.getDate()}${a.getMonth() === b.getMonth() ? '' : ' ' + AY[a.getMonth()]} – ${b.getDate()} ${AY[b.getMonth()]} ${b.getFullYear()}`; };

  async function prgCiz() {
    const g = bekle();
    try {
      const c = await iste('prg_liste');
      if (g !== gecerli) return;
      const yon = ben.kisi.roller.includes('yonetim');
      const kart = p => `<div class="kart"><div class="satir"><div><p>${p.bireysel ? 'Kişiye özel' : 'Sınıf programı'}${p.kim ? ` · ${esc(p.kim)}` : ''} · ${p.portal ? 'Portalda hazırlandı' : 'PDF'}</p>
          <h4>${esc(p.kime.join(', ') || '—')}</h4><p>${haftaAralik(p.hafta, iso((() => { const d = gn(p.hafta); d.setDate(d.getDate() + 6); return d; })()))} · ${esc(p.baslik)} · ${p.ogrenci} öğrenci</p></div>
          <span class="rozet ${p.sonuc ? 'iyi' : p.hafta > c.bugun ? 'orta' : ''}">${p.sonuc ? 'Kontrol edildi' : p.hafta > c.bugun ? 'Başlamadı' : 'Yayında'}</span></div>
          <div class="dugmeler">${p.gun ? `<button class="btn sari" data-pyaz="${esc(p.id)}">Yazdır</button><button class="btn sade" data-pkop="${esc(p.id)}">Kopyala</button>` : ''}${p.portal && !p.sonuc ? `<button class="btn sade" data-pduz="${esc(p.id)}">Düzenle</button>` : ''}${p.portal && !p.sonuc && (yon || p.kim === ben.kisi.ad) ? `<button class="btn sade" data-psil="${esc(p.id)}">Sil</button>` : ''}</div></div>`;
      ic().innerHTML = `<div class="satir" style="align-items:center;margin-bottom:12px"><h2 class="bas" style="margin:0">Çalışma programları</h2><div class="dugmeler" style="margin:0"><button class="btn sari" id="pkon">Program kontrolü</button><button class="btn sade" id="pyeni">Yeni program</button></div></div>
        ${c.programlar.map(kart).join('') || '<div class="bos">Henüz program yok.</div>'}`;
      ic().onclick = async e => {
        const y = e.target.closest('[data-pyaz]'), k = e.target.closest('[data-pkop]'), d = e.target.closest('[data-pduz]'), s = e.target.closest('[data-psil]');
        if (e.target.closest('#pkon')) pkCiz();
        else if (e.target.closest('#pyeni')) pbAc(c, null);
        else if (y) pbYazdir([y.dataset.pyaz], y);
        else if (k) pbAc(c, {kopya: k.dataset.pkop});
        else if (d) pbAc(c, {duzenle: d.dataset.pduz});
        else if (s && await sor('Program silinsin mi?', 'Öğrenciler bu haftanın programını artık görmez.', 'Sil')) { try { await iste('prg_sil', {id: s.dataset.psil}); bildir('Silindi'); prgCiz(); } catch (h) { bildir(h.message, true); } }
      };
    } catch (h) { hataCiz(g, h); }
  }
  // ---- program kontrolü ----
  // Koyu kısım = online test + soru havuzu (taban; sunucu da altına inmez). Öğretmen kitaplara bakıp sağa kaydırır; bırakınca kaydedilir.
  const pkSecim = {hafta: '', grup: '', kalan: false};
  async function pkCiz() {
    gecerli++; window.scrollTo(0, 0);
    const g = bekle();
    let c;
    try { c = await iste('prg_kontrol', {hafta: pkSecim.hafta}); } catch (h) { return hataCiz(g, h); }
    if (g !== gecerli) return;
    const L = c.ogrenciler, bul = o => L.find(x => x.oid === o), gl = [...new Map(L.map(x => [x.grup, x.grupAd])).entries()];
    if (!gl.some(x => x[0] === pkSecim.grup)) pkSecim.grup = '';
    const sinif = () => L.filter(x => !pkSecim.grup || x.grup === pkSecim.grup);
    const boya = (x, v) => `--t:${x.on}%;--v:${Math.max(v, x.on)}%`;
    const satir = x => {
      const v = typeof x.d === 'number' ? x.d : x.oto, bitti = x.d !== null, gel = x.d === 'gelmedi';
      return `<div class="ogr pk${bitti ? '' : ' isaretsiz'}" id="pk-${x.oid}"><div class="ad"><span>${esc(x.ad)}</span><output class="pk-y${bitti ? '' : ' oneri'}">${gel ? 'Gelmedi' : '%' + v}</output></div>
        <p>${esc(x.grupAd)}${x.bireysel ? ' · kişiye özel program' : ''} · ${bitti ? `Kontrol edildi${x.kim ? ` (${esc(x.kim)})` : ''}` : 'Kontrol edilmedi'}</p>
        ${x.hedef ? `<p><b>Online %${x.on}</b> (${x.test + x.havuz}/${x.hedef} soru: testte ${x.test}, havuzda ${x.havuz})${x.kitap ? ` · <b>Kitap ödevi yaklaşık %${x.oto - x.on}</b> (~${x.kitap} soru)` : ''}</p>`
          : '<p>Bu programda günlük soru sayısı yok; online yüzdesi hesaplanamaz.</p>'}
        ${gel ? '' : `<input class="pk-kaydir" type="range" min="0" max="100" step="1" value="${v}" data-pk="${x.oid}" style="${boya(x, v)}" aria-label="${esc(x.ad)}: program yapma yüzdesi, en az ${x.on}">`}
        ${x.oneri ? `<div class="pk-oneri"><span>Kontrolden sonra yeni kitap ödevi ya da online çalışma işlendi (yaklaşık +%${x.oneri - x.d}). Kontrolde saymadıysanız ekleyin.</span><button class="btn sari kucuk" data-pko="${x.oid}" data-v="${x.oneri}">%${x.oneri} yap</button>${x.d < x.on ? '' : `<button class="btn sade kucuk" data-pko="${x.oid}" data-v="${x.d}">%${x.d} kalsın</button>`}</div>` : ''}
        ${x.dersler.length ? `<details class="pk-ders"><summary>Ders ders</summary>${x.dersler.map(d => `<div><b>${esc(d.ad)}</b><span>${d.online}${d.kitap ? ` + ~${d.kitap} kitap` : ''} / ${d.hedef}</span></div>`).join('')}</details>` : ''}
        <div class="dugmeler">${bitti ? `<button class="btn sade kucuk" data-pkd="${x.oid}" data-v="geri">Geri al</button>` : `<button class="btn sari kucuk" data-pkd="${x.oid}" data-v="onay"><span>%${v}</span> onayla</button><button class="btn sade kucuk" data-pkd="${x.oid}" data-v="gelmedi">Gelmedi</button>`}</div></div>`;
    };
    const sayac = () => { const s = sinif(); el('pks').textContent = `${s.filter(x => x.d !== null).length}/${s.length} öğrenci kontrol edildi`; };
    const liste = () => {
      const s = sinif(), l = s.filter(x => !pkSecim.kalan || x.d === null || x.oneri);
      sayac();
      el('pkg').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === pkSecim.grup));
      el('pkk').setAttribute('aria-pressed', pkSecim.kalan);
      el('pkl').innerHTML = l.map(satir).join('') || `<div class="bos">${s.length ? 'Kontrol bekleyen öğrenci kalmadı.' : 'Bu hafta programı olan öğrenci yok.'}</div>`;
    };
    ic().innerHTML = `<button class="geri" id="geri">‹ Çalışma programları</button><h2 class="bas">Program kontrolü</h2>
      <p class="pk-acik">Online test ve soru havuzu programdan kendiliğinden düşer: çubuğun koyu kısmı, altına inilemez. Öğrencinin kitaplarına bakıp çubuğu sağa kaydırın; bırakınca kaydedilir.</p>
      ${c.haftalar.length ? `<div class="alan"><label for="pkh">Hafta</label><select id="pkh">${c.haftalar.map(h => `<option value="${h.t}"${h.t === c.hafta ? ' selected' : ''}>${haftaAralik(h.t, h.son)}</option>`).join('')}</select></div>` : ''}
      <div class="secim" id="pkg"><button type="button" data-g="">Hepsi</button>${gl.map(x => `<button type="button" data-g="${esc(x[0])}">${esc(x[1])}</button>`).join('')}</div>
      <div class="satir" style="align-items:center;margin:14px 0"><b id="pks" aria-live="polite"></b><div class="secim"><button type="button" id="pkk">Yalnız kalanlar</button></div></div><div id="pkl"></div>`;
    liste();
    const yenile = x => {
      const e = el('pk-' + x.oid); if (!e) return sayac();
      const acik = !!e.querySelector('details[open]');
      e.outerHTML = satir(x);
      const d = el('pk-' + x.oid).querySelector('details'); if (d) d.open = acik;
      sayac();
    };
    let sira = Promise.resolve();
    const kaydet = (oid, d) => { sira = sira.then(async () => {
      try {
        const r = await iste('prg_kontrol_yaz', {hafta: c.hafta, oid, d});
        if (g !== gecerli) return;
        Object.assign(bul(oid), r.ogrenci);
        bildir(r.yukseltildi ? `Online yüzdesi %${r.ogrenci.on}; altına inilemez` : d === null ? 'Geri alındı' : 'Kaydedildi');
      } catch (h) { if (g !== gecerli) return; bildir(h.message, true); }
      yenile(bul(oid));
    }); };
    if (el('pkh')) el('pkh').onchange = e => { pkSecim.hafta = e.target.value; pkCiz(); };
    el('pkl').oninput = e => {
      const r = e.target.closest('[data-pk]'); if (!r) return;
      const x = bul(r.dataset.pk), k = r.closest('.pk'), y = k.querySelector('.pk-y'), o = k.querySelector('[data-v=onay] span');
      if (+r.value < x.on) r.value = x.on;
      r.style.cssText = boya(x, +r.value); y.textContent = '%' + r.value; y.classList.remove('oneri'); if (o) o.textContent = '%' + r.value;
    };
    el('pkl').onchange = e => { const r = e.target.closest('[data-pk]'); if (r) kaydet(r.dataset.pk, Math.max(+r.value, bul(r.dataset.pk).on)); };
    ic().onclick = e => {
      const s = e.target.closest('[data-g]'), o = e.target.closest('[data-pko]'), d = e.target.closest('[data-pkd]');
      if (e.target.closest('#geri')) return prgCiz();
      if (e.target.closest('#pkk')) { pkSecim.kalan = !pkSecim.kalan; liste(); }
      else if (s) { pkSecim.grup = s.dataset.g; liste(); }
      else if (o) kaydet(o.dataset.pko, +o.dataset.v);
      else if (d) { const v = d.dataset.v; kaydet(d.dataset.pkd, v === 'geri' ? null : v === 'gelmedi' ? v : +el('pk-' + d.dataset.pkd).querySelector('[data-pk]').value); }
    };
  }
  // yazdırma: her öğrenci için hafta hafta sayfa, hepsi tek belgede (tarayıcının "PDF olarak kaydet"i tek PDF yapar)
  async function pbYazdir(idler, dugme) {
    if (!window.ObirProgram) return;
    if (dugme) dugme.disabled = true;
    const w = window.ObirProgram.pencereAc();
    if (!w) { if (dugme) dugme.disabled = false; return bildir('Tarayıcı yazdırma penceresini engelledi; açılır pencereye izin verin.', true); }
    try {
      const l = [];
      for (const id of idler) l.push(await iste('prg_yazdir', {id}));
      const ogr = new Map();
      l.forEach(c => c.ogrenciler.forEach(o => ogr.set(o.oid, o)));
      const sayfalar = [];
      [...ogr.values()].forEach(o => l.forEach(c => {
        if (!c.ogrenciler.some(x => x.oid === o.oid)) return;
        const p = c.program, gl = pbGunler(p.hafta, 7).map(t => ({t, v: c.gunler[t] || {isler: []}}));
        sayfalar.push(window.ObirProgram.sayfa({baslik: p.sinifAd, hafta: `${p.haftaTop > 1 ? p.haftaNo + '. Hafta · ' : ''}${haftaAralik(gl[0].t, gl[6].t)}`, ad: o.ad, sinif: o.grupAd,
          hoca: `${p.hoca || ben.kisi.ad} · Rehber Öğretmen`, not: p.not}, gl));
      }));
      if (!sayfalar.length) { w.close(); return bildir('Yazdırılacak öğrenci yok.', true); }
      window.ObirProgram.yazdir(sayfalar, l[0].program.baslik, w);
    } catch (h) { w.close(); bildir(h.message, true); }
    finally { if (dugme) dugme.disabled = false; }
  }
  async function pbAc(c, ne) {
    gecerli++;
    const pzt = (() => { const d = gn(ben.bugun); d.setDate(d.getDate() + (8 - no(d)) % 7 || 7); return iso(d); })();
    const B = {mod: 'sinif', grup: [], kisi: {}, sinif: '', liste: [], bas: pzt, hafta: 2, not: '', h: 0, gun: 0, haftalar: [], idler: [], oneri: [], kaynak: 'sablon'};
    const sinifNo = () => { const gl = c.gruplar.filter(x => B.grup.includes(x.grup)); return gl.length ? Math.max(...gl.map(x => x.sinif)) : (c.gruplar.find(x => x.grup === B.sinif) || {}).sinif || 7; };
    const doldur = kaynakGun => {                // haftaları baştan kur (şablon ya da kopya)
      B.haftalar = Array.from({length: B.hafta}, (_, h) => pbGunler(iso((() => { const d = gn(B.bas); d.setDate(d.getDate() + 7 * h); return d; })()), 7)
        .map(t => kaynakGun ? kaynakGun(t) : pbSablonGun(t, sinifNo())));
    };
    if (ne && (ne.kopya || ne.duzenle)) {
      try {
        const x = await iste('prg_ac', {id: ne.kopya || ne.duzenle}), p = x.program;
        const kopyaGun = t => { const kaynakT = pbGunler(p.hafta, 7).find(s => no(gn(s)) === no(gn(t))); return {...pbOlusturucu(t, x.gunler[kaynakT]), t}; };
        if (p.bireysel) { B.mod = 'kisi'; x.ogrenciler.forEach(o => { B.kisi[o.oid] = o.ad; }); } else B.grup = [...p.grup];
        B.not = p.not;
        if (ne.duzenle) { B.bas = p.hafta; B.hafta = 1; B.idler = [ne.duzenle]; doldur(t => pbOlusturucu(t, x.gunler[t])); }
        else { doldur(kopyaGun); B.kaynak = 'kopya'; }
      } catch (h) { return bildir(h.message, true); }
    } else doldur();
    const duzenleme = !!(ne && ne.duzenle);
    ic().innerHTML = `<button class="geri" id="geri">‹ Geri</button><h2 class="bas">${duzenleme ? 'Programı düzenle' : 'Yeni çalışma programı'}</h2><div class="pb">
      <div class="pb-sol"><div class="kart">
        <span class="et">Kime</span><div class="secim" id="pbm"><button type="button" data-m="sinif">Sınıflara</button><button type="button" data-m="kisi">Öğrenciye özel</button></div>
        <div id="pbk" style="margin-top:10px"></div>
        <div class="pb-satir"><div><label for="pbb">İlk gün</label><input type="date" id="pbb" value="${B.bas}"${duzenleme ? ' disabled' : ''}></div>
          <div${duzenleme ? ' hidden' : ''}><span class="et">Süre</span><div class="secim" id="pbh"><button type="button" data-h="1">1 hafta</button><button type="button" data-h="2">2 hafta</button></div></div>
          <div${duzenleme ? ' hidden' : ''}><label for="pbs">Başlangıç</label><select id="pbs"><option value="sablon">Sınıf şablonu</option><option value="bos">Boş başla</option>${
            c.programlar.filter(p => p.gun).slice(0, 12).map(p => `<option value="${esc(p.id)}">Kopyala: ${esc(p.kime.join(', '))} · ${esc(p.hafta.slice(8, 10) + '.' + p.hafta.slice(5, 7))}</option>`).join('')}</select></div></div>
      </div>
      <div class="pb-uyar" id="pbo" hidden></div>
      <div class="kart"><div class="pb-hafta" id="pbhs"></div><div class="pb-gunler" id="pbg"></div><div id="pbi"></div><div id="pbdl" hidden></div>
        <div class="pb-ekle" id="pbe">${Object.entries(PB_TUR).map(([k, v]) => `<button type="button" data-e="${k}">+ ${v}</button>`).join('')}</div>
        <div class="pb-satir"><div style="flex:1"><label for="pbz">Günün sözü</label><input id="pbz" maxlength="200"></div><div style="flex:1"><label for="pbl">Mola önerisi</label><input id="pbl" maxlength="160"></div></div>
        <div class="pb-top"><span id="pbta"></span><span><b id="pbt">0</b> soru · <span id="pbd"></span></span></div>
        <div class="dugmeler"><button class="btn sade" id="pbu">Bu günü haftanın diğer günlerine uygula</button></div></div>
      <div class="kart"><label for="pbn">Programın notu (isteğe bağlı)</label><input id="pbn" maxlength="300" placeholder="Örn. yazılı haftası için hafif tutuldu" value="${esc(B.not)}">
        <p class="uyari" id="pbx" role="alert"></p><div class="dugmeler"><button class="btn sari" id="pbk2">${duzenleme ? 'Değişiklikleri kaydet' : 'Programı yayınla'}</button></div></div></div>
      <div class="pb-sag"><h3 class="ara" style="margin-top:0">Yazdırma önizlemesi</h3><div class="ps-kap" id="pbon"></div></div></div>`;
    const u = m => { el('pbx').textContent = m; };
    const aktif = () => B.haftalar[B.h][B.gun];
    const satir = (x, j) => `<div class="pb-is"><select data-a="tur" data-j="${j}" aria-label="Tür">${Object.entries(PB_TUR).map(([k, v]) => `<option value="${k}"${k === x.tur ? ' selected' : ''}>${v}</option>`).join('')}</select>
      ${x.tur === 'ders' || x.tur === 'yazili' ? `<select data-a="ders" data-j="${j}" aria-label="Ders">${PB_DERS.map(d => `<option${d === x.ders ? ' selected' : ''}>${d}</option>`).join('')}</select>` : '<span class="pb-bos">—</span>'}
      ${x.tur === 'yazili' ? `<select data-a="ne" data-j="${j}" aria-label="Ne zaman"><option value="yarin"${x.ne !== 'bugun' ? ' selected' : ''}>Yarın yazılı</option><option value="bugun"${x.ne === 'bugun' ? ' selected' : ''}>Bugün yazılı</option></select>`
        : `<input data-a="konu" data-j="${j}"${x.tur === 'ders' ? ` list="pbkl${PB_DERS.indexOf(x.ders)}" aria-label="Konu"` : ''} value="${esc(x.konu || '')}" maxlength="160" placeholder="${{ders: 'Konu (örn. Konu tekrarı)', paragraf: 'Açıklama (isteğe bağlı)', kitap: 'Süre (örn. 30-45 dakika)', odev: 'Açıklama', not: 'Not'}[x.tur]}">`}
      ${x.tur === 'ders' || x.tur === 'paragraf' ? `<input type="number" min="0" max="500" data-a="soru" data-j="${j}" value="${+x.soru || ''}" placeholder="Soru" aria-label="Soru sayısı">` : '<span></span>'}
      <button type="button" class="pb-sil" data-sil="${j}" aria-label="Satırı sil">×</button></div>`;
    const konuListe = () => PB_DERS.map((d, i) => {        // ders satırında konu kutusuna öneriler: hazır ifadeler + deneme analizi + programda kullanılanlar
      const k = kucukT(d).slice(0, 4), l = new Set(['Konu tekrarı', 'Yeni konu çalışması', 'Eksik konu tekrarı', 'Deneme çözümü']);
      (B.oneri || []).forEach(o => { if (kucukT(o.ders).startsWith(k) && o.konu) l.add(o.konu); });
      B.haftalar.flat().forEach(g => g.isler.forEach(x => { if (x.tur === 'ders' && x.ders === d && x.konu) l.add(x.konu); }));
      return `<datalist id="pbkl${i}">${[...l].map(v => `<option value="${esc(v)}">`).join('')}</datalist>`;
    }).join('');
    const onizle = () => {
      if (!window.ObirProgram) return;
      const hs = B.haftalar[B.h], sn = sinifNo();
      el('pbon').innerHTML = window.ObirProgram.sayfa({baslik: `${sn}. Sınıf`, hafta: `${B.hafta > 1 ? B.h + 1 + '. Hafta · ' : ''}${haftaAralik(hs[0].t, hs[6].t)}`, ad: 'Öğrenci Adı', sinif: B.mod === 'sinif' ? (c.gruplar.find(x => x.grup === B.grup[0]) || {}).ad || '' : '',
        hoca: `${ben.kisi.ad} · Rehber Öğretmen`, not: el('pbn') ? el('pbn').value : ''}, hs.map(g => ({t: g.t, v: pbSunucu(g)})));
    };
    const topYaz = () => { const o = pbOzet(aktif()); el('pbt').textContent = o.t; el('pbd').textContent = `${o.p} paragraf + ${o.s} sayısal + ${o.z} sözel`; el('pbta').textContent = `${tarih(aktif().t)} toplam`; };
    const kimeCiz = () => {
      el('pbm').querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === B.mod));
      const sec = Object.keys(B.kisi).length;
      el('pbk').innerHTML = B.mod === 'sinif' ? `<div class="secim" id="pbgr">${c.gruplar.map(s => `<button type="button" data-v="${esc(s.grup)}" aria-pressed="${B.grup.includes(s.grup)}">${esc(s.ad)} <small>(${s.sayi})</small></button>`).join('')}</div>`
        : `<p style="font-weight:700;color:#55555d;font-size:14px;margin-bottom:6px">Sınıf seçip öğrencileri işaretleyin${sec ? ` · ${sec} öğrenci seçili` : ''}</p><div class="secim">${c.gruplar.map(s => `<button type="button" data-s="${esc(s.grup)}" aria-pressed="${B.sinif === s.grup}">${esc(s.ad)}</button>`).join('')}</div>
           <div class="secim" style="margin-top:8px">${B.liste.map(x => `<button type="button" data-k="${esc(x.oid)}" aria-pressed="${!!B.kisi[x.oid]}">${esc(x.ad)}</button>`).join('')}</div>${sec ? `<p style="font-weight:700;color:#55555d;font-size:13.5px;margin-top:6px">Seçilenler: ${esc(Object.values(B.kisi).join(', '))}</p>` : ''}`;
    };
    const ciz = () => {
      el('pbh').querySelectorAll('[data-h]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.h === B.hafta));
      el('pbhs').innerHTML = B.hafta > 1 ? `<div class="secim">${B.haftalar.map((h, i) => `<button type="button" data-hf="${i}" aria-pressed="${i === B.h}">${i + 1}. hafta · ${haftaAralik(h[0].t, h[6].t)}</button>`).join('')}</div>` : '';
      el('pbg').innerHTML = B.haftalar[B.h].map((g, i) => { const d = gn(g.t); return `<button type="button" data-g="${i}" aria-pressed="${i === B.gun}">${GUN[no(d)].slice(0, 3)}<small>${d.getDate()} ${AY[d.getMonth()].slice(0, 3)}</small></button>`; }).join('');
      el('pbi').innerHTML = (aktif().isler.map(satir).join('') || '<p class="pb-bos" style="padding:8px 0">Bu güne görev eklenmedi (dinlenme günü).</p>'); el('pbdl').innerHTML = konuListe();
      el('pbz').value = aktif().soz; el('pbl').value = aktif().mola;
      topYaz(); onizle();
    };
    const oneriGetir = async () => {
      const gl = B.mod === 'sinif' ? B.grup : [];
      if (!gl.length) { el('pbo').hidden = true; return; }
      try {
        const a = await iste('analiz'), gor = new Set(), l = [];
        a.kartlar.filter(k => gl.includes(k.grup) && k.ogrenciler.length).forEach(k => { const kk = k.ders + '|' + k.konu; if (!gor.has(kk) && l.length < 5) { gor.add(kk); l.push(k); } });
        el('pbo').hidden = !l.length;
        el('pbo').innerHTML = `<b>Deneme analizi: seçili sınıfların zayıf konuları</b><div class="secim">${l.map((k, i) => `<button type="button" data-on="${i}">+ ${esc(k.ders)} · ${esc(k.konu)} (${k.ogrenciler.length} öğrenci, %${k.ort})</button>`).join('')}</div><p>Dokununca seçili güne “konu tekrarı + 20 soru” olarak eklenir.</p>`;
        B.oneri = l; el('pbdl').innerHTML = konuListe();
      } catch (_) { el('pbo').hidden = true; }
    };
    kimeCiz(); ciz(); oneriGetir();
    el('geri').onclick = prgCiz;
    el('pbm').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { B.mod = b.dataset.m; kimeCiz(); oneriGetir(); onizle(); } };
    el('pbk').onclick = async e => {
      const v = e.target.closest('[data-v]'), s = e.target.closest('[data-s]'), k = e.target.closest('[data-k]');
      if (v) { const x = v.dataset.v; B.grup = B.grup.includes(x) ? B.grup.filter(y => y !== x) : [...B.grup, x]; kimeCiz(); oneriGetir(); if (B.kaynak === 'sablon' && !duzenleme) { doldur(); } ciz(); }
      if (k) { const x = B.liste.find(y => y.oid === k.dataset.k); if (B.kisi[x.oid]) delete B.kisi[x.oid]; else B.kisi[x.oid] = x.ad; kimeCiz(); }
      if (s) { B.sinif = s.dataset.s; B.liste = []; kimeCiz(); try { const r = await iste('prg_ogrenci', {grup: B.sinif}); if (B.sinif === s.dataset.s) { B.liste = r.ogrenciler; kimeCiz(); if (B.kaynak === 'sablon' && !duzenleme) { doldur(); ciz(); } } } catch (h) { u(h.message); } }
    };
    el('pbb').onchange = () => { if (!el('pbb').value) return; const eski = B.haftalar; B.bas = el('pbb').value; const yeni = B.haftalar; doldur(t => { const k = eski.flat().find(g => no(gn(g.t)) === no(gn(t))); return k ? {...JSON.parse(JSON.stringify(k)), t} : pbSablonGun(t, sinifNo()); }); B.h = 0; ciz(); };
    el('pbh').onclick = e => { const b = e.target.closest('[data-h]'); if (!b) return; B.hafta = +b.dataset.h; const eski = B.haftalar; doldur(t => { const k = eski.flat().find(g => no(gn(g.t)) === no(gn(t))); return k ? {...JSON.parse(JSON.stringify(k)), t} : pbSablonGun(t, sinifNo()); }); B.h = Math.min(B.h, B.hafta - 1); ciz(); };
    el('pbs').onchange = async () => {
      const v = el('pbs').value;
      if (v === 'sablon') { B.kaynak = 'sablon'; doldur(); }
      else if (v === 'bos') { B.kaynak = 'bos'; doldur(t => ({t, isler: [], soz: '', mola: ''})); }
      else { try { const x = await iste('prg_ac', {id: v}); B.kaynak = 'kopya'; doldur(t => { const kt = pbGunler(x.program.hafta, 7).find(s => no(gn(s)) === no(gn(t))); return {...pbOlusturucu(t, x.gunler[kt]), t}; }); } catch (h) { return u(h.message); } }
      ciz();
    };
    el('pbhs').onclick = e => { const b = e.target.closest('[data-hf]'); if (b) { B.h = +b.dataset.hf; ciz(); } };
    el('pbg').onclick = e => { const b = e.target.closest('[data-g]'); if (b) { B.gun = +b.dataset.g; ciz(); } };
    el('pbo').onclick = e => { const b = e.target.closest('[data-on]'); if (!b) return; const k = B.oneri[+b.dataset.on]; const l = aktif().isler, j = l.findIndex(x => x.tur === 'kitap');
      l.splice(j < 0 ? l.length : j, 0, {tur: 'ders', ders: PB_DERS.find(d => kucukT(d).startsWith(kucukT(k.ders).slice(0, 4))) || k.ders, konu: k.konu, soru: 20}); ciz(); bildir(`${tarih(aktif().t)} gününe eklendi`); };
    el('pbe').onclick = e => { const b = e.target.closest('[data-e]'); if (!b) return; const t = b.dataset.e;
      aktif().isler.push({tur: t, ders: t === 'ders' || t === 'yazili' ? 'Türkçe' : '', konu: {ders: 'Konu tekrarı', kitap: '30-45 dakika', odev: 'Okul konularını tekrar et'}[t] || '', soru: {ders: 25, paragraf: 20}[t] || '', ne: 'yarin'}); ciz(); };
    el('pbi').onclick = e => { const b = e.target.closest('[data-sil]'); if (b) { aktif().isler.splice(+b.dataset.sil, 1); ciz(); } };
    const alanYaz = e => { const t = e.target, j = t.dataset.j; if (j === undefined) return; const x = aktif().isler[+j]; x[t.dataset.a] = t.value;
      if (t.dataset.a === 'tur') { if ((x.tur === 'ders' || x.tur === 'yazili') && !x.ders) x.ders = 'Türkçe'; return ciz(); }
      if (t.dataset.a === 'ders' || t.dataset.a === 'ne') return ciz();
      topYaz(); onizle(); };
    el('pbi').onchange = alanYaz; el('pbi').oninput = e => { if (e.target.tagName === 'INPUT') alanYaz(e); };
    el('pbz').oninput = () => { aktif().soz = el('pbz').value; onizle(); };
    el('pbl').oninput = () => { aktif().mola = el('pbl').value; onizle(); };
    el('pbn').oninput = onizle;
    el('pbu').onclick = async () => { if (!await sor('Diğer günlere uygulansın mı?', `${tarih(aktif().t)} günündeki görevler bu haftanın diğer günlerine kopyalanır (söz ve mola korunur).`, 'Uygula')) return;
      const k = JSON.stringify(aktif().isler); B.haftalar[B.h].forEach((g, i) => { if (i !== B.gun) g.isler = JSON.parse(k); }); ciz(); bildir('Uygulandı'); };
    el('pbk2').onclick = async () => {
      const kisiler = Object.keys(B.kisi);
      if (B.mod === 'sinif' ? !B.grup.length : !kisiler.length) return u(B.mod === 'sinif' ? 'Sınıf seçin.' : 'Öğrenci seçin.');
      const bosGun = B.haftalar.findIndex(h => !h.some(g => g.isler.length));
      if (bosGun >= 0) return u(`${bosGun + 1}. haftada hiç görev yok.`);
      u('');
      const kime = B.mod === 'sinif' ? B.grup.map(x => (c.gruplar.find(y => y.grup === x) || {}).ad || x).join(', ') : Object.values(B.kisi).join(', ');
      const n = B.mod === 'sinif' ? c.gruplar.filter(x => B.grup.includes(x.grup)).reduce((a, x) => a + x.sayi, 0) : kisiler.length;
      if (!await sor(duzenleme ? 'Değişiklikler kaydedilsin mi?' : 'Program yayınlansın mı?', `${kime} · ${haftaAralik(B.haftalar[0][0].t, B.haftalar[B.hafta - 1][6].t)} · ${n} öğrenci. Öğrenciler portalda “Bugünün programı” olarak görür.`, duzenleme ? 'Kaydet' : 'Yayınla')) return;
      el('pbk2').disabled = true;
      try {
        const r = await iste('prg_kaydet', {grup: B.mod === 'sinif' ? B.grup : [], oidler: B.mod === 'kisi' ? kisiler : [], sinifAd: `${sinifNo()}. Sınıf`, not: el('pbn').value.trim(),
          haftalar: B.haftalar.map((h, i) => ({id: B.idler[i] || '', bas: h[0].t, gunler: Object.fromEntries(h.map(g => [g.t, pbSunucu(g)]))}))});
        bildir(duzenleme ? 'Kaydedildi' : 'Program yayınlandı');
        if (await sor('Yazdırmak ister misiniz?', `Her öğrenci için ${B.hafta > 1 ? 'iki' : 'bir'} sayfa, adıyla birlikte tek belgede hazırlanır.`, 'Yazdır')) pbYazdir(r.idler);
        prgCiz();
      } catch (h) { u(h.message); el('pbk2').disabled = false; }
    };
  }

  // ---------------- deneme analizi ----------------
  // Son denemelerde %60 altında kalan konular (ortak eksik ya da ciddi düşüş). Önlem alınca kart işaretlenir; sonraki denemede sonuç görünür.
  const ONLEM_ACIKLAMA = {etut: 'Etüt isteği yönetime gider. Günü kesinleşince seçilen öğrencilerin portalında görünür; buradaki tarih öneridir.', tekrar: 'Sınıfta tekrar tarihi öğrencilerin portalında görünür.',
    havuz: 'Seçilen öğrencilerin portalında bu konu en üstte “Hocanız önerdi” olarak görünür ve soru havuzundan çalışırlar.', kitap: 'Kitap ödevini “Kitap Ödevi” sekmesinden ayrıca verin; burada önlem olarak işaretlenir.',
    veli: 'Veliyle yapılan görüşme kayda geçer.'};
  async function analizCiz(sadece = false) {
    const g = bekle();
    try {
      const c = await iste('analiz');
      if (g !== gecerli) return;
      const yon = ben.kisi.roller.includes('yonetim');
      const kart = k => `<div class="kart an"><div class="satir"><div><p>${esc(k.grupAd)} · ${esc(k.ders)} · ${esc(k.sinav)}</p><h4>${esc(k.konu)}</h4>
          <p>${k.ogrenciler.length ? `${k.ogrenciler.length} öğrenci %60'ın altında${k.ort !== null ? ` · ortalama %${k.ort}` : ''}${!k.ortak ? ' · ciddi düşüş' : ''}` : 'Şu an %60 altında öğrenci yok'}</p></div>
          <span class="rozet ${k.onlem ? 'iyi' : k.ogrenciler.length ? 'kotu' : ''}">${k.onlem ? esc(k.onlem.turAd) : k.ogrenciler.length ? 'Önlem bekliyor' : 'Takip'}</span></div>
        ${k.ogrenciler.length ? `<div class="an-ogr">${k.ogrenciler.map(o => `<span class="${o.basari <= 25 ? 'cok' : ''}">${esc(o.ad)} <b>${o.dogru}/${o.soru}</b></span>`).join('')}</div>` : ''}
        ${k.onlem ? `<p class="an-not"><b>${esc(k.onlem.turAd)}</b>${k.onlem.tarih ? ` · ${tarih(k.onlem.tarih)}` : ''}${k.onlem.saat ? ' ' + esc(k.onlem.saat.replace(':', '.')) : ''} · ${k.onlem.sayi} öğrenci · ${esc(k.onlem.kim)}${k.onlem.not ? ` · ${esc(k.onlem.not)}` : ''}</p>` : ''}
        ${k.onceki ? `<p class="an-not sonuc">Önceki önlem (${esc(k.onceki.turAd)}${k.onceki.kim ? ', ' + esc(k.onceki.kim) : ''}): ${k.onceki.sonra !== null ? `<b>%${k.onceki.once} → %${k.onceki.sonra}</b>` : 'sonraki denemenin sonucu bekleniyor'}</p>` : ''}
        ${k.ogrenciler.length || k.onlem ? `<div class="dugmeler"><button class="btn ${k.onlem ? 'sade' : 'sari'}" data-onlem="${esc(k.kart)}">${k.onlem ? 'Önlemi düzenle' : 'Önlem al'}</button>${k.onlem && (k.onlem.benim || yon) ? `<button class="btn sade" data-osil="${esc(k.onlem.anahtar)}">Önlemi kaldır</button>` : ''}</div>` : ''}</div>`;
      const l = c.kartlar.filter(k => !sadece || (!k.onlem && k.ogrenciler.length));
      ic().innerHTML = `<h2 class="bas">Deneme analizi</h2><p style="font-weight:700;color:#55555d;margin-bottom:12px">Son 3 denemede %60'ın altında kalan konular. Önlem aldığınızda kart işaretlenir; bir sonraki denemede aynı öğrencilerin sonucunu burada görürsünüz.</p>
        <div class="secim" id="afl" style="margin-bottom:14px"><button type="button" data-f="0" aria-pressed="${!sadece}">Hepsi (${c.kartlar.length})</button><button type="button" data-f="1" aria-pressed="${sadece}">Önlem bekleyen (${c.bekleyen})</button></div>
        ${l.map(kart).join('') || `<div class="bos">${sadece ? 'Önlem bekleyen konu yok.' : 'Deneme sonuçlarına göre şu an bildirim yok.'}</div>`}`;
      ic().onclick = async e => {
        const f = e.target.closest('[data-f]'), o = e.target.closest('[data-onlem]'), s = e.target.closest('[data-osil]');
        if (f) analizCiz(f.dataset.f === '1');
        else if (o) onlemFormu(c.kartlar.find(x => x.kart === o.dataset.onlem), c.turler, sadece);
        else if (s && await sor('Önlem kaldırılsın mı?', 'Kart yeniden “Önlem bekliyor” olur.', 'Kaldır')) { try { await iste('onlem_sil', {anahtar: s.dataset.osil}); bildir('Kaldırıldı'); analizCiz(sadece); } catch (h) { bildir(h.message, true); } }
      };
    } catch (h) { hataCiz(g, h); }
  }
  function onlemFormu(k, turler, sadece) {
    const yarin = (() => { const d = gn(ben.bugun); d.setDate(d.getDate() + 1); return iso(d); })();
    const f = {tur: k.onlem ? k.onlem.tur : k.havuzlu ? 'havuz' : 'etut', sec: new Set(k.ogrenciler.map(o => o.oid))};
    pencere.innerHTML = `<h2>Önlem al</h2><p>${esc(k.grupAd)} · ${esc(k.ders)} · ${esc(k.konu)}</p>
      <div class="alan"><span class="et">Önlem</span><div class="secim" id="ot">${Object.entries(turler).filter(([t]) => t !== 'havuz' || k.havuzlu).map(([t, a]) => `<button type="button" data-t="${t}">${esc(a)}</button>`).join('')}</div><p id="oac" style="font-weight:700;color:#55555d;margin-top:6px;font-size:14px"></p></div>
      <div class="alan" id="otz"><label for="otr">Tarih</label><input type="date" id="otr" value="${k.onlem && k.onlem.tarih ? k.onlem.tarih : yarin}"><label for="osa" id="osal">Saat</label><input type="time" id="osa" value="${k.onlem ? esc(k.onlem.saat) : ''}"></div>
      ${k.ogrenciler.length ? `<div class="alan"><span class="et">Öğrenciler</span><div class="secim" id="oog">${k.ogrenciler.map(o => `<button type="button" data-o="${esc(o.oid)}">${esc(o.ad)}</button>`).join('')}</div></div>` : ''}
      <div class="alan"><label for="ono">Not (isteğe bağlı)</label><input type="text" id="ono" maxlength="300" autocomplete="off" value="${k.onlem ? esc(k.onlem.not) : ''}"></div>
      <p class="uyari" id="ou" role="alert"></p><div class="dugmeler"><button class="btn sari" id="okay">Kaydet</button><button class="btn sade" id="okap">Vazgeç</button></div>`;
    const ciz = () => {
      pencere.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === f.tur));
      pencere.querySelectorAll('[data-o]').forEach(b => b.setAttribute('aria-pressed', f.sec.has(b.dataset.o)));
      el('otz').hidden = !['etut', 'tekrar'].includes(f.tur);
      el('osa').hidden = el('osal').hidden = f.tur !== 'etut';
      el('oac').textContent = ONLEM_ACIKLAMA[f.tur] || '';
    };
    pencere.onclick = async e => {
      const t = e.target.closest('[data-t]'), o = e.target.closest('[data-o]');
      if (t) { f.tur = t.dataset.t; ciz(); }
      if (o) { const v = o.dataset.o; if (f.sec.has(v)) f.sec.delete(v); else f.sec.add(v); ciz(); }
      if (e.target.closest('#okap')) pencere.close();
      if (e.target.closest('#okay')) {
        if (k.ogrenciler.length && !f.sec.size) return el('ou').textContent = 'En az bir öğrenci seçin.';
        if (['etut', 'tekrar'].includes(f.tur) && !el('otr').value) return el('ou').textContent = 'Tarihi seçin.';
        el('okay').disabled = true;
        try { await iste('onlem_yaz', {kart: k.kart, tur: f.tur, tarih: el('otr').value, saat: el('osa').value, not: el('ono').value.trim(), ogrenciler: [...f.sec]}); pencere.close(); bildir('Önlem kaydedildi'); analizCiz(sadece); }
        catch (h) { el('ou').textContent = h.message; el('okay').disabled = false; }
      }
    };
    pencere.addEventListener('close', () => { pencere.onclick = null; }, {once: true});
    ciz();
    pencere.showModal();
  }

  // ---------------- etütler ----------------
  // Bekleyenler (günü verilmemiş istekler) → Planlananlar → Geçmiş. Günü ve saati yönetim verir; öğretmen istek bırakır, kendi etüdünün yoklamasını alır.
  let etBol = null, etHoca = '';
  const nokta = s => String(s || '').replace(':', '.');
  const sdk = s => +s.slice(0, 2) * 60 + +s.slice(3, 5), dks = n => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
  const gunEk = (t, n) => { const d = gn(t); d.setDate(d.getDate() + n); return iso(d); };
  const etIsteyen = (c, e) => e.isteyen ? `${c.isteyenler[e.isteyen] || ''}${(e.talepler || []).length ? ` (${e.ogr.filter(o => e.talepler.includes(o.oid)).map(o => o.ad).join(', ')})` : ''}` : '';
  function etutKart(c, e, gecmis) {
    const gunu = e.durum === 'planli' && e.tarih <= c.bugun, al = gunu && (c.planlar || e.benim);
    const hb = e.ogr.filter(o => o.haber).length;
    const og = al ? `<div class="et-yok">${e.ogr.map(o => `<div><span>${esc(o.ad)}<small>${esc(o.grupAd)}</small></span><span class="et-iki">${[['geldi', 'Geldi'], ['gelmedi', 'Gelmedi']].map(d => `<button class="s-${d[0]}" data-yok="${esc(e.id)}" data-o="${esc(o.oid)}" data-d="${d[0]}" aria-pressed="${o.d === d[0]}">${d[1]}</button>`).join('')}</span>${o.d === 'gelmedi' ? (o.tekrar ? '<em>Yeniden bekleyenlere alındı</em>' : `<button class="btn sade kucuk et-tek" data-tek="${esc(e.id)}" data-o="${esc(o.oid)}">Yeniden bekleyenlere al</button>`) : ''}</div>`).join('')}</div>`
      : `<div class="an-ogr">${e.ogr.map(o => `<span class="${o.d === 'gelmedi' ? 'cok' : ''}">${esc(o.ad)} <b>${esc(o.grupAd)}</b>${o.d ? ` · ${o.d === 'geldi' ? 'geldi' : 'gelmedi'}` : ''}</span>`).join('')}</div>`;
    const isaretsiz = gunu && e.ogr.some(o => !o.d);
    const rz = e.durum === 'bekliyor' ? '<span class="rozet kotu">Gün bekliyor</span>' : isaretsiz ? '<span class="rozet orta">Yoklama bekliyor</span>' : gunu ? (e.ogr.some(o => o.d === 'geldi') ? '<span class="rozet iyi">Yapıldı</span>' : '<span class="rozet kotu">Gelmedi</span>') : '';
    const d = [];
    if (c.planlar) d.push(`<button class="btn ${e.durum === 'bekliyor' ? 'sari' : 'sade'}" data-duz="${esc(e.id)}">${e.durum === 'bekliyor' ? 'Planla' : 'Değiştir'}</button>`);
    else if (e.durum === 'bekliyor' && e.istegim) d.push(`<button class="btn sade" data-duz="${esc(e.id)}">Düzenle</button>`);
    if (c.veli && e.durum === 'planli' && !gecmis) d.push(`<button class="btn ${hb < e.ogr.length ? 'sari' : 'sade'}" data-vel="${esc(e.id)}">${hb < e.ogr.length ? `Veliye haber ver${hb ? ` (${hb}/${e.ogr.length})` : ''}` : 'Veliye haber verildi ✓'}</button>`);
    if (c.planlar && e.durum === 'planli' && !gecmis && !e.benim) d.push(`<button class="btn ${e.hocaHaber ? 'sade' : 'sari'}" data-hab="${esc(e.id)}">${e.hocaHaber ? 'Öğretmene haber verildi ✓' : 'Öğretmene haber ver'}</button>`);
    if (c.planlar || (e.durum === 'bekliyor' && e.istegim)) d.push(`<button class="btn sade" data-esil="${esc(e.id)}">Sil</button>`);
    return `<div class="kart et"><div class="satir"><div>${e.durum === 'planli' ? `<b class="et-saat">${nokta(e.bas)} – ${nokta(e.bit)}</b>` : ''}<h4>${esc(e.ders)}${e.konu ? ` · ${esc(e.konu)}` : ''}</h4>
      <p>${e.hocaAd ? esc(e.hocaAd) : 'Öğretmen seçilmedi'}${etIsteyen(c, e) ? ` · İsteyen: ${esc(etIsteyen(c, e))}` : ''}</p></div>${rz}</div>${og}
      ${e.sebep ? `<p class="an-not"><b>Kurum içi not:</b> ${esc(e.sebep)}</p>` : ''}${e.durum === 'bekliyor' && e.istek ? `<p class="an-not">Önerilen gün: ${tarih(e.istek.tarih)}${e.istek.saat ? ' ' + nokta(e.istek.saat) : ''}${e.kimAd ? ` · ${esc(e.kimAd)}` : ''}</p>` : ''}
      ${d.length ? `<div class="dugmeler">${d.join('')}</div>` : ''}</div>`;
  }
  async function etutCiz() {
    const g = bekle();
    let c;
    try { c = await iste('etut_liste'); } catch (h) { return hataCiz(g, h); }
    if (g !== gecerli) return;
    const ciz = () => {
      const uy = e => !etHoca || e.hoca === etHoca;
      const bek = c.etutler.filter(e => e.durum === 'bekliyor' && uy(e)), pl = c.etutler.filter(e => e.durum === 'planli' && uy(e));
      // yoklaması eksik geçmiş etüt, işaretlenene kadar Planlananlar'ın başında durur
      const acik = pl.filter(e => e.tarih >= c.bugun || (e.tarih >= gunEk(c.bugun, -14) && e.ogr.some(o => !o.d))), gec = pl.filter(e => !acik.includes(e)).reverse();
      if (etBol === null) etBol = c.planlar && bek.length ? 'bek' : 'pl';
      const gunler = l => { const b = []; l.forEach(e => { if (!b.length || b[b.length - 1][0] !== e.tarih) b.push([e.tarih, []]); b[b.length - 1][1].push(e); }); return b.map(([t, x]) => `<h3 class="ara">${tarih(t)}${t === c.bugun ? ' · Bugün' : ''}</h3>${x.map(e => etutKart(c, e, etBol === 'gec')).join('')}`).join(''); };
      const hl = c.planlar ? c.hocalar.filter(h => c.etutler.some(e => e.hoca === h.pid)) : [];
      const ad = {bek: 'Bekleyenler', pl: 'Planlananlar', gec: 'Geçmiş'};
      ic().innerHTML = `<div class="satir" style="align-items:center;margin-bottom:12px"><h2 class="bas" style="margin:0">Etütler</h2><button class="btn sari" id="eyeni">${c.planlar ? 'Etüt planla' : 'Etüt iste'}</button></div>
        ${baskiBas(`Etütler · ${ad[etBol]}${etHoca ? ' · ' + (hl.find(h => h.pid === etHoca) || {ad: ''}).ad : ''}`)}
        <div class="filtre"><div class="secim">${[['bek', bek.length], ['pl', acik.length], ['gec', gec.length]].map(x => `<button type="button" data-bol="${x[0]}" aria-pressed="${x[0] === etBol}">${ad[x[0]]} (${x[1]})</button>`).join('')}</div>
        ${hl.length > 1 ? `<select id="ehoca" aria-label="Öğretmen"><option value="">Tüm öğretmenler</option>${hl.map(h => `<option value="${esc(h.pid)}"${h.pid === etHoca ? ' selected' : ''}>${esc(h.ad)}</option>`).join('')}</select>` : ''}<button class="btn sade kucuk sag" id="eyaz">PDF / Yazdır</button></div>
        ${etBol === 'bek' ? bek.map(e => etutKart(c, e)).join('') || '<div class="bos">Gün bekleyen etüt yok.</div>' : etBol === 'pl' ? gunler(acik) || '<div class="bos">Planlanmış etüt yok.</div>' : gunler(gec) || '<div class="bos">Son 60 günde geçmiş etüt yok.</div>'}`;
      if (el('ehoca')) el('ehoca').onchange = () => { etHoca = el('ehoca').value; ciz(); };
    };
    const yenile = async m => { try { c = await iste('etut_liste'); } catch (h) { return bildir(h.message, true); } if (g === gecerli) { const y = window.scrollY; ciz(); window.scrollTo(0, y); if (m) bildir(m); } };
    let mesgul = false;
    ic().onclick = async e => {
      const t = s => e.target.closest(s), bul = id => c.etutler.find(x => x.id === id);
      let b;
      if (t('#eyeni')) return etutForm(c, null);
      if (t('#eyaz')) return yazdir();
      if ((b = t('[data-bol]'))) { etBol = b.dataset.bol; return ciz(); }
      if ((b = t('[data-duz]'))) return etutForm(c, bul(b.dataset.duz));
      if ((b = t('[data-vel]'))) return etutVeli(b.dataset.vel, yenile);
      if ((b = t('[data-hab]'))) return etutHoca(b.dataset.hab, yenile);
      if (mesgul) return;
      const yap = async (islem, ek, m) => { mesgul = true; try { await iste(islem, ek); await yenile(m); } catch (h) { bildir(h.message, true); } mesgul = false; };
      if ((b = t('[data-yok]'))) return yap('etut_yoklama', {id: b.dataset.yok, oid: b.dataset.o, d: b.getAttribute('aria-pressed') === 'true' ? null : b.dataset.d});
      if ((b = t('[data-tek]'))) return yap('etut_tekrar', {id: b.dataset.tek, oid: b.dataset.o}, 'Yeniden bekleyenlere alındı');
      if ((b = t('[data-esil]'))) { const x = bul(b.dataset.esil); if (await sor('Etüt silinsin mi?', `${x.ders}${x.konu ? ' · ' + x.konu : ''} · ${x.ogr.map(o => o.ad).join(', ')}. ${x.ogr.some(o => o.haber) ? 'Velisine haber verilmişti; iptali ayrıca bildirin.' : 'Geri alınamaz.'}`, 'Sil')) yap('etut_sil', {id: x.id}, 'Silindi'); }
    };
    ciz();
  }
  // veliye hazır WhatsApp mesajı: gönderen kişi basar, portal kendiliğinden mesaj göndermez
  async function etutVeli(id, sonra) {
    let c;
    try { c = await iste('etut_veli', {id}); } catch (h) { return bildir(h.message, true); }
    const ciz = () => { pencere.innerHTML = `<h2>Veliye haber ver</h2><p>WhatsApp hazır mesajla açılır; gönderdikten sonra işaretleyin.</p>${c.ogrenciler.map(o => `<div class="ogr" style="margin-top:10px"><div class="ad"><span>${esc(o.ad)}</span>${o.haber ? '<span class="rozet iyi">Haber verildi</span>' : ''}</div><div class="velis">${o.veli.map(v => `<div class="veli"><span>${esc(v.ad || 'Veli')}</span><a class="btn wa kucuk" href="${esc(v.wa)}" target="_blank" rel="noopener">WhatsApp</a></div>`).join('') || '<p class="kim">Kayıtlı veli telefonu yok.</p>'}<button class="btn sade kucuk" data-h="${esc(o.oid)}">${o.haber ? 'İşareti kaldır' : 'Haber verdim, işaretle'}</button></div></div>`).join('')}
      ${c.mesaj ? `<p class="kim" style="white-space:pre-line;margin-top:12px"><b>Örnek mesaj:</b>\n${esc(c.mesaj)}</p>` : ''}<div class="dugmeler"><button class="btn sari" data-kapat="1">Tamam</button></div>`; };
    pencere.onclick = async e => {
      const b = e.target.closest('[data-h]');
      if (e.target.closest('[data-kapat]')) return pencere.close();
      if (!b || b.disabled) return;
      b.disabled = true;
      const o = c.ogrenciler.find(x => x.oid === b.dataset.h);
      try { await iste('etut_haber', {id, oid: o.oid, geri: !!o.haber}); o.haber = o.haber ? '' : ben.kisi.ad; } catch (h) { bildir(h.message, true); }
      ciz();
    };
    pencere.addEventListener('close', () => { pencere.onclick = null; sonra(); }, {once: true});
    ciz(); pencere.showModal();
  }
  // aynısı etüdü yapacak öğretmen için; numara bir kez girilir, girilmezse WhatsApp'ta kişi elle seçilir
  // on: 'etut_hoca' ya da özel ders telafisi için 'ozd_telafi_hoca'
  async function etutHoca(id, sonra, on = 'etut_hoca') {
    let c, duz = false;
    try { c = await iste(on, {id}); } catch (h) { return bildir(h.message, true); }
    const ciz = () => { pencere.innerHTML = `<h2>Öğretmene haber ver</h2><p>WhatsApp hazır mesajla açılır; gönderdikten sonra işaretleyin.</p>
      <div class="ogr" style="margin-top:10px"><div class="ad"><span>${esc(c.ad)}</span>${c.haber ? '<span class="rozet iyi">Haber verildi</span>' : ''}</div>
        <div class="velis"><div class="veli"><span>${c.tel ? esc(c.tel) : 'Numara kayıtlı değil; WhatsApp’ta kişiyi siz seçersiniz.'}</span><a class="btn wa kucuk" href="${esc(c.wa)}" target="_blank" rel="noopener">WhatsApp</a></div>
        <button class="btn sade kucuk" data-hh="1">${c.haber ? 'İşareti kaldır' : 'Haber verdim, işaretle'}</button>${c.tel && !duz ? ' <button class="btn sade kucuk" data-hd="1">Numarayı değiştir</button>' : ''}</div></div>
      ${!c.tel || duz ? `<div class="alan" style="margin-top:12px"><label for="htel">Cep telefonu (bir kez kaydedin, sonra hep hazır gelir)</label><input type="text" inputmode="tel" id="htel" maxlength="20" autocomplete="off" placeholder="05xx xxx xx xx" value="${esc(c.tel)}"><button class="btn sade kucuk" data-hk="1" style="margin-top:8px">Numarayı kaydet</button></div><p class="uyari" id="hu" role="alert"></p>` : ''}
      <p class="kim" style="white-space:pre-line;margin-top:12px"><b>Mesaj:</b>\n${esc(c.mesaj)}</p><div class="dugmeler"><button class="btn sari" data-kapat="1">Tamam</button></div>`; };
    pencere.onclick = async e => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.kapat) return pencere.close();
      if (b.dataset.hd) { duz = true; ciz(); return el('htel').focus(); }
      if (!b.dataset.hh && !b.dataset.hk) return;
      b.disabled = true;
      try {
        if (b.dataset.hk) { c = await iste(on + '_tel', {id, tel: el('htel').value.trim()}); duz = false; }
        else c = await iste(on + '_haber', {id, geri: !!c.haber});
        ciz();
      } catch (h) { b.disabled = false; if (b.dataset.hk) el('hu').textContent = h.message; else bildir(h.message, true); }
    };
    const kapandi = () => { if (pencere.open) return; pencere.removeEventListener('close', kapandi); pencere.onclick = null; sonra(); };      // önceki pencerenin geciken 'close' olayı sayılmaz
    pencere.addEventListener('close', kapandi);
    ciz(); pencere.showModal();
  }
  function etutForm(c, e) {
    const g = ++gecerli;
    const ogr = new Map(c.ogrenciler.map(o => [o.oid, o]));
    const r = ben.kisi.roller, i0 = e && e.istek && e.istek.tarih >= c.bugun ? e.istek : null;
    const f = {og: new Set(e ? e.ogr.map(o => o.oid) : []), ders: e ? e.ders : c.dersler.length === 1 ? c.dersler[0] : '', isteyen: e ? e.isteyen || '' : c.planlar ? '' : r.includes('rehberlik') ? 'rehberlik' : 'ogretmen', tl: new Set(e ? e.talepler || [] : []),
      hoca: e ? e.hoca : '', tum: false, tarih: e ? e.tarih : '', bas: e ? e.bas : '', bit: e ? e.bit : '', sure: e && e.bas ? sdk(e.bit) - sdk(e.bas) : 30, grup: '', aralik: null};
    f.hafta = haftaBas(f.tarih || (i0 ? i0.tarih : c.bugun));
    if (e && e.ogr.length) f.grup = (ogr.get(e.ogr[0].oid) || {}).grup || '';
    const gruplar = [...new Map(c.ogrenciler.map(o => [o.grup, o.grupAd]))];
    let bos = null, bosNo = 0;
    const ac1 = (d, id, v, yer, n) => `<div class="alan"><label for="${id}">${d}</label><input type="text" id="${id}" maxlength="${n}" autocomplete="off" placeholder="${yer}" value="${esc(v)}"></div>`;
    window.scrollTo(0, 0);
    ic().innerHTML = `<button class="geri" id="egeri">‹ Etütler</button><h2 class="bas">${e && e.durum === 'planli' ? 'Etüdü değiştir' : c.planlar ? 'Etüt planla' : 'Etüt iste'}</h2>
      <div class="kart"><div class="alan"><span class="et">Öğrenciler</span><select id="egr" aria-label="Sınıf"><option value="">Sınıf seçin</option>${gruplar.map(x => `<option value="${esc(x[0])}"${x[0] === f.grup ? ' selected' : ''}>${esc(x[1])}</option>`).join('')}</select><div class="secim et-sec" id="eog"></div><p class="et-secili" id="esec"></p></div>
        <div class="alan" style="margin-bottom:0"><span class="et">Ders</span><div class="secim" id="eds"></div></div></div>
      <div class="kart">${ac1('Konu', 'ekonu', e ? e.konu : '', 'Örnek: Üslü ifadeler', 160)}
        <div class="alan"><span class="et">Etüdü isteyen</span><div class="secim" id="eis"></div><div id="etl"></div></div>
        ${ac1('Kurum içi not (veli ve öğrenci görmez)', 'eseb', e ? e.sebep : '', 'Örnek: Yazılısı düşük', 300)}</div>
      ${c.planlar ? `<div class="kart"><div class="alan"><span class="et">Öğretmen</span><div class="secim" id="eho"></div></div><div id="ebos"></div></div>`
        : `<div class="kart"><p style="margin-bottom:12px">Günü ve saati yönetim kesinleştirir. Uygun gördüğünüz günü önerebilirsiniz.</p><div class="alan"><label for="eit">Önerilen gün (isteğe bağlı)</label><input type="date" id="eit" min="${c.bugun}" value="${i0 ? i0.tarih : ''}"></div><div class="alan"><label for="eis2">Saat</label><input type="time" id="eis2" value="${i0 ? esc(i0.saat) : ''}"></div></div>`}
      <p class="uyari" id="eu" role="alert"></p><div class="dugmeler"><button class="btn sari" id="ekay"></button>${c.planlar && !(e && e.durum === 'planli') ? '<button class="btn sade" id="ebek">Günü sonra ver</button>' : ''}</div>`;
    const dg = (a, v, t, s, ek = '') => `<button type="button" data-${a}="${esc(v)}" aria-pressed="${s}"${ek}>${t}</button>`;
    const ust = () => {
      el('eog').innerHTML = c.ogrenciler.filter(o => f.grup && o.grup === f.grup).map(o => dg('o', o.oid, esc(o.ad), f.og.has(o.oid))).join('');
      el('esec').textContent = f.og.size ? `Seçili (${f.og.size}): ${[...f.og].map(o => ogr.has(o) ? `${ogr.get(o).ad} (${ogr.get(o).grupAd})` : '').filter(Boolean).join(', ')}` : 'Henüz öğrenci seçilmedi.';
      el('eds').innerHTML = [...new Set([...c.dersler, ...(f.ders ? [f.ders] : [])])].map(d => dg('ders', d, esc(d), d === f.ders)).join('');
      el('eis').innerHTML = Object.entries(c.isteyenler).map(([k, a]) => dg('ist', k, esc(a), k === f.isteyen)).join('');
      [...f.tl].forEach(o => { if (!f.og.has(o)) f.tl.delete(o); });
      el('etl').innerHTML = ['ogrenci', 'veli'].includes(f.isteyen) && f.og.size > 1 ? `<p class="et-secili" style="margin:10px 0 6px">${f.isteyen === 'veli' ? 'Hangi öğrencinin velisi istedi?' : 'Hangi öğrenci istedi?'} “Talep üzerine” mesajı yalnız onların velisine gider.</p><div class="secim">${[...f.og].filter(o => ogr.has(o)).map(o => dg('tal', o, esc(ogr.get(o).ad), f.tl.has(o))).join('')}</div>` : '';
      if (c.planlar) {
        const uy = c.hocalar.filter(h => !f.ders || h.dersler.includes(f.ders)), l = f.tum || !uy.length ? c.hocalar : uy;
        const ek = f.hoca && !l.some(h => h.pid === f.hoca) ? c.hocalar.filter(h => h.pid === f.hoca) : [];
        el('eho').innerHTML = [...l, ...ek].map(h => dg('hoca', h.pid, esc(h.ad), h.pid === f.hoca)).join('') + (l.length < c.hocalar.length ? '<button type="button" id="etum" class="et-link">Tüm öğretmenler</button>' : '');
      }
      alt();
    };
    const ekay = () => { el('ekay').textContent = !c.planlar ? 'İsteği gönder' : f.tarih && f.bas ? `${tarih(f.tarih)} ${nokta(f.bas)} için kaydet` : 'Kaydet'; };
    // öğretmenin haftası: yeşil = öğretmen de öğrenci de boş, sarı = öğretmen boş ama öğrencinin dersi var
    const alt = () => {
      ekay();
      if (!c.planlar) return;
      const k = el('ebos');
      if (!f.hoca) { k.innerHTML = '<p>Öğretmeni seçince boş saatleri burada görünür.</p>'; return; }
      if (!bos) { k.innerHTML = '<p>Boş saatler yükleniyor…</p>'; return; }
      const had = (c.hocalar.find(h => h.pid === f.hoca) || {ad: ''}).ad;
      const bl = []; if (f.aralik) { const a = sdk(f.aralik[0]), b = sdk(f.aralik[1]); for (let t = a; t + f.sure <= b; t += 30) bl.push(t); const son = b - f.sure; if (son > a && !bl.includes(son)) bl.push(son); }
      // seçilen günün hemen altında açılır
      const saatSec = () => `<div class="et-ayar"><span class="et">Süre</span><div class="secim">${[...new Set([20, 30, 40, 60, f.sure])].sort((a, b) => a - b).map(s => dg('sure', s, `${s} dk`, s === f.sure)).join('')}</div>
        <span class="et">Başlangıç</span>${bl.length ? `<div class="secim">${bl.map(t => dg('sb', dks(t), nokta(dks(t)), dks(t) === f.bas)).join('')}</div>` : ''}<div class="et-saatler"><input type="time" id="ebas" aria-label="Başlangıç saati" value="${f.bas}"><span>–</span><input type="time" id="ebit" aria-label="Bitiş saati" value="${f.bit}"></div></div>`;
      const gun = x => {
        const ort = x.ortak, kis = f.og.size ? x.bos.filter(b => !ort.some(o => o.bas === b.bas && o.bit === b.bit)) : [];
        const al = (b, s) => `<button type="button" class="et-bos ${s}" data-t="${x.t}" data-bas="${b.bas}" data-bit="${b.bit}" aria-pressed="${f.tarih === x.t && f.bas >= b.bas && f.bit <= b.bit && (s === 'ort' || !ort.some(o => f.bas >= o.bas && f.bit <= o.bit))}">${nokta(b.bas)} – ${nokta(b.bit)}</button>`;
        return `<div class="et-gun${x.gecti ? ' gecti' : ''}${x.t === f.tarih ? ' secili' : ''}"><b>${tarih(x.t)}</b>${x.gecti ? '<small>Geçti</small>' : `<div class="et-bosluk">${[...ort.map(b => [b, 'ort']), ...kis.map(b => [b, 'kis'])].sort((a, b) => a[0].bas < b[0].bas ? -1 : 1).map(b => al(...b)).join('')}${!x.bos.length ? '<small>Boş saat yok</small>' : ''}</div>
          <small>${x.hocaVar ? `Dolu: ${x.dolu.map(d => `${nokta(d.bas)} ${esc(d.ad)}`).join(' · ')}` : `O gün kurumda dersi yok${x.dolu.length ? ` · Dolu: ${x.dolu.map(d => `${nokta(d.bas)} ${esc(d.ad)}`).join(' · ')}` : ''}`}</small>${f.og.size && !x.ogrVar ? '<small class="u">Seçili öğrencinin o gün dersi yok; etüt için ayrıca gelmesi gerekir.</small>' : ''}${x.ogrDolu.length ? `<small>Öğrencinin dolu saatleri: ${x.ogrDolu.map(d => `${nokta(d.bas)} ${esc(d.ad)}`).join(' · ')}</small>` : ''}`}${x.t === f.tarih ? saatSec() : ''}</div>`;
      };
      k.innerHTML = `<div class="satir" style="align-items:center;margin-bottom:8px"><button type="button" class="btn sade kucuk" data-hf="-7" ${f.hafta <= haftaBas(c.bugun) ? 'disabled' : ''}>‹ Önceki</button><b>${haftaAd(f.hafta)}</b><button type="button" class="btn sade kucuk" data-hf="7">Sonraki ›</button></div>
        <p class="et-aciklama"><b>${esc(had)}</b> boş saatleri. ${f.og.size ? '<i class="ort"></i> öğretmen de öğrenci de boş <i class="kis"></i> öğretmen boş, öğrencinin dersi ya da etüdü var' : 'Öğrenci seçince onun dersleri de hesaba katılır.'}</p>${bos.gunler.map(gun).join('')}`;
      if (el('ebas')) {
        el('ebas').onchange = () => { f.bas = el('ebas').value; if (f.bas) f.bit = dks(Math.min(1439, sdk(f.bas) + f.sure)); alt(); };
        el('ebit').onchange = () => { f.bit = el('ebit').value; if (f.bas && f.bit > f.bas) f.sure = sdk(f.bit) - sdk(f.bas); alt(); };
      }
    };
    const bosGetir = async () => {
      if (!c.planlar || !f.hoca) return alt();
      const n = ++bosNo;
      try { const x = await iste('etut_bosluk', {hoca: f.hoca, hafta: f.hafta, ogrenciler: [...f.og], haric: e ? e.id : ''}); if (n === bosNo && g === gecerli) { bos = x; alt(); } }
      catch (h) { if (n === bosNo && g === gecerli) el('ebos').innerHTML = `<p class="uyari">${esc(h.message)}</p>`; }
    };
    const kaydet = async (gunsuz, onay) => {
      const u = m => { el('eu').textContent = m; };
      u('');
      if (!f.og.size) return u('Öğrenci seçin.');
      if (!f.ders) return u('Ders seçin.');
      if (!f.isteyen) return u('Etüdü kimin istediğini seçin.');
      if (['ogrenci', 'veli'].includes(f.isteyen) && f.og.size > 1 && !f.tl.size) return u('Talebin hangi öğrenciden geldiğini seçin.');
      const gunlu = c.planlar && !gunsuz;
      if (gunlu && !f.hoca) return u('Öğretmen seçin ya da “Günü sonra ver”e basın.');
      if (gunlu && (!f.tarih || !f.bas || !f.bit)) return u('Boş saatlerden birini seçin.');
      const dugme = [el('ekay'), el('ebek')].filter(Boolean); dugme.forEach(b => b.disabled = true);
      try {
        const x = await iste('etut_yaz', {id: e ? e.id : '', ogrenciler: [...f.og], ders: f.ders, konu: el('ekonu').value.trim(), isteyen: f.isteyen, talepler: [...f.tl], sebep: el('eseb').value.trim(), hoca: f.hoca, onay: !!onay,
          ...(c.planlar ? (gunlu ? {tarih: f.tarih, bas: f.bas, bit: f.bit} : {}) : {tarih: el('eit').value, bas: el('eis2').value})});
        if (g !== gecerli) return;
        if (x.cakisma) { dugme.forEach(b => b.disabled = false); if (await sor('Bu saat dolu görünüyor', x.cakisma.join(' · '), 'Yine de kaydet')) return kaydet(gunsuz, true); return; }
        etBol = x.durum === 'planli' ? 'pl' : 'bek'; etHoca = '';
        bildir(x.durum === 'planli' ? 'Etüt planlandı' : c.planlar ? 'Bekleyenlere eklendi' : 'İstek gönderildi');
        etutCiz();
      } catch (h) { if (g === gecerli) { u(h.message); dugme.forEach(b => b.disabled = false); } }
    };
    el('egr').onchange = () => { f.grup = el('egr').value; ust(); };
    ic().onclick = x => {
      const t = s => x.target.closest(s); let b;
      if (t('#egeri')) return etutCiz();
      if (t('#ekay')) return kaydet(false);
      if (t('#ebek')) return kaydet(true);
      if (t('#etum')) { f.tum = true; return ust(); }
      if ((b = t('[data-o]'))) { const v = b.dataset.o; if (f.og.has(v)) f.og.delete(v); else f.og.add(v); ust(); return bosGetir(); }
      if ((b = t('[data-tal]'))) { const v = b.dataset.tal; if (f.tl.has(v)) f.tl.delete(v); else f.tl.add(v); return ust(); }
      if ((b = t('[data-ders]'))) { f.ders = b.dataset.ders; return ust(); }
      if ((b = t('[data-ist]'))) { f.isteyen = b.dataset.ist; return ust(); }
      if ((b = t('[data-hoca]'))) {
        f.hoca = b.dataset.hoca; bos = null; f.tarih = f.bas = f.bit = ''; f.aralik = null;
        const h = c.hocalar.find(y => y.pid === f.hoca); if (!f.ders && h.dersler.length === 1) f.ders = h.dersler[0];
        ust(); return bosGetir();
      }
      if ((b = t('[data-hf]'))) { f.hafta = gunEk(f.hafta, +b.dataset.hf); bos = null; alt(); return bosGetir(); }
      if ((b = t('[data-bas]'))) { f.tarih = b.dataset.t; f.aralik = [b.dataset.bas, b.dataset.bit]; f.sure = Math.min(f.sure, sdk(b.dataset.bit) - sdk(b.dataset.bas)); f.bas = b.dataset.bas; f.bit = dks(sdk(f.bas) + f.sure); return alt(); }
      if ((b = t('[data-sure]'))) { f.sure = +b.dataset.sure; if (f.bas) f.bit = dks(Math.min(1439, sdk(f.bas) + f.sure)); return alt(); }
      if ((b = t('[data-sb]'))) { f.bas = b.dataset.sb; f.bit = dks(sdk(f.bas) + f.sure); return alt(); }
    };
    ust(); bosGetir();
  }

  // ---------------- özel dersler ----------------
  // Öğretmen yalnız kendi derslerini işaretler; öğrenci kaydı, ödeme ve öğretmen hesabı yönetimindir.
  const OZ_DERS = ['Matematik', 'Türkçe', 'Fen Bilimleri', 'Sosyal Bilgiler', 'İngilizce', 'Yeni Nesil Matematik', 'Türk Dili ve Edebiyatı', 'Geometri', 'Fizik', 'Kimya', 'Biyoloji'];
  const OZ_SINIF = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', 'Mezun'];
  const OZ_D = {yapildi: ['Yapıldı', 'iyi'], gelmedi: ['Gelmedi', 'kotu'], olmadi: ['Ders olmadı', 'orta']};
  const tl = n => `${Math.abs(n).toLocaleString('tr-TR')} TL`;
  const ozSinif = s => /^\d+$/.test(s) ? s + '. sınıf' : s;
  const ozGun = t => `${gn(t).getDate()} ${AY[gn(t).getMonth()]}${t.slice(0, 4) !== ben.bugun.slice(0, 4) ? ' ' + t.slice(0, 4) : ''}`;
  const ozTel = t => t ? `0${t.slice(0, 3)} ${t.slice(3, 6)} ${t.slice(6, 8)} ${t.slice(8)}` : '';
  const ozSayi = s => { const r = String(s).replace(/[.\s]|TL/gi, ''); return /^-?\d+$/.test(r) ? +r : null; };
  const ozSaatler = p => p.saatler.map(s => `${GUN[s.g]} ${nokta(s.saat)}${s.adet > 1 ? ` (${s.adet} ders)` : ''}`).join(', ') || 'Haftalık saati yok';
  const ozBorc = h => h.borc > 0 ? `<span class="rozet ${h.vade ? 'kotu' : 'orta'}">Borç ${tl(h.borc)}</span>` : h.vade ? '<span class="rozet kotu">Yeni ödeme zamanı</span>' : h.borc < 0 ? `<span class="rozet iyi">Peşin ${tl(h.borc)}</span>` : '<span class="rozet iyi">Borcu yok</span>';
  const ozKutu = (d, id, v, ek = '') => `<div class="alan"><label for="${id}">${d}</label><input type="text" id="${id}" autocomplete="off" value="${esc(v)}" ${ek}></div>`;
  const ozDg = (a, v, t, s) => `<button type="button" data-${a}="${esc(v)}" aria-pressed="${s}">${t}</button>`;
  const ozGeri = c => { const d = gn(c.bugun); d.setDate(d.getDate() - 14); return iso(d); };      // öğretmenin düzeltebildiği son 14 gün
  let ozBol = 'ders', ozHoca = '';

  // ---------------- özel ders hatırlatması ----------------
  // Dersin saati gelince hangi sekme açık olursa olsun üstte "… dersini işaretleyin" çıkar; portal açıkken çalışır (telefona bildirim gitmez).
  const BASLIK = document.title;
  let ozHat = [], ozHatZ = 0, ozTaze = null;
  const ozSimdi = () => { const d = new Date(); return iso(d) + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const ozGelen = () => ozHat.filter(x => x.tarih + x.slot <= ozSimdi());
  async function ozHatirlat(simdi) {
    if (!ben || !ben.ozd) return;
    if (simdi || Date.now() - ozHatZ > 240000) {
      ozHatZ = Date.now();
      try { ozHat = (await iste('ozd_hatirlat')).bekleyen; } catch (_) { return; }
    }
    ozHatCiz();
  }
  let ozHatSon = 0;
  function ozHatCiz() {
    const k = el('ozhat'); if (!k || !ben) return;
    const l = ozGelen(), b = iso(new Date()), bg = l.filter(x => x.tarih === b), es = l.length - bg.length;
    const yon = ben.kisi.roller.includes('yonetim');
    document.title = l.length ? `(${l.length}) ${BASLIK}` : BASLIK;
    const sk = document.querySelector('.sekme[data-s="ozel"]'); if (sk) sk.innerHTML = `Özel Dersler${l.length ? ` <i class="oz-say">${l.length}</i>` : ''}`;
    k.hidden = !l.length || (aktif === 'ozel' && ozBol === 'ders');
    k.innerHTML = l.length ? `<div><p>${bg.length ? `<b>Bugünkü özel dersi işaretleyin:</b> ${bg.slice(0, 3).map(x => `${esc(x.ad)} · ${esc(x.ders)} ${nokta(x.slot)}${yon ? ` (${esc(x.hocaAd)})` : ''}`).join(', ')}${bg.length > 3 ? ` ve ${bg.length - 3} ders daha` : ''}` : ''}${es ? `${bg.length ? '<br>' : ''}Önceki günlerden ${es} ders işaretlenmedi` : ''}</p><button class="btn sari kucuk">İşaretle</button></div>` : '';
    // ders listesi açıkken yeni dersin saati gelirse liste de tazelenir
    if (l.length > ozHatSon && aktif === 'ozel' && ozBol === 'ders' && ozTaze && !pencere.open) ozTaze();
    ozHatSon = l.length;
  }
  setInterval(() => ozHatirlat(false), 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ozHatirlat(false); });

  // ---------------- ders tablosu ----------------
  // Her dersin iki ayrı işareti vardır: ders durumu (yapıldı mı) ve para durumu (parası alındı mı)
  const OZ_H = {yapildi: 'Yapıldı', gelmedi: 'Gelmedi', olmadi: 'Ders olmadı', bekliyor: 'İşaretlenmedi', planli: 'Planlandı'};
  const ozN = n => String(n).replace('.', ',');
  const ozOdGun = r => [...new Set(r.od.map(x => x.t ? ozGun(x.t) : 'önceden'))].join(', ');
  function ozPara(r) {
    const acik = r.h === 'bekliyor' || r.h === 'planli';
    if (!r.tutar) return `<span class="oz-p yok">${r.h === 'yapildi' ? 'Ücretsiz' : 'Ücret yok'}</span>`;
    if (r.odendi >= r.tutar) return `<span class="oz-p ${acik ? 'pesin' : 'var'}">${acik ? 'Peşin alındı' : 'Alındı'}</span><small>${tl(r.tutar)} · ${ozOdGun(r)}</small>`;
    if (r.odendi) return `<span class="oz-p kismen">${tl(r.odendi)} alındı</span><small>${tl(r.tutar - r.odendi)} kaldı · ${ozOdGun(r)}</small>`;
    return acik ? `<small>${tl(r.tutar)}</small>` : `<span class="oz-p alinmadi">Alınmadı</span><small>${tl(r.tutar)}</small>`;
  }
  // l: [satır, sıra numarası] ; gelecek ilk dersten önce "Bugün" çizgisi
  function ozTablo(l, bugun, tik, ad = '') {
    if (!l.length) return '<div class="bos">Bu aralıkta ders yok.</div>';
    let ay = '', cizgi = l.some(x => x[0].h !== 'planli') && l.some(x => x[0].h === 'planli');
    const n = tik ? 5 : 4;      // öğrenci kartında 5. sütun: veliyi bilgilendir
    const vs = r => r.id && r.h !== 'yapildi' ? (r.telP ? (r.telP.d === 'yapildi' ? '<small>Telafisi yapıldı</small>' : `<button class="oz-v ${r.telP.haber ? 'iyi' : 'orta'}" data-tt="${r.i}">Telafi ${ozGun(r.telP.tarih)}${r.telP.haber ? '' : ' · haber ver'}</button>`) : `<button class="oz-v" data-tt="${r.i}">Telafi planla</button>`) : r.h !== 'yapildi' || !r.id ? '' : r.veliHaber ? `<button class="oz-v iyi" data-tv="${r.i}">Gönderildi</button>` : r.veliNot ? `<button class="oz-v orta" data-tv="${r.i}">Gönder</button>` : `<button class="oz-v" data-tn="${r.i}">Not yok</button>`;
    return `<div class="oz-tk"><table class="oz-t"><thead>${ad ? `<tr class="oz-ad"><th colspan="${n}">${esc(ad)}</th></tr>` : ''}<tr><th>Gün</th><th>Ders</th><th>Durum</th><th>Para</th>${tik ? '<th class="oz-vs">Veliyi bilgilendir</th>' : ''}</tr></thead><tbody>${l.map(([r, i]) => {
      let on = '';
      if (r.tarih.slice(0, 7) !== ay) { ay = r.tarih.slice(0, 7); on += `<tr class="oz-ay"><td colspan="${n}">${AY[+ay.slice(5) - 1]} ${ay.slice(0, 4)}</td></tr>`; }
      if (cizgi && r.h === 'planli') { cizgi = false; on += `<tr class="oz-bugun"><td colspan="${n}">Bugün ${ozGun(bugun)} · Sıradaki dersler</td></tr>`; }
      const dz = tik && (r.id || r.h === 'bekliyor');
      return `${on}<tr class="h-${r.h}"><td><b>${gn(r.tarih).getDate()} ${AY[gn(r.tarih).getMonth()]}</b><small>${GUN[no(gn(r.tarih))]} ${nokta(r.saat)}</small></td><td><b>${esc(r.ders)}</b><small>${r.adet} ders · ${esc(r.hocaAd)}${r.telafi ? ' · Telafi' : ''}${r.not ? `<br>${esc(r.not)}` : ''}</small></td><td>${dz ? `<button class="oz-h ${r.h}" data-tr="${i}" aria-label="${ozGun(r.tarih)} dersi: ${OZ_H[r.h]}. Değiştir">${r.h === 'bekliyor' ? 'İşaretle' : OZ_H[r.h]}</button>` : `<span class="oz-h ${r.h}">${OZ_H[r.h]}</span>`}</td><td>${ozPara(r)}</td>${tik ? `<td class="oz-vs">${vs({...r, i})}</td>` : ''}</tr>`;
    }).join('')}</tbody></table></div>`;
  }
  const ozAciklama = `<p class="oz-dip oz-acik"><span class="oz-h yapildi">Yapıldı</span> <span class="oz-h gelmedi">Gelmedi</span> <span class="oz-h olmadi">Ders olmadı</span> <span class="oz-h bekliyor">İşaretlenmedi</span> <span class="oz-h planli">Planlandı</span></p>`;
  // "bugüne kadar" özeti: dersler bir satır, para üç kutu
  function ozOzet(z) {
    const p = [`Planlanan <b>${z.plan}</b> ders`, `Yapılan <b>${z.yapildi}</b>${z.ek ? ` (${z.ek} telafi / ek)` : ''}`, ...(z.gelmedi ? [`Gelmedi <b>${z.gelmedi}</b>`] : []), ...(z.olmadi ? [`Olmadı <b>${z.olmadi}</b>`] : []), ...(z.ucretliBos ? [`Yapılmadı ama ücretli <b>${z.ucretliBos}</b> (${[...(z.bosTl ? [`${tl(z.bosTl)} alındı`] : []), ...(z.bosKalan ? [`${tl(z.bosKalan)} alınmadı`] : [])].join(', ')})`] : []), ...(z.bekliyor ? [`İşaretlenmeyen <b>${z.bekliyor}</b>`] : [])];
    return `<p class="oz-say-s">${p.join(' · ')}</p><div class="oz-uc"><div class="var"><span>Yapıldı, parası alındı</span><b>${ozN(z.alinan)} ders</b></div><div class="${z.alinmayanTl - z.bosKalan ? 'alinmadi' : ''}"><span>Yapıldı, parası alınmadı</span><b>${ozN(z.alinmayan)} ders</b>${z.alinmayanTl - z.bosKalan ? `<small>${tl(z.alinmayanTl - z.bosKalan)}${z.devirTl ? ` (${tl(z.devirTl)} önceki borç)` : ''}</small>` : ''}</div><div class="${z.pesinTl ? 'pesin' : ''}"><span>Parası alındı, daha yapılmadı</span><b>${ozN(z.pesin)} ders</b>${z.pesinTl ? `<small>${tl(z.pesinTl)}</small>` : ''}</div></div>`;
  }
  // bir ödemenin hangi dersleri karşıladığı
  function ozKapsam(k) {
    if (!k) return '';
    const p = [], ps = Math.round((k.sonra + k.duran) * 10) / 10;
    if (k.devir) p.push(`${tl(k.devir)} önceki borca`);
    if (k.once) p.push(`${ozN(k.once)} yapılmış dersin parası`);
    if (k.bos) p.push(`${ozN(k.bos)} gelmediği (ücretli) dersin parası`);
    if (ps) p.push(`${ozN(ps)} ders peşin${k.duran ? (k.sonra ? ` (${ozN(k.sonra)} ders sonra yapıldı, ${ozN(k.duran)} ders duruyor)` : ' (daha yapılmadı)') : ' (sonra yapıldı)'}`);
    if (k.fazla) p.push(`${tl(k.fazla)} daha bir derse yazılmadı`);
    return p.join(' + ') + (k.ilk ? ` · ${k.ilk === k.son ? ozGun(k.ilk) : `${ozGun(k.ilk)} – ${ozGun(k.son)}`} dersleri` : '');
  }
  function ozIsaretPencere(r, ad, sonra) {
    ozPencere(`<h2>${esc(ad)}</h2><p>${esc(r.ders)} · ${tarih(r.tarih)} ${nokta(r.saat)} · ${r.adet} ders</p><div class="uc" style="margin-top:14px">${Object.keys(OZ_D).map(d => `<button class="${d === 'yapildi' ? 'oz-yap' : ''}" data-d="${d}">${OZ_D[d][0]}</button>`).join('')}</div>`, '', null, async e => {
      const b = e.target.closest('[data-d]'); if (!b) return false;
      pencere.querySelectorAll('[data-d]').forEach(x => x.disabled = true);
      try { const y = await iste('ozd_isaretle', {o: r.o, plan: r.plan, tarih: r.tarih, slot: r.slot, saat: r.saat, adet: r.adet, d: b.dataset.d, tel: r.tel || ''}); pencere.close(); await sonra(`${ad}: ${OZ_D[b.dataset.d][0]}`); ozHatirlat(true); if (b.dataset.d === 'gelmedi') ozTelafiPencere(y.kayit, sonra, true); }
      catch (h) { el('ozu').textContent = h.message; pencere.querySelectorAll('[data-d]').forEach(x => x.disabled = false); }
      return true;
    });
    el('ozk').remove();
  }

  // küçük form penceresi: kaydet() true dönerse kapanır
  function ozPencere(html, dugme, kaydet, tik) {
    pencere.innerHTML = `${html}<p class="uyari" id="ozu" role="alert"></p><div class="dugmeler"><button class="btn sari" id="ozk">${esc(dugme)}</button><button class="btn sade" id="ozv">Vazgeç</button></div>`;
    const tikla = pencere.onclick = async e => {
      if (e.target.closest('#ozv')) return pencere.close();
      if (tik && await tik(e)) return;
      if (!e.target.closest('#ozk') || el('ozk').disabled) return;
      el('ozu').textContent = ''; el('ozk').disabled = true;
      try { if (await kaydet(m => { el('ozu').textContent = m; return false; })) return pencere.close(); } catch (h) { if (el('ozu')) el('ozu').textContent = h.message; }
      if (el('ozk')) el('ozk').disabled = false;
    };
    // önceki pencerenin geciken 'close' olayı bu pencereye denk gelebilir: pencere açıkken gelirse sayılmaz
    const kapandi = () => { if (pencere.open) return; pencere.removeEventListener('close', kapandi); if (pencere.onclick === tikla) pencere.onclick = null; };
    pencere.addEventListener('close', kapandi);
    pencere.showModal();
  }
  const ozSec = (kap, anahtar) => e => { const b = e.target.closest(`[data-${anahtar}]`); if (!b) return false; kap[anahtar] = b.dataset[anahtar]; b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); return true; };

  // k: düzeltilecek kayıt ya da null (haftalık saat dışında yapılan ders)
  function ozDersPencere(c, k, sonra) {
    const f = {d: k ? k.d : 'yapildi', n: String(k ? k.adet : 1)};
    const pl = c.ogrenciler.filter(o => !o.bitti).flatMap(o => o.planlar.map(p => ({o, p})));
    if (!k && !pl.length) return bildir('Önce öğrenciyi kaydedin.', true);
    ozPencere(`<h2>${k ? esc(k.ad) : 'Başka gün yapılan ders'}</h2><p>${k ? `${esc(k.ders)} · ${tarih(k.tarih)}` : 'Telafi ya da haftalık saat dışında yapılan dersi buradan ekleyin.'}</p>
      <div class="oz-form">${k ? `<div class="alan"><span class="et">Durum</span><div class="secim">${Object.entries(OZ_D).map(x => ozDg('d', x[0], x[1][0], x[0] === f.d)).join('')}</div></div>`
        : `<div class="alan"><label for="ozo">Öğrenci ve ders</label><select id="ozo"><option value="">Seçin</option>${pl.map((x, i) => `<option value="${i}">${esc(x.o.ad)} · ${esc(x.p.ders)}${c.yonetim ? ` · ${esc(x.p.hocaAd)}` : ''}</option>`).join('')}</select></div>`}
      ${k && k.slot ? '' : `<div class="alan"><label for="ozt">Gün</label><input type="date" id="ozt" max="${c.bugun}" value="${k ? k.tarih : c.bugun}"></div>`}
      <div class="alan"><label for="ozs">Başlama saati</label><input type="time" id="ozs" value="${k ? k.saat : ''}"></div>
      <div class="alan"><span class="et">Kaç ders yapıldı? (1 ders ${c.dk} dk)</span><div class="secim">${['1', '2', '3', '4'].map(x => ozDg('n', x, x, x === f.n)).join('')}</div></div>
      <label class="oz-onay"><input type="checkbox" id="oztl"${!k || k.telafi ? ' checked' : ''}> Telafi dersi</label>
      ${c.yonetim && k ? `<label class="oz-onay"><input type="checkbox" id="ozuc"${k.ucretli ? ' checked' : ''}> Öğrenciden ücret alınsın</label>` : ''}
      ${ozKutu('Not', 'oznt', k ? k.not : '', 'maxlength="200"')}</div>${k ? '<button type="button" class="oz-link" id="ozkal">İşareti kaldır</button>' : ''}`, 'Kaydet', async u => {
      const x = k ? null : pl[+el('ozo').value];
      if (!k && (el('ozo').value === '' || !x)) return u('Öğrenciyi seçin.');
      if (!el('ozs').value) return u('Başlama saatini yazın.');
      const uc = el('ozuc') ? el('ozuc').checked : null;
      const y = await iste('ozd_isaretle', {...(k ? {id: k.id} : {o: x.o.id, plan: x.p.id}), tarih: el('ozt') ? el('ozt').value : k.tarih, saat: el('ozs').value, adet: +f.n, d: f.d, telafi: el('oztl').checked, not: el('oznt').value.trim(), ...(uc === null ? {} : {ucretli: uc})});
      if (f.d === 'gelmedi' && k && k.d !== 'gelmedi' && !y.kayit.telP) { pencere.close(); await sonra('Kaydedildi'); ozTelafiPencere(y.kayit, sonra, true); return false; }
      sonra('Kaydedildi'); return true;
    }, async e => {
      if (e.target.closest('#ozkal')) { try { await iste('ozd_kayit_sil', {id: k.id}); pencere.close(); sonra('İşaret kaldırıldı'); } catch (h) { el('ozu').textContent = h.message; } return true; }
      // durum değişince ücret kutusu da uygun hâle gelir (yönetim isterse değiştirir)
      if (ozSec(f, 'd')(e)) { if (el('ozuc')) el('ozuc').checked = f.d === 'yapildi'; return true; }
      return ozSec(f, 'n')(e);
    });
  }
  // Yapılmayan dersin telafisi: günü ve saati planlanır, yönetim veliye WhatsApp'tan bildirir. k: yapılmayan dersin kaydı ; sor: "Gelmedi" der demez açıldı
  const ozTelSaat = p => `${tarih(p.tarih)} ${nokta(p.saat)} – ${nokta(p.bit)}`;
  function ozTelafiPencere(k, sonra, sor) {
    const p = k.telP, f = {n: String(p ? p.adet : Math.min(4, k.adet))}; let elle = !!p;
    ozPencere(`<h2>${p ? 'Telafi dersini değiştir' : sor ? 'Telafi dersi planlansın mı?' : 'Telafi dersi planla'}</h2><p>${esc(k.ad)} · ${esc(k.ders)} · ${esc(k.hocaAd)}<br>${tarih(k.tarih)} ${nokta(k.saat)} dersinin yerine</p>
      <div class="oz-form"><div class="alan"><label for="ozt">Telafi günü</label><input type="date" id="ozt" min="${ben.bugun}" max="${gunEk(ben.bugun, 90)}" value="${p ? p.tarih : ''}"><p class="oz-dip" id="oztg" aria-live="polite">${p ? tarih(p.tarih) : ''}</p></div>
      <div class="oz-iki"><div class="alan"><label for="ozs">Başlama saati</label><input type="time" id="ozs" value="${p ? p.saat : ''}"></div><div class="alan"><label for="ozb">Bitiş saati</label><input type="time" id="ozb" value="${p ? p.bit : ''}"></div></div>
      <div class="alan"><span class="et">Kaç ders yapılacak?</span><div class="secim">${['1', '2', '3', '4'].map(x => ozDg('n', x, x, x === f.n)).join('')}</div></div></div>${p ? '<button type="button" class="oz-link" id="oztip">Telafiyi iptal et</button>' : ''}`, p ? 'Kaydet' : 'Telafiyi planla', async u => {
      if (!el('ozt').value) return u('Telafi gününü seçin.');
      if (!el('ozs').value || !el('ozb').value) return u('Başlama ve bitiş saatini yazın.');
      const x = await iste('ozd_telafi', {id: k.id, tarih: el('ozt').value, saat: el('ozs').value, bit: el('ozb').value, adet: +f.n, onay: el('ozk').dataset.onay === '1'});
      if (x.cakisma) { el('ozk').dataset.onay = '1'; el('ozk').textContent = 'Yine de planla'; return u(`Bu saat dolu görünüyor. ${x.cakisma.join(' · ')}`); }
      pencere.close(); await sonra('Telafi planlandı');
      if (x.mesaj && !x.kayit.telP.haber) ozVeliPencere(x.kayit, x, sonra, true);
      return false;
    }, async e => {
      if (e.target.closest('#oztip')) {
        const b = el('oztip'); if (!b.dataset.onay) { b.dataset.onay = '1'; b.textContent = p.haber ? 'İptal edilsin mi? Veliye bildirilmişti, ayrıca haber verin. Evet, iptal et' : 'İptal edilsin mi? Evet, iptal et'; return true; }
        try { await iste('ozd_telafi', {id: k.id, sil: true}); pencere.close(); sonra('Telafi iptal edildi'); } catch (h) { el('ozu').textContent = h.message; } return true;
      }
      const r = ozSec(f, 'n')(e); if (r) bitis(); return r;
    });
    const bitis = () => { if (!elle && el('ozs').value) el('ozb').value = dks(Math.min(1439, sdk(el('ozs').value) + 45 * +f.n)); };
    const tazele = () => { const b = el('ozk'); delete b.dataset.onay; b.textContent = p ? 'Kaydet' : 'Telafiyi planla'; el('ozu').textContent = ''; };      // gün / saat değişince çakışma onayı sıfırlanır
    el('ozt').oninput = () => { tazele(); el('oztg').textContent = el('ozt').value ? tarih(el('ozt').value) : ''; };
    el('ozs').oninput = () => { tazele(); bitis(); };
    el('ozb').oninput = () => { tazele(); elle = true; };
    if (sor) el('ozv').textContent = 'Şimdi değil';
  }
  async function ozOdemePencere(c, o, sonra) {
    let t;
    try { t = o.satirlar ? o : await iste('ozd_ogr', {id: o.id}); } catch (h) { return bildir(h.message, true); }
    const f = {y: ''}, h = t.hesap, acik = r => r.h === 'bekliyor' || r.h === 'planli', kalan = t.satirlar.filter(r => r.tutar > r.odendi);
    const sira = [...kalan.filter(r => !acik(r)), ...kalan.filter(acik)];
    const kars = n => {                // yazılan tutar hangi dersleri karşılar
      if (!n || n < 0) return '';
      const yap = [], gel = []; let m = n; const dv = Math.min(m, t.ozet.devirTl); m -= dv;
      for (const r of sira) { if (!m) break; const x = Math.min(m, r.tutar - r.odendi); m -= x; (acik(r) ? gel : yap).push([r, x / r.tutar * r.adet]); }
      const y = (l, s) => { const a = Math.round(l.reduce((q, x) => q + x[1], 0) * 10) / 10, i = ozGun(l[0][0].tarih), j = ozGun(l[l.length - 1][0].tarih); return `<b>${ozN(a)} ${s}</b> (${i === j ? i : `${i} – ${j}`})`; };
      return 'Bu para: ' + [...(dv ? [`${tl(dv)} önceki borç`] : []), ...(yap.length ? [y(yap, yap.some(x => x[0].h !== 'yapildi') ? 'geçmiş ders' : 'yapılmış ders')] : []), ...(gel.length ? [y(gel, gel.some(x => x[0].h === 'bekliyor') ? 'işaretlenmemiş / sıradaki ders' : 'yapılacak ders')] : []), ...(m ? [`${tl(m)} peşin durur`] : [])].join(' + ');
    };
    const ilk = h.borc > 0 && o.odeme !== 'pesin' ? h.borc : h.dort || '';
    const hz = [...(h.borc > 0 ? [[h.borc, 'Yapılan derslerin borcu']] : []), ...(h.dort ? [[h.dort, '4 haftalık']] : []), ...(h.borc > 0 && h.dort ? [[h.borc + h.dort, 'Borç + 4 haftalık']] : [])];
    ozPencere(`<h2>Ödeme al</h2><p>${esc(o.ad)} · ${h.borc > 0 ? `Borç ${tl(h.borc)}` : h.borc < 0 ? `Peşin ${tl(h.borc)}` : 'Borcu yok'}</p>
      <div class="oz-form">${hz.length ? `<div class="oz-hazir">${hz.map(x => `<button type="button" data-hz="${x[0]}">${x[1]}<b>${tl(x[0])}</b></button>`).join('')}</div>` : ''}${ozKutu('Tutar (TL)', 'ozpt', ilk, 'inputmode="numeric" maxlength="10"')}<p class="oz-kars" id="ozkr" aria-live="polite">${kars(ilk)}</p>
      <div class="alan"><span class="et">Nasıl ödendi?</span><div class="secim">${Object.entries(c.yollar).map(x => ozDg('y', x[0], x[1], false)).join('')}</div></div>
      <div class="alan"><label for="ozt">Gün</label><input type="date" id="ozt" max="${c.bugun}" value="${c.bugun}"></div>${ozKutu('Not', 'oznt', '', 'maxlength="200"')}</div>`, 'Ödemeyi kaydet', async u => {
      const n = ozSayi(el('ozpt').value), ayni = el('ozk').dataset.onay === '1';
      if (!n || n < 0) return u('Tutarı yazın.');
      if (!f.y) return u('Nasıl ödendiğini seçin.');
      const x = await iste('ozd_odeme_yaz', {o: o.id, tarih: el('ozt').value, tutar: n, yol: f.y, not: el('oznt').value.trim(), onay: ayni});
      if (x.ayni) { el('ozk').dataset.onay = '1'; el('ozk').textContent = 'Yine de kaydet'; return u('Aynı gün aynı tutarda bir ödeme zaten kayıtlı.'); }
      sonra('Ödeme kaydedildi'); return true;
    }, e => {
      const b = e.target.closest('[data-hz]');
      if (b) { el('ozpt').value = b.dataset.hz; el('ozkr').innerHTML = kars(+b.dataset.hz); return true; }
      return ozSec(f, 'y')(e);
    });
    el('ozpt').oninput = () => { el('ozkr').innerHTML = kars(ozSayi(el('ozpt').value)); };
  }
  const ozKayitKart = (k, yon, adli) => `<div class="oz-kayit"><div><b>${ozGun(k.tarih)} ${nokta(k.saat)}${adli ? ` · ${esc(k.ad)}` : ''}</b><span>${esc(k.ders)}${k.d === 'yapildi' ? ` · ${k.adet} ders` : ''}${yon && k.hocaAd ? ` · ${esc(k.hocaAd)}` : ''}${k.telafi ? ' · Telafi' : ''}${yon ? ` · ${k.ucretli ? tl(k.tutar) : 'ücretsiz'}` : ''}</span>${k.not ? `<span>${esc(k.not)}</span>` : ''}${k.kimAd ? `<span>İşaretleyen: ${esc(k.kimAd)}</span>` : ''}${ozVeliDurum(k, yon)}${ozTelDurum(k)}</div><em class="rozet ${OZ_D[k.d][1]}">${OZ_D[k.d][0]}</em>${k.duzenle ? `<button class="btn sade kucuk" data-kduz="${esc(k.id)}">Düzelt</button>` : ''}</div>`;
  // yapılan dersin veliye giden notu: öğretmen yazar, yönetim WhatsApp'tan gönderir
  const ozNotYazar = (k, yon) => k.d === 'yapildi' && (yon || (k.duzenle && !k.veliHaber));
  const ozVeliDurum = (k, yon) => k.d !== 'yapildi' ? '' : `<span class="oz-vd">${k.veliHaber ? `<i class="iyi">Veliye gönderildi</i>${yon ? ` · ${esc(k.veliHaber.ad)}` : ''}` : k.veliNot ? `<i class="orta">${yon ? 'Veliye gönderilecek' : 'Ders notu yazıldı'}</i>` : '<i>Veli notu yok</i>'}${ozNotYazar(k, yon) ? ` <button class="oz-link" data-vnot="${esc(k.id)}">${k.veliNot ? 'Notu düzelt' : 'Ders notu yaz'}</button>` : ''}</span>`;
  const ozTelDurum = k => k.d === 'yapildi' ? '' : k.telP && k.telP.d === 'yapildi' ? `<span class="oz-vd"><i class="iyi">Telafisi yapıldı</i> · ${ozGun(k.telP.tarih)}</span>` : `<span class="oz-vd">${k.telP ? `<i class="orta">Telafi: ${ozTelSaat(k.telP)}</i>` : ''}${k.telP && k.telP.d ? '' : ` <button class="oz-link" data-tel="${esc(k.id)}">${k.telP ? 'Telafiyi değiştir' : 'Telafi planla'}</button>`}</span>`;
  const OZ_NOT_ORNEK = 'Örnek: Dersimizde üslü ifadeler konusunu işledik. Konuyla ilgili kendi kaynağından 20 soru çözdük. İşlem sırasında basit dikkat hataları yapıyor; soruyu bitirince işlemleri geriye doğru kontrol etmesini önerdim. Ödev: … kitabından 30 soru.';
  function ozVeliNotPencere(k, sonra, ilk) {
    ozPencere(`<h2>Velinin göreceği ders notu</h2><p>${esc(k.ad)} · ${esc(k.ders)} · ${tarih(k.tarih)} ${nokta(k.saat)}</p>
      <div class="oz-form"><div class="alan"><label for="ozvn">Ders notunu girin</label><textarea id="ozvn" rows="7" maxlength="1500" placeholder="${esc(OZ_NOT_ORNEK)}">${esc(k.veliNot || '')}</textarea></div>
      <p class="oz-dip">Hangi konu işlendi, kaç soru çözüldü, öğrencinin hataları ve önerileriniz, verilen ödev. Not, yönetim tarafından WhatsApp’tan veliye gönderilir.</p></div>`, 'Kaydet', async u => {
      const m = el('ozvn').value.trim();
      if (!m && !k.veliNot) return u('Ders notunu yazın.');
      await iste('ozd_veli_not', {id: k.id, m});
      sonra(m ? 'Ders notu kaydedildi; yönetim veliye gönderecek' : 'Ders notu silindi'); return true;
    });
    if (ilk) el('ozv').textContent = 'Sonra yazarım';
    setTimeout(() => el('ozvn') && el('ozvn').focus(), 50);
  }
  // mesaj önizlemesi + veli WhatsApp düğmeleri. WhatsApp'ı açmak "gönderildi" saymaz (2026-12-15: mesaj gitmeden işaretleniyordu);
  // gönderdikten sonra "Gönderdim, işaretle" ile işaretlenir
  // tel: ders notu yerine planlanan telafinin günü bildirilir
  function ozVeliPencere(k, x, sonra, tel) {
    const hb = tel ? k.telP.haber : k.veliHaber;
    pencere.innerHTML = `<h2>${tel ? 'Telafiyi veliye bildir' : 'Veliyi bilgilendir'}</h2><p>${esc(k.ad)} · ${esc(k.ders)} · ${tarih(k.tarih)}</p><div class="oz-mesaj">${esc(x.mesaj)}</div>
      <div class="velis" style="margin-top:12px">${x.veli.map(v => `<div class="veli"><span>${esc(v.ad)}</span><a class="btn wa kucuk" href="${esc(v.wa)}" target="_blank" rel="noopener" data-vwa>WhatsApp</a></div>`).join('')}</div>
      ${hb ? `<p class="oz-dip">Veliye gönderildi olarak işaretli${hb.ad ? ` · ${esc(hb.ad)}` : ''}${hb.z ? ` · ${ozGun(hb.z.slice(0, 10))} ${nokta(hb.z.slice(11, 16))}` : ''}</p>` : '<p class="oz-dip" id="ozvb">Önce WhatsApp’ta mesajı gönderin, sonra “Gönderdim, işaretle”ye basın.</p>'}
      <p class="uyari" id="ozu" role="alert"></p><div class="dugmeler">${hb ? '<button class="btn sade" id="ozvg">Gönderildi işaretini kaldır</button>' : '<button class="btn sade" id="ozvev">Gönderdim, işaretle</button>'}<button class="btn sade" id="ozvdz">${tel ? 'Telafiyi değiştir' : 'Notu düzelt'}</button>${tel && !k.telP.hocaBilir ? `<button class="btn sade" id="ozvho">${k.telP.hocaHaber ? 'Öğretmene haber verildi ✓' : 'Öğretmeni bilgilendir'}</button>` : ''}<button class="btn sade" id="ozv">Kapat</button></div>`;
    pencere.onclick = async e => {
      if (e.target.closest('#ozv')) return pencere.close();
      if (e.target.closest('#ozvho')) { pencere.close(); return etutHoca(k.id, sonra, 'ozd_telafi_hoca'); }
      if (e.target.closest('#ozvdz')) { pencere.close(); return tel ? ozTelafiPencere(k, sonra) : ozVeliNotPencere(k, sonra); }
      if (e.target.closest('[data-vwa]')) { const b = el('ozvev'); if (b) { b.className = 'btn sari'; el('ozvb').textContent = 'WhatsApp açıldı. Mesaj gittiyse “Gönderdim, işaretle”ye basın.'; } return; }
      const geri = !!e.target.closest('#ozvg');
      if (!geri && !e.target.closest('#ozvev')) return;
      try { await iste(tel ? 'ozd_telafi_haber' : 'ozd_veli_haber', {id: k.id, geri}); pencere.close(); sonra(tel ? (geri ? 'İşaret kaldırıldı' : 'Telafi veliye bildirildi olarak işaretlendi') : geri ? 'İşaret kaldırıldı; not yeniden “Veliye gönderilecek” listesinde' : 'Veliye gönderildi olarak işaretlendi'); }
      catch (h) { el('ozu').textContent = h.message; }
    };
    pencere.showModal();
  }

  async function ozelCiz() {
    const g = bekle();
    let c;
    try { c = await iste('ozd_liste'); } catch (h) { return hataCiz(g, h); }
    if (g !== gecerli) return;
    const y = c.yonetim;
    if (!y) ozBol = 'ders';
    const yenile = async m => { try { c = await iste('ozd_liste'); } catch (h) { return bildir(h.message, true); } if (g === gecerli) { const s = window.scrollY; ciz(); window.scrollTo(0, s); if (m) { bildir(m); ozHatirlat(true); } } };
    ozTaze = () => { if (g === gecerli) yenile(); };
    const dersBol = () => {
      const uy = x => !ozHoca || x.hoca === ozHoca, bk = c.bekleyen.filter(uy), ky = c.kayitlar.filter(uy), ay = c.bugun.slice(0, 7);
      const hl = y ? [...new Map([...c.bekleyen, ...c.kayitlar].map(x => [x.hoca, x.hocaAd])).entries()] : [];
      const kart = b => `<div class="kart et"><div class="satir"><div><b class="et-saat">${nokta(b.slot)} – ${nokta(b.bit)}</b><h4>${esc(b.ad)}</h4><p>${esc(b.ders)} · ${b.adet} ders${y ? ` · ${esc(b.hocaAd)}` : ''}</p></div>${b.telafi ? '<span class="rozet orta">Telafi</span>' : ''}${b.sonra ? '<span class="rozet">Henüz başlamadı</span>' : ''}</div>
        <div class="uc">${[['yapildi', 'Yapıldı'], ['gelmedi', 'Gelmedi'], ['olmadi', 'Ders olmadı']].map(d => `<button class="${d[0] === 'yapildi' ? 'oz-yap' : ''}" data-isr="${c.bekleyen.indexOf(b)}" data-d="${d[0]}"${b.sonra && d[0] === 'yapildi' ? ' disabled' : ''}>${d[1]}</button>`).join('')}</div></div>`;
      const bug = bk.filter(b => b.tarih === c.bugun), esk = bk.filter(b => b.tarih !== c.bugun);
      const gunlu = []; esk.forEach(b => { if (!gunlu.length || gunlu[gunlu.length - 1][0] !== b.tarih) gunlu.push([b.tarih, []]); gunlu[gunlu.length - 1][1].push(b); });
      const top = ky.filter(k => k.d === 'yapildi' && k.tarih.startsWith(ay)).reduce((a, k) => a + k.adet, 0);
      // veliye ders notu: yönetimde gönderilecekler, öğretmende notu yazılmamış dersler
      const vg = y ? (c.veliGonder || []).filter(uy) : [], notsuz = ky.filter(k => k.d === 'yapildi' && !k.veliNot && k.tarih >= ozGeri(c));
      const vgKart = k => `<div class="kart oz-vg"><div class="satir"><div><h4>${esc(k.ad)}</h4><p>${esc(k.ders)} · ${ozGun(k.tarih)} ${nokta(k.saat)} · ${esc(k.hocaAd)}</p></div></div><div class="oz-mesaj kisa">${esc(k.veliNot)}</div>
        <div class="velis">${k.veli.map(v => `<div class="veli"><span>${esc(v.ad)}</span><a class="btn wa kucuk" href="${esc(v.wa)}" target="_blank" rel="noopener" data-vwa="${esc(k.id)}">Veliyi bilgilendir</a></div>`).join('')}</div>
        <div class="dugmeler"><button class="btn sade kucuk" data-vtam="${esc(k.id)}">Mesajın tamamı</button><button class="btn sade kucuk" data-vnot="${esc(k.id)}">Notu düzelt</button><button class="btn sade kucuk" data-vel="${esc(k.id)}">Gönderdim, işaretle</button></div></div>`;
      const gt = y ? (c.veliGitti || []).filter(uy) : [];
      const gtSat = k => `<div class="oz-kayit"><div><b>${esc(k.ad)} · ${esc(k.ders)}</b><span>Ders ${ozGun(k.tarih)} · gönderildi işaretleyen ${esc(k.veliHaber.ad || '?')}, ${ozGun(k.veliHaber.z.slice(0, 10))} ${nokta(k.veliHaber.z.slice(11, 16))}</span></div><button class="btn sade kucuk" data-vtam="${esc(k.id)}">Mesaj</button><button class="btn sade kucuk" data-vgeri="${esc(k.id)}">Gönderilmedi, geri al</button></div>`;
      const vBol = y ? `${vg.length ? `<h3 class="ara">Veliye gönderilecek ders notları (${vg.length})</h3>${vg.map(vgKart).join('')}` : ''}${gt.length ? `<details class="eski"><summary>Son 7 günde veliye gönderildi işaretlenenler (${gt.length})</summary><div class="kart oz-liste">${gt.map(gtSat).join('')}</div></details>` : ''}${notsuz.length ? `<p class="oz-dip oz-bekle">Öğretmen notu bekleniyor: ${esc(notsuz.slice(0, 6).map(k => `${k.ad} (${ozGun(k.tarih)})`).join(', '))}${notsuz.length > 6 ? ` ve ${notsuz.length - 6} ders daha` : ''}</p>` : ''}`
        : notsuz.length ? `<h3 class="ara">Ders notu yazılmamış dersler (${notsuz.length})</h3><div class="kart oz-liste">${notsuz.map(k => `<div class="oz-kayit"><div><b>${ozGun(k.tarih)} ${nokta(k.saat)} · ${esc(k.ad)}</b><span>${esc(k.ders)} · Velinin göreceği ders notunu girin</span></div><button class="btn sari kucuk" data-vnot="${esc(k.id)}">Ders notu yaz</button></div>`).join('')}</div>` : '';
      const tel = (c.telafiler || []).filter(uy);
      const telKart = k => `<div class="kart et oz-vg"><div class="satir"><div><b class="et-saat">${ozTelSaat(k.telP)}</b><h4>${esc(k.ad)}</h4><p>${esc(k.ders)} · ${k.telP.adet} ders${y ? ` · ${esc(k.hocaAd)}` : ''} · ${ozGun(k.tarih)} dersinin yerine</p></div>${y ? `<span class="rozet ${k.telP.haber ? 'iyi' : 'orta'}">${k.telP.haber ? 'Veliye bildirildi' : 'Veliye bildirilmedi'}</span>` : ''}</div>
        <div class="dugmeler">${y ? `<button class="btn ${k.telP.haber ? 'sade' : 'sari'} kucuk" data-tvel="${esc(k.id)}">${k.telP.haber ? 'Mesajı göster' : 'Veliyi bilgilendir'}</button>${k.telP.hocaBilir ? '' : `<button class="btn ${k.telP.hocaHaber ? 'sade' : 'sari'} kucuk" data-thoca="${esc(k.id)}">${k.telP.hocaHaber ? 'Öğretmene haber verildi ✓' : 'Öğretmeni bilgilendir'}</button>`}` : ''}<button class="btn sade kucuk" data-tel="${esc(k.id)}">Telafiyi değiştir</button></div></div>`;
      const tBol = tel.length ? `<h3 class="ara">Planlanan telafiler (${tel.length})</h3>${tel.map(telKart).join('')}` : '';
      return `${vBol}${tBol}${hl.length > 1 ? `<div class="filtre"><select id="ozh" aria-label="Öğretmen"><option value="">Tüm öğretmenler</option>${hl.map(h => `<option value="${esc(h[0])}"${h[0] === ozHoca ? ' selected' : ''}>${esc(h[1])}</option>`).join('')}</select></div>` : ''}
        ${gunlu.length ? `<h3 class="ara">İşaretlenmemiş dersler (${esk.length})</h3>${gunlu.map(x => `<p class="oz-gun">${tarih(x[0])}</p>${x[1].map(kart).join('')}`).join('')}` : ''}
        <h3 class="ara">Bugün · ${tarih(c.bugun)}</h3>${bug.map(kart).join('') || '<div class="bos">İşaretlenecek özel ders yok.</div>'}
        <div class="dugmeler"><button class="btn sade" id="ozek">Başka gün yapılan ders ekle</button></div>
        <h3 class="ara">Son işaretlenenler · bu ay ${top} ders yapıldı</h3>${ky.length ? `<div class="kart oz-liste">${ky.slice(0, 40).map(k => ozKayitKart(k, y, true)).join('')}</div>` : '<div class="bos">Henüz işaretlenen ders yok.</div>'}`;
    };
    const ogrBol = () => {
      const a = c.ogrenciler.filter(o => !o.bitti).sort((p, q) => (q.hesap.vade - p.hesap.vade) || p.ad.localeCompare(q.ad, 'tr')), b = c.ogrenciler.filter(o => o.bitti);
      const borc = c.ogrenciler.reduce((t, o) => t + Math.max(0, o.hesap.borc), 0), vade = c.ogrenciler.filter(o => o.hesap.vade).length;
      const kart = o => `<div class="kart"><div class="satir"><div><h4>${esc(o.ad)}</h4><p>${esc(ozSinif(o.sinif))} · Ödeme: ${esc(c.odemeler[o.odeme])}</p></div>${ozBorc(o.hesap)}</div>
        ${o.planlar.map(p => `<p class="oz-plan"><b>${esc(p.ders)}</b> · ${esc(p.hocaAd)} · ${tl(p.ucret)}<br>${esc(ozSaatler(p))}</p>`).join('')}${o.eksik.length ? `<p class="oz-eksik">Eksik bilgi: ${esc(o.eksik.join(', '))}</p>` : ''}
        <div class="dugmeler"><button class="btn ${o.hesap.vade ? 'sari' : 'sade'}" data-ode="${esc(o.id)}">Ödeme al</button><button class="btn sade" data-kart="${esc(o.id)}">Kartı aç</button></div></div>`;
      return `<div class="oz-ozet"><div><b>${a.length}</b><span>öğrenci</span></div><div><b>${vade}</b><span>ödemesi gelen</span></div><div><b>${tl(borc)}</b><span>toplam borç</span></div></div>
        ${a.map(kart).join('') || '<div class="bos">Henüz özel ders öğrencisi yok. “Yeni öğrenci” ile ilk kaydı yapın.</div>'}${b.length ? `<details class="eski"${b.some(o => o.hesap.vade) ? ' open' : ''}><summary>Özel dersi bitenler (${b.length})</summary>${b.map(kart).join('')}</details>` : ''}
        ${c.ogrenciler.length ? '<div class="dugmeler"><button class="btn sade" id="ozakt">Excel’e aktar</button></div>' : ''}`;
    };
    const hocaBol = () => `${c.hocaHesap.map(h => `<div class="kart"><div class="satir"><div><h4>${esc(h.ad)}</h4><p>Ders başı ${tl(h.ucret)}</p></div><span class="rozet ${h.hak > h.odenen ? 'orta' : 'iyi'}">${h.hak > h.odenen ? `Ödenecek ${tl(h.hak - h.odenen)}` : h.hak < h.odenen ? `Fazla ödenen ${tl(h.odenen - h.hak)}` : 'Ödenecek yok'}</span></div>
        ${h.aylar.slice(0, 12).map(a => `<div class="oz-kayit"><div><b>${AY[+a.ay.slice(5) - 1]} ${a.ay.slice(0, 4)}</b><span>${a.ders} ders</span></div><strong>${tl(a.tutar)}</strong></div>`).join('') || '<p>Henüz işaretlenen dersi yok.</p>'}
        ${h.odemeler.length ? `<p class="oz-gun">Yapılan ödemeler</p>${h.odemeler.slice(0, 12).map(o => `<div class="oz-kayit"><div><b>${ozGun(o.tarih)}</b>${o.not ? `<span>${esc(o.not)}</span>` : ''}</div><strong>${tl(o.tutar)}</strong><button class="btn sade kucuk" data-hsil="${esc(o.id)}">Sil</button></div>`).join('')}` : ''}
        <div class="dugmeler"><button class="btn sari" data-hode="${esc(h.pid)}">Ödeme yapıldı</button><button class="btn sade" data-huc="${esc(h.pid)}">Ücreti değiştir</button></div></div>`).join('')}<p class="oz-dip">Burada yalnız ders başı ücret alan öğretmenler görünür. Maaşlı öğretmenlerin dersleri hesaba katılmaz.</p>`;
    // bütün öğrenciler, bugüne kadar: hangi ders yapıldı, hangisinin parası alındı
    let dr = null;
    const durumBol = () => {
      if (!dr) { iste('ozd_durum').then(x => { dr = x.ogrenciler; if (g === gecerli && ozBol === 'durum') ciz(); }, h => { if (g === gecerli) bildir(h.message, true); }); return '<p class="yukleniyor">Yükleniyor…</p>'; }
      if (!dr.length) return '<div class="bos">Henüz özel ders öğrencisi yok.</div>';
      const l = [...dr].sort((a, b) => b.ozet.alinmayanTl - a.ozet.alinmayanTl || a.ad.localeCompare(b.ad, 'tr')), tp = a => dr.reduce((t, o) => t + o.ozet[a], 0);
      return `${baskiBas('Özel dersler, bugüne kadar')}<div class="oz-ozet"><div><b>${tp('yapildi')}</b><span>yapılan ders</span></div><div><b>${tl(tp('alinmayanTl'))}</b><span>alınacak para</span></div><div><b>${tl(tp('pesinTl'))}</b><span>alındı, daha yapılmadı</span></div></div>
        <div class="dugmeler" style="margin:0 0 12px"><button class="btn sade" id="ozyaz">Yazdır / PDF</button></div>
        ${l.map(o => `<div class="kart"><div class="satir"><div><h4>${esc(o.ad)}</h4><p>${esc(ozSinif(o.sinif))}${o.bitti ? ' · Özel dersi bitti' : ''}</p></div>${ozBorc(o.hesap)}</div>${ozOzet(o.ozet)}<details class="eski oz-det"><summary>${esc(o.ad)} · ders ders göster</summary>${ozTablo(o.satirlar.map((r, i) => [r, i]), c.bugun, false, o.ad)}</details><div class="dugmeler"><button class="btn sade" data-kart="${esc(o.id)}">Kartı aç</button></div></div>`).join('')}`;
    };
    const ciz = () => {
      const bk = c.bekleyen.filter(b => !b.sonra).length, vd = y ? c.ogrenciler.filter(o => o.hesap.vade).length : 0;
      ic().innerHTML = `<div class="satir" style="align-items:center;margin-bottom:12px"><h2 class="bas" style="margin:0">Özel dersler</h2>${y ? '<button class="btn sari" id="ozyeni">Yeni öğrenci</button>' : ''}</div>
        ${y ? `<div class="filtre"><div class="secim">${[['ders', `Dersler${bk ? ` (${bk})` : ''}`], ['ogr', `Öğrenciler${vd ? ` (${vd})` : ''}`], ['durum', 'Bugüne kadar'], ['hoca', 'Öğretmen ödemeleri']].map(x => `<button type="button" data-ob="${x[0]}" aria-pressed="${x[0] === ozBol}">${x[1]}</button>`).join('')}</div></div>` : ''}
        ${ozBol === 'ders' ? dersBol() : ozBol === 'ogr' ? ogrBol() : ozBol === 'durum' ? durumBol() : hocaBol()}`;
      ozHatCiz();
      if (el('ozh')) el('ozh').onchange = () => { ozHoca = el('ozh').value; ciz(); };
    };
    let mesgul = false;
    ic().onclick = async e => {
      const t = s => e.target.closest(s); let b;
      if (t('#ozyeni')) return ozelForm(c, null);
      if (t('#ozek')) return ozDersPencere(c, null, yenile);
      if ((b = t('[data-ob]'))) { ozBol = b.dataset.ob; dr = null; return ciz(); }
      if (t('#ozyaz')) return yazdir();
      if ((b = t('[data-kduz]'))) return ozDersPencere(c, c.kayitlar.find(k => k.id === b.dataset.kduz), yenile);
      if ((b = t('[data-tel]'))) return ozTelafiPencere([...c.telafiler, ...c.kayitlar].find(k => k.id === b.dataset.tel), yenile);
      if ((b = t('[data-thoca]'))) return etutHoca(b.dataset.thoca, yenile, 'ozd_telafi_hoca');
      if ((b = t('[data-tvel]'))) { const k = c.telafiler.find(x => x.id === b.dataset.tvel); return ozVeliPencere(k, k, yenile, true); }
      if ((b = t('[data-vnot]'))) return ozVeliNotPencere([...(c.veliGonder || []), ...c.kayitlar].find(k => k.id === b.dataset.vnot), yenile);
      if ((b = t('[data-vtam]'))) { const k = [...(c.veliGonder || []), ...(c.veliGitti || [])].find(x => x.id === b.dataset.vtam); return ozVeliPencere(k, k, yenile); }
      // WhatsApp'ı açmak "gönderildi" saymaz; kartın "Gönderdim, işaretle" düğmesi öne çıkar
      if ((b = t('[data-vwa]'))) { const d = b.closest('.oz-vg') && b.closest('.oz-vg').querySelector('[data-vel]'); if (d) d.className = 'btn sari kucuk'; bildir('WhatsApp açıldı. Mesaj gittiyse “Gönderdim, işaretle”ye basın.'); return; }
      if ((b = t('[data-kart]'))) return ozelKart(c, b.dataset.kart);
      if ((b = t('[data-ode]'))) return ozOdemePencere(c, c.ogrenciler.find(o => o.id === b.dataset.ode), yenile);
      if ((b = t('[data-hode]')) || (b = t('[data-huc]'))) return ozHocaPencere(c, c.hocaHesap.find(h => h.pid === (b.dataset.hode || b.dataset.huc)), !!b.dataset.huc, yenile);
      if (mesgul) return;
      const yap = async (f, m) => { mesgul = true; try { await f(); await yenile(m); } catch (h) { bildir(h.message, true); } mesgul = false; };
      if ((b = t('[data-isr]'))) {
        const x = c.bekleyen[+b.dataset.isr], d = b.dataset.d; let r;
        await yap(async () => { r = await iste('ozd_isaretle', {o: x.o, plan: x.plan, tarih: x.tarih, slot: x.telafi ? '' : x.slot, saat: x.slot, adet: x.adet, d, tel: x.telafi || ''}); }, `${x.ad}: ${OZ_D[d][0]}`);
        // öğretmen "Yapıldı" deyince velinin göreceği ders notu hemen sorulur
        if (r && r.id && d === 'yapildi' && !y) ozVeliNotPencere({id: r.id, ad: x.ad, ders: x.ders, tarih: x.tarih, saat: x.slot, veliNot: ''}, yenile, true);
        if (r && r.kayit && d === 'gelmedi') ozTelafiPencere(r.kayit, yenile, true);
        return;
      }
      if ((b = t('[data-vel]'))) return yap(() => iste('ozd_veli_haber', {id: b.dataset.vel}), 'Veliye gönderildi olarak işaretlendi');
      if ((b = t('[data-vgeri]'))) return yap(() => iste('ozd_veli_haber', {id: b.dataset.vgeri, geri: true}), 'İşaret kaldırıldı; not yeniden “Veliye gönderilecek” listesinde');
      if ((b = t('[data-hsil]'))) { if (await sor('Ödeme silinsin mi?', 'Öğretmene yapılan bu ödeme kayıttan çıkar.', 'Sil')) yap(() => iste('ozd_hoca_odeme_sil', {id: b.dataset.hsil}), 'Silindi'); return; }
      if (t('#ozakt')) {
        try {
          const x = await iste('ozd_aktar'), h = s => `"${String(s).replace(/^[=+@-](?!\d+$)/, "'$&").replace(/"/g, '""')}"`;
          const s = [['Tarih', 'Öğrenci', 'İşlem', 'Ders', 'Öğretmen', 'Ders sayısı', 'Ücret', 'Ödenen', 'Not'], ...x.satirlar.map(r => [r[0].split('-').reverse().join('.'), ...r.slice(1)])].map(r => r.map(h).join(';')).join('\r\n');
          const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + s], {type: 'text/csv'})); a.download = `ozel-dersler-${c.bugun}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        } catch (h) { bildir(h.message, true); }
      }
    };
    ciz();
  }
  function ozHocaPencere(c, h, ucret, sonra) {
    ozPencere(`<h2>${ucret ? 'Ders başı ücret' : 'Öğretmene ödeme'}</h2><p>${esc(h.ad)}${ucret ? '' : ` · Ödenecek ${tl(Math.max(0, h.hak - h.odenen))}`}</p><div class="oz-form">${ozKutu(ucret ? 'Yeni ücret (TL)' : 'Tutar (TL)', 'ozpt', ucret ? h.ucret : Math.max(0, h.hak - h.odenen) || '', 'inputmode="numeric" maxlength="10"')}
      <div class="alan"><label for="ozt">${ucret ? 'Hangi günden itibaren?' : 'Gün'}</label><input type="date" id="ozt"${ucret ? '' : ` max="${c.bugun}"`} value="${c.bugun}"></div>${ucret ? '<p>O günden önceki dersler eski ücretle kalır.</p>' : ozKutu('Not', 'oznt', '', 'maxlength="200"')}</div>`, 'Kaydet', async u => {
      const t = ozSayi(el('ozpt').value);
      if (!t || t < 0) return u('Tutarı yazın.');
      await iste(ucret ? 'ozd_hoca_ucret' : 'ozd_hoca_odeme', ucret ? {hoca: h.pid, ucret: t, bas: el('ozt').value} : {hoca: h.pid, tutar: t, tarih: el('ozt').value, not: el('oznt').value.trim()});
      sonra('Kaydedildi'); return true;
    });
  }

  // öğrenci kartı: kimlik, veli, hesap, bütün ders ve ödemeler
  let ozTbl = 'hepsi';
  async function ozelKart(c, id) {
    const g = bekle();
    let x;
    try { x = await iste('ozd_ogr', {id}); } catch (h) { return hataCiz(g, h); }
    if (g !== gecerli) return;
    const o = x.ogr, h = x.hesap; ozTaze = null;
    const sat = x.satirlar.map((r, i) => [{...r, o: id, telP: r.id ? (x.kayitlar.find(k => k.id === r.id) || {}).telP : null}, i]), tb = {bugun: sat.filter(r => r[0].h !== 'planli'), ileri: sat.filter(r => r[0].h === 'planli'), hepsi: sat};
    const tabloCiz = () => { el('oztb').innerHTML = ozTablo(tb[ozTbl], c.bugun, true, o.ad); document.querySelectorAll('[data-tb]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tb === ozTbl)); };
    const yenile = async m => { const s = window.scrollY; await ozelKart(c, id); window.scrollTo(0, s); if (m) { bildir(m); ozHatirlat(true); } };
    const bl = (a, b) => `<div><span>${a}</span><b>${b ? esc(b) : '—'}</b></div>`;
    const silinir = !x.kayitlar.length && !x.odemeler.length;
    window.scrollTo(0, 0);
    ic().innerHTML = `<button class="geri" id="ozg">‹ Özel dersler</button><div class="satir" style="align-items:center;margin-bottom:12px"><h2 class="bas" style="margin:0">${esc(o.ad)}</h2>${ozBorc(h)}</div>
      <div class="kart"><div class="oz-bilgi">${bl('Sınıf', ozSinif(o.sinif))}${bl('Okul', o.okul)}${bl('T.C. kimlik no', o.tc)}${bl('Doğum tarihi', o.dt.split('-').reverse().join('.'))}${o.adres ? bl('Adres', o.adres) : ''}${bl('Ödeme şekli', c.odemeler[o.odeme])}</div>
        ${o.veliler.map(v => `<div class="veli" style="margin-top:8px"><span>${esc(v.ad || 'Veli')}${v.yakin ? ` · ${esc(v.yakin)}` : ''}</span>${v.tel ? `<a class="btn sade kucuk" href="tel:+90${esc(v.tel)}">${ozTel(v.tel)}</a>` : ''}</div>`).join('')}${o.not ? `<p class="an-not" style="margin-top:10px"><b>Not:</b> ${esc(o.not)}</p>` : ''}
        <div class="dugmeler"><button class="btn sade" id="ozd">Bilgileri düzenle</button></div></div>
      <div class="kart">${o.planlar.map(p => `<p class="oz-plan"><b>${esc(p.ders)}</b> · ${esc(p.hocaAd)} · ${tl(p.ucret)}${p.bitti ? ` · ${ozGun(p.bitti)} günü bitti` : `<br>${esc(ozSaatler({saatler: p.saatler.filter(s => !s.son)}))}`}</p>`).join('')}</div>
      <div class="kart"><h4>Hesap</h4><div class="oz-bilgi">${o.devir ? bl(o.devir > 0 ? 'Önceki borç' : 'Önceden peşin', tl(o.devir)) : ''}${bl(`Yapılan ders: ${h.ders}`, tl(h.tutar))}${bl('Ödenen', tl(h.odenen))}${bl(h.borc < 0 ? 'Peşin kalan' : 'Kalan borç', tl(h.borc))}</div><div class="dugmeler"><button class="btn sari" id="ozo2">Ödeme al</button></div></div>
      <h3 class="ara">Bugüne kadar</h3><div class="kart">${ozOzet(x.ozet)}</div>
      <h3 class="ara">Ders tablosu</h3><div class="filtre"><div class="secim">${[['hepsi', 'Hepsi'], ['bugun', 'Bugüne kadar'], ['ileri', 'Önümüzdeki 3 ay']].map(t => `<button type="button" data-tb="${t[0]}">${t[1]}</button>`).join('')}</div></div><div id="oztb"></div>${ozAciklama}
      <div class="dugmeler"><button class="btn sade" id="ozek">Başka gün yapılan ders ekle</button><button class="btn sade" id="ozyaz">Yazdır / PDF</button></div>
      <h3 class="ara">Ödemeler</h3>${x.odemeler.length ? `<div class="kart oz-liste">${x.odemeler.map(k => `<div class="oz-kayit"><div><b>${ozGun(k.tarih)} · ${esc(c.yollar[k.yol])}</b><span>${esc(ozKapsam(x.kapsam[k.id]))}</span><span>Alan: ${esc(k.kimAd)}${k.not ? ` · ${esc(k.not)}` : ''}</span></div><strong>${tl(k.tutar)}</strong><button class="btn sade kucuk" data-osil="${esc(k.id)}">Sil</button></div>`).join('')}</div>` : '<div class="bos">Ödeme kaydı yok.</div>'}
      <div class="dugmeler">${o.bitti ? '<button class="btn sade" id="ozgeri">Yeniden başlat</button>' : silinir ? '' : '<button class="btn sade" id="ozbit">Özel dersi bitti</button>'}${silinir ? '<button class="btn sade" id="ozsil">Kaydı sil</button>' : ''}</div>`;
    tabloCiz();
    ic().onclick = async e => {
      const t = s => e.target.closest(s); let b;
      if ((b = t('[data-tb]'))) { ozTbl = b.dataset.tb; return tabloCiz(); }
      if (t('#ozyaz')) return yazdir();
      if (t('#ozek')) return ozDersPencere({...c, ogrenciler: c.ogrenciler.filter(q => q.id === id)}, null, yenile);
      if ((b = t('[data-tn]'))) { const r = sat[+b.dataset.tn][0]; return ozVeliNotPencere(x.kayitlar.find(k => k.id === r.id), yenile); }
      if ((b = t('[data-tv]'))) { const k = x.kayitlar.find(q => q.id === sat[+b.dataset.tv][0].id); try { return ozVeliPencere(k, await iste('ozd_veli_mesaj', {id: k.id}), yenile); } catch (h) { return bildir(h.message, true); } }
      if ((b = t('[data-tt]'))) { const k = x.kayitlar.find(q => q.id === sat[+b.dataset.tt][0].id), z = k.telP && !k.telP.d && k.telP.tarih >= c.bugun ? (await iste('ozd_liste').catch(() => ({telafiler: []}))).telafiler.find(q => q.id === k.id) : null; return z ? ozVeliPencere(z, z, yenile, true) : k.telP && k.telP.d ? ozDersPencere(c, k, yenile) : ozTelafiPencere(k, yenile); }
      if ((b = t('[data-tr]'))) { const r = sat[+b.dataset.tr][0]; return r.id ? ozDersPencere(c, x.kayitlar.find(k => k.id === r.id), yenile) : ozIsaretPencere(r, o.ad, yenile); }
      const yap = async (islem, ek, m, geri) => { try { await iste(islem, ek); if (geri) { await ozelCiz(); bildir(m); } else await yenile(m); } catch (y) { bildir(y.message, true); } };
      if (t('#ozg')) return ozelCiz();
      if (t('#ozd')) return ozelForm(c, o);
      if (t('#ozo2')) return ozOdemePencere(c, {...o, ...x}, yenile);
      if ((b = t('[data-osil]'))) { const k = x.odemeler.find(y => y.id === b.dataset.osil); if (await sor('Ödeme silinsin mi?', `${ozGun(k.tarih)} · ${tl(k.tutar)} (${c.yollar[k.yol]}) kayıttan çıkar, borç yeniden hesaplanır.`, 'Sil')) yap('ozd_odeme_sil', {id: k.id}, 'Ödeme silindi'); return; }
      if (t('#ozbit') && await sor('Özel dersi bitti mi?', `${o.ad} haftalık listeden çıkar. Ders ve ödeme kayıtları, varsa borcu durur.`, 'Bitti')) return yap('ozd_ogr_bitir', {id}, 'Biten derslere alındı');
      if (t('#ozgeri')) return yap('ozd_ogr_bitir', {id, geri: true}, 'Yeniden başladı');
      if (t('#ozsil') && await sor('Kayıt silinsin mi?', `${o.ad} için girilen bütün bilgiler silinir.`, 'Sil')) return yap('ozd_ogr_sil', {id}, 'Silindi', true);
    };
  }

  // ilk kayıt ve düzenleme
  function ozelForm(c, o) {
    const g = ++gecerli;
    const f = {sinif: o ? o.sinif : '', odeme: o ? o.odeme : '',
      pl: o ? o.planlar.filter(p => !p.bitti).map(p => ({id: p.id, ders: p.ders, hoca: p.hoca, ucret: p.ucret, eski: p.ucret, saatler: p.saatler.filter(s => !s.son).map(s => ({g: s.g, saat: s.saat, adet: s.adet}))})) : [{ders: '', hoca: '', ucret: '', saatler: [{g: 0, saat: '', adet: 1}]}]};
    const vl = [0, 1].map(i => (o && o.veliler[i]) || {yakin: ['Anne', 'Baba'][i], ad: '', tel: ''});
    const yk = ['Anne', 'Baba', 'Abla', 'Ağabey', 'Diğer'];
    const sec = (id, ad, l, v, bos) => `<select id="${id}" aria-label="${ad}">${bos ? `<option value="">${bos}</option>` : ''}${l.map(x => `<option value="${esc(x[0])}"${x[0] === v ? ' selected' : ''}>${esc(x[1])}</option>`).join('')}</select>`;
    window.scrollTo(0, 0);
    ic().innerHTML = `<button class="geri" id="ozg">‹ Vazgeç</button><h2 class="bas">${o ? esc(o.ad) : 'Yeni özel ders öğrencisi'}</h2>
      <div class="kart"><h4 class="oz-bas">Öğrenci</h4>
        <div class="alan"><label for="ozoid">Kurumda kayıtlı öğrenci mi?</label><select id="ozoid"><option value="">Hayır, yalnız özel ders</option>${c.portal.map(p => `<option value="${esc(p.oid)}"${o && o.oid === p.oid ? ' selected' : ''}>${esc(p.grupAd)} · ${esc(p.ad)}</option>`).join('')}</select></div>
        ${ozKutu('Adı soyadı', 'ozad', o ? o.ad : '', 'maxlength="60"')}<div class="alan"><label for="ozsn">Sınıfı</label>${sec('ozsn', 'Sınıfı', OZ_SINIF.map(s => [s, ozSinif(s)]), f.sinif, 'Seçin')}</div>
        <div class="oz-iki">${ozKutu('T.C. kimlik no', 'oztc', o ? o.tc : '', 'inputmode="numeric" maxlength="11"')}<div class="alan"><label for="ozdt">Doğum tarihi</label><input type="date" id="ozdt" max="${c.bugun}" value="${o ? o.dt : ''}"></div></div>
        ${ozKutu('Okulu', 'ozok', o ? o.okul : '', 'maxlength="100"')}${ozKutu('Adresi (isteğe bağlı)', 'ozadr', o ? o.adres : '', 'maxlength="200"')}</div>
      <div class="kart"><h4 class="oz-bas">Veli</h4>${vl.map((v, i) => `<div class="oz-veli"><div class="alan"><label for="ozvy${i}">Yakınlığı</label>${sec('ozvy' + i, 'Yakınlığı', [...new Set([...yk, ...(v.yakin ? [v.yakin] : [])])].map(y => [y, y]), v.yakin)}</div>${ozKutu('Adı soyadı', 'ozva' + i, v.ad, 'maxlength="60"')}${ozKutu('Telefonu', 'ozvt' + i, ozTel(v.tel), 'inputmode="tel" maxlength="20" placeholder="05.. ... .. .."')}</div>`).join('')}</div>
      <div id="ozpl"></div><div class="dugmeler" style="margin:0 0 14px"><button type="button" class="btn sade" id="ozpe">Başka ders ekle</button></div>
      <div class="kart"><h4 class="oz-bas">Ödeme</h4><div class="alan"><span class="et">Ödeme şekli</span><div class="secim" id="ozos">${Object.entries(c.odemeler).map(x => ozDg('odm', x[0], x[1], x[0] === f.odeme)).join('')}</div></div>
        ${ozKutu('Bu sisteme geçmeden önceki borcu (TL, yoksa boş)', 'ozdv', o && o.devir ? o.devir : '', 'inputmode="numeric" maxlength="10"')}
        <div class="alan"><label for="ozbs">Dersler hangi günden itibaren işaretlensin?</label><input type="date" id="ozbs" value="${o ? o.bas : c.bugun}">${o ? '<p class="oz-dip" style="margin-top:6px">Geriye alırsanız o günden beri haftalık günlere denk gelen dersler tabloya “İşaretle” diye gelir.</p>' : ''}</div>${ozKutu('Not', 'oznt', o ? o.not : '', 'maxlength="400"')}</div>
      <p class="uyari" id="ozu" role="alert"></p><div class="dugmeler"><button class="btn sari" id="ozkay">Kaydet</button></div>`;
    const ciz = () => {
      el('ozpl').innerHTML = f.pl.map((p, i) => `<div class="kart"><div class="satir"><h4 class="oz-bas">${f.pl.length > 1 ? `${i + 1}. ders` : 'Ders'}</h4>${f.pl.length > 1 ? `<button type="button" class="oz-link" data-psil="${i}">${p.id ? 'Bu dersi bitir' : 'Çıkar'}</button>` : ''}</div>
        <div class="oz-iki"><div class="alan"><label for="ozpd${i}">Ders</label><select id="ozpd${i}" data-pi="${i}" data-al="ders"><option value="">Seçin</option>${[...new Set([...OZ_DERS, ...(p.ders ? [p.ders] : [])])].map(d => `<option${d === p.ders ? ' selected' : ''}>${esc(d)}</option>`).join('')}</select></div>
        <div class="alan"><label for="ozph${i}">Öğretmen</label><select id="ozph${i}" data-pi="${i}" data-al="hoca"><option value="">Seçin</option>${c.hocalar.map(h => `<option value="${esc(h.pid)}"${h.pid === p.hoca ? ' selected' : ''}>${esc(h.ad)} · ${esc(h.gorev)}</option>`).join('')}</select></div></div>
        <div class="alan"><label for="ozpu${i}">Bir dersin ücreti (TL)</label><input type="text" id="ozpu${i}" data-pi="${i}" data-al="ucret" inputmode="numeric" maxlength="7" autocomplete="off" value="${esc(p.ucret)}"></div>
        <div class="alan" id="ozub${i}"${p.eski && String(p.ucret) !== String(p.eski) ? '' : ' hidden'}><label for="ozpb${i}">Yeni ücret hangi günden itibaren?</label><input type="date" id="ozpb${i}" data-pi="${i}" data-al="ucretBas" value="${p.ucretBas || c.bugun}"></div>
        <span class="oz-et">Haftalık gün ve saat</span>${p.saatler.map((s, j) => `<div class="oz-saat"><select aria-label="Gün" data-pi="${i}" data-si="${j}" data-al="g"><option value="0">Gün</option>${[1, 2, 3, 4, 5, 6, 7].map(d => `<option value="${d}"${d === s.g ? ' selected' : ''}>${GUN[d]}</option>`).join('')}</select><input type="time" aria-label="Saat" data-pi="${i}" data-si="${j}" data-al="saat" value="${s.saat}"><select aria-label="Ders sayısı" data-pi="${i}" data-si="${j}" data-al="adet">${[1, 2, 3, 4].map(n => `<option value="${n}"${n === s.adet ? ' selected' : ''}>${n} ders</option>`).join('')}</select><button type="button" class="oz-link" data-ssil="${i}-${j}" aria-label="Saati çıkar">Çıkar</button></div>`).join('')}
        <button type="button" class="oz-link" data-sek="${i}">+ Gün ekle</button></div>`).join('');
    };
    const oku = x => {
      const d = x.dataset; if (d.al === undefined) return;
      const p = f.pl[+d.pi], h = d.si === undefined ? p : p.saatler[+d.si];
      h[d.al] = d.al === 'g' || d.al === 'adet' ? +x.value : x.value;
      if (d.al === 'ucret' && p.eski) el('ozub' + d.pi).hidden = ozSayi(x.value) === p.eski;
    };
    el('ozpl').oninput = e => oku(e.target); el('ozpl').onchange = e => oku(e.target);
    el('ozoid').onchange = () => {
      const p = c.portal.find(x => x.oid === el('ozoid').value); if (!p) return;
      if (!el('ozad').value.trim()) el('ozad').value = p.ad;
      const s = (/^(\d+)/.exec(p.grupAd) || [])[1]; if (s && !el('ozsn').value) el('ozsn').value = s;
    };
    const kaydet = async onay => {
      const u = m => { el('ozu').textContent = m; };
      u('');
      const dv = el('ozdv').value.trim() === '' ? 0 : ozSayi(el('ozdv').value);
      if (dv === null) return u('Önceki borcu rakamla yazın.');
      if (f.pl.some(p => ozSayi(p.ucret) === null)) return u('Bir dersin ücretini yazın.');
      const b = el('ozkay'); b.disabled = true;
      try {
        const x = await iste('ozd_ogr_yaz', {id: o ? o.id : '', oid: el('ozoid').value, ad: el('ozad').value.trim(), sinif: el('ozsn').value, tc: el('oztc').value.trim(), dt: el('ozdt').value, okul: el('ozok').value.trim(), adres: el('ozadr').value.trim(), not: el('oznt').value.trim(),
          veliler: [...[0, 1].map(i => ({yakin: el('ozvy' + i).value, ad: el('ozva' + i).value.trim(), tel: el('ozvt' + i).value.trim()})), ...(o ? o.veliler.slice(2) : [])], odeme: f.odeme, devir: dv, bas: el('ozbs').value,
          planlar: f.pl.map(p => ({...(p.id ? {id: p.id} : {}), ders: p.ders, hoca: p.hoca, ucret: ozSayi(p.ucret), ...(p.ucretBas ? {ucretBas: p.ucretBas} : {}), saatler: p.saatler})), onay: !!onay});
        if (g !== gecerli) return;
        if (x.cakisma) { b.disabled = false; if (await sor('Kontrol edin', x.cakisma.join(' · '), 'Yine de kaydet')) return kaydet(true); return; }
        ozBol = 'ogr'; await ozelCiz(); bildir('Kaydedildi');
      } catch (h) { if (g === gecerli) { u(h.message); b.disabled = false; } }
    };
    ic().onclick = e => {
      const t = s => e.target.closest(s); let b;
      if (t('#ozg')) return o ? ozelKart(c, o.id) : ozelCiz();
      if (t('#ozkay')) return kaydet(false);
      if (t('#ozpe')) { f.pl.push({ders: '', hoca: '', ucret: '', saatler: [{g: 0, saat: '', adet: 1}]}); return ciz(); }
      if ((b = t('[data-odm]'))) { f.odeme = b.dataset.odm; el('ozos').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
      if ((b = t('[data-psil]'))) { f.pl.splice(+b.dataset.psil, 1); return ciz(); }
      if ((b = t('[data-sek]'))) { f.pl[+b.dataset.sek].saatler.push({g: 0, saat: '', adet: 1}); return ciz(); }
      if ((b = t('[data-ssil]'))) { const [i, j] = b.dataset.ssil.split('-').map(Number); f.pl[i].saatler.splice(j, 1); return ciz(); }
    };
    ciz();
  }

  // ---------------- kitap ödevi ----------------
  async function kitapCiz() {
    const g = bekle();
    try {
      const c = await iste('kitap_liste');
      if (g !== gecerli) return;
      const kart = o => { const tamam = o.isaretli >= o.ogrenci;
        return `<div class="kart"><div class="satir"><div><p>${esc(o.grupAd)} · ${esc(o.ders)}</p><h4>${esc(o.kitap)}</h4><p><b>${esc(o.bolum)}</b></p></div><span class="rozet ${tamam ? 'iyi' : o.kontrol < c.bugun ? 'kotu' : 'orta'}">${tamam ? 'Kontrol tamam' : o.isaretli ? `${o.isaretli}/${o.ogrenci} işaretli` : o.kontrol < c.bugun ? 'Kontrol bekliyor' : 'Verildi'}</span></div>
          <p>Kontrol: ${tarih(o.kontrol)}${o.kim ? ` · Veren: ${esc(o.kim)}` : ''}</p>${o.isaretli ? `<p>${[['yapti', 'yaptı'], ['yarim', 'yarım'], ['yapmadi', 'yapmadı'], ['gelmedi', 'gelmedi']].filter(x => o.say[x[0]]).map(x => `${o.say[x[0]]} ${x[1]}`).join(' · ')}</p>` : ''}${o.adlar && (o.adlar.yapmadi.length || o.adlar.yarim.length) ? `<div class="yapmayan">${o.adlar.yapmadi.length ? `<b>Yapmayanlar (${o.adlar.yapmadi.length}):</b> ${o.adlar.yapmadi.map(esc).join(', ')}` : ''}${o.adlar.yarim.length ? `${o.adlar.yapmadi.length ? '<br>' : ''}<b>Yarım (${o.adlar.yarim.length}):</b> ${o.adlar.yarim.map(esc).join(', ')}` : ''}</div>` : ''}
          <div class="dugmeler"><button class="btn ${tamam ? 'sade' : 'sari'}" data-kontrol="${esc(o.id)}">${tamam ? 'Kontrolü gör' : 'Kontrol et'}</button><button class="btn sade" data-kopya="${esc(o.id)}">Yenisini ver</button>${!o.isaretli && (o.benim || ben.kisi.roller.includes('yonetim')) ? `<button class="btn sade" data-sil="${esc(o.id)}">Sil</button>` : ''}</div></div>`; };
      // geçmiş: kontrol haftasının Pazar 20.00'si dolmuş (sunucu bildirir) ya da kontrol günü geçmiş ve işaretlemesi bitmiş.
      // Geçmişte kalıp işaretlenmemiş olanlar ayrıca üstteki kısa kartta listelenir.
      const eskiMi = o => o.gecmis || (o.kontrol < c.bugun && o.isaretli >= o.ogrenci);
      let f = filtreAl(), kh = '', ky = false, gor = 'kart';      // kh: seçilen hafta (boş = güncel görünüm), ky: yalnız yapmayanlar, gor: kart | tablo
      const tabloVar = c.odevler.some(o => o.ogr);
      const ciz = () => {
        const l = c.odevler.filter(o => filtreUyar(o.grup, f)), acik = l.filter(o => !eskiMi(o)).reverse(), eski = l.filter(eskiMi);
        const hs = [...new Set(l.map(o => haftaBas(o.kontrol)))].sort().reverse().filter((h, i) => i < 8 || h === kh);
        if (kh && !hs.includes(kh)) kh = '';
        const tablo = gor === 'tablo' && hs.length > 0, bh = haftaBas(c.bugun);
        const sh = tablo ? kh || (hs.includes(bh) ? bh : hs.find(h => h < bh) || hs[hs.length - 1]) : kh;      // tabloda her zaman bir hafta seçilidir
        const yok = tablo ? '' : yokKlasor((c.yok || []).filter(y => y.tur !== 'test' && filtreUyar([y.grup], f)), 'kitap');
        const eksik = o => o.adlar && (o.adlar.yapmadi.length || o.adlar.yarim.length);
        const hsec = hs.length ? `<div class="filtre"><div class="secim">${[...(tablo ? [] : [['', 'Güncel']]), ...hs.map(h => [h, haftaEt(h)])].map(x => `<button type="button" data-kh="${x[0]}" aria-pressed="${x[0] === sh}">${esc(x[1])}</button>`).join('')}</div><div class="secim sag"><button type="button" data-ky="1" aria-pressed="${ky}">Yalnız yapmayanlar</button></div></div>` : '';
        const govde = tablo ? kitapOzet(l.filter(o => haftaBas(o.kontrol) === sh), f, ky) : kh || ky
          ? (l.filter(o => (!kh || haftaBas(o.kontrol) === kh) && (!ky || eksik(o))).sort((a, b) => a.kontrol < b.kontrol ? -1 : 1).map(kart).join('') || `<div class="bos">${ky ? 'Yapmayan öğrenci yok (ya da kontrol henüz işaretlenmedi).' : 'Bu hafta bu sınıflarda ödev yok.'}</div>`)
          : gecKontrol(l.filter(o => kontrolsuz(o) && (o.benim || !ben.kisi.roller.includes('yonetim')))) + (acik.map(kart).join('') || (c.odevler.length ? '<div class="bos">Bu sınıflarda güncel kitap ödevi yok.</div>' : yok ? '' : '<div class="bos">Henüz kitap ödevi yok.</div>')) + gecmisBolum('kitap', eski, o => o.kontrol, kart, x => { const n = x.filter(kontrolsuz).length; return n ? `${n} kontrol bekliyor` : ''; },
            h => tabloVar ? `<div class="dugmeler eski-oz"><button class="btn sade kucuk" data-ozh="${h}">Sınıf sınıf özet tablo / PDF</button></div>` : '');
        ic().innerHTML = `<div class="satir" style="align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px"><h2 class="bas" style="margin:0">Kitap ödevleri</h2><div class="dugmeler" style="margin:0"><button class="btn sade" id="pdfYaz">PDF / Yazdır</button><button class="btn sade" id="yokver">Bu hafta ödev yok</button><button class="btn sari" id="yeni">Yeni ödev</button></div></div>${baskiBas('Kitap ödevleri · ' + filtreAd(f) + (tablo ? ' · Özet tablo' : '') + (sh ? ' · ' + haftaEt(sh) : '') + (ky ? ' · Ödevi yapmayanlar' : ''))}${yok}${(x => x ? `<div class="filtre">${x}</div>` : '')(filtreSecenek(c.odevler, f) + (tabloVar ? `<div class="secim sag">${[['kart', 'Kartlar'], ['tablo', 'Özet tablo']].map(x => `<button type="button" data-gor="${x[0]}" aria-pressed="${x[0] === gor}">${x[1]}</button>`).join('')}</div>` : ''))}${hsec}${govde}`;
      };
      ciz();
      ic().onclick = async e => {
        const fb = e.target.closest('[data-filtre]'); if (fb) { f = fb.dataset.filtre; filtreYaz(f); return ciz(); }
        const gb = e.target.closest('[data-gor]'); if (gb) { gor = gb.dataset.gor; return ciz(); }
        const oh = e.target.closest('[data-ozh]'); if (oh) { kh = oh.dataset.ozh; gor = 'tablo'; ciz(); return window.scrollTo(0, 0); }
        const khb = e.target.closest('[data-kh]'); if (khb) { kh = khb.dataset.kh; return ciz(); }
        if (e.target.closest('[data-ky]')) { ky = !ky; return ciz(); }
        if (e.target.closest('#pdfYaz')) return yazdir();
        const k = e.target.closest('[data-kontrol]'), y = e.target.closest('[data-kopya]'), s = e.target.closest('[data-sil]'), yg = e.target.closest('[data-yokgeri]');
        if (yg) return yokGeri(yg.dataset.yokgeri, 'kitap');
        if (e.target.closest('#yokver')) yokFormu(c, 'kitap');
        else if (e.target.closest('#yeni')) odevFormu(c, null);
        else if (k) kontrolCiz(k.dataset.kontrol);
        else if (y) odevFormu(c, c.odevler.find(x => x.id === y.dataset.kopya));
        else if (s && await sor('Ödev silinsin mi?', 'Öğrenciler bu ödevi artık görmez.', 'Sil')) { try { await iste('kitap_sil', {id: s.dataset.sil}); bildir('Silindi'); kitapCiz(); } catch (h) { bildir(h.message, true); } }
      };
    } catch (h) { hataCiz(g, h); }
  }
  // kitap ödevi özeti: bir haftanın ödevleri, her sınıf için öğrenci × ödev (online testlerdeki özetin eşi; PDF'te her sınıf ayrı sayfa)
  // Toplam: yaptığı / kontrol edilen. Derse gelmediği ve henüz işaretlenmemiş ödevler toplama girmez.
  function kitapOzet(l, f, ky) {
    const SY = {yapti: ['b', '✓'], yarim: ['y', 'yarım'], yapmadi: ['n', '✗'], gelmedi: ['g', 'gelmedi']}, eks = d => d === 'yapmadi' || d === 'yarim';
    const gAd = {}; l.forEach(o => { const a = o.grupAd.split(', '); o.grup.forEach((g, i) => { gAd[g] = a[i] || g; }); });
    const gruplar = Object.keys(gAd).filter(g => f === 'hepsi' || duzey(g) === f).sort((a, b) => gAd[a].localeCompare(gAd[b], 'tr', {numeric: true}));
    return `<p class="ozet-not">✓ yaptı · yarım · ✗ yapmadı · gelmedi: o gün derste yoktu · ? kontrolü işaretlenmedi.${ky ? ' Yalnız yapmadığı ya da yarım bıraktığı ödevi olanlar.' : ''}</p>` + (gruplar.map(g => {
      const og = l.filter(o => o.grup.includes(g)).sort((a, b) => a.kontrol < b.kontrol ? -1 : a.kontrol > b.kontrol ? 1 : a.ders.localeCompare(b.ders, 'tr'));
      const ad = {}, kisi = og.map(o => new Map((o.ogr || []).map(x => { ad[x[2]] = x[0]; return [x[2], x[1]]; }))), bek = og.filter(o => o.isaretli < o.ogrenci).length;
      const satir = [...new Set(kisi.flatMap(m => [...m.keys()]))].sort((a, b) => ad[a].localeCompare(ad[b], 'tr')).map(a => [ad[a], kisi.map(m => m.has(a) ? m.get(a) || '?' : '')]).filter(([, d]) => !ky || d.some(eks));
      return `<div class="ozet-sinif"><h3 class="ara">${esc(gAd[g])}</h3>${!satir.length ? `<div class="yapmayan${bek ? '" style="background:#f1eee6;color:#55555d' : ' tamam'}">${bek ? `İşaretlenen kontrollerde yapmayan yok · ${bek} ödevin kontrolü tamamlanmadı` : '✓ Yapmayan yok'}</div>` : `<div class="ozet-kap"><table class="ozet kitap${og.length > 7 ? ' cok' : ''}"><thead><tr><th>Öğrenci</th>${og.map(o => `<th>${esc(o.ders)}<small>${esc(o.kitap)}</small><small>${esc(o.bolum)}</small><small>${esc(tarih(o.kontrol).split(' ').slice(0, 2).join(' '))}${o.isaretli < o.ogrenci ? ` · ${o.isaretli}/${o.ogrenci} işaretli` : ''}</small></th>`).join('')}<th>Toplam</th></tr></thead><tbody>${satir.map(([a, d]) =>
        `<tr><td>${esc(a)}</td>${d.map(x => SY[x] ? `<td class="${SY[x][0]}">${SY[x][1]}</td>` : `<td class="hic">${x || '–'}</td>`).join('')}<td>${(n => n ? `${d.filter(x => x === 'yapti').length}/${n}` : '–')(d.filter(x => x === 'yapti' || eks(x)).length)}</td></tr>`).join('')}</tbody></table></div>`}</div>`; }).join('') || '<div class="bos">Bu hafta bu sınıflarda kitap ödevi yok.</div>');
  }
  function odevFormu(c, o) {
    gecerli++;
    const f = {grup: o ? [...o.grup] : ben.siniflar.length === 1 ? [ben.siniflar[0].grup] : [], ders: o ? o.ders : ''};
    const oneri = (() => { for (let i = 1; i <= 14; i++) { const d = gn(ben.bugun); d.setDate(d.getDate() + i); if (f.grup[0] ? ben.dersler.some(x => x.g === no(d) && x.grup === f.grup[0]) : no(d) === 6) return iso(d); } return ben.bugun; })();
    ic().innerHTML = `<button class="geri" id="geri">‹ Geri</button><h2 class="bas">Yeni kitap ödevi</h2><div class="kart">
      <div class="alan"><span class="et">Sınıf</span><div class="secim" id="fs"></div></div><div class="alan" id="fdk"><span class="et">Ders</span><div class="secim" id="fd"></div></div>
      <div class="alan"><label for="fk">Kitap</label><input type="text" id="fk" maxlength="120" list="kl" autocomplete="off" placeholder="Fenomen Matematik" value="${esc(o ? o.kitap : '')}"><datalist id="kl">${c.kitaplar.map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>
      <div class="alan"><label for="fb">Testler</label><input type="text" id="fb" maxlength="200" autocomplete="off" placeholder="51-55 arası testler"></div>
      <div class="alan"><label for="ft">Kontrol günü</label><input type="date" id="ft" min="${ben.bugun}" value="${oneri}"><p id="fty" style="font-weight:800;color:#55555d;margin-top:6px"></p></div>
      <div class="alan"><label for="fn">Not (isteğe bağlı)</label><input type="text" id="fn" maxlength="400" autocomplete="off"></div>
      <p class="uyari" id="fu" role="alert"></p><button class="btn sari tam" id="fg">Ödevi yayınla</button></div>`;
    const ciz = () => {
      el('fs').innerHTML = ben.siniflar.map(s => `<button type="button" data-v="${esc(s.grup)}" aria-pressed="${f.grup.includes(s.grup)}">${esc(s.ad)}</button>`).join('');
      const l = f.grup.length ? f.grup.map(x => ben.siniflar.find(s => s.grup === x).dersler).reduce((a, b) => a.filter(y => b.includes(y))) : [];
      const kd = f.grup.length ? f.grup.map(x => ben.siniflar.find(s => s.grup === x).kendiDers).reduce((a, b) => a.filter(y => b.includes(y))) : [];
      if (!l.includes(f.ders)) f.ders = l.length === 1 ? l[0] : kd.length === 1 ? kd[0] : '';
      el('fd').innerHTML = l.map(x => `<button type="button" data-v="${esc(x)}" aria-pressed="${f.ders === x}">${esc(x)}</button>`).join('') || `<p style="font-weight:700;color:#55555d">${f.grup.length ? 'Seçilen sınıfların ortak dersi yok.' : 'Önce sınıf seçin.'}</p>`;
      el('fty').textContent = el('ft').value ? tarih(el('ft').value) : '';
    };
    ciz();
    el('geri').onclick = kitapCiz;
    el('ft').oninput = ciz;
    el('fs').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { const v = b.dataset.v; f.grup = f.grup.includes(v) ? f.grup.filter(x => x !== v) : [...f.grup, v]; ciz(); } };
    el('fd').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { f.ders = b.dataset.v; ciz(); } };
    el('fg').onclick = async () => {
      const u = m => { el('fu').textContent = m; };
      const kitap = el('fk').value.trim(), bolum = el('fb').value.trim(), kontrol = el('ft').value;
      if (!f.grup.length) return u('Sınıf seçin.');
      if (!f.ders) return u('Ders seçin.');
      if (!kitap || !bolum) return u('Kitabı ve testleri yazın.');
      if (!kontrol) return u('Kontrol gününü seçin.');
      u('');
      if (!await sor('Ödev yayınlansın mı?', `${f.grup.map(sinifAd).join(', ')} · ${f.ders} · ${kitap} ${bolum} · Kontrol ${tarih(kontrol)}`, 'Yayınla')) return;
      el('fg').disabled = true;
      try { await iste('kitap_ver', {grup: f.grup, ders: f.ders, kitap, bolum, kontrol, not: el('fn').value.trim()}); bildir('Ödev yayınlandı'); ac('kitap'); }
      catch (h) { if (el('fu')) { u(h.message); el('fg').disabled = false; } }
    };
  }
  // "Bu hafta kitap ödevi / online test yok": yönetimin Eksik Ödevler listesinde o sınıf-ders için o tür eksik sayılmaz
  const YOK_AD = {kitap: ['kitap ödevi', 'Kitap ödevi', 'Online test'], test: ['online test', 'Online test', 'Kitap ödevi']};
  // bildirimler tek kapalı klasörde, hafta hafta kısa satırlar (kartlar asıl listeyi aşağı itiyordu, 2026-12-13)
  const yokSatir = y => `<div class="gec-s"><div><b>${esc(y.grupAd)} · ${esc(y.ders)}</b>${y.neden || y.kim ? `<small>${[y.neden, y.kim].filter(Boolean).map(esc).join(' · ')}</small>` : ''}</div>${y.benim || ben.kisi.roller.includes('yonetim') ? `<button class="btn sade kucuk" data-yokgeri="${esc(y.anahtar)}">Geri al</button>` : ''}</div>`;
  function yokKlasor(l, tur) {
    if (!l.length) return '';
    const hf = {}; l.forEach(y => (hf[y.hafta] = hf[y.hafta] || []).push(y));
    return `<details class="yok-k" data-gec="yok-${tur}"${gecAcik['yok-' + tur] ? ' open' : ''}><summary><span>${tur === 'test' ? 'Test yok' : 'Ödev yok'} bildirimleri (${l.length})</span></summary><div>${Object.keys(hf).sort().map(h => `<p class="hafta">${esc(haftaEt(h))}</p>${hf[h].map(yokSatir).join('')}`).join('')}</div></details>`;
  }
  async function yokGeri(anahtar, tur) {
    if (!await sor('Bildirim geri alınsın mı?', `Bu sınıf-ders için ${YOK_AD[tur][0]} yine beklenir; verilmezse eksik görünür.`, 'Geri al')) return;
    try { await iste('kitap_yok_sil', {anahtar}); bildir('Geri alındı'); ac(tur); } catch (h) { bildir(h.message, true); }
  }
  function yokFormu(c, tur) {
    const A = YOK_AD[tur];
    gecerli++;
    const f = {hafta: c.haftalar[no(gn(ben.bugun)) >= 6 ? 1 : 0].t, grup: ben.siniflar.length === 1 ? [ben.siniflar[0].grup] : [], ders: ''};   // hafta sonu: varsayılan gelecek hafta
    ic().innerHTML = `<button class="geri" id="geri">‹ Geri</button><h2 class="bas">Bu hafta ${A[0]} yok</h2><div class="kart">
      <p style="font-weight:700;color:#55555d;margin-top:0">Seçtiğiniz sınıf ve derste bu hafta ${A[0]} vermeyeceğinizi bildirir; yönetimin eksik ödev listesinde “eksik” görünmez. ${A[2]} ayrıca takip edilir.</p>
      <div class="alan"><span class="et">Hafta</span><div class="secim" id="yh"></div></div>
      <div class="alan"><span class="et">Sınıf</span><div class="secim" id="fs"></div></div><div class="alan"><span class="et">Ders</span><div class="secim" id="fd"></div></div>
      <div class="alan"><label for="yn">Neden (isteğe bağlı)</label><input type="text" id="yn" maxlength="200" autocomplete="off" placeholder="Örn. deneme haftası, konu tekrarı"></div>
      <p class="uyari" id="fu" role="alert"></p><button class="btn sari tam" id="fg">Bildir</button></div>`;
    const ciz = () => {
      el('yh').innerHTML = c.haftalar.map(h => `<button type="button" data-h="${esc(h.t)}" aria-pressed="${f.hafta === h.t}">${esc(h.ad)}</button>`).join('');
      el('fs').innerHTML = ben.siniflar.map(s => `<button type="button" data-v="${esc(s.grup)}" aria-pressed="${f.grup.includes(s.grup)}">${esc(s.ad)}</button>`).join('');
      const l = f.grup.length ? f.grup.map(x => ben.siniflar.find(s => s.grup === x).dersler).reduce((a, b) => a.filter(y => b.includes(y))) : [];
      const kd = f.grup.length ? f.grup.map(x => ben.siniflar.find(s => s.grup === x).kendiDers).reduce((a, b) => a.filter(y => b.includes(y))) : [];
      if (!l.includes(f.ders)) f.ders = l.length === 1 ? l[0] : kd.length === 1 ? kd[0] : '';
      el('fd').innerHTML = l.map(x => `<button type="button" data-v="${esc(x)}" aria-pressed="${f.ders === x}">${esc(x)}</button>`).join('') || `<p style="font-weight:700;color:#55555d">${f.grup.length ? 'Seçilen sınıfların ortak dersi yok.' : 'Önce sınıf seçin.'}</p>`;
    };
    ciz();
    el('geri').onclick = () => ac(tur);
    el('yh').onclick = e => { const b = e.target.closest('[data-h]'); if (b) { f.hafta = b.dataset.h; ciz(); } };
    el('fs').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { const v = b.dataset.v; f.grup = f.grup.includes(v) ? f.grup.filter(x => x !== v) : [...f.grup, v]; ciz(); } };
    el('fd').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { f.ders = b.dataset.v; ciz(); } };
    el('fg').onclick = async () => {
      const u = m => { el('fu').textContent = m; };
      if (!f.grup.length) return u('Sınıf seçin.');
      if (!f.ders) return u('Ders seçin.');
      u('');
      const h = c.haftalar.find(x => x.t === f.hafta);
      if (!await sor(`${A[1]} verilmeyecek olarak bildirilsin mi?`, `${f.grup.map(sinifAd).join(', ')} · ${f.ders} · ${h ? h.ad : ''}`, 'Bildir')) return;
      el('fg').disabled = true;
      try { await iste('kitap_yok_ver', {tur, grup: f.grup, ders: f.ders, hafta: f.hafta, neden: el('yn').value.trim()}); bildir('Bildirildi'); ac(tur); }
      catch (h) { if (el('fu')) { u(h.message); el('fg').disabled = false; } }
    };
  }
  const D4 = [['yapti', 'Yaptı'], ['yarim', 'Yarım'], ['yapmadi', 'Yapmadı'], ['gelmedi', 'Gelmedi']];
  async function kontrolCiz(id) {
    gecerli++;
    document.querySelectorAll('.sekme').forEach(x => x.classList.toggle('aktif', x.dataset.s === 'kitap'));
    aktif = 'kitap'; window.scrollTo(0, 0);
    const g = bekle();
    let c;
    try { c = await iste('kontrol_ac', {id}); } catch (h) { return hataCiz(g, h); }
    if (g !== gecerli) return;
    const L = c.ogrenciler;
    const say = () => { const n = L.filter(x => x.d).length; el('ks').textContent = `${n}/${L.length} işaretlendi`; el('kh').hidden = n === L.length; };
    const satir = x => `<div class="ogr${x.d ? '' : ' isaretsiz'}" id="o-${x.oid}"><div class="ad"><span>${esc(x.ad)}</span>${x.yok ? '<small>O gün gelmedi</small>' : ''}${x.simdi ? `<small>Şimdi ${esc(x.simdi)} sınıfında</small>` : ''}</div><div class="dort">${D4.map(d => `<button class="s-${d[0]}" data-o="${x.oid}" data-d="${d[0]}" aria-pressed="${x.d === d[0]}">${d[1]}</button>`).join('')}</div></div>`;
    ic().innerHTML = `<button class="geri" id="geri">‹ Ödevler</button><h2 class="bas">${esc(c.odev.grupAd)} · ${esc(c.odev.kitap)}</h2><p style="font-weight:700;margin:-6px 0 14px">${esc(c.odev.bolum)} · Kontrol: ${tarih(c.odev.kontrol)}</p><div id="kl">${L.map(satir).join('')}</div>
      <div class="alt-cubuk"><div><span id="ks"></span><button class="btn sari kucuk" id="kh">Kalanlar yaptı</button></div></div>`;
    say();
    const kaydet = async (deg) => {
      const eski = {};
      for (const o in deg) { const x = L.find(y => y.oid === o); eski[o] = x.d; x.d = deg[o]; el('o-' + o).outerHTML = satir(x); }
      say();
      try { await iste('kontrol_yaz', {id, sonuc: deg}); bildir('Kaydedildi'); }
      catch (h) { if (g !== gecerli) return; for (const o in eski) { const x = L.find(y => y.oid === o); x.d = eski[o]; el('o-' + o).outerHTML = satir(x); } say(); bildir(h.message, true); }
    };
    let sira = Promise.resolve();
    ic().onclick = async e => {
      const b = e.target.closest('[data-d]');
      if (e.target.closest('#geri')) return kitapCiz();
      if (b) { const x = L.find(y => y.oid === b.dataset.o), d = x.d === b.dataset.d ? null : b.dataset.d; sira = sira.then(() => kaydet({[x.oid]: d})); }
      if (e.target.closest('#kh')) {
        const kalan = L.filter(x => !x.d), yok = kalan.filter(x => x.yok).length;
        if (!await sor(`${kalan.length} öğrenci işaretlensin mi?`, `${kalan.length - yok} öğrenci "Yaptı"${yok ? `, o gün gelmeyen ${yok} öğrenci "Gelmedi"` : ''} olarak işaretlenecek. Sonra tek tek değiştirebilirsiniz.`, 'İşaretle')) return;
        const deg = {}; kalan.forEach(x => deg[x.oid] = x.yok ? 'gelmedi' : 'yapti');
        sira = sira.then(() => kaydet(deg));
      }
    };
  }

  // ---------------- online test ----------------
  const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  const OZET = {'pdf.min.js': 'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e', 'pdf.worker.min.js': 'sha384-SnzOobpRMLXZ52iJvZm/C0fYw0OQemTXzTjIsdsfMcrCtCEe9qgzxTd3RSklO5x2'};
  let pdfHazir = null;
  function pdfYukle() {                                // dosyalar özetle doğrulanır, değişmişse çalıştırılmaz
    return pdfHazir = pdfHazir || (async () => {
      const al = async d => URL.createObjectURL(new Blob([await (await fetch(PDFJS + d, {integrity: OZET[d], mode: 'cors', credentials: 'omit'})).text()], {type: 'text/javascript'}));
      const [a, w] = await Promise.all([al('pdf.min.js'), al('pdf.worker.min.js')]);
      await new Promise((r, h) => { const s = document.createElement('script'); s.src = a; s.onload = r; s.onerror = h; document.head.append(s); });
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = w;
      return window.pdfjsLib;
    })().catch(() => { pdfHazir = null; throw new Error('PDF açılamadı. İnterneti kontrol edin ya da sayfaları fotoğraf olarak yükleyin.'); });
  }
  const jpeg = async (c, enb = 1600000) => { for (const q of [.85, .75, .62, .5]) { const b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (b && b.size <= enb) return b; } throw new Error('Sayfa çok büyük; daha küçük bir dosya deneyin.'); };
  const b64 = b => new Promise((r, h) => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.onerror = h; f.readAsDataURL(b); });
  async function pdfAc(dosya) {
    const L = await pdfYukle();
    try { return await L.getDocument({data: await dosya.arrayBuffer(), isEvalSupported: false}).promise; }
    catch (h) { throw new Error(h && h.name === 'PasswordException' ? 'PDF şifreli; şifresiz halini yükleyin.' : 'PDF okunamadı; dosya bozuk olabilir.'); }
  }
  // Dosyaları sayfa tuvallerine çevirir; PDF'te yazıların yerini de okur: [{c: canvas, yazi: [{s, x, y, w, h}]}] (tuval ölçüsünde, sol üstten)
  async function sayfalariHazirla(dosyalar, ilerleme, varolan = 0) {
    const l = [];
    const ekle = (c, yazi) => { if (varolan + l.length >= 20) throw new Error('En çok 20 sayfa yüklenebilir.'); l.push({c, yazi}); };
    for (const d of dosyalar) {
      if (d.size > 40e6) throw new Error(`${d.name} çok büyük (en çok 40 MB).`);
      if (d.type === 'application/pdf' || /\.pdf$/i.test(d.name)) {
        const p = await pdfAc(d);
        if (varolan + l.length + p.numPages > 20) throw new Error('En çok 20 sayfa yüklenebilir.');
        for (let i = 1; i <= p.numPages; i++) {
          ilerleme(`${d.name}: ${i}/${p.numPages}. sayfa hazırlanıyor`);
          const s = await p.getPage(i), v0 = s.getViewport({scale: 1}), v = s.getViewport({scale: Math.min(1900 / v0.width, 2700 / v0.height, 4)}), c = document.createElement('canvas');
          c.width = Math.round(v.width); c.height = Math.round(v.height);
          const x = c.getContext('2d', {willReadFrequently: true}); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
          await s.render({canvasContext: x, viewport: v, intent: 'print'}).promise;
          const yazi = [];
          for (const t of (await s.getTextContent()).items) {
            if (t.str && !t.str.trim() && t.width > 0 && yazi.length && !/\s$/.test(yazi[yazi.length - 1].s)) yazi[yazi.length - 1].s += ' ';
            if (!t.str || !t.str.trim()) continue;
            const m = window.pdfjsLib.Util.transform(v.transform, t.transform);
            if (Math.abs(m[1]) > Math.abs(m[0]) * .2) continue;                 // dikey / eğik yazı (filigran) sayılmaz
            const h = Math.hypot(m[2], m[3]);
            yazi.push({s: t.str.replace(/00AD/g, ''), x: m[4], y: m[5] - h * .82, w: t.width * v.scale, h});
          }
          ekle(c, yazi);
        }
        p.destroy();
      } else if (/^image\//.test(d.type)) {
        ilerleme(`${d.name} hazırlanıyor`);
        let im; try { im = await createImageBitmap(d, {imageOrientation: 'from-image'}); } catch (_) { throw new Error(`${d.name} açılamadı. JPG, PNG ya da PDF yükleyin.`); }
        const o = Math.min(1, 1900 / Math.min(im.width, im.height), 2900 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.width * o)); c.height = Math.max(1, Math.round(im.height * o));
        const x = c.getContext('2d', {willReadFrequently: true}); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); im.close();
        if (c.width < 300) throw new Error(`${d.name} çok küçük; yazılar okunmaz.`);
        ekle(c, []);
      } else throw new Error(`${d.name}: yalnız PDF, JPG ya da PNG yüklenebilir.`);
    }
    return l;
  }
  // ---- sayfadan soru ayırma ----
  const satirla = l => { const r = []; l.slice().sort((a, b) => a.y - b.y).forEach(t => { const m = t.y + t.h / 2; let s = r.find(x => Math.abs(x.m - m) < Math.max(4, t.h * .55)); if (!s) r.push(s = {m, l: []}); s.l.push(t); }); r.forEach(s => { s.l.sort((a, b) => a.x - b.x); s.x = s.l[0].x; s.y = Math.min(...s.l.map(t => t.y)); s.alt = Math.max(...s.l.map(t => t.y + t.h * 1.15)); }); return r.sort((a, b) => a.m - b.m); };
  const birlestir = l => { let o = '', son = null; l.forEach(t => { if (son && t.x - (son.x + son.w) > son.h * .24 && !/\s$/.test(o) && !/^\s/.test(t.s)) o += ' '; o += t.s; son = t; }); return o.replace(/\s+/g, ' ').trim(); };
  const numarali = t => { const m = /^\s*soru\s*[-:]?\s*(\d{1,2})\s*[.):]?/i.exec(t) || /^\s*(\d{1,2})\s*[.)](?!\d)/.exec(t); return m ? {n: +m[1], uz: m[0].length} : null; };
  function sutunlar(p, eski) {                                 // [[sol, sağ], ...]
    const W = p.c.width, H = p.c.height, g = p.yazi.filter(t => t.y > H * .1 && t.y < H * .93);
    // iki sütunun arası sayfanın tam ortasında olmayabilir (kaymış düzen): en geniş yazısız dikey şerit
    const kova = 240, ort = new Uint16Array(kova);
    g.forEach(t => { for (let i = Math.max(0, Math.floor(t.x / W * kova)); i <= Math.min(kova - 1, Math.floor((t.x + t.w - 1) / W * kova)); i++) ort[i]++; });
    let m0 = W * .485, m1 = W * .515, en = null;
    for (let i = Math.floor(kova * .4), b = -1; i <= Math.ceil(kova * .6); i++) {
      const bos = i < Math.ceil(kova * .6) && ort[i] <= g.length * .004;
      if (bos && b < 0) b = i;
      if (!bos && b >= 0) { if (!en || i - b > en[1] - en[0]) en = [b, i]; b = -1; }
    }
    if (!eski && en && en[1] - en[0] >= 2) { const m = (en[0] + en[1]) / 2 / kova * W; m0 = m1 = m; }
    const orta = g.filter(t => t.x < m0 && t.x + t.w > m1).length, sol = g.filter(t => t.x + t.w <= m1 && t.x < m0 - W * .065), sag = g.filter(t => t.x >= m0);
    if (sol.length < 4 || sag.length < 4 || orta > g.length * .14) return null;
    // sağ sütunun solu: numaraların ya da en az 3 satırın hizası; sol sütunun sağı: ondan önce biten en geniş yazı
    const xs = sag.map(t => t.x).sort((x, y) => x - y), hiza = xs.find(x => xs.filter(y => Math.abs(y - x) < 7).length >= 3) ?? xs[0];
    const nm = satirla(p.yazi.filter(t => t.x >= m0)).filter(r => numarali(birlestir(r.l.slice(0, 4))) && r.x > hiza - W * .06).map(r => r.x), b = Math.min(hiza, ...nm);
    const a = Math.max(...sol.map(t => t.x + t.w).filter(x => x < b - 3), W * .3), ara = b - a;
    if (ara < 4) return null;
    return [[0, a + Math.min(W * .009, ara * .4)], [b - Math.min(W * .012, ara * .4), W]];
  }
  function sutunBul(sayfalar, sikla, eski) {
    const l = sayfalar.map(p => sutunlar(p, eski)), v = l.filter(Boolean);
    return sayfalar.map((p, i) => {
      const W = p.c.width;
      if (!p.yazi.length) return [[0, W]];
      if (l[i]) { const say = r => satirla(p.yazi.filter(t => t.x >= r[0] - 2 && t.x < r[1])).filter(s => sikla ? /^\s*A\s?\)/.test(birlestir(s.l)) : numarali(birlestir(s.l.slice(0, 3)))).length; if (say(l[i][0]) + say(l[i][1]) > 0) return l[i]; }
      // sayfaların çoğu iki sütunluysa aynı düzen varsayılır
      if (!l[i] && v.length * 2 >= sayfalar.length && v.length) return v[0].map(r => r.map((x, k) => r === v[0][1] && k === 1 ? W : x * W / sayfalar[l.indexOf(v[0])].c.width));
      return [[0, W]];
    });
  }
  function soruBul(sayfalar) {                           // önce ölçülen sütun arası, olmazsa sayfa ortası
    const a = soruBulK(sayfalar, false), b = soruBulK(sayfalar, true);
    return b.length > a.length ? b : a;
  }
  function soruBulK(sayfalar, eski) {
    const aday = [], kol = sutunBul(sayfalar, false, eski);
    sayfalar.forEach((p, pi) => kol[pi].forEach(([l, r], ki) => {
      const ic = p.yazi.filter(t => t.x >= l - 2 && t.x < r);
      satirla(ic).forEach(s => {
        const m = numarali(birlestir(s.l.slice(0, 4)));
        if (m && m.n >= 1 && m.n <= 60 && s.l[0].h > 6) aday.push({n: m.n, pi, ki, l, r, x: s.x, y: s.y, h: s.l[0].h, sat: s, uz: m.uz, ic});
      });
    }));
    const dizi = l => {
      let en = [];
      l.forEach((a, i) => {
        if (a.n !== 1) return;
        const z = [a];
        for (let j = i + 1; j < l.length; j++) { const b = l[j], son = z[z.length - 1]; if (b.n !== son.n + 1) continue; const e = z.find(q => q.pi === b.pi && q.ki === b.ki) || z.find(q => q.ki === b.ki); if (e && Math.abs(e.x - b.x) > (e.pi === b.pi ? b.h * 2.2 : Math.max(b.h * 2.2, sayfalar[b.pi].c.width * .075))) continue;   /* çift sayfalarda kenar boşluğu kayabilir */ z.push(b); }
        if (z.length > en.length || (z.length === en.length && en.length && en[0].pi === a.pi && a.y - en[0].y < a.h * 14)) en = z;
      });
      return en;
    };
    // sütun sütun ya da satır satır (1-2 / 3-4) numaralama: hangisi daha çok soru veriyorsa
    const A = dizi(aday), B = dizi(aday.slice().sort((a, b) => a.pi - b.pi || Math.round(a.y / 120) - Math.round(b.y / 120) || a.ki - b.ki)), C = dizi(aday.slice().sort((a, b) => a.pi - b.pi || a.y - b.y || a.ki - b.ki));
    return [A, B, C].reduce((a, b) => b.length > a.length ? b : a);
  }
  const sinirli = (v, a, b) => Math.max(a, Math.min(b, v));
  function dolu(c, x0, y0, x1, y1) {                     // beyaz olmayan alanın sınırı
    x0 = Math.floor(sinirli(x0, 0, c.width - 1)); y0 = Math.floor(sinirli(y0, 0, c.height - 1)); const w = Math.ceil(sinirli(x1, x0 + 1, c.width)) - x0, h = Math.ceil(sinirli(y1, y0 + 1, c.height)) - y0;
    const d = c.getContext('2d').getImageData(x0, y0, w, h).data; let a = w, b = h, e = -1, f = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i] < 232 || d[i+1] < 232 || d[i+2] < 232) { if (x < a) a = x; if (x > e) e = x; if (y < b) b = y; if (y > f) f = y; } }
    return e < 0 ? null : [x0 + a, y0 + b, x0 + e + 1, y0 + f + 1];
  }
  function kes(c, k, ort = []) {                         // k: [x0,y0,x1,y1] ; ort: beyaza boyanacak kutular
    const t = document.createElement('canvas'), kx = Math.floor(k[0]), ky = Math.floor(k[1]);
    t.width = Math.max(1, Math.round(k[2] - k[0])); t.height = Math.max(1, Math.round(k[3] - k[1]));
    const tx = t.getContext('2d', {willReadFrequently: true}); tx.fillStyle = '#fff'; tx.fillRect(0, 0, t.width, t.height); tx.drawImage(c, -kx, -ky); tx.fillStyle = '#fff';
    ort.forEach(q => tx.fillRect(q[0] - kx - 3, q[1] - ky - 3, q[2] - q[0] + 6, q[3] - q[1] + 6));
    const b = dolu(t, 0, 0, t.width, t.height) || [0, 0, t.width, t.height], p = 16, o = document.createElement('canvas');
    o.width = Math.max(260, b[2] - b[0] + 2 * p); o.height = b[3] - b[1] + 2 * p;
    const x = o.getContext('2d', {willReadFrequently: true}); x.fillStyle = '#fff'; x.fillRect(0, 0, o.width, o.height);
    x.drawImage(t, b[0], b[1], b[2] - b[0], b[3] - b[1], p, p, b[2] - b[0], b[3] - b[1]);
    return o;
  }
  // Şıkları yazı olarak çıkarır; emin değilse null (o zaman şıklar görselde kalır)
  function sikOku(ic, alan, sik) {
    const sat = satirla(ic.filter(t => t.x >= alan[0] - 2 && t.x < alan[2] && t.y >= alan[1] - 4 && t.y < alan[3]));
    const H = 'ABCDE'.slice(0, sik), yer = [];
    sat.forEach((s, i) => { const m = /^\s*([A-E])\s*\)/.exec(birlestir(s.l)); if (m) yer.push({h: m[1], i, s}); });
    const ilk = yer.findIndex((y, i) => H.split('').every((h, k) => yer[i + k] && yer[i + k].h === h));
    if (ilk < 0 || yer.length - ilk !== sik) {
      // şıklar yan yana: yalnız bittiği yer bulunur
      let say = '', son = null;
      for (const t of sat) { const m = [...birlestir(t.l).matchAll(/(?:^|\s)([A-E])\s?\)(?=\s*(\S?))/g)]; if (!m.length) continue; if (m.some(x => x[1] === 'A')) say = ''; m.forEach(x => say += x[1]); son = m.every(x => x[2]) || sat.some(r => r !== t && Math.abs(r.m - t.m) < t.l[0].h * 1.5) ? t.alt : null; if ([...H].every(h => say.includes(h))) return {yer: null, son, metin: null, tam: true}; }
      return {yer: null, son: null, metin: null, yok: !say && sat.length < 5};
    }
    const z = yer.slice(ilk), x0 = Math.min(...z.map(y => y.s.x)), x1 = Math.max(...z.map(y => y.s.x));
    const sonH = z[sik - 1].s.l[0].h;
    let bit = z[sik - 1].i; for (let i = bit + 1; i < sat.length; i++) { if (sat[i].y - sat[bit].alt > sonH * .9 || sat[i].x < x0 - sonH) break; bit = i; }
    const sonuc = {yer: z[0].s.y, son: sat[bit].alt, metin: null, tam: true};
    if (x1 - x0 > sonH * .8) return sonuc;
    const hep = sat.slice(z[0].i, bit + 1).flatMap(s => s.l), hs = hep.map(t => t.h).sort((a, b) => a - b), med = hs[hs.length >> 1];
    if (hep.some(t => Math.abs(t.h - med) > med * .18)) return sonuc;                      // üs, kesir vb.
    const m = z.map((y, k) => { const l = sat.slice(y.i, k + 1 < sik ? z[k + 1].i : bit + 1).map(s => birlestir(s.l)); return l.reduce((a, b) => /[a-zçğıöşü]-$/i.test(a) && /^[a-zçğıöşü]/.test(b) ? a.slice(0, -1) + b : a + ' ' + b).replace(/^\s*[A-E]\s*\)\s*/, '').trim(); });
    if (m.some(x => !x || x.length > 300 || /[-�□]/.test(x) || /(^|\s)[A-E]\s*\)/.test(x))) return sonuc;
    sonuc.metin = m; return sonuc;
  }
  function numaraYeri(l, kalan) {
    const ort = [];
    for (const t of l) {
      if (kalan <= 0) break;
      const L = t.s.trimEnd().length, u = Math.min(1, kalan / L);
      ort.push([t.x - 1, t.y - t.h * .1, t.x + t.w * u + (u < 1 ? 0 : t.h * .22), t.y + t.h * 1.12]);
      kalan -= L;
      if (u === 1 && /[.)]\s*$/.test(t.s)) break;
    }
    return ort;
  }
  function elleNumara(yazi, k) {                         // elle çizilen çerçevenin ilk satırı soru numarasıysa silinir
    const ic = yazi.filter(t => t.x >= k[0] - 3 && t.x + t.w <= k[2] + 3 && t.y + t.h * .5 > k[1] && t.y < k[3]), s = satirla(ic)[0], m = s && numarali(birlestir(s.l.slice(0, 4)));
    return m ? numaraYeri(s.l, m.uz) : [];
  }
  function sorulariAyir(sayfalar, sik) {
    const z = soruBul(sayfalar), num = numaradanAyir(sayfalar, sik, z);
    if (num.length >= 3) return num;
    const sk = siktanAyir(sayfalar, sik), gr = sayfalar.every(p => p.yazi.length < 25) || (!num.length && !sk.length) ? gorseldenAyir(sayfalar) : [];
    return [num, sk, gr].reduce((a, b) => b.length > a.length ? b : a);
  }
  function numaradanAyir(sayfalar, sik, z) {
    return z.map((a, i) => {
      const p = sayfalar[a.pi], sonraki = z.filter(b => b.pi === a.pi && b.ki === a.ki && b.y > a.y + 2).sort((x, y) => x.y - y.y)[0], H = p.c.height;
      const alan = [a.l, Math.max(0, a.y - a.h * .32), a.r, sonraki ? sonraki.y - sonraki.h * .32 : H * .985];
      const sk = sikOku(a.ic, [a.l, a.y, a.r, alan[3]], sik);
      if (!sonraki && sk.son) {                          // son şıkkın altına taşan kesir paydası vb. de içeride kalsın
        let son = sk.son;
        for (let k = 0; k < 3; k++) a.ic.forEach(t => { if (t.y > a.y && t.y < son + t.h * .35) son = Math.max(son, t.y + t.h * 1.2); });
        alan[3] = Math.min(alan[3], son + a.h * .6);
      }
      // numaranın biraz üstünden başlayan çerçeve / şekil varsa yukarı doğru içeri al; araya giren başlık yazısını sil
      const ort = [], ustSinir = Math.max(0, a.y - a.h * 1.3, ...z.filter(b => b !== a && b.pi === a.pi && b.ki === a.ki && b.y < a.y).map(b => b.y + b.h));
      let ust = alan[1];
      while (ust - 2 > ustSinir && dolu(p.c, a.l, ust - 2, a.r, ust)) ust -= 2;
      if (ust > ustSinir + 2 && ust < alan[1]) alan[1] = ust - 1;
      p.yazi.forEach(t => { const m = t.y + t.h / 2; if (m > alan[1] - t.h && m < a.y - a.h * .1 && t.x < a.r && t.x + t.w > a.l) ort.push([t.x - 2, t.y - t.h * .15, t.x + t.w + 2, Math.min(t.y + t.h * 1.2, a.y)]); });
      // soru numarasını sil (ekranda Obir numarası görünür)
      ort.push(...numaraYeri(a.sat.l, a.uz));
      return {p: a.pi, alan, ort, metin: sk.metin, sikY: sk.yer, yazi: !!sk.metin, uyari: !sk.tam && !sk.yok};
    });
  }
  // --- yazısı okunamayan sayfa: sütunları ve soru aralarını görüntüden bulur ---
  function gorselSayfa(p) {
    const W = p.c.width, H = p.c.height, o = 6, w = Math.floor(W / o), h = Math.floor(H / o), k = document.createElement('canvas');
    k.width = w; k.height = h;
    const x = k.getContext('2d', {willReadFrequently: true}); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(p.c, 0, 0, w, h);
    const v = x.getImageData(0, 0, w, h).data, dolu = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) dolu[i] = Math.min(v[i * 4], v[i * 4 + 1], v[i * 4 + 2]) < 205 ? 1 : 0;
    const y0 = Math.floor(h * .12), y1 = Math.floor(h * .96), kol = new Float32Array(w);
    for (let i = 0; i < w; i++) { let n = 0; for (let j = y0; j < y1; j++) n += dolu[j * w + i]; kol[i] = n / (y1 - y0); }
    const bos = []; let b = -1;
    for (let i = Math.floor(w * .38); i <= Math.floor(w * .62); i++) { const f = kol[i] < .012 && i < Math.floor(w * .62); if (f && b < 0) b = i; if (!f && b >= 0) { if (i - b >= 2) bos.push([b, i]); b = -1; } }
    let sut = [[0, w]];
    if (bos.length) {                                     // ortadaki boşluk(lar); arada dikey çizgi / filigran olabilir
      const orta = bos.reduce((a, c) => Math.abs((c[0] + c[1]) / 2 - w / 2) < Math.abs((a[0] + a[1]) / 2 - w / 2) ? c : a); let sol = orta, sag = orta;
      bos.forEach(c => { if (c[1] <= sol[0] && sol[0] - c[1] < w * .03) sol = c; if (c[0] >= sag[1] && c[0] - sag[1] < w * .03) sag = c; });
      sut = [[0, sol[1] - 1 > sol[0] ? Math.floor((sol[0] + sol[1]) / 2) : sol[0]], [Math.ceil((sag[0] + sag[1]) / 2), w]];
      if (sol === sag) sut = [[0, Math.floor((orta[0] + orta[1]) / 2)], [Math.floor((orta[0] + orta[1]) / 2), w]];
    }
    // iki sütunu kesen üst başlığın bittiği yer
    let bas = 0;
    if (sut.length === 2) for (let j = 0; j < h * .22; j++) { let n = 0; for (let i = sut[0][1]; i < sut[1][0]; i++) n += dolu[j * w + i]; if (n > (sut[1][0] - sut[0][1]) * .6 && sut[1][0] - sut[0][1] > 1) bas = j + 1; }
    return sut.map(([a, c]) => {
      const par = []; let bl = -1;
      for (let j = bas; j <= h; j++) { let n = 0; if (j < h) for (let i = a; i < c; i++) n += dolu[j * w + i]; if (n > 0 && bl < 0) bl = j; if (n === 0 && bl >= 0) { par.push([bl, j]); bl = -1; } }
      return {l: a * o, r: c * o, par: par.map(q => [q[0] * o, q[1] * o]), bas: bas * o};
    });
  }
  function gorseldenAyir(sayfalar) {
    const S = sayfalar.map(gorselSayfa), ara = [];
    S.forEach((k, pi) => k.forEach(t => t.par.forEach((q, i) => { if (i) ara.push((q[0] - t.par[i - 1][1]) / sayfalar[pi].c.height); })));
    ara.sort((a, b) => b - a);
    // aralık boyları arasındaki en belirgin sıçrama: üstü "soru arası", altı "satır arası"
    let esik = Infinity, en = 1.22;
    for (let i = 0; i < ara.length - 1 && ara[i] > .014; i++) { const r = ara[i] / Math.max(ara[i + 1], .004) ; if (r > en && i < 60) { en = r; esik = (ara[i] + ara[i + 1]) / 2; } }
    if (esik === Infinity) return [];
    const l = [];
    S.forEach((k, pi) => k.forEach(t => {
      const H = sayfalar[pi].c.height, gr = [];
      t.par.forEach((q, i) => { if (!i || (q[0] - t.par[i - 1][1]) / H > esik) gr.push(q.slice()); else gr[gr.length - 1][1] = q[1]; });
      gr.forEach(q => { if (q[1] - q[0] < H * .035 || (q[1] < H * .1) || (q[0] > H * .93)) return; l.push({p: pi, alan: [t.l, Math.max(0, q[0] - 8), t.r, Math.min(H, q[1] + 8)], ort: [], metin: null, sikY: null, yazi: false, tahmin: true}); });
    }));
    return l.length > 1 && l.length <= 60 ? l : [];
  }
  // Numarası okunamayan ama şıkları okunan PDF: her A–D grubu bir soru
  function siktanAyir(sayfalar, sik) {
    const H = 'ABCDE'.slice(0, sik), l = [], kol = sutunBul(sayfalar, true);
    sayfalar.forEach((p, pi) => kol[pi].forEach(([a, b]) => {
      const ic = p.yazi.filter(t => t.x >= a - 2 && t.x < b), sat = satirla(ic); let say = '', bas = null;
      sat.forEach((t, i) => {
        const m = [...birlestir(t.l).matchAll(/(?:^|\s)([A-E])\s?\)/g)].map(x => x[1]);
        if (bas === null) bas = t.y;
        if (!m.length) return;
        if (m[0] === 'A') say = '';
        say += m.join('');
        if (say.length >= sik && [...H].every(h => say.includes(h))) {
          let son = t.alt, j = i; while (sat[j + 1] && sat[j + 1].y - sat[j].alt < t.l[0].h * .8 && !/(?:^|\s)[A-E]\s?\)/.test(birlestir(sat[j + 1].l))) { j++; son = sat[j].alt; }
          const alan = [a, Math.max(0, bas - t.l[0].h * .6), b, son + t.l[0].h * .5], sk = sikOku(ic, alan, sik);
          l.push({p: pi, alan, ort: [], metin: sk.metin, sikY: sk.yer, yazi: !!sk.metin, tahmin: true}); say = ''; bas = sat[j + 1] ? son + 4 : null;
        }
      });
    }));
    return l;
  }
  function soruGorsel(sayfalar, q) {
    const a = q.alan.slice();
    if (q.yazi && q.metin) a[3] = Math.min(a[3], q.sikY - 2);
    return kes(sayfalar[q.p].c, a, q.ort || []);
  }
  // "1-B 2) C  3. D" ya da tablo (1 2 3 ... / B C D ...) ya da yalnız "BCD..." metninden anahtar çıkarır: {n: harf}; çelişki varsa harf '?'
  const ANAHTAR_PDF = false;                             // 2026-12-01: cevap anahtarı PDF'i askıda
  function anahtarOku(metin, n) {
    const t = metin.toLocaleUpperCase('tr').replace(/İ/g, 'I'), s = {};
    const koy = (k, h) => { k = +k; if (k >= 1 && k <= n) s[k] = s[k] && s[k] !== h ? '?' : h; };
    for (const m of t.matchAll(/(?<![0-9A-ZÇĞÖŞÜ])(\d{1,2})\s*[-–—.):=]\s*([A-E])(?![A-ZÇĞÖŞÜ0-9])/g)) koy(m[1], m[2]);
    if (Object.keys(s).length < n) {
      const tek = {}; const sat = t.split('\n').map(x => x.trim().split(/\s+/).filter(Boolean));
      sat.forEach((x, i) => {
        const y = sat[i + 1] || [];
        if (x.length > 1 && x.every(a => /^\d{1,2}$/.test(a)) && y.length === x.length && y.every(a => /^[A-E]$/.test(a))) x.forEach((a, k) => tek[a] = y[k]);
        if (x.length === 2 && /^\d{1,2}$/.test(x[0]) && /^[A-E]$/.test(x[1])) tek[x[0]] = x[1];
      });
      if (Object.keys(tek).length > Object.keys(s).length) { for (const k in s) delete s[k]; for (const k in tek) koy(k, tek[k]); }
    }
    if (!Object.keys(s).length) { const h = t.replace(/[\s,;-]+/g, ''); if (/^[A-E]+$/.test(h) && h.length === n) [...h].forEach((x, i) => koy(i + 1, x)); }
    return s;
  }
  async function pdfMetni(d) {
    const p = await pdfAc(d); let m = '';
    for (let i = 1; i <= Math.min(p.numPages, 10); i++) {
      const it = (await (await p.getPage(i)).getTextContent()).items.filter(x => x.str && x.str.trim()), sat = [];
      it.forEach(x => { const y = x.transform[5]; let s = sat.find(a => Math.abs(a.y - y) < 4); if (!s) sat.push(s = {y, l: []}); s.l.push([x.transform[4], x.str]); });
      m += sat.sort((a, b) => b.y - a.y).map(s => s.l.sort((a, b) => a[0] - b[0]).map(x => x[1]).join(' ')).join('\n') + '\n';
    }
    p.destroy(); return m;
  }
  const TEST_YUKLE = false;                              // 2026-12-01: testler haftalık toplanıp kurumdan yükleniyor
  async function testCiz() {
    const g = bekle();
    try {
      const c = await iste('test_liste');
      const yl = await iste('yok_liste');
      const oy = (await iste('onay_liste').catch(() => ({testler: []}))).testler;
      if (g !== gecerli) return;
      const bt = s => `${tarih(s.slice(0, 10))} ${s.slice(11).replace(':', '.')}`;
      // kim yapmadı: kartın üstünde adlarıyla (o.ogr: [ad, grup, b|y|n])
      const yapmayan = o => { const n = (o.ogr || []).filter(x => x[2] === 'n').map(x => x[0]), y = (o.ogr || []).filter(x => x[2] === 'y').map(x => x[0]);
        if (!o.ogr || !o.ogr.length) return '';
        if (!n.length && !y.length) return '<div class="yapmayan tamam">✓ Herkes çözdü</div>';
        return `<div class="yapmayan">${n.length ? `<b>${o.bitti ? 'Yapmayanlar' : 'Henüz başlamayanlar'} (${n.length}):</b> ${n.map(esc).join(', ')}` : ''}${y.length ? `${n.length ? '<br>' : ''}<b>Yarım bırakan (${y.length}):</b> ${y.map(esc).join(', ')}` : ''}</div>`; };
      const kart = o => `<div class="kart${o.bitti ? ' kucuk' : ''}"${o.supheli ? ' style="border-color:#d2493c"' : ''}><div class="satir"><div><p>${esc(o.grupAd)} · ${esc(o.ders)}</p><h4>${esc(o.baslik)}</h4></div><span class="rozet ${o.bitti ? '' : 'orta'}">${o.bitti ? 'Bitti' : 'Açık'}</span></div>
        <p>${o.soru} soru · Son gün ${bt(o.bitis)}${o.kim ? ` · ${esc(o.kim)}` : ''}</p><p><b>${o.bitiren}/${o.ogrenci} öğrenci çözdü${o.ortalama === null ? '' : ` · Ortalama %${o.ortalama}`}</b></p>${o.supheli ? `<p style="color:#a8352a">${o.supheli} sorunun cevap anahtarı şüpheli</p>` : ''}${yapmayan(o)}
        <div class="dugmeler"><button class="btn ${o.supheli ? 'sari' : 'sade'}${o.bitti ? ' kucuk' : ''}" data-rapor="${esc(o.id)}">Sonuçlar</button>${ben.kisi.roller.includes('yonetim') ? `<button class="btn sade${o.bitti ? ' kucuk' : ''}" data-incele="${esc(o.id)}">İncele</button>` : ''}${!o.bitiren && (o.benim || ben.kisi.roller.includes('yonetim')) ? `<button class="btn sade${o.bitti ? ' kucuk' : ''}" data-sil="${esc(o.id)}">Sil</button>` : ''}</div></div>`;
      // özet tablo: her sınıf için öğrenci × test (bu hafta ve geçen hafta biten testler)
      // özet tablo: seçilen haftanın testleri, her sınıf için öğrenci × test; istenirse yalnız eksiği olanlar
      const sinH = haftaBas(ben.bugun), gecH = (d => { d.setDate(d.getDate() - 7); return iso(d); })(gn(sinH));
      const hfAd = h => h === sinH ? `Bu hafta (${haftaAd(h)})` : h === gecH ? `Geçen hafta (${haftaAd(h)})` : h > sinH ? `Gelecek hafta (${haftaAd(h)})` : haftaAd(h);
      const ozet = l => {
        const hs = [...new Set(l.map(o => haftaBas(o.bitis)))].sort().reverse().slice(0, 8);
        if (!hs.length) return '<div class="bos">Bu sınıflarda test yok.</div>';
        if (!hs.includes(hf)) hf = hs.includes(sinH) ? sinH : hs.find(h => h < sinH) || hs[0];
        const sec = `<div class="filtre"><div class="secim">${hs.map(h => `<button type="button" data-hf="${h}" aria-pressed="${h === hf}">${esc(hfAd(h))}</button>`).join('')}</div><div class="secim sag"><button type="button" data-yy="1" aria-pressed="${yy}">Yalnız yapmayanlar</button></div></div>`;
        const t = l.filter(o => haftaBas(o.bitis) === hf).sort((a, b) => a.bitis < b.bitis ? -1 : 1);
        const gAd = {}; t.forEach(o => { const a = o.grupAd.split(', '); o.grup.forEach((g, i) => { gAd[g] = a[i] || g; }); });
        const gruplar = [...new Set(t.flatMap(o => o.ogr.map(x => x[1])))].filter(g => g && (f === 'hepsi' || duzey(g) === f)).sort((a, b) => a.localeCompare(b, 'tr', {numeric: true}));
        const SY = {b: '✓', y: 'yarım', n: '✗'};
        return sec + `<p style="font-weight:700;color:#55555d;margin:-4px 0 12px">✓ çözdü · yarım: başladı, göndermedi · ✗ hiç açmadı.${yy ? ' Yalnız en az bir testi eksik olan öğrenciler.' : ''}</p>` + (gruplar.map(g => {
          const tg = t.filter(o => o.ogr.some(x => x[1] === g));
          const satir = [...new Set(tg.flatMap(o => o.ogr.filter(x => x[1] === g).map(x => x[0])))].sort((a, b) => a.localeCompare(b, 'tr'))
            .map(a => [a, tg.map(o => (o.ogr.find(x => x[1] === g && x[0] === a) || [])[2])]).filter(([, d]) => !yy || d.some(x => x === 'n' || x === 'y'));
          return `<div class="ozet-sinif"><h3 class="ara">${esc(gAd[g] || g)}</h3>${!satir.length ? '<div class="yapmayan tamam">✓ Herkes çözdü</div>' : `<div class="ozet-kap"><table class="ozet"><thead><tr><th>Öğrenci</th>${tg.map(o => `<th>${esc(o.ders)}<small>${esc(o.baslik)}</small><small>${o.bitti ? 'bitti' : 'açık'} · ${esc(tarih(o.bitis.slice(0, 10)).split(' ').slice(0, 2).join(' '))}</small></th>`).join('')}<th>Toplam</th></tr></thead><tbody>${satir.map(([a, d]) =>
            `<tr><td>${esc(a)}</td>${d.map(x => x ? `<td class="${x}">${SY[x]}</td>` : '<td class="hic">–</td>').join('')}<td>${d.filter(x => x === 'b').length}/${d.filter(Boolean).length}</td></tr>`).join('')}</tbody></table></div>`}</div>`; }).join('') || '<div class="bos">Bu hafta bu sınıflarda test yok.</div>');
      };
      let hf = '', yy = false;
      let f = filtreAl(), gor = 'kart';
      const ciz = () => {
        const l = c.testler.filter(o => filtreUyar(o.grup, f)), acik = l.filter(o => !o.bitti).reverse(), eski = l.filter(o => o.bitti);
        const govde = !c.testler.length ? '<div class="bos">Henüz test yok.</div>' : gor === 'tablo' ? ozet(l)      // önce: özet seçilen haftayı belirler, başlık ona göre
          : (acik.map(kart).join('') || '<div class="bos">Bu sınıflarda açık test yok.</div>') + gecmisBolum('test', eski, o => o.bitis, kart);
        const fs = filtreSecenek(c.testler, f), gs = c.testler.length ? `<div class="secim sag">${[['kart', 'Kartlar'], ['tablo', 'Özet tablo']].map(x => `<button type="button" data-gor="${x[0]}" aria-pressed="${x[0] === gor}">${x[1]}</button>`).join('')}</div>` : '';
        ic().innerHTML = `<div class="satir" style="align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px"><h2 class="bas" style="margin:0">Online testler</h2><div class="dugmeler" style="margin:0">${c.testler.length ? '<button class="btn sade" id="pdfYaz">PDF / Yazdır</button>' : ''}<button class="btn sade" id="yokver">Bu hafta test yok</button>${TEST_YUKLE ? '<button class="btn sari" id="yeni">Yeni test</button>' : ''}</div></div>${baskiBas('Online testler · ' + filtreAd(f) + (gor === 'tablo' ? ` · ${yy ? 'Testi yapmayanlar' : 'Özet tablo'} · ${hf ? hfAd(hf) : ''}` : ''))}${TEST_YUKLE ? '' : '<p style="font-weight:700;color:#55555d;margin:-4px 0 14px">Testlerinizi PDF ve cevap anahtarıyla Fırat Hoca’ya gönderin; portala kurumdan yüklenir.</p>'}${gor === 'tablo' ? '' : yokKlasor(yl.yok.filter(y => y.tur === 'test' && filtreUyar([y.grup], f)), 'test')}${oy.length ? `<h3 class="ara" style="margin-top:0">Onay bekleyen testler</h3>${oy.map(onayKart).join('')}<h3 class="ara">Yayındaki testler</h3>` : ''}${fs || gs ? `<div class="filtre">${fs}${gs}</div>` : ''}${govde}`;
      };
      ciz();
      ic().onclick = async e => {
        const fb = e.target.closest('[data-filtre]'), gb = e.target.closest('[data-gor]');
        if (fb) { f = fb.dataset.filtre; filtreYaz(f); return ciz(); }
        if (gb) { gor = gb.dataset.gor; return ciz(); }
        const hb = e.target.closest('[data-hf]'); if (hb) { hf = hb.dataset.hf; return ciz(); }
        if (e.target.closest('[data-yy]')) { yy = !yy; return ciz(); }
        if (e.target.closest('#pdfYaz')) return yazdir();
        const r = e.target.closest('[data-rapor]'), s = e.target.closest('[data-sil]'), n = e.target.closest('[data-incele]'), oc = e.target.closest('[data-onay]');
        if (oc) return onayCiz(oc.dataset.onay);
        const yg = e.target.closest('[data-yokgeri]'); if (yg) return yokGeri(yg.dataset.yokgeri, 'test');
        if (e.target.closest('#yokver')) return yokFormu(yl, 'test');
        if (n) return inceleCiz(n.dataset.incele);
        if (e.target.closest('#yeni')) testFormu();
        else if (r) raporCiz(r.dataset.rapor);
        else if (s && await sor('Test silinsin mi?', 'Öğrenciler bu testi artık görmez.', 'Sil')) { try { await iste('test_sil', {id: s.dataset.sil}); bildir('Silindi'); testCiz(); } catch (h) { bildir(h.message, true); } }
      };
    } catch (h) { hataCiz(g, h); }
  }
  function testFormu() {
    const g = ++gecerli;
    const f = {grup: ben.siniflar.length === 1 ? [ben.siniflar[0].grup] : [], ders: '', n: 12, sik: 4, a1: {}, a2: {}, sayfalar: [], q: [], kz: {}};
    const pz = (() => { const d = gn(ben.bugun); d.setDate(d.getDate() + (7 - no(d)) || 7); if (no(gn(ben.bugun)) === 7) { const x = gn(ben.bugun); x.setDate(x.getDate() + 7); return iso(x); } return iso(d); })();
    ic().innerHTML = `<button class="geri" id="geri">‹ Geri</button><h2 class="bas">Yeni online test</h2>
      <div class="kart"><h3 class="ara" style="margin-top:0">1. Test</h3><div class="alan"><span class="et">Sınıf</span><div class="secim" id="fs"></div></div><div class="alan"><span class="et">Ders</span><div class="secim" id="fd"></div></div>
      <div class="alan"><label for="fb">Konu</label><input type="text" id="fb" maxlength="120" autocomplete="off" placeholder="Fiilde Çatı"></div>
      <div class="alan"><label for="ft">Son gün (20.00'de kapanır)</label><input type="date" id="ft" min="${ben.bugun}" value="${pz}"><p id="fty" style="font-weight:800;color:#55555d;margin-top:6px"></p></div></div>
      <div class="kart"><h3 class="ara" style="margin-top:0">2. Sorular</h3><p style="margin-bottom:10px">PDF ya da fotoğraf seçin. Sorular ayrılır ve öğrenciye tek tek Obir ekranında gösterilir.</p><label class="btn sade tam" for="fdosya">Dosya seç</label><input type="file" id="fdosya" accept="application/pdf,image/*" multiple class="gizli"><p class="uyari" id="fdu" role="alert"></p><div id="fon"></div><div class="dugmeler" id="fek" hidden><button type="button" class="btn sade" id="fcer">Elle soru ekle</button></div>
      <div class="alan" style="margin-top:14px"><label for="fkay">Kaynak</label><input type="text" id="fkay" maxlength="200" autocomplete="off" placeholder="Soruları siz hazırladıysanız boş bırakın"><p style="font-weight:700;font-size:13.5px;color:#55555d;margin-top:6px">Başkasına ait sorularda yazın; testin altında küçük görünür.</p></div></div>
      <div class="kart"><h3 class="ara" style="margin-top:0">3. Cevap anahtarı</h3><div class="alan"><span class="et">Soru sayısı</span><div class="sayac"><button type="button" id="neksi" aria-label="Azalt">−</button><input type="text" inputmode="numeric" id="fn" value="12" aria-label="Soru sayısı"><button type="button" id="narti" aria-label="Artır">+</button></div></div>
      <div class="alan"><span class="et">Seçenek</span><div class="secim" id="fq"><button type="button" data-v="4" aria-pressed="true">A–D</button><button type="button" data-v="5" aria-pressed="false">A–E</button><button type="button" data-v="3" aria-pressed="false">A–C</button></div></div>
      <div class="alan"><span class="et">Cevapları işaretleyin</span><div id="fa1" class="optik"></div></div></div>
      <div class="kart"><h3 class="ara" style="margin-top:0">4. Anahtarı doğrulayın</h3><p style="margin-bottom:10px">Anahtara bakarak cevapları ikinci kez işaretleyin ya da anahtarın metnini yapıştırın. İkisi aynı değilse test yayınlanmaz.</p>
      <div class="secim" id="fy">${ANAHTAR_PDF ? '<button type="button" data-v="pdf" aria-pressed="false">Anahtar PDF&#39;i</button>' : ''}<button type="button" data-v="elle" aria-pressed="true">İkinci kez işaretle</button><button type="button" data-v="metin" aria-pressed="false">Metni yapıştır</button></div><div id="fyi" style="margin-top:12px"></div><p id="fys" class="kontrol-sonuc" role="status"></p></div>
      <details class="kart"><summary style="font-weight:900;font-size:16px;cursor:pointer">Kazanımlar (isteğe bağlı)</summary><p style="margin:8px 0">Yazılmayan soruda konu adı kullanılır.</p><div id="fkz"></div></details>
      <div class="kart"><p class="uyari" id="fu" role="alert"></p><button class="btn sari tam" id="fg">Testi yayınla</button></div>`;
    const harf = () => 'ABCDE'.slice(0, f.sik), u = m => { el('fu').textContent = m; };
    let yol = 'elle', mesgul = false, pdfSonuc = '';
    const optik = (a, ad, fark = []) => Array.from({length: f.n}, (_, i) => `<div class="os${fark.includes(i + 1) ? ' fark' : ''}"><b>${i + 1}</b>${[...harf()].map(h => `<button type="button" data-${ad}="${i + 1}" data-h="${h}" aria-pressed="${a[i + 1] === h}" aria-label="${i + 1}. soru ${h}">${h}</button>`).join('')}</div>`).join('');
    const fark = () => Array.from({length: f.n}, (_, i) => i + 1).filter(i => f.a1[i] && f.a2[i] && f.a1[i] !== f.a2[i]);
    const eksik = a => Array.from({length: f.n}, (_, i) => i + 1).filter(i => !a[i] || !harf().includes(a[i]));
    function anahtarCiz() {
      const fr = fark();
      el('fa1').innerHTML = optik(f.a1, 'a1', fr);
      if (yol === 'elle' && el('fa2')) el('fa2').innerHTML = optik(f.a2, 'a2', fr);
      const e1 = eksik(f.a1), e2 = eksik(f.a2), p = el('fys'), dz = Array.from({length: f.n}, (_, i) => f.a1[i + 1] || '-').join('');
      const uyari = /(.)\1{4,}/.test(dz.replace(/-/g, '')) ? ' Aynı şık art arda 5 kez; bilerek mi?' : '';
      p.className = 'kontrol-sonuc' + (fr.length ? ' kotu' : !e1.length && !e2.length ? ' iyi' : '');
      p.textContent = fr.length ? `Fark var: ${fr.map(i => `${i}. soru (${f.a1[i]} / ${f.a2[i]})`).join(', ')}. Doğrusunu düzeltin.` : !e1.length && !e2.length ? `İki anahtar aynı.${uyari}`
        : e1.length === f.n ? '' : `${e1.length ? `İşaretlenmeyen: ${e1.slice(0, 12).join(', ')}. ` : ''}${e2.length && e2.length < f.n ? `${yol === 'elle' ? 'İkinci işaretlemede eksik' : 'Doğrulamada okunamayan'}: ${e2.slice(0, 12).join(', ')}.` : ''}`;
    }
    function yolCiz() {
      f.a2 = {};
      el('fyi').innerHTML = yol === 'pdf' ? `<label class="btn sade tam" for="fap">Anahtar PDF'ini seç</label><input type="file" id="fap" accept="application/pdf" class="gizli"><p class="uyari" id="fapu" role="alert">${esc(pdfSonuc)}</p>`
        : yol === 'metin' ? '<div class="alan"><textarea id="fam" rows="4" placeholder="1-B 2-C 3-D …"></textarea></div>' : '<div id="fa2" class="optik"></div>';
      if (yol === 'pdf') el('fap').onchange = async e => {
        const d = e.target.files[0]; if (!d) return;
        el('fapu').textContent = 'Okunuyor…';
        try {
          const a = anahtarOku(await pdfMetni(d), f.n); f.a2 = a; const n = Object.keys(a).length;
          if (g !== gecerli) return;
          el('fapu').textContent = n ? `${n}/${f.n} cevap okundu.` : 'PDF\'te yazı olarak cevap bulunamadı (taranmış olabilir). Metni yapıştırın ya da ikinci kez işaretleyin.';
          anahtarCiz();
        } catch (h) { if (el('fapu')) el('fapu').textContent = h.message; }
        e.target.value = '';
      };
      if (yol === 'metin') el('fam').oninput = () => { f.a2 = anahtarOku(el('fam').value, f.n); anahtarCiz(); };
      anahtarCiz();
    }
    const kzCiz = () => { el('fkz').innerHTML = Array.from({length: f.n}, (_, i) => `<div class="alan"><label for="kz${i + 1}">${i + 1}. soru</label><input type="text" id="kz${i + 1}" data-kz="${i + 1}" maxlength="200" value="${esc(f.kz[i + 1] || '')}"></div>`).join(''); };
    const ciz = () => {
      el('fs').innerHTML = ben.siniflar.map(s => `<button type="button" data-v="${esc(s.grup)}" aria-pressed="${f.grup.includes(s.grup)}">${esc(s.ad)}</button>`).join('');
      const l = f.grup.length ? f.grup.map(x => ben.siniflar.find(s => s.grup === x).dersler).reduce((a, b) => a.filter(y => b.includes(y))) : [];
      const kd = f.grup.length ? f.grup.map(x => ben.siniflar.find(s => s.grup === x).kendiDers).reduce((a, b) => a.filter(y => b.includes(y))) : [];
      if (!l.includes(f.ders)) f.ders = l.length === 1 ? l[0] : kd.length === 1 ? kd[0] : '';
      el('fd').innerHTML = l.map(x => `<button type="button" data-v="${esc(x)}" aria-pressed="${f.ders === x}">${esc(x)}</button>`).join('') || `<p style="font-weight:700;color:#55555d">${f.grup.length ? 'Seçilen sınıfların ortak dersi yok.' : 'Önce sınıf seçin.'}</p>`;
      el('fty').textContent = el('ft').value ? tarih(el('ft').value) + ' 20.00' : '';
    };
    const sayi = n => { f.n = Math.max(1, Math.min(60, n || 1)); el('fn').value = f.n; for (const a of [f.a1, f.a2, f.kz]) for (const k in a) if (+k > f.n) delete a[k]; if (yol === 'metin' && el('fam')) f.a2 = anahtarOku(el('fam').value, f.n); anahtarCiz(); kzCiz(); };
    const onCiz = () => {
      el('fon').innerHTML = f.q.map((q, i) => `<div class="sq"><div class="sq-ust"><b>${i + 1}</b><span>Öğrencinin göreceği soru</span>${q.tahmin ? '<span class="rozet orta">Kontrol edin</span>' : q.uyari ? '<span class="rozet kotu">Şıkları kontrol edin</span>' : ''}</div><div class="sq-resim" id="sq${i}"></div>${q.yazi && q.metin ? `<div class="sq-sik">${q.metin.map((x, k) => `<div><i>${'ABCDE'[k]}</i><textarea rows="1" maxlength="400" data-sik="${i}-${k}" aria-label="${i + 1}. soru ${'ABCDE'[k]} şıkkı">${esc(x)}</textarea></div>`).join('')}</div>` : `<div class="sq-sik yan">${[...harf()].map(h => `<i>${h}</i>`).join('')}</div>`}
        <div class="dugmeler"><button type="button" class="btn sade kucuk" data-cerceve="${i}">Çerçeveyi düzelt</button>${q.metin ? `<button type="button" class="btn sade kucuk" data-yazi="${i}">${q.yazi ? 'Şıklar görselde kalsın' : 'Şıkları yazıya çevir'}</button>` : ''}<button type="button" class="btn sade kucuk" data-cikar="${i}">Çıkar</button></div></div>`).join('');
      f.q.forEach((q, i) => { const c = soruGorsel(f.sayfalar, q); c.style.cssText = 'width:100%;max-width:520px;height:auto;display:block;margin:0 auto'; el('sq' + i).append(c); });
      el('fon').querySelectorAll('textarea[data-sik]').forEach(boyla);
      el('fek').hidden = !f.sayfalar.length;
    };
    const boyla = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 4 + 'px'; };
    const soruDegisti = () => { if (f.q.length) sayi(f.q.length); onCiz(); bilgi(); };
    const bilgi = () => { el('fdu').className = 'uyari bilgi'; el('fdu').textContent = f.q.length ? `${f.q.length} soru ayrıldı. Her birine göz atın.${f.q.some(q => q.tahmin) ? ' Bu dosyada soru numaraları okunamadı, sorular tahminle ayrıldı; yanlış bölünen olursa çerçevesini düzeltin ya da çıkarın.' : ''}${f.q.some(q => q.uyari) ? ` ${f.q.map((q, i) => q.uyari ? i + 1 : 0).filter(Boolean).join(', ')}. soruda şıklar eksik görünüyor; çerçeveyi düzeltin.` : ''}` : f.sayfalar.length ? 'Sorular otomatik ayrılamadı. "Elle soru ekle" ile çerçeveleyin.' : ''; };
    // tam ekran çerçeve: kutu içinden sürüklenir, köşelerinden boyutlanır; dokunmak kutuyu silmez
    function cerceve(i) {
      let si = i === null ? (f.q.length ? f.q[f.q.length - 1].p : 0) : f.q[i].p, k = i === null ? null : f.q[i].alan.slice(), yakin = 1;
      const o = document.createElement('div');
      o.id = 'cer'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Soru çerçevesi');
      o.innerHTML = `<div class="cer-ust"><button class="btn sade kucuk" data-c="0">Vazgeç</button><b>${i === null ? 'Yeni soru' : `${i + 1}. soru`}</b><button class="btn sari kucuk" data-c="1">Tamam</button></div>
        <p class="cer-not">Sarı kutuyu sorunun üstüne getirin. Köşelerden büyütün.</p><div class="cer-ic"><div class="cer-sayfa"><div class="kut"><i data-k="nw"></i><i data-k="ne"></i><i data-k="sw"></i><i data-k="se"></i></div></div></div>
        <div class="cer-alt"><button class="btn sade kucuk" data-s="-1">‹ Sayfa</button><span></span><button class="btn sade kucuk" data-z>Yakınlaştır</button><button class="btn sade kucuk" data-s="1">Sayfa ›</button></div>`;
      document.body.append(o); document.body.style.overflow = 'hidden';
      const kay = o.querySelector('.cer-ic'), sy = o.querySelector('.cer-sayfa'), kut = o.querySelector('.kut');
      const C = () => f.sayfalar[si].c, or = () => C().width / sy.clientWidth;
      const ilk = () => {                                  // önceki sorunun altından başla
        const c = C(), son = f.q.filter(q => q.p === si).pop();
        if (!son) return [c.width * .06, c.height * .12, c.width * .5, c.height * .4];
        const y = son.alan[3] + c.height * .015, b = Math.min(c.height * .97, y + c.height * .3);
        return b - y > c.height * .08 ? [son.alan[0], y, son.alan[2], b] : son.alan[0] < c.width * .3 && son.alan[2] < c.width * .7 ? [c.width * .5, c.height * .12, c.width * .95, c.height * .4] : [c.width * .06, c.height * .12, c.width * .94, c.height * .4];
      };
      const kutCiz = () => { const q = or(); kut.style.cssText = `left:${k[0] / q}px;top:${k[1] / q}px;width:${(k[2] - k[0]) / q}px;height:${(k[3] - k[1]) / q}px`; };
      const gor = () => { const q = or(); kay.scrollTop = Math.max(0, k[1] / q - 60); kay.scrollLeft = Math.max(0, k[0] / q - 20); };
      const sayfaCiz = () => {
        sy.querySelectorAll('canvas').forEach(c => c.remove()); sy.style.width = yakin * 100 + '%';
        const c = document.createElement('canvas'), q = Math.min(1, 1300 / C().width); c.width = C().width * q; c.height = C().height * q; c.getContext('2d').drawImage(C(), 0, 0, c.width, c.height); sy.prepend(c);
        o.querySelector('.cer-alt span').textContent = `${si + 1}/${f.sayfalar.length}`;
        if (!k) k = ilk();
        requestAnimationFrame(() => { kutCiz(); gor(); });
      };
      let su = null;
      const bas = e => { su = {t: e.target.dataset.k || 'm', x: e.clientX, y: e.clientY, k: k.slice(), st: kay.scrollTop, sl: kay.scrollLeft}; try { kut.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); };
      const git = e => {
        if (!su) return;
        const r = kay.getBoundingClientRect(); if (e.clientY > r.bottom - 36) kay.scrollTop += 9; else if (e.clientY < r.top + 36) kay.scrollTop -= 9;
        const q = or(), dx = (e.clientX - su.x + kay.scrollLeft - su.sl) * q, dy = (e.clientY - su.y + kay.scrollTop - su.st) * q, W = C().width, H = C().height, n = su.k.slice(), az = 60;
        if (su.t === 'm') { const w = n[2] - n[0], h = n[3] - n[1]; n[0] = sinirli(n[0] + dx, 0, W - w); n[1] = sinirli(n[1] + dy, 0, H - h); n[2] = n[0] + w; n[3] = n[1] + h; }
        else { if (su.t.includes('w')) n[0] = sinirli(n[0] + dx, 0, n[2] - az); if (su.t.includes('e')) n[2] = sinirli(n[2] + dx, n[0] + az, W); if (su.t.includes('n')) n[1] = sinirli(n[1] + dy, 0, n[3] - az); if (su.t.includes('s')) n[3] = sinirli(n[3] + dy, n[1] + az, H); }
        k = n; kutCiz();
      };
      const birak = () => { su = null; };
      kut.addEventListener('pointerdown', bas); kut.addEventListener('pointermove', git); kut.addEventListener('pointerup', birak); kut.addEventListener('pointercancel', birak);
      ['touchstart', 'touchmove'].forEach(t => kut.addEventListener(t, e => e.preventDefault(), {passive: false}));   // iPhone'da sayfa kaymasın
      const kapat = () => { window.removeEventListener('resize', kutCiz); o.remove(); document.body.style.overflow = ''; };
      window.addEventListener('resize', kutCiz);
      o.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.s) { const y = sinirli(si + +b.dataset.s, 0, f.sayfalar.length - 1); if (y !== si) { si = y; k = null; sayfaCiz(); } }
        else if ('z' in b.dataset) { yakin = yakin === 1 ? 1.8 : 1; b.textContent = yakin === 1 ? 'Yakınlaştır' : 'Uzaklaştır'; sayfaCiz(); }
        else if (b.dataset.c === '0') kapat();
        else if (b.dataset.c === '1') {
          const sk = sikOku(f.sayfalar[si].yazi, k, f.sik), y = {p: si, alan: k.slice(), ort: elleNumara(f.sayfalar[si].yazi, k), metin: sk.metin, sikY: sk.yer, yazi: !!sk.metin, uyari: f.sayfalar[si].yazi.length > 0 && !sk.tam && !sk.yok};
          if (i === null) f.q.push(y); else f.q[i] = y;
          kapat(); soruDegisti();
          const h = el('sq' + (i === null ? f.q.length - 1 : i)); if (h) h.scrollIntoView({block: 'center'});
        }
      });
      sayfaCiz();
    }
    ciz(); yolCiz(); kzCiz();
    el('ft').oninput = ciz;
    el('geri').onclick = async () => { if ((f.q.length || Object.keys(f.a1).length) && !await sor('Çıkılsın mı?', 'Hazırladığınız test kaydedilmeyecek.', 'Çık')) return; testCiz(); };
    el('neksi').onclick = () => sayi(f.n - 1); el('narti').onclick = () => sayi(f.n + 1); el('fn').onchange = () => sayi(parseInt(el('fn').value, 10));
    el('fdosya').onchange = async e => {
      const d = [...e.target.files]; e.target.value = '';
      if (!d.length || mesgul) return;
      mesgul = true; el('fdu').textContent = 'Hazırlanıyor…'; el('fdu').className = 'uyari bilgi';
      try {
        const l = await sayfalariHazirla(d, m => { if (g === gecerli) el('fdu').textContent = m; }, f.sayfalar.length); if (g !== gecerli) return;
        if (f.q.length && !await sor('Yeni dosya eklensin mi?', 'Yeni dosyadaki sorular mevcutların ardına eklenecek.', 'Ekle')) { mesgul = false; return bilgi(); }
        const kay = f.sayfalar.length; f.sayfalar.push(...l);
        f.q.push(...sorulariAyir(l, f.sik).map(q => ({...q, p: q.p + kay})));
        const fazla = f.q.length > 60; if (fazla) f.q.length = 60;
        if (!el('fkay').value) { const m = /(?:https?:\/\/)?(?:www\.)?([a-zçğıöşü0-9-]+\.(?:meb\.)?(?:gov\.tr|k12\.tr|edu\.tr|com\.tr|com|net|org))/i.exec(l.map(p => satirla(p.yazi).map(s => birlestir(s.l)).join('\n')).join('\n')); if (m) el('fkay').value = m[1]; }
        soruDegisti(); if (fazla) el('fdu').textContent += ' Bir testte en çok 60 soru olabilir; ilk 60 alındı.';
      }
      catch (h) { if (g === gecerli) { el('fdu').className = 'uyari'; el('fdu').textContent = h.message; } }
      mesgul = false;
    };
    ic().oninput = e => { const k = e.target.dataset.kz, sk = e.target.dataset.sik; if (k) f.kz[k] = e.target.value; if (sk) { const [a, b] = sk.split('-'); e.target.value = e.target.value.replace(/[\r\n]+/g, ' '); f.q[a].metin[b] = e.target.value; boyla(e.target); } };
    ic().onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      const v = b.dataset.v, kap = b.parentElement && b.parentElement.id;
      if (kap === 'fs') { f.grup = f.grup.includes(v) ? f.grup.filter(x => x !== v) : [...f.grup, v]; ciz(); }
      else if (kap === 'fd') { f.ders = v; ciz(); }
      else if (kap === 'fq') { f.sik = +v; el('fq').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === v)); f.q.forEach(q => { const sk = sikOku(f.sayfalar[q.p].yazi, q.alan, f.sik); q.metin = sk.metin; q.sikY = sk.yer; q.yazi = !!sk.metin; }); onCiz(); anahtarCiz(); }
      else if (kap === 'fy') { yol = v; el('fy').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === v)); yolCiz(); }
      else if (b.dataset.a1) { const k = b.dataset.a1; if (f.a1[k] === b.dataset.h) delete f.a1[k]; else f.a1[k] = b.dataset.h; anahtarCiz(); const y = ic().querySelector(`[data-a1="${k}"][data-h="${b.dataset.h}"]`); if (y) y.focus({preventScroll: true}); }
      else if (b.dataset.a2) { const k = b.dataset.a2; if (f.a2[k] === b.dataset.h) delete f.a2[k]; else f.a2[k] = b.dataset.h; anahtarCiz(); const y = ic().querySelector(`[data-a2="${k}"][data-h="${b.dataset.h}"]`); if (y) y.focus({preventScroll: true}); }
      else if (b.dataset.cikar) { const i = +b.dataset.cikar; f.q.splice(i, 1); for (const a of [f.a1, f.a2, f.kz]) { for (let x = i + 1; x < 61; x++) { if (a[x + 1] !== undefined) a[x] = a[x + 1]; else delete a[x]; } } soruDegisti(); }
      else if (b.dataset.yazi) { const q = f.q[+b.dataset.yazi]; q.yazi = !q.yazi; onCiz(); }
      else if (b.dataset.cerceve) cerceve(+b.dataset.cerceve);
      else if (b.id === 'fcer') cerceve(null);
      else if (b.id === 'fg') yayinla(b);
    };
    async function yayinla(b) {
      const bas = el('fb').value.trim(), son = el('ft').value, e1 = eksik(f.a1), e2 = eksik(f.a2), fr = fark();
      if (!f.grup.length) return u('Sınıf seçin.');
      if (!f.ders) return u('Ders seçin.');
      if (!bas) return u('Testin konusunu yazın.');
      if (!son) return u('Son günü seçin.');
      if (!f.q.length) return u('Soruları yükleyin.');
      if (f.q.length !== f.n) return u(`${f.q.length} soru var ama soru sayısı ${f.n}. İkisi aynı olmalı.`);
      const bosS = f.q.findIndex(q => q.yazi && q.metin && q.metin.some(x => !x.trim())); if (bosS >= 0) return u(`${bosS + 1}. soruda boş şık var.`);
      if (e1.length) return u(`Cevap anahtarında eksik: ${e1.slice(0, 15).join(', ')}. soru`);
      if (fr.length) return u(`İki anahtar farklı: ${fr.join(', ')}. soru. Doğrusunu düzeltin.`);
      if (e2.length) return u(`Anahtarın doğrulaması eksik: ${e2.slice(0, 15).join(', ')}. soru`);
      u('');
      if (!await sor('Test yayınlansın mı?', `${f.grup.map(sinifAd).join(', ')} · ${f.ders} · ${bas} · ${f.n} soru · Son gün ${tarih(son)} 20.00`, 'Yayınla')) return;
      b.disabled = true;
      try {
        const {id} = await iste('test_taslak');
        for (let i = 0; i < f.q.length; i++) {
          if (el('fu')) u(`${i + 1}/${f.q.length}. soru yükleniyor…`);
          const veri = await b64(await jpeg(soruGorsel(f.sayfalar, f.q[i]), 900000));
          for (let d = 0; ; d++) { try { await iste('test_sayfa', {id, n: i + 1, veri}); break; } catch (h) { if (d >= 2 || h.giris || !/Bağlantı/.test(h.message)) throw h; await new Promise(r => setTimeout(r, 1500)); } }
        }
        const dz = a => Array.from({length: f.n}, (_, i) => a[i + 1]);
        const c = await iste('test_yayinla', {id, grup: f.grup, ders: f.ders, baslik: bas, bitis: son + 'T20:00', soru: f.n, sik: f.sik, bicim: 'soru', kaynak: el('fkay').value.trim(), secenek: f.q.map(q => q.yazi && q.metin ? q.metin.map(x => x.trim()) : null), anahtar: dz(f.a1), anahtar2: dz(f.a2), kazanim: Array.from({length: f.n}, (_, i) => f.kz[i + 1] || '')});
        bildir(`Test ${c.ogrenci} öğrenciye yayınlandı`); ac('test');
      } catch (h) { if (el('fu')) { u(h.message); b.disabled = false; } }
    }
  }
  // ---------------- öğretmen onayı bekleyen testler (kurum hazırlar, öğretmen onaylayınca öğrenciye açılır) ----------------
  const onayBt = s => `${tarih(s.slice(0, 10))} ${s.slice(11).replace(':', '.')}`;
  const onayKart = x => `<div class="kart" style="border-color:${x.durum === 'duzelt' ? '#d9a21b' : '#d2493c'}"><div class="satir"><div><p>${esc(x.grupAd)} · ${esc(x.ders)}</p><h4>${x.durum === 'duzelt' ? 'Düzeltme istendi' : x.benim ? 'Onayınızı bekliyor' : `${esc(x.kim)} onayını bekliyor`}: ${esc(x.baslik)}</h4></div><span class="rozet ${x.durum === 'duzelt' ? 'orta' : 'kotu'}">${x.durum === 'duzelt' ? 'Düzeltiliyor' : 'Onay bekliyor'}</span></div>
    <p>${x.soru} soru · Açılış ${tarih(x.verildi)} · Son gün ${onayBt(x.bitis)}${x.kim && !x.benim ? ` · ${esc(x.kim)}` : ''}</p>${x.durum === 'duzelt' && x.not ? `<p style="color:#8a5a00"><b>Notunuz:</b> ${esc(x.not)}</p>` : ''}
    <div class="dugmeler"><button class="btn sari" data-onay="${esc(x.id)}">${x.durum === 'duzelt' ? 'Testi gör' : 'İncele ve onayla'}</button></div></div>`;
  async function onayCiz(id) {
    gecerli++; aktif = 'test'; window.scrollTo(0, 0);
    document.querySelectorAll('.sekme').forEach(x => x.classList.toggle('aktif', x.dataset.s === 'test'));
    const g = bekle();
    let c; try { c = await iste('onay_ac', {id}); } catch (h) { return hataCiz(g, h); }
    if (g !== gecerli) return;
    const tek = c.bicim === 'soru', HARF = 'ABCDE', yer = n => `<div class="ti-g" id="ti${n}"><div class="bos">Görsel yükleniyor…</div></div>`;
    const soru = (s, i) => `<div class="kart"><div class="satir"><h4>${i + 1}. soru</h4><span class="rozet iyi">Cevap ${esc(s.dogru)}</span></div><p style="margin-bottom:8px">${esc(s.kazanim)}</p>
      ${tek ? yer(i + 1) : `<p class="hv-k">${esc(s.kok)}</p>`}${s.tip === 'sec' && s.sec.every((x, j) => x === HARF[j]) ? `<div class="ti-h">${s.sec.map(x => `<i class="${x === s.dogru ? 'd' : ''}">${x}</i>`).join('')}</div>` : ''}
      ${s.ipucu ? `<p class="hv-c"><b>İpucu</b> (öğrenci yanlış yapınca görür): ${esc(s.ipucu)}</p>` : ''}</div>`;
    const karar = c.durum === 'duzelt'
      ? `<div class="kart" style="border-color:#d9a21b"><h4>Düzeltme istediniz</h4><p>${esc(c.not)}</p><p style="color:#55555d">Kurum testi düzeltip yeniden onayınıza gönderecek. Düzeltme gerekmiyorsa yine de onaylayabilirsiniz.</p><div class="dugmeler"><button class="btn sari" id="onayla">Onayla ve yayınla</button></div></div>`
      : `<div class="kart" id="karar"><h4>Kararınız</h4><p style="margin-bottom:10px">Onaylarsanız test ${tarih(c.verildi)} tarihinde ${esc(c.grupAd)} öğrencilerine açılır. Değişmesini istediğiniz bir yer varsa “Düzeltme iste” ile yazın.</p>
         <div class="dugmeler"><button class="btn sari" id="onayla">Onayla ve yayınla</button><button class="btn sade" id="duzelt">Düzeltme iste</button></div>
         <div id="dz" hidden style="margin-top:12px"><label for="dzn" style="font-weight:800">Düzeltme notunuz</label><textarea id="dzn" maxlength="1500" rows="5" style="width:100%;margin-top:6px" placeholder="Örnek: 4. soruda C şıkkı da doğru olabilir; 9. sorudaki saat görseli…"></textarea><p class="uyari" id="dzu" role="alert"></p><div class="dugmeler"><button class="btn sari" id="dzg">Notu gönder</button></div></div></div>`;
    ic().innerHTML = `<button class="geri" id="geri">‹ Testler</button><h2 class="bas">${esc(c.baslik)}</h2><p style="font-weight:700;margin:-6px 0 4px">${esc(c.grupAd)} · ${esc(c.ders)}${c.kim ? ` · ${esc(c.kim)}` : ''}</p>
      <p style="font-weight:700;color:#55555d;margin-bottom:14px">${c.sorular.length} soru · Açılış ${tarih(c.verildi)} · Son gün ${onayBt(c.bitis)}. Bu test onaylanana kadar öğrenciler görmez.</p>
      ${c.sorular.map(soru).join('')}${karar}`;
    ic().onclick = async e => {
      if (e.target.closest('#geri')) return testCiz();
      const y = e.target.closest('[data-yine]'); if (y) return resim(+y.dataset.yine);
      if (e.target.closest('#duzelt')) { el('dz').hidden = false; el('dzn').focus(); return; }
      if (e.target.closest('#dzg')) {
        const n = el('dzn').value.trim(); if (!n) { el('dzu').textContent = 'Neyin düzeltilmesini istediğinizi yazın.'; return; }
        e.target.disabled = true;
        try { await iste('onay_karar', {id, karar: 'duzelt', not: n}); bildir('Notunuz kuruma iletildi'); testCiz(); } catch (h) { el('dzu').textContent = h.message; e.target.disabled = false; }
        return;
      }
      if (e.target.closest('#onayla')) {
        if (!await sor('Test yayınlansın mı?', `${c.sorular.length} soru ${tarih(c.verildi)} tarihinde ${c.grupAd} öğrencilerine açılır.`, 'Onayla')) return;
        try { const r = await iste('onay_karar', {id, karar: 'onay'}); bildir(`Onaylandı: ${r.ogrenci} öğrenciye ${tarih(r.verildi)} tarihinde açılır`); testCiz(); } catch (h) { bildir(h.message, true); }
      }
    };
    async function resim(n) {
      for (let d = 0; ; d++) {
        try { const r = await iste('onay_resim', {id, n}); if (g === gecerli && el('ti' + n)) el('ti' + n).innerHTML = `<img src="data:image/jpeg;base64,${r.veri}" alt="${n}. soru">`; return; }
        catch (h) { if (g !== gecerli || h.giris) return; if (d >= 2) { if (el('ti' + n)) el('ti' + n).innerHTML = `<div class="bos">${esc(h.message)}<br><button class="btn sade kucuk" data-yine="${n}">Yeniden dene</button></div>`; return; } await new Promise(b => setTimeout(b, 900)); }
      }
    }
    for (let n = 1; n <= c.sayfa && g === gecerli; n++) await resim(n);
  }
  // yönetim: yayındaki test, öğrencinin gördüğü görseller ve cevap anahtarıyla
  async function inceleCiz(id) {
    gecerli++; aktif = 'test'; window.scrollTo(0, 0);
    document.querySelectorAll('.sekme').forEach(x => x.classList.toggle('aktif', x.dataset.s === 'test'));
    const g = bekle();
    let c; try { c = await iste('test_incele', {id}); } catch (h) { return hataCiz(g, h); }
    if (g !== gecerli) return;
    const bic = s => esc(s).replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, '<u>$1</u> ($2)').replace(/__(.+?)__/g, '<u>$1</u>').replace(/\n/g, '<br>');
    const tek = c.bicim === 'soru', HARF = 'ABCDE', yer = n => `<div class="ti-g" id="ti${n}"><div class="bos">Görsel yükleniyor…</div></div>`;
    const soru = (s, i) => {
      const harfli = c.sayfa && s.sec.every((x, j) => x === HARF[j]);
      const cv = s.tip === 'sec' ? `Cevap ${esc(s.dogru)}` : s.tip === 'kisa' ? 'Kısa cevap' : 'Açık uçlu';
      return `<div class="kart"><div class="satir"><h4>${i + 1}. soru</h4><span class="rozet iyi">${cv}</span></div><p style="margin-bottom:8px">${esc(s.kazanim)}</p>
        <div class="hv-m">${s.metin ? `<p>${bic(s.metin)}</p>` : ''}</div>${tek ? yer(i + 1) : c.sayfa ? '' : `<p class="hv-k">${bic(s.kok)}</p>`}
        ${s.tip === 'sec' ? (harfli ? `<div class="ti-h">${s.sec.map(x => `<i class="${x === s.dogru ? 'd' : ''}">${x}</i>`).join('')}</div>` : `<div class="hv-s">${s.sec.map((x, j) => `<div class="${HARF[j] === s.dogru ? 'd' : ''}"><i>${HARF[j]}</i><span>${bic(x)}</span></div>`).join('')}</div>`)
          : `<p><b>${s.tip === 'kisa' ? 'Kabul edilen' : 'Olası cevaplar'}:</b> ${esc((s.tip === 'kisa' ? s.kabul : s.olasi).join(' · '))}</p>`}${s.cozum ? `<p class="hv-c">${bic(s.cozum)}</p>` : ''}</div>`;
    };
    const bt = s => `${tarih(s.slice(0, 10))} ${s.slice(11).replace(':', '.')}`;
    ic().innerHTML = `<button class="geri" id="geri">‹ Testler</button><h2 class="bas">${esc(c.baslik)}</h2><p style="font-weight:700;margin:-6px 0 4px">${esc(c.grupAd)} · ${esc(c.ders)}${c.kim ? ` · ${esc(c.kim)}` : ''}</p>
      <p style="font-weight:700;color:#55555d;margin-bottom:14px">${c.sorular.length} soru · Açılış ${tarih(c.verildi)} · Son gün ${bt(c.bitis)}. Öğrenciler cevap anahtarını görmez.</p>
      ${c.sayfa && !tek ? Array.from({length: c.sayfa}, (_, i) => yer(i + 1)).join('') : ''}${c.sorular.map(soru).join('')}${c.kaynak ? `<p style="font-weight:700;font-size:13.5px;color:#55555d">Kaynak: ${esc(c.kaynak)}</p>` : ''}`;
    ic().onclick = e => {
      if (e.target.closest('#geri')) return testCiz();
      const y = e.target.closest('[data-yine]'); if (y) resim(+y.dataset.yine);
    };
    async function resim(n) {
      for (let d = 0; ; d++) {
        try { const r = await iste('test_resim', {id, n}); if (g === gecerli && el('ti' + n)) el('ti' + n).innerHTML = `<img src="data:image/jpeg;base64,${r.veri}" alt="${n}. ${tek ? 'soru' : 'sayfa'}">`; return; }
        catch (h) { if (g !== gecerli || h.giris) return; if (d >= 2) { if (el('ti' + n)) el('ti' + n).innerHTML = `<div class="bos">${esc(h.message)}<br><button class="btn sade kucuk" data-yine="${n}">Yeniden dene</button></div>`; return; } await new Promise(b => setTimeout(b, 900)); }
      }
    }
    for (let n = 1; n <= c.sayfa && g === gecerli; n++) await resim(n);
  }
  async function raporCiz(id) {
    gecerli++; aktif = 'test'; window.scrollTo(0, 0);
    document.querySelectorAll('.sekme').forEach(x => x.classList.toggle('aktif', x.dataset.s === 'test'));
    const g = bekle();
    let c; try { c = await iste('test_rapor', {id}); } catch (h) { return hataCiz(g, h); }
    if (g !== gecerli) return;
    const s = c.supheli, kart = q => { const x = s[q.n], yz = c.bitiren ? Math.round(q.dogru / c.bitiren * 100) : null;
      return `<div class="kart"${x ? ' style="border-color:#d2493c"' : ''}><div class="satir"><h4>${q.n}. soru${q.tip === 'sec' ? ` · Cevap ${esc(q.anahtar)}` : ' · Yazılı'}</h4>${yz === null ? '' : `<span class="rozet ${yz >= 70 ? 'iyi' : yz >= 50 ? 'orta' : 'kotu'}">%${yz} doğru</span>`}</div><p>${esc(q.kazanim)}</p>
      ${q.tip === 'sec' && c.bitiren ? `<p>${Object.entries(q.dagilim).map(([h, n]) => `${esc(h)}: ${n}`).join(' · ')}</p>` : ''}${x ? `<p style="color:#a8352a"><b>Şüpheli:</b> öğrencilerin %${x.oran}'i ${x.ogrenci} işaretledi; başarılı öğrenciler de aynı şıkta.</p><div class="dugmeler"><button class="btn sari kucuk" data-duz="${q.n}" data-h="${x.ogrenci}">Cevabı ${x.ogrenci} yap</button><button class="btn sade kucuk" data-duz="${q.n}" data-h="${esc(q.anahtar)}">${esc(q.anahtar)} doğru</button></div>` : q.tip === 'sec' ? `<div class="dugmeler"><button class="btn sade kucuk" data-sec="${q.n}">Cevabı değiştir</button></div>` : ''}<div id="sec${q.n}"></div></div>`; };
    const D = {bitti: o => `<span class="rozet ${o.yuzde >= 70 ? 'iyi' : o.yuzde >= 50 ? 'orta' : 'kotu'}">%${o.yuzde}</span>`, yarim: () => '<span class="rozet orta">Yarım bıraktı</span>', yok: () => '<span class="rozet kotu">Başlamadı</span>'};
    ic().innerHTML = `<button class="geri" id="geri">‹ Testler</button><h2 class="bas">${esc(c.baslik)}</h2><p style="font-weight:700;margin:-6px 0 14px">${esc(c.grupAd)} · ${esc(c.ders)} · ${c.bitiren}/${c.ogrenciler.length} çözdü</p>
      ${Object.keys(s).length ? `<h3 class="ara">Şüpheli sorular</h3>${c.sorular.filter(q => s[q.n]).map(kart).join('')}` : ''}<h3 class="ara">Öğrenciler</h3>${c.ogrenciler.slice().sort((a, b) => (b.yuzde ?? -1) - (a.yuzde ?? -1)).map(o => `<div class="ders"><div><b>${esc(o.ad)}</b><span>${esc(o.sinif)}${o.durum === 'bitti' ? ` · ${o.dogru}D ${o.yanlis}Y ${o.bos}B${o.duzeltilen ? ` · ${o.duzeltilen} düzeltme` : ''}` : ''}</span></div><span style="margin-left:auto">${D[o.durum](o)}</span></div>`).join('')}
      <h3 class="ara">Sorular</h3>${c.sorular.filter(q => !s[q.n]).map(kart).join('')}`;
    ic().onclick = async e => {
      if (e.target.closest('#geri')) return testCiz();
      const d = e.target.closest('[data-duz]'), x = e.target.closest('[data-sec]');
      if (x) { const q = c.sorular.find(y => y.n === +x.dataset.sec); el('sec' + q.n).innerHTML = `<div class="secim" style="margin-top:10px">${[...'ABCDE'.slice(0, q.sik)].map(h => `<button type="button" data-duz="${q.n}" data-h="${h}" aria-pressed="${h === q.anahtar}">${h}</button>`).join('')}</div>`; return; }
      if (!d) return;
      const q = c.sorular.find(y => y.n === +d.dataset.duz), ayni = q.anahtar === d.dataset.h;
      if (!ayni && !await sor(`${q.n}. sorunun cevabı ${d.dataset.h} olsun mu?`, `Gönderilmiş ${c.bitiren} test yeniden puanlanacak.`, 'Değiştir')) return;
      try { const r = await iste('test_anahtar', {id, n: q.n, dogru: d.dataset.h}); bildir(ayni ? 'Onaylandı' : `Değiştirildi, ${r.yenidenPuanlanan} test yeniden puanlandı`); raporCiz(id); } catch (h) { bildir(h.message, true); }
    };
  }

  // ---------------- eksik ödevler (yönetim) ----------------
  async function eksikCiz() {
    const g = bekle();
    try {
      const c = await iste('eksik');
      if (g !== gecerli) return;
      const im = (d, n) => d === 'tamam' ? '<span class="rozet iyi">Var</span>' : d === 'gec' ? '<span class="rozet orta">Geç</span>' : d === 'yok' ? `<span class="rozet iyi"${n ? ` title="${esc(n)}"` : ''}>Bu hafta yok</span>` : '<span class="rozet kotu">Yok</span>';
      const ek = c.ogretmenler.filter(o => o.eksik);
      const metin = `Merhaba hocam, bu haftanın (${c.haftaAd}) ödevleri portalda eksik görünüyor. Tamamlayabilir misiniz?`;
      ic().innerHTML = `<h2 class="bas">Eksik ödevler</h2><p style="font-weight:800;margin:-6px 0 12px">${esc(c.haftaAd)} · ${c.gecti ? 'Pazartesi 12.00 geçti' : 'Son yükleme Pazartesi 12.00'}</p>${ek.length ? '' : '<div class="bos">Tüm ödevler yüklenmiş.</div>'}
        ${c.ogretmenler.map(o => `<details class="kart"${o.eksik ? ' open' : ''}><summary class="eks">${foto(o, 'kucuk')}<b>${esc(o.ad)}</b><span class="rozet ${o.eksik ? 'kotu' : 'iyi'}">${o.eksik ? `${o.eksik} eksik` : 'Tamam'}</span></summary>${o.satir.map(s => `<div class="eks-s"><div><b>${esc(s.sinif)}</b><small>${esc(s.ders)}</small></div><div>Kitap ${im(s.kitap, s.kitapNeden)}</div><div>Test ${im(s.test, s.testNeden)}</div></div>`).join('')}</details>`).join('')}
        <p style="font-weight:700;font-size:13.5px;color:#55555d">Kontrolü ya da son günü bu haftaya denk gelen ödevler sayılır. Pazartesi 12.00'den sonra yüklenenler "Geç" görünür. Mantık ve Okuduğunu Anlama dersleri kapsam dışı. Öğretmen “Bu hafta ödev yok / test yok” bildirdiyse o tür eksik sayılmaz.</p>`;
      ic().onclick = null;
    } catch (h) { hataCiz(g, h); }
  }

  // ---------------- soru havuzu hareketleri ----------------
  async function hvhCiz() {
    const g = bekle();
    try {
      const c = await iste('havuz_hareket');
      if (g !== gecerli) return;
      const yuzde = (d, n) => n ? Math.round(d * 100 / n) : 0;
      const ton = (d, n) => !n ? '' : yuzde(d, n) >= 70 ? 'iyi' : yuzde(d, n) >= 50 ? 'orta' : 'kotu';
      const gun = t => { if (!t) return 'hiç çözmedi'; const f = Math.round((new Date(c.bugun) - new Date(t)) / 864e5); return f <= 0 ? 'bugün' : f === 1 ? 'dün' : f < 7 ? f + ' gün önce' : tr(t); };
      const tr = t => { const [y, a, d] = t.split('-'); return `${+d}.${a}.${y}`; };
      const ogr = o => `<details class="hvh-o"><summary><span class="hvh-ad"><b>${esc(o.ad)}</b><small>Son: ${gun(o.son)}${o.yildiz ? ` · ${o.yildiz} havuz yıldızı` : ''}</small></span>
          <span class="hvh-n"><b>${o.hafta}</b><small>7 gün</small></span><span class="hvh-n"><b>${o.cozulen}</b><small>toplam</small></span>
          <span class="rozet ${o.cozulen ? ton(o.dogru, o.cozulen) : 'kotu'}">${o.cozulen ? '%' + yuzde(o.dogru, o.cozulen) : 'Yok'}</span></summary>
        ${o.dersler.length ? o.dersler.map(d => `<div class="hvh-d"><b>${esc(d.ders)}</b><span>${d.cozulen} soru · ${d.dogru} doğru</span></div>${d.konular.map(k => `<div class="hvh-k"><span>${esc(k.konu)}</span><span>${k.cozulen} soru · %${yuzde(k.dogru, k.cozulen)} · ${gun(k.son)}</span></div>`).join('')}`).join('') : '<p class="hvh-bos">Bu öğrenci havuzdan henüz soru çözmedi.</p>'}</details>`;
      ic().innerHTML = `<h2 class="bas">Soru havuzu hareketleri</h2>
        <p style="font-weight:700;color:#55555d;margin:-6px 0 14px">Öğrencilerin havuzdan çözdüğü sorular. Her soru yalnız ilk çözümüyle sayılır; başarı yüzdesi ilk denemeye göredir. Öğrenciye dokunup ders ve konu dağılımını görün.</p>
        ${c.siniflar.map(s => `<details class="kart hvh-s"${s.hafta ? ' open' : ''}><summary class="eks"><b>${esc(s.ad)}</b><span class="hvh-ozet">${s.havuzSoru} soru havuzda · son 7 günde ${s.hafta} çözüm${s.hic ? ` · ${s.hic} öğrenci hiç girmedi` : ''}</span></summary>${s.ogrenciler.map(ogr).join('')}</details>`).join('') || '<div class="bos">Soru havuzu açık sınıf yok.</div>'}`;
      ic().onclick = null;
    } catch (h) { hataCiz(g, h); }
  }

  // ---------------- Proje ve Bursluluk takibi (yönetim, 2026-12-22) ----------------
  // Öğrenciler: kim ne çözdü (havuzda ilk deneme, etkinlikte ilk oyun) · Soru Bankası: havuzAc ile sorular · Etkinlikler: istasyonlar cevaplarıyla
  // hepsi: genel Etkinlikler sekmesi (bütün sınıfların etkinlikleri, havuz yok; sınıf seçimi var)
  let projeBolum = 'ogrenci', etkBolum = 'etkinlik', etkSinif = 0;
  async function projeCiz(hepsi = false) {
    const g = bekle();
    let c;
    try { c = await iste(hepsi ? 'etkinlik_takip' : 'proje_takip'); } catch (h) { return hataCiz(g, h); }
    if (g !== gecerli) return;
    const yuzde = (d, n) => n ? Math.round(d * 100 / n) : 0;
    const ton = (d, n) => !n ? 'kotu' : yuzde(d, n) >= 70 ? 'iyi' : yuzde(d, n) >= 50 ? 'orta' : 'kotu';
    const tr = t => { if (!t) return ''; const [y, a, d] = t.split('-'); return `${+d}.${a}.${y}`; };
    const gun = t => { if (!t) return 'hiç çözmedi'; const f = Math.round((new Date(c.bugun) - new Date(t)) / 864e5); return f <= 0 ? 'bugün' : f === 1 ? 'dün' : f < 7 ? f + ' gün önce' : tr(t); };
    const ileri = t => t && t >= c.bugun ? ` <span class="rozet orta">İleri konu · ${tr(t)}</span>` : '';
    const ogrenci = () => {
      const O = c.ogrenciler.filter(o => !hepsi || !etkSinif || o.sinif === etkSinif), aktif = O.filter(o => o.cozulen || o.istasyon).length;
      const ogr = o => `<details class="hvh-o"><summary><span class="hvh-ad"><b>${esc(o.ad)}</b><small>${esc(o.grup)}${hepsi ? '' : ' · Son: ' + gun(o.son)}${o.yildiz ? ` · ${o.yildiz} istasyon yıldızı` : ''}</small></span>
          ${hepsi ? '' : `<span class="hvh-n"><b>${o.cozulen}</b><small>soru</small></span>`}<span class="hvh-n"><b>${o.istasyon}</b><small>istasyon</small></span>
          ${hepsi ? `<span class="hvh-n"><b>${o.yildiz}</b><small>yıldız</small></span>` : `<span class="rozet ${ton(o.dogru, o.cozulen)}">${o.cozulen ? '%' + yuzde(o.dogru, o.cozulen) : 'Yok'}</span>`}</summary>
        ${o.dersler.map(d => `<div class="hvh-d"><b>${esc(d.ders)}</b><span>${d.cozulen} soru · ${d.dogru} doğru (%${yuzde(d.dogru, d.cozulen)})</span></div>`).join('')}
        ${o.etk.map(e => `<div class="hvh-k"><span>🎯 ${esc(e.ders)} · ${esc(e.ad)}</span><span>${e.n}/${e.madde} madde · ${e.dogru} doğru${e.y ? ' · ⭐' : ''}</span></div>`).join('')}
        ${!o.cozulen && !o.istasyon ? `<div class="hvh-k"><span>${hepsi ? 'Henüz etkinlik yapmadı.' : 'Henüz soru çözmedi, etkinlik yapmadı.'}</span></div>` : ''}</details>`;
      return `<p style="font-weight:700;color:#55555d;margin:0 0 12px">${O.length} öğrenciden ${aktif} öğrenci başladı. ${hepsi ? 'İstasyonun ilk oyunu sayılır.' : 'Soru yüzdesi ilk denemeye göredir; etkinlikte istasyonun ilk oyunu sayılır.'} Öğrenciye dokunup ders ve istasyon dökümünü açın.</p>
        <div class="kart">${O.map(ogr).join('') || '<div class="bos">Bu sınıfta öğrenci yok.</div>'}</div>`;
    };
    const banka = () => `<p style="font-weight:700;color:#55555d;margin:0 0 12px">Dersin sorularını açmak için dokunun. Sorular konu konu, cevap ve çözümleriyle görünür.</p>
      ${c.havuzlar.map(h => `<button class="kart hvh-s" data-pjh="${esc(h.id)}" style="display:flex;justify-content:space-between;width:100%;text-align:left;cursor:pointer;margin-bottom:10px"><b>${esc(h.ders || h.ad)}</b><span>${h.soru} soru ›</span></button>`).join('') || '<div class="bos">Proje havuzu yok.</div>'}`;
    const madde = (e, m) => e.tur === 'dy' ? `${esc(m.t)} <b>→ ${m.d ? 'Doğru' : 'Yanlış'}</b>`
      : e.tur === 'kutu' ? `${esc(m.t)} <b>→ ${esc(e.kutular[m.k])}</b>`
      : e.tur === 'bosluk' ? `${esc(m.t)} <b>→ ${esc(m.c)}</b>`
      : e.tur === 'eslestir' ? `${esc(m.sol)} <b>→ ${esc(m.sag)}</b>`
      : `<b>${esc(m.baslik)}:</b> ${m.adimlar.map(esc).join(' → ')}`;
    const etkinlik = () => `<p style="font-weight:700;color:#55555d;margin:0 0 12px">İstasyona dokunup maddeleri doğru cevaplarıyla görün. "Yapan" istasyonu en az bir kez oynayan öğrenci sayısıdır.</p>
      ${c.etkinlikler.filter(u => !hepsi || !etkSinif || u.sinif === etkSinif).map(u => `<div class="kart" style="margin-bottom:12px"><h3 style="margin:0 0 8px">${hepsi ? u.sinif + '. sınıf · ' : ''}${esc(u.ders)} · ${esc(u.unite)}${hepsi && u.proje ? ' <span class="rozet orta">Proje ve Bursluluk</span>' : ''}</h3>
        ${u.istasyonlar.map(s => `<details class="hvh-o"><summary><span class="hvh-ad"><b>${s.ikon ? s.ikon + ' ' : ''}${esc(s.ad)}</b><small>${s.madde} madde${ileri(s.islenir)}</small></span>
            <span class="hvh-n"><b>${s.yapan}</b><small>yapan</small></span><span class="hvh-n"><b>${s.yildiz}</b><small>yıldız</small></span></summary>
          ${s.etkinlikler.map(e => `<div class="hvh-d"><b>${esc(e.yonerge)}</b></div>${e.m.map(m => `<div class="hvh-k"><span style="white-space:normal;overflow-wrap:anywhere">${madde(e, m)}</span></div>`).join('')}`).join('')}</details>`).join('')}</div>`).join('') || '<div class="bos">Etkinlik yok.</div>'}`;
    const cizHepsi = () => {
      const sn = [...new Set(c.etkinlikler.map(u => u.sinif))].sort((a, b) => b - a);
      if (etkSinif && !sn.includes(etkSinif)) etkSinif = 0;
      const U = c.etkinlikler.filter(u => !etkSinif || u.sinif === etkSinif);
      ic().innerHTML = `<h2 class="bas">Etkinlikler</h2><p style="font-weight:800;margin:-6px 0 10px">${U.length} ünite · ${U.reduce((a, u) => a + u.istasyonlar.length, 0)} istasyon · ${c.ogrenciler.filter(o => !etkSinif || o.sinif === etkSinif).length} öğrenci</p>
        <div class="secim" style="margin-bottom:8px">${[[0, 'Tüm sınıflar'], ...sn.map(s => [s, s + '. sınıf'])].map(x => `<button type="button" data-ets="${x[0]}" aria-pressed="${x[0] === etkSinif}">${x[1]}</button>`).join('')}</div>
        <div class="secim" style="margin-bottom:14px">${[['etkinlik', 'Etkinlikler'], ['ogrenci', 'Öğrenciler']].map(x => `<button type="button" data-pjb="${x[0]}" aria-pressed="${x[0] === etkBolum}">${x[1]}</button>`).join('')}</div>
        ${etkBolum === 'ogrenci' ? ogrenci() : etkinlik()}`;
    };
    const ciz = () => {
      if (hepsi) return cizHepsi();
      const top = c.havuzlar.reduce((a, h) => a + h.soru, 0), ist = c.etkinlikler.reduce((a, u) => a + u.istasyonlar.length, 0);
      ic().innerHTML = `<h2 class="bas">Proje ve Bursluluk</h2><p style="font-weight:800;margin:-6px 0 10px">${top} soru · ${c.havuzlar.length} ders · ${ist} etkinlik istasyonu · ${c.ogrenciler.length} öğrenci</p>
        <div class="secim" style="margin-bottom:14px">${[['ogrenci', 'Öğrenciler'], ['banka', 'Soru Bankası'], ['etkinlik', 'Etkinlikler']].map(x => `<button type="button" data-pjb="${x[0]}" aria-pressed="${x[0] === projeBolum}">${x[1]}</button>`).join('')}</div>
        ${projeBolum === 'banka' ? banka() : projeBolum === 'etkinlik' ? etkinlik() : ogrenci()}`;
    };
    ciz();
    ic().onclick = e => {
      const b = e.target.closest('[data-pjb]'), h = e.target.closest('[data-pjh]'), s = e.target.closest('[data-ets]');
      if (s) { etkSinif = +s.dataset.ets; ciz(); }
      else if (b) { if (hepsi) etkBolum = b.dataset.pjb; else projeBolum = b.dataset.pjb; ciz(); }
      else if (h) { hvCok = true; hvDonus = true; havuzAc(h.dataset.pjh); }
    };
  }

  // ---------------- Yazılıya Hazırlanıyorum takibi (yönetim, 2026-12-22) ----------------
  // Öğrenciler: kim girdi, hangi çalışmada hangi aşamada, ilk ve düzeltilmiş puan · Çalışmalar: açan/bitiren sayısı; dokununca cevaplar ve sorular (ölçüt + örnek cevap)
  // Giriş izi 22.12.2026'da başladı: daha önce girip hiçbir şey yazmayan öğrenci "girmedi" görünür.
  let yzBolum = 'ogrenci', yzSinif = 0;
  const YZA = {yeni: ['', 'Açtı, yazmadı'], cozuyor: ['orta', 'Yazıyor'], duzelt: ['orta', 'Düzeltme hakkı var'], bitti: ['iyi', 'Bitti']};
  const yzSatir = s => esc(s).replace(/\n/g, '<br>');
  async function yaziliCiz() {
    const g = bekle();
    let c;
    try { c = await iste('yazili_takip'); } catch (h) { return hataCiz(g, h); }
    if (g !== gecerli) return;
    const tr = t => { if (!t) return ''; const [y, a, d] = t.slice(0, 10).split('-'); return `${+d}.${a}.${y}`; };
    const gun = t => { if (!t) return 'hiç girmedi'; const f = Math.round((new Date(c.bugun) - new Date(t.slice(0, 10))) / 864e5); return f <= 0 ? 'bugün' : f === 1 ? 'dün' : f < 7 ? f + ' gün önce' : tr(t); };
    const C = {}; c.calismalar.forEach(x => { C[x.id] = x; });
    const sn = [...new Set(c.calismalar.map(x => x.sinif))].sort((a, b) => b - a);
    const ton = p => p == null ? '' : p >= 85 ? 'iyi' : p >= 50 ? 'orta' : 'kotu';
    const puan = x => x.son != null ? `<span class="rozet ${ton(x.son)}">${x.ilk !== x.son ? x.ilk + ' → ' : ''}${x.son}</span>` : x.ilk != null ? `<span class="rozet ${ton(x.ilk)}">İlk ${x.ilk}</span>` : `<span class="rozet ${YZA[x.asama][0]}">${YZA[x.asama][1]}</span>`;
    const ogrenci = () => {
      const O = c.ogrenciler.filter(o => !yzSinif || o.sinif === yzSinif), giren = O.filter(o => o.gir || o.c.length).length;
      const ogr = o => {
        const bit = o.c.filter(x => x.asama === 'bitti').length, ilk = o.c.filter(x => x.ilk != null).length;
        const kal = [...o.c].sort((a, b) => (C[a.id].ders + a.id).localeCompare(C[b.id].ders + b.id, 'tr'));
        return `<details class="hvh-o"><summary><span class="hvh-ad"><b>${esc(o.ad)}</b><small>${esc(o.grup)} · Son: ${gun(o.son)}${o.gir ? ` · ${o.gir.n} gün girdi` : ''}</small></span>
          <span class="hvh-n"><b>${o.c.length}</b><small>açtı</small></span><span class="hvh-n"><b>${ilk}</b><small>puan aldı</small></span><span class="hvh-n"><b>${bit}</b><small>bitti</small></span></summary>
          ${kal.map(x => `<div class="hvh-k"><span>${esc(C[x.id].ders)} · ${esc(C[x.id].ad)}${x.t ? ` <small style="color:#77777f">(${gun(x.t)})</small>` : ''}</span>${puan(x)}</div>`).join('')}
          ${!o.c.length ? `<div class="hvh-k"><span>${o.gir ? 'Sekmeye girdi, henüz çalışma açmadı.' : 'Henüz Yazılıya Hazırlanıyorum sekmesine girmedi.'}</span></div>` : ''}</details>`;
      };
      return `<p style="font-weight:700;color:#55555d;margin:0 0 12px">${O.length} öğrenciden ${giren} öğrenci girdi. "İlk" ilk puanlamadır; ok işareti düzeltmeden sonraki puanı gösterir. Öğrenciye dokunup çalışmalarını açın. Girişler 22 Aralık'tan beri kaydediliyor.</p>
        <div class="kart">${O.map(ogr).join('') || '<div class="bos">Bu sınıfta öğrenci yok.</div>'}</div>`;
    };
    const calisma = () => {
      const L = c.calismalar.filter(x => !yzSinif || x.sinif === yzSinif), D = {};
      L.forEach(x => { const k = x.sinif + '. sınıf · ' + x.ders; (D[k] = D[k] || []).push(x); });
      const ort = (t, n) => n ? Math.round(t / n) : '–';
      return `<p style="font-weight:700;color:#55555d;margin:0 0 12px">Çalışmaya dokunup öğrencilerin cevaplarını, soruları, ölçütleri ve örnek cevapları görün.</p>
        ${Object.keys(D).sort((a, b) => b.localeCompare(a, 'tr')).map(k => `<div class="kart" style="margin-bottom:12px"><h3 style="margin:0 0 8px">${esc(k)}</h3>
          ${D[k].sort((a, b) => a.no - b.no).map(x => `<button type="button" class="hvh-o" data-yzc="${esc(x.id)}" style="display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:none;border:0;border-top:1px solid var(--cizgi);padding:10px 0;cursor:pointer">
            <span class="hvh-ad"><b>${esc(x.ad)}</b><small>${x.soru} soru${x.ilkVar ? ` · ilk ort. ${ort(x.ilkTop, x.ilkVar)}` : ''}${x.biten ? ` · son ort. ${ort(x.sonTop, x.biten)}` : ''}</small></span>
            <span class="hvh-n"><b>${x.acan}</b><small>açan</small></span><span class="hvh-n"><b>${x.ilkVar}</b><small>puan alan</small></span><span class="hvh-n"><b>${x.biten}</b><small>biten</small></span><span style="font-weight:900">›</span></button>`).join('')}</div>`).join('') || '<div class="bos">Çalışma yok.</div>'}`;
    };
    const ciz = () => {
      if (yzSinif && !sn.includes(yzSinif)) yzSinif = 0;
      const O = c.ogrenciler.filter(o => !yzSinif || o.sinif === yzSinif), L = c.calismalar.filter(x => !yzSinif || x.sinif === yzSinif);
      ic().innerHTML = `<h2 class="bas">Yazılı Çalışmaları</h2><p style="font-weight:800;margin:-6px 0 10px">${L.length} çalışma · ${O.filter(o => o.gir || o.c.length).length}/${O.length} öğrenci girdi · ${O.filter(o => o.c.some(x => x.ilk != null)).length} öğrenci puan aldı</p>
        <div class="secim" style="margin-bottom:8px">${[[0, 'Tüm sınıflar'], ...sn.map(s => [s, s + '. sınıf'])].map(x => `<button type="button" data-yzs="${x[0]}" aria-pressed="${x[0] === yzSinif}">${x[1]}</button>`).join('')}</div>
        <div class="secim" style="margin-bottom:14px">${[['ogrenci', 'Öğrenciler'], ['calisma', 'Çalışmalar']].map(x => `<button type="button" data-yzb="${x[0]}" aria-pressed="${x[0] === yzBolum}">${x[1]}</button>`).join('')}</div>
        ${yzBolum === 'calisma' ? calisma() : ogrenci()}`;
    };
    ciz();
    ic().onclick = e => {
      const s = e.target.closest('[data-yzs]'), b = e.target.closest('[data-yzb]'), k = e.target.closest('[data-yzc]');
      if (s) { yzSinif = +s.dataset.yzs; ciz(); }
      else if (b) { yzBolum = b.dataset.yzb; ciz(); }
      else if (k) yaziliAc(k.dataset.yzc);
    };
  }
  async function yaziliAc(id, bolum = 'cevap') {
    const g = bekle();
    let c;
    try { c = await iste('yazili_takip', {id}); } catch (h) { return hataCiz(g, h); }
    if (g !== gecerli) return;
    const W = c.calisma, tr = t => t ? new Date(t).toLocaleString('tr-TR', {day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'}) : '';
    const kutu = x => `<div style="white-space:pre-wrap;overflow-wrap:anywhere;background:#f7f5ef;border-radius:10px;padding:8px 10px;margin:4px 0 8px;font-size:14.5px">${esc(x) || '<i style="color:#77777f">boş</i>'}</div>`;
    const cevap = () => `<p style="font-weight:700;color:#55555d;margin:0 0 12px">${c.cevaplar.length} öğrenci bu çalışmayı açtı. Öğrenciye dokunup cevaplarını ve soru puanlarını görün.</p>
      <div class="kart">${c.cevaplar.map(o => `<details class="hvh-o"><summary><span class="hvh-ad"><b>${esc(o.ad)}</b><small>${esc(o.grup)} · ${o.st ? 'Bitirdi: ' + tr(o.st) : o.it ? 'İlk puan: ' + tr(o.it) : o.tt ? 'Son yazma: ' + tr(o.tt) : 'Açtı: ' + tr(o.ac)}</small></span>
          ${o.son != null ? `<span class="rozet ${o.son >= 85 ? 'iyi' : o.son >= 50 ? 'orta' : 'kotu'}">${o.ilk !== o.son ? o.ilk + ' → ' : ''}${o.son}</span>` : o.ilk != null ? `<span class="rozet orta">İlk ${o.ilk}</span>` : `<span class="rozet ${YZA[o.asama][0]}">${YZA[o.asama][1]}</span>`}</summary>
        ${W.sorular.map(s => { const q = o.s[s.no] || {}; return `<div class="hvh-d"><b>${s.no}. soru</b><span>${q.son ? `${q.ilk.p} → ${q.son.p}` : q.ilk ? q.ilk.p : '–'} / ${s.puan} puan</span></div>
          ${q.ilk ? kutu(q.ilk.c) : ''}${q.son && q.son.c !== q.ilk.c ? `<small style="font-weight:800;color:#55555d">Düzeltilmiş cevap</small>${kutu(q.son.c)}` : ''}
          ${q.taslak != null && q.taslak !== '' ? `<small style="font-weight:800;color:#55555d">${q.ilk ? 'Düzeltme taslağı (henüz gönderilmedi)' : 'Taslak (henüz puanlanmadı)'}</small>${kutu(q.taslak)}` : !q.ilk && !q.son ? kutu('') : ''}`; }).join('')}</details>`).join('') || '<div class="bos">Bu çalışmayı henüz açan yok.</div>'}</div>`;
    const metin = n => { const m = W.metinler[n - 1]; if (m == null) return ''; return m.startsWith('<svg') ? `<div style="max-width:520px">${m}</div>` : `<p style="white-space:pre-wrap;margin:4px 0 10px">${esc(m)}</p>`; };
    const soru = () => { const gos = new Set(); return W.sorular.map(s => `<div class="kart" style="margin-bottom:12px">
        ${s.m.filter(n => !gos.has(n) && gos.add(n)).map(n => `<small style="font-weight:900;color:#55555d">${n}. metin</small>${metin(n)}`).join('')}
        <h3 style="margin:0 0 8px">${s.no}. ${yzSatir(s.soru)} <span class="rozet">${s.puan} puan</span></h3>
        ${s.maddeler.map(m => `<div class="hvh-k"><span style="white-space:normal;overflow-wrap:anywhere">${esc(m.madde)}</span><span>${m.puan}</span></div>`).join('')}
        <p style="margin:10px 0 0"><b>${W.mat ? 'Çözüm:' : 'Örnek cevap:'}</b><br>${yzSatir(s.ornek)}</p></div>`).join(''); };
    const ciz = () => {
      ic().innerHTML = `<button type="button" class="geri" id="yzgeri" style="margin-bottom:10px">‹ Yazılı Çalışmaları</button>
        <h2 class="bas">${W.sinif}. sınıf · ${esc(W.ders)} · ${esc(W.ad)}</h2>
        <div class="secim" style="margin-bottom:14px">${[['cevap', 'Öğrenci cevapları'], ['soru', 'Sorular ve ölçütler']].map(x => `<button type="button" data-yzd="${x[0]}" aria-pressed="${x[0] === bolum}">${x[1]}</button>`).join('')}</div>
        ${bolum === 'soru' ? soru() : cevap()}`;
      window.scrollTo(0, 0);
    };
    ciz();
    ic().onclick = e => {
      const b = e.target.closest('[data-yzd]');
      if (e.target.closest('#yzgeri')) { yzBolum = 'calisma'; return yaziliCiz(); }
      if (b) { bolum = b.dataset.yzd; ciz(); }
    };
  }

  // ---------------- Obir Yıldız listesi (yönetim) ----------------
  // Seviyeler yildiz.js SEVIYE ile aynı olmalı (öğrenci ekranı oradan hesaplar); biri değişirse ikisi birlikte değişir.
  const YSEVIYE = [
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
  const ysev = n => { let i = 0; while (i + 1 < YSEVIYE.length && n >= YSEVIYE[i + 1].alt) i++; return {i, ...YSEVIYE[i], sonraki: YSEVIYE[i + 1] || null}; };
  let ySecim = '';                                   // '' genel liste, yoksa grup kodu
  async function yildizCiz() {
    const g = bekle();
    try {
      const c = await iste('yildiz_liste');
      if (g !== gecerli) return;
      const grAd = Object.fromEntries(c.gruplar.map(x => [x.grup, x.ad]));
      if (ySecim && !grAd[ySecim]) ySecim = '';
      const ciz = () => {
        const l = c.ogrenciler.filter(o => !ySecim || o.grup === ySecim)
          .sort((a, b) => b.toplam - a.toplam || a.ad.localeCompare(b.ad, 'tr'));
        let sira = 0;
        l.forEach((o, i) => { if (!i || o.toplam !== l[i - 1].toplam) sira = i + 1; o.sira = sira; });   // eşit yıldız aynı sırada
        const top = l.reduce((a, o) => a + o.toplam, 0), dag = YSEVIYE.map(() => 0);
        l.forEach(o => dag[ysev(o.toplam).i]++);
        const satir = o => { const s = ysev(o.toplam); return `<div class="yl-s"><span class="yl-sira${o.sira <= 3 && o.toplam ? ' ilk' : ''}">${o.sira}</span>
          <span class="yl-ad"><b>${esc(o.ad)}</b><small>${ySecim ? '' : esc(grAd[o.grup] || o.grup) + ' · '}${s.sonraki ? `${s.sonraki.ad} için ${s.sonraki.alt - o.toplam} yıldız` : 'En üst seviye'}</small></span>
          <span class="yl-sev" style="--r:${s.renk}">${esc(s.ad)}</span><span class="yl-y"><b>${o.toplam}</b><small>yıldız</small></span></div>`; };
        // şampiyon: en çok yıldızı olan (eşitlikte hepsi); hiç yıldız yoksa yok. Genel listede genel şampiyon + her sınıfın şampiyonu,
        // sınıf seçilince o sınıfın şampiyonu.
        const sampiyon = x => x.filter(o => o.toplam).filter((o, _, a) => o.toplam === Math.max(...a.map(y => y.toplam)));
        const sam = sampiyon(l);
        const samKart = sam.length ? `<div class="kart yl-sam"><div class="yl-kupa" aria-hidden="true">🏆</div><div class="yl-sam-ic"><small>${ySecim ? esc(grAd[ySecim]) + ' sınıf' : 'Genel yıldız'} şampiyonu${sam.length > 1 ? 'ları' : ''}</small>
            ${sam.map(o => `<b>${esc(o.ad)}</b><span>${ySecim ? '' : esc(grAd[o.grup] || o.grup) + ' · '}${esc(ysev(o.toplam).ad)}</span>`).join('')}</div><div class="yl-y"><b>${sam[0].toplam}</b><small>yıldız</small></div></div>` : '';
        // genel listede tek şampiyon yerine ilk 5 (eşitlikte 5. sıradakilerin hepsi; yıldızı olmayan girmez)
        const MADALYA = ['🥇', '🥈', '🥉'];
        const ilk5 = ySecim ? [] : l.filter(o => o.toplam && o.sira <= 5);
        const ilk5Kart = ilk5.length ? `<div class="kart yl-sam yl-ilk5"><div class="yl-sam-ic"><small>🏆 Genel yıldız sıralaması · ilk 5</small>
            ${ilk5.map(o => `<div class="yl-ss"><span class="yl-ilk5-sira">${MADALYA[o.sira - 1] || o.sira + '.'}</span><span class="yl-ad"><b>${esc(o.ad)}</b><small>${esc(grAd[o.grup] || o.grup)} · ${esc(ysev(o.toplam).ad)}</small></span><span class="yl-y"><b>${o.toplam}</b><small>yıldız</small></span></div>`).join('')}</div></div>` : '';
        const sinifSam = ySecim ? '' : c.gruplar.map(gr => [gr, sampiyon(c.ogrenciler.filter(o => o.grup === gr.grup))]).filter(x => x[1].length)
          .map(([gr, sl]) => `<div class="yl-ss"><span class="yl-ss-sinif">${esc(gr.ad)}</span><span class="yl-ad"><b>${sl.map(o => esc(o.ad)).join(', ')}</b></span><span class="yl-y"><b>${sl[0].toplam}</b><small>yıldız</small></span></div>`).join('');
        const sinifKart = sinifSam ? `<div class="kart yl-sk"><h3>🏅 Sınıf şampiyonları</h3>${sinifSam}</div>` : '';
        ic().innerHTML = `<div class="satir" style="align-items:center"><h2 class="bas">Yıldızlar</h2><button class="btn sade yl-yazdir" id="ylYaz">Yazdır</button></div>
          <p class="yl-baski">${ySecim ? esc(grAd[ySecim]) + ' yıldız sıralaması' : 'Genel yıldız sıralaması'} · ${c.bugun.split('-').reverse().join('.')}</p>
          <p style="font-weight:700;color:#55555d;margin:-6px 0 14px">Öğrencilerin şimdiye kadar topladığı Obir Yıldızları (ödev, test, çalışma programı, soru havuzu). Sayılar öğrencinin kendi ekranındakiyle aynıdır; seviye toplam yıldıza göredir.</p>
          <div class="secim yl-secim" role="group" aria-label="Liste">${[['', 'Genel liste'], ...c.gruplar.map(x => [x.grup, x.ad])].map(x => `<button type="button" data-yg="${esc(x[0])}" aria-pressed="${x[0] === ySecim}">${esc(x[1])}</button>`).join('')}</div>
          ${ySecim ? samKart : ilk5Kart}${sinifKart}
          <div class="kart yl-ozet"><div><b>${l.length}</b><small>öğrenci</small></div><div><b>${top}</b><small>toplam yıldız</small></div><div><b>${l.length ? Math.round(top / l.length) : 0}</b><small>ortalama</small></div>
            <div class="yl-dag">${YSEVIYE.map((s, i) => `<span class="yl-sev" style="--r:${s.renk}">${esc(s.ad)} <b>${dag[i]}</b></span>`).join('')}</div></div>
          <div class="kart yl-liste">${l.map(satir).join('') || '<div class="bos">Bu listede öğrenci yok.</div>'}</div>`;
      };
      ciz();
      ic().onclick = e => { if (e.target.closest('#ylYaz')) return window.print(); const b = e.target.closest('[data-yg]'); if (b) { ySecim = b.dataset.yg; ciz(); } };
    } catch (h) { hataCiz(g, h); }
  }

  // ---------------- bursluluk sınavı: kapıda okutma ve mevcut (yönetim) ----------------
  const BS_OTURUM = ['10:00', '13:30', '16:30'];
  let bsOturum = '', bsSekme = 'gelmeyen';
  function bsVarsayilan() {
    const d = new Date(), m = d.getHours() * 60 + d.getMinutes();
    return m < 11 * 60 + 45 ? '10:00' : m < 15 * 60 + 15 ? '13:30' : '16:30';
  }
  function jsqrYukle() {
    if (window.jsQR) return Promise.resolve();
    return new Promise((coz, red) => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js'; sc.onload = coz; sc.onerror = () => red(new Error('Kod okuyucu yüklenemedi. İnterneti kontrol edin.')); document.head.append(sc); });
  }
  async function bursCiz() {
    const g = bekle();
    if (!bsOturum) bsOturum = bsVarsayilan();
    let veri = null, akis = null, son = {t: '', z: 0}, bekliyor = false, aramaMetni = '', izAcik = false, izSekme = 'acmayan';
    const dur = () => { if (akis) { akis.getTracks().forEach(t => t.stop()); akis = null; } };
    const canli = () => g === gecerli && ben;
    async function yenile() {
      try { veri = await iste('burs_durum'); } catch (h) { if (!veri) return hataCiz(g, h); }
      if (canli()) listeCiz();
    }
    function sonucGoster(c, kalici) {
      const k = el('bsSonuc'); if (!k) return;
      const o = c.ogrenci, ad = o ? `<b>${esc(o.ad)}</b><span>${o.sinif}. sınıf · ${esc(o.no)} · oturum ${esc(o.saat)}</span>` : '';
      const T = {
        tamam: ['iyi', '✓ GİRİŞ TAMAM', ad],
        geri: ['', 'Giriş geri alındı', ad],
        tekrar: ['kotu', '⚠ DAHA ÖNCE GİRİŞ YAPTI', ad + (c.giris ? `<span>Giriş: ${esc(c.giris.z)} · ${esc(c.giris.kim)}</span>` : '')],
        oturum: ['orta', `⚠ BU ÖĞRENCİNİN OTURUMU ${o ? esc(o.saat) : ''}`, ad + `<div class="dugmeler"><button class="btn kucuk" data-zorla="${o ? esc(o.no) : ''}">Yine de ${esc(bsOturum)} oturumuna al</button><button class="btn sade kucuk" data-kapat="1">Vazgeç</button></div>`],
        yok: ['kotu', '✕ GEÇERSİZ KOD', '<span>Bu kod bursluluk listemizde yok.</span>'],
      }[c.durum] || ['', 'Bilinmeyen yanıt', ''];
      k.className = 'bs-sonuc ' + T[0]; k.innerHTML = `<h3>${T[1]}</h3>${T[2]}`; k.hidden = false;
      if (navigator.vibrate) navigator.vibrate(c.durum === 'tamam' ? 120 : [80, 60, 80]);
      clearTimeout(k._z);
      if (!kalici) k._z = setTimeout(() => { if (el('bsSonuc')) el('bsSonuc').hidden = true; }, 3500);
    }
    async function gonder(kod, zorla) {
      if (bekliyor) return; bekliyor = true;
      try {
        const c = await iste('burs_okut', {kod, oturum: bsOturum, zorla: zorla ? 1 : 0});
        if (!canli()) return;
        sonucGoster(c, c.durum === 'oturum');
        if (c.durum === 'tamam') await yenile();
      } catch (h) { bildir(h.message, true); } finally { bekliyor = false; }
    }
    async function kamera() {
      const b = el('bsKam');
      if (akis) { dur(); b.textContent = '📷 Kamerayı aç'; el('bsVideo').hidden = true; return; }
      try {
        akis = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment'}, audio: false});
      } catch (_) { return bildir('Kamera açılamadı. Tarayıcıda kamera iznini verin ya da adla arayın.', true); }
      const v = el('bsVideo'); v.srcObject = akis; v.hidden = false; await v.play().catch(() => {});
      b.textContent = 'Kamerayı kapat';
      const det = 'BarcodeDetector' in window ? new BarcodeDetector({formats: ['qr_code']}) : null;
      if (!det) { try { await jsqrYukle(); } catch (h) { bildir(h.message, true); dur(); return; } }
      const cv = document.createElement('canvas'), cx = cv.getContext('2d', {willReadFrequently: true});
      const tur = async () => {
        if (!canli() || !akis) return dur();
        const kutu = el('bsSonuc'), oturumSorusu = kutu && !kutu.hidden && kutu.classList.contains('orta');
        if (v.readyState >= 2 && !bekliyor && !oturumSorusu) {
          let metin = '';
          try {
            if (det) { const r = await det.detect(v); metin = r[0] ? r[0].rawValue : ''; }
            else { cv.width = v.videoWidth; cv.height = v.videoHeight; cx.drawImage(v, 0, 0); const r = jsQR(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height, {inversionAttempts: 'dontInvert'}); metin = r ? r.data : ''; }
          } catch (_) {}
          if (metin && !(metin === son.t && Date.now() - son.z < 5000)) { son = {t: metin, z: Date.now()}; await gonder(metin); }
        }
        setTimeout(tur, 220);
      };
      tur();
    }
    function listeCiz() {
      const l = veri.ogrenciler, bu = l.filter(o => o.saat === bsOturum);
      const gelen = bu.filter(o => o.giris), gelmeyen = bu.filter(o => !o.giris);
      const tumGelen = l.filter(o => o.giris).length;
      el('bsSayi').innerHTML = `<div><b>${gelen.length}<small> / ${bu.length}</small></b><span>${esc(bsOturum)} oturumunda geldi</span></div><div><b>${tumGelen}<small> / ${l.length}</small></b><span>gün boyunca toplam</span></div>`;
      const sat = o => `<div class="bs-s"><div><b>${esc(o.ad)}</b><small>${o.sinif}. sınıf · ${esc(o.no)}${o.giris ? ` · ${esc(o.giris)} · ${esc(o.kim)}` : ''}${o.farkli ? ' · başka oturumda alındı' : ''}</small></div>${o.giris
        ? `<button class="btn sade kucuk" data-geri="${esc(o.no)}">Geri al</button>` : `<button class="btn kucuk" data-al="${esc(o.no)}">Giriş yap</button>`}</div>`;
      const gs = bsSekme === 'gelen' ? gelen : gelmeyen;
      el('bsListe').innerHTML = `<div class="secim" role="group" aria-label="Liste"><button type="button" data-bl="gelmeyen" aria-pressed="${bsSekme === 'gelmeyen'}">Gelmeyenler (${gelmeyen.length})</button><button type="button" data-bl="gelen" aria-pressed="${bsSekme === 'gelen'}">Gelenler (${gelen.length})</button></div>
        <div class="kart">${gs.map(sat).join('') || `<div class="bos">${bsSekme === 'gelen' ? 'Henüz giriş yok.' : 'Bu oturumdaki herkes geldi. 🎉'}</div>`}</div>`;
      aramaCiz();
      izCiz();
    }
    // Belge takibi: veli linki açınca / "Takvime ekle"ye basınca belge.php kaydeder (17 Aralık 2026'dan itibaren)
    function izCiz() {
      const k = el('bsIz'); if (!k) return;
      const l = veri.ogrenciler, acan = l.filter(o => o.acti), acmayan = l.filter(o => !o.acti), tk = l.filter(o => o.takvim);
      const zm = t => { const d = new Date(t); return isNaN(d) ? '' : d.toLocaleString('tr-TR', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}); };
      const gs = izSekme === 'acan' ? acan : izSekme === 'takvim' ? tk : acmayan;
      const sat = o => `<div class="bs-s"><div><b>${esc(o.ad)}</b><small>${o.sinif}. sınıf · ${esc(o.no)} · oturum ${esc(o.saat)}${o.acti ? ` · ilk açış ${esc(zm(o.acti))}${o.acma > 1 ? ` · ${o.acma} kez` : ''}` : ''}${o.takvim ? ` · takvim ${esc(zm(o.takvim))}` : ''}</small></div>${o.takvim ? '<span class="bs-iz-et">📅</span>' : ''}</div>`;
      k.innerHTML = `<div class="kart"><button type="button" class="bs-iz-bas" data-izac="1" aria-expanded="${izAcik}"><span><b>Belge takibi</b><small>Belgeyi açan ${acan.length} / ${l.length} · Takvime ekle'ye basan ${tk.length}</small></span><span aria-hidden="true">${izAcik ? '▲' : '▼'}</span></button>
        ${izAcik ? `<p class="bs-iz-not">17 Aralık 2026'dan önceki açılışlar sayılmadı. "Takvime ekle"ye basmak, takvime kaydettiği anlamına gelmez; telefon sorunca vazgeçmiş olabilir.${veri.iz_okunamadi ? ' <b>Takip kaydı şu an okunamadı.</b>' : ''}</p>
        <div class="secim" role="group" aria-label="Belge takibi"><button type="button" data-izs="acmayan" aria-pressed="${izSekme === 'acmayan'}">Açmayanlar (${acmayan.length})</button><button type="button" data-izs="acan" aria-pressed="${izSekme === 'acan'}">Açanlar (${acan.length})</button><button type="button" data-izs="takvim" aria-pressed="${izSekme === 'takvim'}">Takvim (${tk.length})</button></div>
        ${gs.map(sat).join('') || '<div class="bos">Liste boş.</div>'}` : ''}</div>`;
    }
    function aramaCiz() {
      const q = aramaMetni.toLocaleLowerCase('tr').trim(), k = el('bsBul');
      if (!k) return;
      if (q.length < 2) { k.innerHTML = ''; return; }
      const m = veri.ogrenciler.filter(o => o.ad.toLocaleLowerCase('tr').includes(q) || o.no.toLowerCase().includes(q)).slice(0, 8);
      k.innerHTML = `<div class="kart">${m.map(o => `<div class="bs-s"><div><b>${esc(o.ad)}</b><small>${o.sinif}. sınıf · ${esc(o.no)} · oturum ${esc(o.saat)}${o.giris ? ` · geldi ${esc(o.giris)}` : ''}</small></div>${o.giris ? `<button class="btn sade kucuk" data-geri="${esc(o.no)}">Geri al</button>` : `<button class="btn kucuk" data-al="${esc(o.no)}">Giriş yap</button>`}</div>`).join('') || '<div class="bos">Eşleşen başvuru yok.</div>'}</div>`;
    }
    ic().innerHTML = `<h2 class="bas">Bursluluk Sınavı · Giriş</h2>
      <div id="bsIz"></div>
      <div class="secim" role="group" aria-label="Oturum">${BS_OTURUM.map(x => `<button type="button" data-bo="${x}" aria-pressed="${x === bsOturum}">${x} oturumu</button>`).join('')}</div>
      <div class="kart bs-sayi" id="bsSayi"></div>
      <div class="kart bs-okut"><button class="btn sari tam" id="bsKam">📷 Kamerayı aç</button><video id="bsVideo" playsinline muted hidden></video>
        <div id="bsSonuc" class="bs-sonuc" hidden aria-live="assertive"></div>
        <label for="bsAra" class="bs-ara-et">Telefonu olmayan veli için ad ya da başvuru no</label><input id="bsAra" class="bs-ara" autocomplete="off" spellcheck="false" placeholder="ör. Kaya ya da BS27-0976A"><div id="bsBul"></div></div>
      <div id="bsListe"></div>`;
    try { veri = await iste('burs_durum'); } catch (h) { return hataCiz(g, h); }
    if (!canli()) return;
    listeCiz();
    el('bsKam').onclick = kamera;
    el('bsAra').oninput = e => { aramaMetni = e.target.value; aramaCiz(); };
    ic().onclick = async e => {
      const t = e.target.closest('[data-bo],[data-bl],[data-al],[data-geri],[data-zorla],[data-kapat],[data-izac],[data-izs]'); if (!t) return;
      if (t.dataset.izac) { izAcik = !izAcik; return izCiz(); }
      if (t.dataset.izs) { izSekme = t.dataset.izs; return izCiz(); }
      if (t.dataset.bo) { bsOturum = t.dataset.bo; ic().querySelectorAll('[data-bo]').forEach(x => x.setAttribute('aria-pressed', x === t)); return listeCiz(); }
      if (t.dataset.bl) { bsSekme = t.dataset.bl; return listeCiz(); }
      if (t.dataset.kapat) { el('bsSonuc').hidden = true; return; }
      if (t.dataset.zorla) return gonder(t.dataset.zorla, true);
      if (t.dataset.al) return gonder(t.dataset.al);
      if (t.dataset.geri) {
        if (!await sor('Girişi geri al', 'Bu öğrencinin giriş kaydı silinsin mi?', 'Geri al')) return;
        try { const c = await iste('burs_geri', {kod: t.dataset.geri}); sonucGoster(c); await yenile(); } catch (h) { bildir(h.message, true); }
      }
    };
    const dongu = () => setTimeout(async () => { if (!canli()) return dur(); await yenile(); dongu(); }, 15000);
    dongu();
  }

  // ---------------- soru havuzu ----------------
  function hvGrafik(gr) {
    const renk = ['#1e2b4a', '#e0b400', '#3f9c78', '#b5533c'], E = gr.etiket, S = gr.seri, en = Math.max(...S.flatMap(s => s.v)), ad = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000].find(x => en / x <= 5) || en / 5, ust = Math.ceil(en / ad) * ad;
    const y = d => 190 - d / ust * 172, gen = 470 / E.length, bw = Math.min(38, gen * .78 / S.length); let t = '';
    for (let d = 0; d <= ust; d += ad) t += `<line x1="40" x2="512" y1="${y(d)}" y2="${y(d)}" stroke="#e2ded2"/><text x="34" y="${y(d) + 5}" text-anchor="end">${d}</text>`;
    E.forEach((e, i) => { const m = 40 + gen * (i + .5), x0 = m - bw * S.length / 2; S.forEach((s, j) => t += `<rect x="${x0 + j * bw + 2}" y="${y(s.v[i])}" width="${bw - 4}" height="${190 - y(s.v[i])}" rx="3" fill="${renk[j]}"/><text x="${x0 + (j + .5) * bw}" y="${y(s.v[i]) - 4}" text-anchor="middle">${s.v[i]}</text>`); t += `<text x="${m}" y="211" text-anchor="middle">${esc(e)}</text>`; });
    S.forEach((s, j) => t += `<rect x="${90 + j * 110}" y="226" width="14" height="14" rx="3" fill="${renk[j]}"/><text x="${110 + j * 110}" y="239">${esc(s.ad)}</text>`);
    return `<svg class="hv-g" viewBox="0 0 520 248" role="img" aria-label="${esc(E.map((e, i) => e + ': ' + S.map(s => s.ad + ' ' + s.v[i]).join(', ')).join('; '))}">${t}</svg>`;
  }
  async function havuzCiz() {
    hvDonus = false;
    const g = bekle();
    try {
      const c = await iste('havuz_liste');
      if (g !== gecerli) return;
      hvCok = c.havuzlar.length > 1;
      if (!hvCok && c.havuzlar.length) return havuzAc(c.havuzlar[0].id);
      if (!c.havuzlar.length) { ic().innerHTML = '<h2 class="bas">Soru Havuzu</h2><div class="bos">Havuz yok.</div>'; return; }
      // sınıf başlıkları altında, her ders tek kutuda (ana havuz + LGS Seviyesi yan yana)
      const sn = h => h.sinif || parseInt(h.ad, 10) || 0;
      const etiket = h => { if (/-lgs$/.test(h.id) || /LGS/.test(h.ad)) return 'LGS Seviyesi'; if (/^\d-proje-/.test(h.id)) return 'Proje ve Bursluluk'; const ek = h.id.split('-').slice(2).join(' '); return 'Ana havuz' + (ek ? ` (${ek})` : ''); };
      const siniflar = [...new Set(c.havuzlar.map(sn))].sort((a, b) => b - a);
      let f = hvFiltre.s, yb = hvFiltre.b;
      if (f !== 'hepsi' && !siniflar.includes(+f)) f = 'hepsi';
      const ciz = () => {
        const l = c.havuzlar.filter(h => (f === 'hepsi' || sn(h) === +f) && (!yb || h.bekliyor || h.duzelt));
        ic().innerHTML = `<h2 class="bas">Soru Havuzu</h2><div class="filtre"><div class="secim">${[['hepsi', 'Tümü'], ...siniflar.map(s => [String(s), s + '. sınıf'])].map(x => `<button type="button" data-hs="${x[0]}" aria-pressed="${x[0] === String(f)}">${x[1]}</button>`).join('')}</div><div class="secim sag"><button type="button" data-hb="1" aria-pressed="${yb}">Yalnız bekleyenler</button></div></div>
          ${siniflar.map(s => {
            const hs = l.filter(h => sn(h) === s); if (!hs.length) return '';
            const top = k => hs.reduce((a, h) => a + h[k], 0), dersler = [...new Set(hs.map(h => h.ders || h.ad))];
            return `<details class="hvsinif"${f !== 'hepsi' || yb || siniflar.length === 1 ? ' open' : ''}><summary>${s ? s + '. sınıf' : 'Diğer'}<span class="k">${dersler.length} ders · ${top('soru')} soru · ${top('onay')} havuzda${top('bekliyor') ? ` · <span class="rozet orta">${top('bekliyor')} bekliyor</span>` : ''}${top('duzelt') ? ` · <span class="rozet kotu">${top('duzelt')} düzeltilecek</span>` : ''}</span></summary><div class="hvgrid">${dersler.map(d => `<div class="hvd"><b>${esc(d)}</b>${hs.filter(h => (h.ders || h.ad) === d).sort((a, b) => etiket(a).localeCompare(etiket(b), 'tr')).map(h => `<button type="button" class="${etiket(h) === 'LGS Seviyesi' ? 'lgs' : ''}" data-hv="${esc(h.id)}"><span>${esc(etiket(h))}<br><small style="font-weight:700;color:#62626b">${h.soru} soru · ${h.onay} havuzda</small></span><span class="rozet ${h.duzelt ? 'kotu' : h.bekliyor ? 'orta' : 'iyi'}">${h.duzelt ? h.duzelt + ' düzelt' : h.bekliyor ? h.bekliyor + ' bekliyor' : 'Tamam'}</span></button>`).join('')}</div>`).join('')}</div></details>`;
          }).join('') || '<div class="bos">Bekleyen sorusu olan havuz yok.</div>'}`;
      };
      ciz();
      ic().onclick = e => {
        const b = e.target.closest('[data-hv]'), s = e.target.closest('[data-hs]'), k = e.target.closest('[data-hb]');
        if (b) havuzAc(b.dataset.hv);
        else if (s) { f = s.dataset.hs; hvFiltre.s = f; ciz(); }
        else if (k) { yb = !yb; hvFiltre.b = yb; ciz(); }
      };
    } catch (h) { hataCiz(g, h); }
  }
  let hvCok = false, hvDonus = false;          // hvDonus: havuz Proje ve Bursluluk sekmesinden açıldı, geri oraya döner
  const hvFiltre = {s: 'hepsi', b: false};
  const HD = {onay: ['iyi', 'Havuzda'], duzelt: ['kotu', 'Düzeltilecek']};
  async function havuzAc(id, sec = {konu: null, tur: 'kazanim'}, yer = null) {
    const g = yer === null ? bekle() : ++gecerli;
    let c;
    try { c = await iste('havuz_ac', {id}); } catch (h) { return hataCiz(g, h); }
    if (g !== gecerli) return;
    const konular = [...new Set(c.sorular.map(s => s.konu))], onayci = c.yetki === 'onay';
    if (!konular.includes(sec.konu)) sec.konu = konular[0];
    const say = f => c.sorular.filter(f).length, bekler = s => !s.d;
    const kart = s => `<div class="kart hv" id="hv-${s.no}"><div class="hv-ust"><b>${s.no}</b><span>${esc(s.kazanim)}</span><span class="rozet ${s.d ? HD[s.d][0] : 'orta'}">${s.d ? HD[s.d][1] : 'Bekliyor'}</span></div>
      <div class="hv-m">${s.metin}${s.resim && /^[A-Za-z0-9+/=]+$/.test(s.resim) ? `<img class="hv-g" src="data:image/jpeg;base64,${s.resim}" alt="${esc(s.galt || '')}">` : ''}${s.gorsel ? `<img class="hv-g" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(s.gorsel).replace(/'/g, '%27')}" alt="${esc(s.galt)}">` : ''}${s.grafik ? hvGrafik(s.grafik) : ''}</div><p class="hv-k">${s.kok}</p><div class="hv-s">${s.sec.map((x, i) => `<div class="${'ABCDE'[i] === s.dogru ? 'd' : ''}"><i>${'ABCDE'[i]}</i><span>${x}</span></div>`).join('')}</div><p class="hv-c"><b>Cevap ${s.dogru}.</b> ${s.cozum}</p>
      ${s.d === 'duzelt' ? `<p class="hv-not"><b>Düzeltme notu:</b> ${esc(s.not)}</p>` : ''}
      ${onayci ? `<div class="dugmeler">${s.d === 'onay' ? '' : `<button class="btn sari kucuk" data-o="${s.no}">Havuza ekle</button>`}${s.d === 'duzelt' ? '' : `<button class="btn sade kucuk" data-n="${s.no}">Düzeltme iste</button>`}${s.d ? `<button class="btn sade kucuk" data-g="${s.no}">Geri al</button>` : ''}</div><div class="hv-y" id="hvy-${s.no}" hidden><textarea maxlength="500" rows="3" aria-label="Düzeltme notu" placeholder="Ne düzeltilsin?"></textarea><button class="btn kucuk" data-y="${s.no}">Gönder</button></div>` : ''}</div>`;
    const ciz = () => {
      const l = c.sorular.filter(s => s.konu === sec.konu && s.tur === sec.tur), b = l.filter(bekler);
      ic().innerHTML = `${hvCok ? '<button class="geri" id="hvgeri">‹ Havuzlar</button>' : ''}<h2 class="bas">Soru Havuzu · ${esc(c.ad)}</h2><p style="font-weight:800;margin:-6px 0 4px">${say(s => s.d === 'onay')} havuzda · ${say(bekler)} bekliyor${say(s => s.d === 'duzelt') ? ` · ${say(s => s.d === 'duzelt')} düzeltilecek` : ''}</p>
        <p style="font-weight:700;color:#55555d;margin-bottom:14px">${onayci ? 'Uygun soruyu havuza ekleyin. ' : 'Soruları dersin öğretmeni onaylar. '}Havuza eklenen sorular aynı sınıftaki öğrencilerin portalında hemen görünür.</p>
        <div class="secim" style="margin-bottom:8px">${konular.map((k, i) => `<button data-kn="${i}" aria-pressed="${k === sec.konu}">${esc(k)}</button>`).join('')}</div><div class="secim" style="margin-bottom:16px">${[['kazanim', 'Kazanım'], ['baglam', 'Bağlam temelli']].map(t => `<button data-tr="${t[0]}" aria-pressed="${t[0] === sec.tur}">${t[1]}</button>`).join('')}</div>
        ${l.map(kart).join('') || '<div class="bos">Bu bölümde soru yok.</div>'}${onayci && b.length > 1 ? `<button class="btn sari tam" id="hvtum">Bekleyen ${b.length} sorunun hepsini havuza ekle</button>` : ''}`;
    };
    let mesgul = false;
    const yaz = async (l, d, not) => {
      if (mesgul) return;
      mesgul = true;
      try { await iste('havuz_onay', {id, d, not, sorular: Object.fromEntries(l.map(s => [s.no, s.ozet]))}); bildir(d === 'onay' ? (l.length > 1 ? `${l.length} soru havuza eklendi` : 'Havuza eklendi') : d ? 'Düzeltme notu gönderildi' : 'Geri alındı'); } catch (h) { bildir(h.message, true); mesgul = false; return; }
      if (g === gecerli) await havuzAc(id, sec, window.scrollY);
    };
    ic().onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'hvgeri') { if (hvDonus) { hvDonus = false; return ac('proje'); } return havuzCiz(); }
      const d = b.dataset, s = c.sorular.find(x => x.no === (d.o || d.n || d.g || d.y));
      if (d.kn) { sec.konu = konular[+d.kn]; ciz(); }
      else if (d.tr) { sec.tur = d.tr; ciz(); }
      else if (d.o) yaz([s], 'onay');
      else if (d.g) yaz([s], null);
      else if (d.n) { const y = el('hvy-' + s.no); y.hidden = !y.hidden; if (!y.hidden) y.querySelector('textarea').focus(); }
      else if (d.y) { const t = el('hvy-' + s.no).querySelector('textarea').value.trim(); if (!t) return bildir('Neyin düzeltileceğini yazın.', true); yaz([s], 'duzelt', t); }
      else if (b.id === 'hvtum') { const l = c.sorular.filter(x => x.konu === sec.konu && x.tur === sec.tur && bekler(x)); if (await sor(`${l.length} soru havuza eklensin mi?`, `${sec.konu}, ${sec.tur === 'kazanim' ? 'kazanım' : 'bağlam temelli'} soruları. Sonra geri alabilirsiniz.`, 'Ekle')) yaz(l, 'onay'); }
    };
    ciz();
    if (yer !== null) window.scrollTo(0, yer);
  }

  // ---------------- devamsızlık ----------------
  let devGun = 0;
  async function devamCiz() {
    const g = bekle();
    try {
      const c = await iste('devam_ozet');
      if (g !== gecerli) return;
      const et = ['Bugün', 'Dün', 'Önceki gün'];
      const ciz = () => {
        const x = c.gunler[devGun];
        ic().innerHTML = `<h2 class="bas">Devamsızlık</h2><div class="gunsec">${c.gunler.map((y, i) => { const b = y.siniflar.filter(s => !s.bitti).length; return `<button data-i="${i}" aria-pressed="${i === devGun}">${et[i]}${b ? ` · ${b} bekliyor` : ''}</button>`; }).join('')}</div><p style="font-weight:800;margin-bottom:10px">${esc(x.ad)}</p>
          ${x.siniflar.map(s => `<button class="sinif${s.bitti ? '' : ' alinmadi'}" data-grup="${esc(s.grup)}"><span><b>${esc(s.ad)}</b><span class="k">${s.sayi} öğrenci${s.gelmedi ? ` · ${s.gelmedi} gelmedi` : ''}${s.gec ? ` · ${s.gec} geç` : ''}${s.mesajsiz ? ` · ${s.mesajsiz} mesaj bekliyor` : ''}</span></span><span class="rozet ${s.bitti ? (s.mesajsiz ? 'orta' : 'iyi') : 'kotu'}">${s.bitti ? `Alındı · ${esc(s.bitti)}` : 'Yoklama alınmadı'}</span></button>`).join('') || '<div class="bos">Bu gün dersi olan sınıf yok.</div>'}`;
      };
      ic().onclick = e => { const i = e.target.closest('[data-i]'), s = e.target.closest('[data-grup]'); if (i) { devGun = +i.dataset.i; ciz(); } if (s) yoklamaCiz(c.gunler[devGun].t, s.dataset.grup); };
      ciz();
    } catch (h) { hataCiz(g, h); }
  }
  const D3 = [['gelmedi', 'Gelmedi'], ['gec', 'Geç geldi'], ['izinli', 'İzinli']];
  async function yoklamaCiz(gun, grup, yukari = true) {
    const g = ++gecerli;
    if (yukari) { bekle(); window.scrollTo(0, 0); }
    let c;
    try { c = await iste('devam_ac', {gun, grup}); } catch (h) { return hataCiz(g, h); }
    if (g !== gecerli) return;
    const L = c.ogrenciler;
    const satir = x => `<div class="ogr" id="o-${x.oid}"><div class="ad"><span>${esc(x.ad)}</span>${x.mesaj ? '<span class="rozet iyi">Mesaj gönderildi</span>' : ''}</div><div class="uc">${D3.map(d => `<button class="s-${d[0]}" data-o="${x.oid}" data-d="${d[0]}" aria-pressed="${x.d === d[0]}">${d[1]}</button>`).join('')}</div>
      ${x.d && x.d !== 'izinli' ? `<div class="velis">${x.veli.map((v, i) => `<div class="veli"><span>${esc(v.ad || 'Veli')}${i ? ' (2. veli)' : ''}</span><a class="btn wa kucuk" href="${esc(v.wa)}" target="_blank" rel="noopener" data-wa="${x.oid}">WhatsApp</a></div>`).join('') || '<p class="kim">Kayıtlı veli telefonu yok.</p>'}
        <button class="btn sade kucuk" data-m="${x.oid}">${x.mesaj ? 'Gönderildi işaretini kaldır' : 'Mesajı gönderdim'}</button></div>` : ''}${x.kim ? `<p class="kim">${esc(x.kim)}${x.mesaj ? ` · Mesaj: ${esc(x.mesaj)}` : ''}</p>` : ''}</div>`;
    const yok = L.filter(x => x.d).length;
    ic().innerHTML = `<button class="geri" id="geri">‹ Sınıflar</button><h2 class="bas">${esc(c.grupAd)}</h2><p style="font-weight:800;margin:-6px 0 4px">${esc(c.gunAd)}</p><p style="font-weight:700;color:#55555d;margin-bottom:14px">Yalnız gelmeyen, geç kalan ya da izinli öğrenciye dokunun.</p>${L.map(satir).join('')}
      <div class="alt-cubuk"><div><span>${c.bitti ? `Yoklama alındı · ${esc(c.bitti)}` : yok ? `${yok} öğrenci işaretli` : 'Herkes geldi'}</span><button class="btn ${c.bitti ? 'sade' : 'sari'} kucuk" id="bitir">${c.bitti ? 'Yeniden aç' : 'Yoklamayı bitir'}</button></div></div>`;
    const yap = async (islem, ek, m) => { try { await iste(islem, {gun, grup, ...ek}); if (m) bildir(m); } catch (h) { bildir(h.message, true); } if (g === gecerli) await yoklamaCiz(gun, grup, false); };
    let mesgul = false;
    ic().onclick = async e => {
      const d = e.target.closest('[data-d]'), m = e.target.closest('[data-m]'), w = e.target.closest('[data-wa]');
      if (e.target.closest('#geri')) { gecerli++; return devamCiz(); }
      if (w) { const x = L.find(y => y.oid === w.dataset.wa); setTimeout(() => { const b = ic().querySelector(`[data-m="${x.oid}"]`); if (b && !x.mesaj) { b.classList.remove('sade'); b.classList.add('sari'); } }, 400); return; }
      if (mesgul) return;
      if (d) {
        const x = L.find(y => y.oid === d.dataset.o), yeni = x.d === d.dataset.d ? null : d.dataset.d;
        if (x.mesaj && !await sor('Bu öğrenci için mesaj gönderilmiş', 'Durumu değiştirirseniz velide eski bilgi kalır. Yine de değiştirilsin mi?', 'Değiştir')) return;
        mesgul = true; await yap('devam_yaz', {oid: x.oid, d: yeni}, yeni ? 'Kaydedildi' : 'Kaldırıldı');
      } else if (m) { const x = L.find(y => y.oid === m.dataset.m); mesgul = true; await yap('devam_mesaj', {oid: x.oid, geri: !!x.mesaj}); }
      else if (e.target.closest('#bitir')) { mesgul = true; await yap('devam_bitir', {geri: !!c.bitti}, c.bitti ? 'Yeniden açıldı' : 'Yoklama tamamlandı'); }
    };
  }

  basla().catch(() => girisCiz());
})();
