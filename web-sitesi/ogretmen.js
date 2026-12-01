/* Obir öğretmen portalı */
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const kok = el('kok'), pencere = el('pencere');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const AY = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
  const GUN = ['', 'Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi','Pazar'];
  const gn = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m-1, d, 12); };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const no = d => d.getDay() || 7;
  const tarih = s => { const d = gn(s); return `${d.getDate()} ${AY[d.getMonth()]} ${GUN[no(d)]}`; };
  const foto = (k, c = '') => k.foto ? `<img class="foto ${c}" src="${esc(k.foto)}" alt="">` : `<span class="foto ${c}" aria-hidden="true">${esc(k.ad.split(' ').map(x => x[0]).slice(0, 2).join(''))}</span>`;
  let ben = null, aktif = '', gecerli = 0, bildZ = null;

  async function iste(islem, ek = {}) {
    let c = null;
    try {
      const r = await fetch('ogretmen-api.php', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Obir': '1'}, body: JSON.stringify({islem, ...ek}), cache: 'no-store', credentials: 'same-origin'});
      c = await r.json();
    } catch (_) { throw new Error('Bağlantı kurulamadı. İnterneti kontrol edip tekrar deneyin.'); }
    if (!c.ok) {
      if (c.giris && ben) { ben = null; girisCiz(); bildir('Oturum kapandı, yeniden giriş yapın.', true); }
      const h = new Error(c.mesaj || 'Bir sorun oluştu.'); h.giris = c.giris; throw h;
    }
    return c;
  }
  function bildir(m, kotu) { const b = el('bildirim'); b.textContent = m; b.className = 'acik' + (kotu ? ' kotu' : ''); clearTimeout(bildZ); bildZ = setTimeout(() => b.className = '', kotu ? 4500 : 2200); }
  function sor(baslik, metin, evet) {
    return new Promise(coz => {
      pencere.innerHTML = `<h2>${esc(baslik)}</h2><p>${esc(metin)}</p><div class="dugmeler"><button class="btn sari" data-e="1">${esc(evet)}</button><button class="btn sade" data-e="0">Vazgeç</button></div>`;
      let r = false;
      pencere.onclick = e => { const b = e.target.closest('[data-e]'); if (b) { r = b.dataset.e === '1'; pencere.close(); } };
      pencere.addEventListener('close', () => coz(r), {once: true});
      pencere.showModal();
    });
  }

  // ---------------- giriş ----------------
  async function girisCiz() {
    const g = ++gecerli;
    kok.innerHTML = '<div class="giris"><div><img class="logo" src="assets/logo-obir.png" alt="Obir Kurs Merkezi"><h1>Öğretmen Portalı</h1><p class="alt">Adınızı seçin</p><div class="kisiler" id="kisiler"></div></div></div>';
    try {
      const c = await iste('kadro');
      if (g !== gecerli) return;
      el('kisiler').innerHTML = c.kadro.map(k => `<button class="kisi" data-pid="${esc(k.pid)}">${foto(k)}<b>${esc(k.ad)}</b><span>${esc(k.gorev)}</span></button>`).join('') || '<p>Portal henüz kurulmadı.</p>';
      el('kisiler').onclick = e => { const b = e.target.closest('[data-pid]'); if (b) sifreCiz(c.kadro.find(x => x.pid === b.dataset.pid)); };
    } catch (h) { if (g === gecerli) el('kisiler').innerHTML = `<p>${esc(h.message)}</p>`; }
  }
  function sifreCiz(k, kur = !k.kurulu) {
    gecerli++;
    kok.innerHTML = `<div class="giris"><div><form class="sifre-kutu" id="gf" novalidate>${foto(k)}<h2>${esc(k.ad)}</h2>
      ${kur ? `<label for="kod">Davet kodu</label><input id="kod" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false">
        <label for="sf">Yeni şifreniz (en az 8 karakter)</label><input id="sf" type="password" autocomplete="new-password"><label for="sf2">Şifre (tekrar)</label><input id="sf2" type="password" autocomplete="new-password">`
      : '<label for="sf">Şifre</label><input id="sf" type="password" autocomplete="current-password">'}
      <p class="hata" id="gh" role="alert"></p><button class="btn sari tam" id="gb">${kur ? 'Şifremi belirle' : 'Giriş yap'}</button>
      <button class="geri-link" type="button" id="gg">Başka kişi seç</button>${k.kurulu ? `<br><button class="geri-link" type="button" id="gk">${kur ? 'Şifreyle gir' : 'Davet kodum var'}</button>` : ''}</form></div></div>`;
    (el('kod') || el('sf')).focus();
    el('gg').onclick = girisCiz;
    if (el('gk')) el('gk').onclick = () => sifreCiz(k, !kur);
    el('gf').onsubmit = async e => {
      e.preventDefault();
      const s = el('sf').value;
      if (!s) return el('gh').textContent = 'Şifreyi yazın.';
      if (kur && s.length < 8) return el('gh').textContent = 'Şifre en az 8 karakter olmalı.';
      if (kur && s !== el('sf2').value) return el('gh').textContent = 'Şifreler aynı değil.';
      el('gb').disabled = true; el('gh').textContent = '';
      try { await iste(kur ? 'kur' : 'giris', {pid: k.pid, sifre: s, kod: kur ? el('kod').value : undefined}); await basla(); }
      catch (h) { if (el('gh')) { el('gh').textContent = h.message; el('gb').disabled = false; } }
    };
  }
  async function basla() {
    ben = await iste('ben');
    const r = ben.kisi.roller, s = [];
    s.push(['bugun', 'Bugün']);
    if (r.includes('devamsizlik')) s.push(['devam', 'Devamsızlık']);
    if (ben.siniflar.length) s.push(['kitap', 'Kitap Ödevi']);
    if (ben.siniflar.length) s.push(['test', 'Online Test']);
    if (r.includes('yonetim')) s.push(['eksik', 'Eksik Ödevler']);
    s.push(['program', 'Programım']);
    if (r.includes('yonetim')) s.push(['tum', 'Tüm Program']);
    kok.innerHTML = `<header class="ust"><div><img class="logo" src="assets/logo-obir.png" alt="Obir"><div class="bosluk"></div>${foto(ben.kisi)}<div class="ad">${esc(ben.kisi.ad)}<small>${esc(ben.kisi.gorev)}</small></div><button class="cikis" id="cikis">Çıkış</button></div></header>
      <nav class="sekmeler" aria-label="Bölümler"><div>${s.map(x => `<button class="sekme" data-s="${x[0]}">${x[1]}</button>`).join('')}</div></nav><main id="ic"></main>`;
    kok.querySelector('.sekmeler').onclick = e => { const b = e.target.closest('[data-s]'); if (b) ac(b.dataset.s); };
    el('cikis').onclick = async () => { try { await iste('cikis'); } catch (_) {} ben = null; girisCiz(); };
    ac('bugun');
  }
  function ac(s) {
    aktif = s; gecerli++;
    document.querySelectorAll('.sekme').forEach(x => { x.classList.toggle('aktif', x.dataset.s === s); x.setAttribute('aria-current', x.dataset.s === s ? 'page' : 'false'); });
    window.scrollTo(0, 0);
    const ak = document.querySelector('.sekme.aktif'); if (ak) ak.parentElement.scrollLeft = ak.offsetLeft - 40;
    ({bugun: bugunCiz, devam: devamCiz, kitap: kitapCiz, test: testCiz, eksik: eksikCiz, program: () => programCiz(ben.dersler, 'Ders programım', false), tum: () => programCiz(ben.tumDersler, 'Tüm ders programı', true)})[s]();
  }
  const ic = () => el('ic');
  const bekle = () => { ic().innerHTML = '<p class="yukleniyor">Yükleniyor…</p>'; return gecerli; };
  const hataCiz = (g, h) => { if (g === gecerli && ben) ic().innerHTML = `<div class="bos">${esc(h.message)}<div class="dugmeler" style="justify-content:center"><button class="btn sade" id="tekrar">Tekrar dene</button></div></div>`, el('tekrar').onclick = () => ac(aktif); };
  const sinifAd = g => (ben.siniflar.find(x => x.grup === g) || {}).ad || g;

  // ---------------- bugün ----------------
  const dersSatir = d => `<div class="ders"><time>${d.saat.replace(':', '.')}</time><div><b>${d.ozel ? esc(d.ad) : esc(sinifAd(d.grup))}</b><span>${d.ozel ? 'Özel ders' : esc(d.ders)}${d.hoca ? ` · ${esc(d.hoca)}` : ''}</span></div>${d.ozel ? '<span class="rozet orta" style="margin-left:auto">Özel</span>' : ''}</div>`;
  async function bugunCiz() {
    const g = bekle(), n = no(gn(ben.bugun));
    const d = ben.dersler.filter(x => x.g === n).sort((a, b) => a.saat < b.saat ? -1 : 1);
    try {
      const k = ben.siniflar.length ? await iste('kitap_liste') : {odevler: []};
      const dv = ben.kisi.roller.includes('devamsizlik') ? await iste('devam_ozet') : null;
      const ek = ben.kisi.roller.includes('yonetim') ? await iste('eksik') : null;
      const ts = ben.siniflar.length ? (await iste('test_liste')).testler.filter(x => x.supheli && (x.benim || ben.kisi.roller.includes('yonetim'))) : [];
      if (g !== gecerli) return;
      const bek = k.odevler.filter(o => o.kontrol <= k.bugun && o.isaretli < o.ogrenci && (o.benim || !ben.kisi.roller.includes('yonetim')));
      const eksik = dv ? dv.gunler.flatMap(x => x.siniflar.filter(s => !s.bitti).map(s => ({...s, t: x.t, gun: x.ad}))) : [];
      const mesaj = dv ? dv.gunler.reduce((a, x) => a + x.siniflar.reduce((b, s) => b + s.mesajsiz, 0), 0) : 0;
      ic().innerHTML = `<h2 class="bas">Merhaba, ${esc(ben.kisi.ad.split(' ')[0])}</h2>
        ${eksik.length || mesaj ? `<div class="kart"><h4>Devamsızlık</h4><p>${eksik.length ? `${eksik.length} sınıfın yoklaması bekliyor` : 'Yoklamalar tamam'}${mesaj ? ` · ${mesaj} veli mesajı gönderilmedi` : ''}</p><div class="dugmeler"><button class="btn sari" data-git="devam">Devamsızlığa git</button></div></div>` : ''}
        ${ek && ek.toplam ? `<div class="kart"${ek.gecti ? ' style="border-color:#d2493c"' : ''}><h4>${ek.gecti ? 'Pazartesi 12.00 geçti: eksik ödev var' : 'Bu haftanın ödev yüklemeleri'}</h4><p>${ek.ogretmenler.filter(x => x.eksik).length} öğretmende toplam ${ek.toplam} eksik</p><div class="dugmeler"><button class="btn ${ek.gecti ? 'sari' : 'sade'}" data-git="eksik">Eksikleri gör</button></div></div>` : ''}
        ${ts.map(x => `<div class="kart" style="border-color:#d2493c"><h4>Cevap anahtarı şüpheli: ${esc(x.baslik)}</h4><p>${esc(x.grupAd)} · ${x.supheli} soru</p><div class="dugmeler"><button class="btn sari" data-rapor="${esc(x.id)}">İncele</button></div></div>`).join('')}
        ${bek.map(o => `<div class="kart"><div class="satir"><div><h4>${esc(o.grupAd)} · ${esc(o.kitap)}</h4><p>${esc(o.bolum)} · Kontrol: ${tarih(o.kontrol)}</p></div><span class="rozet ${o.isaretli ? 'orta' : 'kotu'}">${o.isaretli}/${o.ogrenci}</span></div><div class="dugmeler"><button class="btn sari" data-kontrol="${esc(o.id)}">Kontrole başla</button></div></div>`).join('')}
        <h3 class="ara">Bugünkü derslerim · ${tarih(ben.bugun)}</h3>${d.map(dersSatir).join('') || '<div class="bos">Bugün dersiniz yok.</div>'}`;
      ic().onclick = e => { const a = e.target.closest('[data-git]'), b = e.target.closest('[data-kontrol]'); const rp = e.target.closest('[data-rapor]'); if (rp) return raporCiz(rp.dataset.rapor); if (a) ac(a.dataset.git); if (b) { aktif = 'kitap'; kontrolCiz(b.dataset.kontrol); } };
    } catch (h) { hataCiz(g, h); }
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

  // ---------------- kitap ödevi ----------------
  async function kitapCiz() {
    const g = bekle();
    try {
      const c = await iste('kitap_liste');
      if (g !== gecerli) return;
      const kart = o => { const tamam = o.isaretli >= o.ogrenci;
        return `<div class="kart"><div class="satir"><div><p>${esc(o.grupAd)} · ${esc(o.ders)}</p><h4>${esc(o.kitap)}</h4><p><b>${esc(o.bolum)}</b></p></div><span class="rozet ${tamam ? 'iyi' : o.kontrol < c.bugun ? 'kotu' : 'orta'}">${tamam ? 'Kontrol tamam' : o.isaretli ? `${o.isaretli}/${o.ogrenci} işaretli` : o.kontrol < c.bugun ? 'Kontrol bekliyor' : 'Verildi'}</span></div>
          <p>Kontrol: ${tarih(o.kontrol)}${o.kim ? ` · Veren: ${esc(o.kim)}` : ''}</p>${o.isaretli ? `<p>${[['yapti', 'yaptı'], ['yarim', 'yarım'], ['yapmadi', 'yapmadı'], ['gelmedi', 'gelmedi']].filter(x => o.say[x[0]]).map(x => `${o.say[x[0]]} ${x[1]}`).join(' · ')}</p>` : ''}
          <div class="dugmeler"><button class="btn ${tamam ? 'sade' : 'sari'}" data-kontrol="${esc(o.id)}">${tamam ? 'Kontrolü gör' : 'Kontrol et'}</button><button class="btn sade" data-kopya="${esc(o.id)}">Yenisini ver</button>${!o.isaretli && (o.benim || ben.kisi.roller.includes('yonetim')) ? `<button class="btn sade" data-sil="${esc(o.id)}">Sil</button>` : ''}</div></div>`; };
      ic().innerHTML = `<div class="satir" style="align-items:center;margin-bottom:12px"><h2 class="bas" style="margin:0">Kitap ödevleri</h2><button class="btn sari" id="yeni">Yeni ödev</button></div>${c.odevler.map(kart).join('') || '<div class="bos">Henüz kitap ödevi yok.</div>'}`;
      ic().onclick = async e => {
        const k = e.target.closest('[data-kontrol]'), y = e.target.closest('[data-kopya]'), s = e.target.closest('[data-sil]');
        if (e.target.closest('#yeni')) odevFormu(c, null);
        else if (k) kontrolCiz(k.dataset.kontrol);
        else if (y) odevFormu(c, c.odevler.find(x => x.id === y.dataset.kopya));
        else if (s && await sor('Ödev silinsin mi?', 'Öğrenciler bu ödevi artık görmez.', 'Sil')) { try { await iste('kitap_sil', {id: s.dataset.sil}); bildir('Silindi'); kitapCiz(); } catch (h) { bildir(h.message, true); } }
      };
    } catch (h) { hataCiz(g, h); }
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
    const satir = x => `<div class="ogr${x.d ? '' : ' isaretsiz'}" id="o-${x.oid}"><div class="ad"><span>${esc(x.ad)}</span>${x.yok ? '<small>O gün gelmedi</small>' : ''}</div><div class="dort">${D4.map(d => `<button class="s-${d[0]}" data-o="${x.oid}" data-d="${d[0]}" aria-pressed="${x.d === d[0]}">${d[1]}</button>`).join('')}</div></div>`;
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
  async function sayfalariHazirla(dosyalar, ilerleme) {
    const l = [];
    for (const d of dosyalar) {
      if (d.size > 40e6) throw new Error(`${d.name} çok büyük (en çok 40 MB).`);
      if (d.type === 'application/pdf' || /\.pdf$/i.test(d.name)) {
        const p = await pdfAc(d);
        if (l.length + p.numPages > 20) throw new Error('En çok 20 sayfa yüklenebilir.');
        for (let i = 1; i <= p.numPages; i++) {
          ilerleme(`${d.name}: ${i}/${p.numPages}. sayfa hazırlanıyor`);
          const s = await p.getPage(i), v0 = s.getViewport({scale: 1}), v = s.getViewport({scale: Math.min(1700 / v0.width, 2600 / v0.height, 4)}), c = document.createElement('canvas');
          c.width = Math.round(v.width); c.height = Math.round(v.height);
          const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
          await s.render({canvasContext: x, viewport: v, intent: 'print'}).promise;
          l.push(await jpeg(c)); c.width = 0;
        }
        p.destroy();
      } else if (/^image\//.test(d.type)) {
        if (l.length >= 20) throw new Error('En çok 20 sayfa yüklenebilir.');
        ilerleme(`${d.name} hazırlanıyor`);
        let im; try { im = await createImageBitmap(d, {imageOrientation: 'from-image'}); } catch (_) { throw new Error(`${d.name} açılamadı. JPG, PNG ya da PDF yükleyin.`); }
        const o = Math.min(1, 1800 / Math.min(im.width, im.height), 2800 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.width * o)); c.height = Math.max(1, Math.round(im.height * o));
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); im.close();
        if (c.width < 300) throw new Error(`${d.name} çok küçük; yazılar okunmaz.`);
        l.push(await jpeg(c)); c.width = 0;
      } else throw new Error(`${d.name}: yalnız PDF, JPG ya da PNG yüklenebilir.`);
    }
    return l;
  }
  // "1-B 2) C  3. D" ya da tablo (1 2 3 ... / B C D ...) ya da yalnız "BCD..." metninden anahtar çıkarır: {n: harf}; çelişki varsa harf '?'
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
  async function testCiz() {
    const g = bekle();
    try {
      const c = await iste('test_liste');
      if (g !== gecerli) return;
      const bt = s => `${tarih(s.slice(0, 10))} ${s.slice(11).replace(':', '.')}`;
      ic().innerHTML = `<div class="satir" style="align-items:center;margin-bottom:12px"><h2 class="bas" style="margin:0">Online testler</h2><button class="btn sari" id="yeni">Yeni test</button></div>${c.testler.map(o => `<div class="kart"${o.supheli ? ' style="border-color:#d2493c"' : ''}><div class="satir"><div><p>${esc(o.grupAd)} · ${esc(o.ders)}</p><h4>${esc(o.baslik)}</h4></div><span class="rozet ${o.bitti ? '' : 'orta'}">${o.bitti ? 'Bitti' : 'Açık'}</span></div>
        <p>${o.soru} soru · Son gün ${bt(o.bitis)}${o.kim ? ` · ${esc(o.kim)}` : ''}</p><p><b>${o.bitiren}/${o.ogrenci} öğrenci çözdü${o.ortalama === null ? '' : ` · Ortalama %${o.ortalama}`}</b></p>${o.supheli ? `<p style="color:#a8352a">${o.supheli} sorunun cevap anahtarı şüpheli</p>` : ''}
        <div class="dugmeler"><button class="btn ${o.supheli ? 'sari' : 'sade'}" data-rapor="${esc(o.id)}">Sonuçlar</button>${!o.bitiren && (o.benim || ben.kisi.roller.includes('yonetim')) ? `<button class="btn sade" data-sil="${esc(o.id)}">Sil</button>` : ''}</div></div>`).join('') || '<div class="bos">Henüz test yok.</div>'}`;
      ic().onclick = async e => {
        const r = e.target.closest('[data-rapor]'), s = e.target.closest('[data-sil]');
        if (e.target.closest('#yeni')) testFormu();
        else if (r) raporCiz(r.dataset.rapor);
        else if (s && await sor('Test silinsin mi?', 'Öğrenciler bu testi artık görmez.', 'Sil')) { try { await iste('test_sil', {id: s.dataset.sil}); bildir('Silindi'); testCiz(); } catch (h) { bildir(h.message, true); } }
      };
    } catch (h) { hataCiz(g, h); }
  }
  function testFormu() {
    const g = ++gecerli;
    const f = {grup: ben.siniflar.length === 1 ? [ben.siniflar[0].grup] : [], ders: '', n: 12, sik: 4, a1: {}, a2: {}, sayfa: [], kz: {}};
    const pz = (() => { const d = gn(ben.bugun); d.setDate(d.getDate() + (7 - no(d)) || 7); if (no(gn(ben.bugun)) === 7) { const x = gn(ben.bugun); x.setDate(x.getDate() + 7); return iso(x); } return iso(d); })();
    ic().innerHTML = `<button class="geri" id="geri">‹ Geri</button><h2 class="bas">Yeni online test</h2>
      <div class="kart"><h3 class="ara" style="margin-top:0">1. Test</h3><div class="alan"><span class="et">Sınıf</span><div class="secim" id="fs"></div></div><div class="alan"><span class="et">Ders</span><div class="secim" id="fd"></div></div>
      <div class="alan"><label for="fb">Konu</label><input type="text" id="fb" maxlength="120" autocomplete="off" placeholder="Fiilde Çatı"></div>
      <div class="alan"><label for="ft">Son gün (20.00'de kapanır)</label><input type="date" id="ft" min="${ben.bugun}" value="${pz}"><p id="fty" style="font-weight:800;color:#55555d;margin-top:6px"></p></div></div>
      <div class="kart"><h3 class="ara" style="margin-top:0">2. Test sayfaları</h3><p style="margin-bottom:10px">PDF ya da fotoğraf. Cevapların yazılı olduğu sayfayı eklemeyin.</p><label class="btn sade tam" for="fdosya">Dosya seç</label><input type="file" id="fdosya" accept="application/pdf,image/*" multiple class="gizli"><p class="uyari" id="fdu" role="alert"></p><div class="onizle" id="fon"></div></div>
      <div class="kart"><h3 class="ara" style="margin-top:0">3. Cevap anahtarı</h3><div class="alan"><span class="et">Soru sayısı</span><div class="sayac"><button type="button" id="neksi" aria-label="Azalt">−</button><input type="text" inputmode="numeric" id="fn" value="12" aria-label="Soru sayısı"><button type="button" id="narti" aria-label="Artır">+</button></div></div>
      <div class="alan"><span class="et">Seçenek</span><div class="secim" id="fq"><button type="button" data-v="4" aria-pressed="true">A–D</button><button type="button" data-v="5" aria-pressed="false">A–E</button><button type="button" data-v="3" aria-pressed="false">A–C</button></div></div>
      <div class="alan"><span class="et">Cevapları işaretleyin</span><div id="fa1" class="optik"></div></div></div>
      <div class="kart"><h3 class="ara" style="margin-top:0">4. Anahtarı doğrulayın</h3><p style="margin-bottom:10px">Anahtarın PDF'ini yükleyin, metnini yapıştırın ya da ikinci kez işaretleyin. İkisi aynı değilse test yayınlanmaz.</p>
      <div class="secim" id="fy"><button type="button" data-v="pdf" aria-pressed="true">Anahtar PDF'i</button><button type="button" data-v="metin" aria-pressed="false">Metni yapıştır</button><button type="button" data-v="elle" aria-pressed="false">İkinci kez işaretle</button></div><div id="fyi" style="margin-top:12px"></div><p id="fys" class="kontrol-sonuc" role="status"></p></div>
      <details class="kart"><summary style="font-weight:900;font-size:16px;cursor:pointer">Kazanımlar (isteğe bağlı)</summary><p style="margin:8px 0">Yazılmayan soruda konu adı kullanılır.</p><div id="fkz"></div></details>
      <div class="kart"><p class="uyari" id="fu" role="alert"></p><button class="btn sari tam" id="fg">Testi yayınla</button></div>`;
    const harf = () => 'ABCDE'.slice(0, f.sik), u = m => { el('fu').textContent = m; };
    let yol = 'pdf', mesgul = false, pdfSonuc = '';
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
        : e1.length === f.n ? '' : `${e1.length ? `İşaretlenmeyen: ${e1.slice(0, 12).join(', ')}. ` : ''}${e2.length && e2.length < f.n ? `Doğrulamada okunamayan: ${e2.slice(0, 12).join(', ')}.` : ''}`;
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
    const sayi = n => { f.n = Math.max(1, Math.min(60, n || 1)); el('fn').value = f.n; for (const a of [f.a1, f.a2]) for (const k in a) if (+k > f.n) delete a[k]; if (yol === 'metin' && el('fam')) f.a2 = anahtarOku(el('fam').value, f.n); anahtarCiz(); kzCiz(); };
    const onCiz = () => { el('fon').querySelectorAll('img').forEach(i => URL.revokeObjectURL(i.src)); el('fon').innerHTML = f.sayfa.map((b, i) => `<figure><img src="${URL.createObjectURL(b)}" alt="${i + 1}. sayfa"><figcaption>${i + 1}. sayfa <button type="button" data-cikar="${i}">Çıkar</button></figcaption></figure>`).join(''); };
    ciz(); yolCiz(); kzCiz();
    el('ft').oninput = ciz;
    el('geri').onclick = async () => { if ((f.sayfa.length || Object.keys(f.a1).length) && !await sor('Çıkılsın mı?', 'Hazırladığınız test kaydedilmeyecek.', 'Çık')) return; testCiz(); };
    el('neksi').onclick = () => sayi(f.n - 1); el('narti').onclick = () => sayi(f.n + 1); el('fn').onchange = () => sayi(parseInt(el('fn').value, 10));
    el('fdosya').onchange = async e => {
      const d = [...e.target.files]; e.target.value = '';
      if (!d.length || mesgul) return;
      mesgul = true; el('fdu').textContent = 'Hazırlanıyor…'; el('fdu').className = 'uyari bilgi';
      try { const l = await sayfalariHazirla(d, m => { if (g === gecerli) el('fdu').textContent = m; }); if (g !== gecerli) return; if (f.sayfa.length + l.length > 20) throw new Error('En çok 20 sayfa yüklenebilir.'); f.sayfa.push(...l); el('fdu').textContent = `${f.sayfa.length} sayfa hazır.`; onCiz(); }
      catch (h) { if (g === gecerli) { el('fdu').className = 'uyari'; el('fdu').textContent = h.message; } }
      mesgul = false;
    };
    ic().oninput = e => { const k = e.target.dataset.kz; if (k) f.kz[k] = e.target.value; };
    ic().onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      const v = b.dataset.v, kap = b.parentElement && b.parentElement.id;
      if (kap === 'fs') { f.grup = f.grup.includes(v) ? f.grup.filter(x => x !== v) : [...f.grup, v]; ciz(); }
      else if (kap === 'fd') { f.ders = v; ciz(); }
      else if (kap === 'fq') { f.sik = +v; el('fq').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === v)); anahtarCiz(); }
      else if (kap === 'fy') { yol = v; el('fy').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === v)); yolCiz(); }
      else if (b.dataset.a1) { const k = b.dataset.a1; if (f.a1[k] === b.dataset.h) delete f.a1[k]; else f.a1[k] = b.dataset.h; anahtarCiz(); const y = ic().querySelector(`[data-a1="${k}"][data-h="${b.dataset.h}"]`); if (y) y.focus({preventScroll: true}); }
      else if (b.dataset.a2) { const k = b.dataset.a2; if (f.a2[k] === b.dataset.h) delete f.a2[k]; else f.a2[k] = b.dataset.h; anahtarCiz(); const y = ic().querySelector(`[data-a2="${k}"][data-h="${b.dataset.h}"]`); if (y) y.focus({preventScroll: true}); }
      else if (b.dataset.cikar) { f.sayfa.splice(+b.dataset.cikar, 1); onCiz(); el('fdu').textContent = f.sayfa.length ? `${f.sayfa.length} sayfa hazır.` : ''; }
      else if (b.id === 'fg') yayinla(b);
    };
    async function yayinla(b) {
      const bas = el('fb').value.trim(), son = el('ft').value, e1 = eksik(f.a1), e2 = eksik(f.a2), fr = fark();
      if (!f.grup.length) return u('Sınıf seçin.');
      if (!f.ders) return u('Ders seçin.');
      if (!bas) return u('Testin konusunu yazın.');
      if (!son) return u('Son günü seçin.');
      if (!f.sayfa.length) return u('Test sayfalarını yükleyin.');
      if (e1.length) return u(`Cevap anahtarında eksik: ${e1.slice(0, 15).join(', ')}. soru`);
      if (fr.length) return u(`İki anahtar farklı: ${fr.join(', ')}. soru. Doğrusunu düzeltin.`);
      if (e2.length) return u(`Anahtarın doğrulaması eksik: ${e2.slice(0, 15).join(', ')}. soru`);
      u('');
      if (!await sor('Test yayınlansın mı?', `${f.grup.map(sinifAd).join(', ')} · ${f.ders} · ${bas} · ${f.n} soru, ${f.sayfa.length} sayfa · Son gün ${tarih(son)} 20.00`, 'Yayınla')) return;
      b.disabled = true;
      try {
        const {id} = await iste('test_taslak');
        for (let i = 0; i < f.sayfa.length; i++) {
          if (el('fu')) u(`${i + 1}/${f.sayfa.length}. sayfa yükleniyor…`);
          const veri = await b64(f.sayfa[i]);
          for (let d = 0; ; d++) { try { await iste('test_sayfa', {id, n: i + 1, veri}); break; } catch (h) { if (d >= 2 || h.giris || !/Bağlantı/.test(h.message)) throw h; await new Promise(r => setTimeout(r, 1500)); } }
        }
        const dz = a => Array.from({length: f.n}, (_, i) => a[i + 1]);
        const c = await iste('test_yayinla', {id, grup: f.grup, ders: f.ders, baslik: bas, bitis: son + 'T20:00', soru: f.n, sik: f.sik, sayfa: f.sayfa.length, anahtar: dz(f.a1), anahtar2: dz(f.a2), kazanim: Array.from({length: f.n}, (_, i) => f.kz[i + 1] || '')});
        bildir(`Test ${c.ogrenci} öğrenciye yayınlandı`); ac('test');
      } catch (h) { if (el('fu')) { u(h.message); b.disabled = false; } }
    }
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
      const im = d => d === 'tamam' ? '<span class="rozet iyi">Var</span>' : d === 'gec' ? '<span class="rozet orta">Geç</span>' : '<span class="rozet kotu">Yok</span>';
      const ek = c.ogretmenler.filter(o => o.eksik);
      const metin = `Merhaba hocam, bu haftanın (${c.haftaAd}) ödevleri portalda eksik görünüyor. Tamamlayabilir misiniz?`;
      ic().innerHTML = `<h2 class="bas">Eksik ödevler</h2><p style="font-weight:800;margin:-6px 0 12px">${esc(c.haftaAd)} · ${c.gecti ? 'Pazartesi 12.00 geçti' : 'Son yükleme Pazartesi 12.00'}</p>${ek.length ? '' : '<div class="bos">Tüm ödevler yüklenmiş.</div>'}
        ${c.ogretmenler.map(o => `<details class="kart"${o.eksik ? ' open' : ''}><summary class="eks">${foto(o, 'kucuk')}<b>${esc(o.ad)}</b><span class="rozet ${o.eksik ? 'kotu' : 'iyi'}">${o.eksik ? `${o.eksik} eksik` : 'Tamam'}</span></summary>${o.satir.map(s => `<div class="eks-s"><div><b>${esc(s.sinif)}</b><small>${esc(s.ders)}</small></div><div>Kitap ${im(s.kitap)}</div><div>Test ${im(s.test)}</div></div>`).join('')}</details>`).join('')}
        <p style="font-weight:700;font-size:13.5px;color:#55555d">Kontrolü ya da son günü bu haftaya denk gelen ödevler sayılır. Pazartesi 12.00'den sonra yüklenenler "Geç" görünür. Mantık ve Okuduğunu Anlama dersleri kapsam dışı.</p>`;
      ic().onclick = null;
    } catch (h) { hataCiz(g, h); }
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
