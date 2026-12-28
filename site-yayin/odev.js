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

  // ---- Obir Yıldız (kurallar sunucuda; çizim ve kutlama yildiz.js'te) ----
  // Kalem: {k, y, ad, t (ödevin son günü), ref}. Dönem ve hafta toplamı t'ye göre. Bu cihazda kutlananlar localStorage'da (öğrenci başına).
  const YZ = () => window.ObirYildiz || null;
  const yVar = () => !!(YZ() && veri && veri.yildiz && veri.yildiz.kim);
  const ykal = () => (veri && veri.yildiz && veri.yildiz.kalemler) || [];
  const ytop = l => l.reduce((a, k) => a + k.y, 0);
  // yıldızlar silinmez: seviye şimdiye kadarki toplam yıldıza göre (2026-12-03'e kadar her dönem sıfırlanıyordu)
  const ydonem = () => ytop(ykal());
  const yodev = id => ykal().filter(k => k.k.startsWith(id + ':'));
  const yAnahtar = () => 'obir-yildiz-' + veri.yildiz.kim;
  // null: hiç kayıt yok (ilk tanışma) · undefined: tarayıcı kayıt tutmuyor (bildirim gösterilmez)
  function yOku() { try { const v = JSON.parse(localStorage.getItem(yAnahtar()) || 'null'); return v && v.g ? v : null; } catch (_) { return undefined; } }
  function yYaz(v) { try { localStorage.setItem(yAnahtar(), JSON.stringify(v)); return true; } catch (_) { return false; } }
  const yCip = id => { const n = ytop(yodev(id)); return yVar() && n ? `<span class="oy-cip" title="Bu ödevden kazandığın yıldız">${YZ().ikon(15)}${n}</span>` : ''; };
  function yildizKart() {
    if (!yVar()) return '';
    const Y = YZ(), n = ydonem(), s = Y.seviye(n), bh = hafta(veri.bugun);
    const hf = ytop(ykal().filter(k => hafta(k.t) === bh));
    return `<section class="oyp" aria-label="Obir Yıldız"><div class="oyp-rozet">${Y.rozet(s.i, 64)}</div><div class="oyp-orta"><small>Obir Yıldız</small>
      <div class="oyp-sayi">${Y.ikon(28)}${n}<span>${esc(s.ad)}</span></div><div class="oyp-cubuk" role="progressbar" aria-label="Sonraki seviye" aria-valuenow="${Math.round(s.oran * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${s.oran * 100}%"></i></div>
      <small>${s.sonraki ? `${esc(s.sonraki.ad)} seviyesine ${s.kalan} yıldız kaldı` : 'En üst seviyedesin!'}</small></div>
      <div class="oyp-yan"><div class="oyp-hafta"><b>+${hf}</b><small>bu hafta</small></div><button class="oyp-btn" type="button" data-yildiz-kural>Nasıl kazanırım?</button></div></section>`;
  }
  function yildizOzet(s) {
    if (!yVar() || !s.yildiz) return '';
    const kalan = (s.duzHata || 0) - (s.duzeltilen || 0);
    const ip = [s.bekliyor ? 'Yazılı cevapların değerlendirilince başarı yıldızın eklenir.' : '',
                kalan > 0 && !s.cevaplarAcik ? `${kalan} hatanı daha düzeltirsen +1 yıldız kazanırsın.` : ''].filter(Boolean);
    return `<section class="oy-test"><div class="oy-test-ust"><h4>${YZ().ikon(22)} Bu testten ${ytop(s.yildiz)} yıldız</h4><button type="button" data-g="kutlama">Kutlamayı izle</button></div>
      <ul>${s.yildiz.map(k => `<li><span>${esc(k.ad)}</span><b>+${k.y}</b></li>`).join('')}</ul>${ip.map(x => `<p>${x}</p>`).join('')}</section>`;
  }
  // seviye atlandıysa kutla
  async function ySeviye(v, n) {
    if (!v) return;
    const sev = YZ().seviye(n).i;
    if (sev > v.s) { v.s = sev; yYaz(v); await YZ().seviyeAtla(sev); }
  }
  // bir testin yıldızlarını yenisiyle değiştirir; artışları döndürür
  function yTestGuncelle(id, yeniler) {
    const e = {}; yodev(id).forEach(k => e[k.k] = k.y);
    veri.yildiz.kalemler = ykal().filter(k => !k.k.startsWith(id + ':')).concat(yeniler);
    const v = yOku();
    if (v) { yeniler.forEach(k => v.g[k.k] = Math.max(v.g[k.k] || 0, k.y)); yYaz(v); }   // burada kutlanan, girişte ayrıca bildirilmesin
    return {v, artis: yeniler.filter(k => (e[k.k] || 0) < k.y).map(k => ({...k, y: k.y - (e[k.k] || 0)}))};
  }
  async function yildizKutla(id, s, tekrar) {
    if (!yVar() || !s || !s.yildiz) return;
    if (tekrar) { const n = ydonem(); await YZ().kutla({sonuc: s, kalemler: s.yildiz, once: n - ytop(s.yildiz), sonra: n, tekrar: true}); return; }
    const once = ydonem(), {v} = yTestGuncelle(id, s.yildiz), sonra = ydonem();
    await YZ().kutla({sonuc: s, kalemler: s.yildiz, once, sonra});
    await ySeviye(v, sonra);
  }
  async function yildizDuzelt(id, eski, s) {
    if (!yVar() || !s.yildiz) return;
    const once = ydonem(), {v, artis} = yTestGuncelle(id, s.yildiz), sonra = ydonem();
    const kalan = (s.duzHata || 0) - (s.duzeltilen || 0);
    if (artis.length) { await YZ().bildir({kalemler: artis, once, sonra, baslik: 'Hepsini düzelttin!'}); await ySeviye(v, sonra); }
    else if ((s.duzeltilen || 0) > (eski.duzeltilen || 0) && kalan > 0 && !s.cevaplarAcik) YZ().pop(`Düzelttin! ${kalan} hata daha düzelirse +1 yıldız`);
  }
  // girişte: ilk tanışma, başka yoldan gelen yeni yıldızlar (kitap kontrolü, tam hafta, değerlendirilen yazılı) ve seviye
  // Tanıtım öğrenci başına toplam 5 girişte çıkar; sayaç sunucuda (veri.yildiz.tanit). Örnek öğrencide sayaç yoktur: cihazda bir kez.
  const TANIT_SINIR = 5;
  let tanitNesil = -1;                                // aynı girişte ikinci kez gösterilmesin
  async function yildizBildir() {
    if (!yVar()) return;
    const v = yOku(); if (v === undefined) return;
    const l = ykal(), d = donem(veri.bugun), n = ydonem(), sev = YZ().seviye(n).i, g = {};
    l.forEach(k => g[k.k] = k.y);
    const kac = veri.yildiz.tanit, goster = tanitNesil !== nesil && (kac === undefined ? !v : kac < TANIT_SINIR && (!v || kac > 0));
    if (v && kac === 0 && tanitNesil !== nesil) iste('tanit', {bitti: 1}).catch(() => {});      // bu cihazda daha önce tanışmış
    if (!v && !yYaz({g, d, s: sev})) return;
    if (goster) { tanitNesil = nesil; if (kac !== undefined) iste('tanit').catch(() => {}); await YZ().tanit({toplam: n}); }
    if (!v) { await YZ().bitince(); return; }
    const yeni = l.filter(k => (v.g[k.k] || 0) < k.y).map(k => ({...k, y: k.y - (v.g[k.k] || 0)}));
    const v2 = {g: {...v.g, ...g}, d, s: v.d === d ? v.s : Math.max(v.s || 0, YZ().seviye(n - ytop(yeni)).i)};
    yYaz(v2);
    if (yeni.length) await YZ().bildir({kalemler: yeni, once: n - ytop(yeni), sonra: n});
    await ySeviye(v2, n);
    await YZ().bitince();
  }

  // "Örnek öğrenciyle dene": istekler ağa gitmez, odev-ornek.js'teki örnek veriden cevaplanır (dosya yalnız bu modda yüklenir)
  let ornekYukle = null;
  async function ornekIste(islem, ek) {
    if (!window.ObirOrnek) {
      ornekYukle = ornekYukle || new Promise((coz, red) => { const s = document.createElement('script'); s.src = 'odev-ornek.js?v=7'; s.onload = coz; s.onerror = () => { ornekYukle = null; red(new Error('Örnek veriler yüklenemedi.')); }; document.head.append(s); });
      await ornekYukle;
    }
    const benim = nesil;
    await new Promise(r => setTimeout(r, 120));        // gerçek istek gibi kısa bekleme
    if (benim !== nesil) throw new Error('');
    const c = JSON.parse(JSON.stringify(window.ObirOrnek(islem, ek)));
    if (!c.ok) throw new Error(c.mesaj || 'Bir sorun oluştu.');
    return c;
  }
  // Oturum gerçekten bittiyse (sunucu 403 + oturum:true) öğrenciyi "çıkış yap–tekrar gir" mesajıyla bırakma: giriş ekranına götür.
  let oturumUyari = false;
  async function oturumBitti() {
    if (oturumUyari || !oturum || oturum === 'ornek') return;
    oturumUyari = true;
    const benim = nesil;
    try {
      if (pencere.open) { const k = new Promise(r => pencere.addEventListener('close', r, {once: true})); pencere.close(); await k; }   // eski close olayı yeni soruyu kapatmasın
      await sor('Oturumunuz sona erdi', 'Uzun süre işlem yapılmadığı için oturum kapandı. Devam etmek için yeniden giriş yapın.', 'Giriş ekranına git', 'Kapat');
    } finally {
      oturumUyari = false;
      if (benim === nesil) { const c = document.getElementById('cikis'); if (c) c.click(); else temizle(); }
    }
  }
  async function oturumHatasiMi(r) {                  // odev-dosya.php gibi ham isteklerin 403'ü
    if (r.status !== 403) return false;
    let c = null; try { c = await r.json(); } catch (_) {}
    if (c && c.oturum) { oturumBitti(); return true; }
    return false;
  }
  async function iste(islem, ek = {}) {
    if (oturum === 'ornek') return ornekIste(islem, ek);
    const v = new FormData();
    v.append('oturum', oturum); v.append('islem', islem);
    for (const k in ek) v.append(k, ek[k]);
    let c = null;
    const benim = nesil;
    // kısa kopmalarda yeniden dener (düzeltme tek hak olduğu için yalnız bir kez gönderilir)
    for (let deneme = 0; ; deneme++) {
      try {
        const r = await fetch('odev-api.php', {method: 'POST', body: v, cache: 'no-store'});
        c = await r.json();
        break;
      } catch (_) {
        if (islem === 'duzelt' || deneme >= 2 || benim !== nesil) throw new Error('Bağlantı kurulamadı. İnternetinizi kontrol edip tekrar deneyin.');
        await new Promise(r => setTimeout(r, 800 * (deneme + 1)));
      }
    }
    if (benim !== nesil) throw new Error('');          // bu arada çıkış yapılmış
    if (!c.ok && c.oturum) { oturumBitti(); throw new Error(''); }
    if (!c.ok) throw new Error(c.mesaj || 'Bir sorun oluştu. Lütfen tekrar deneyin.');
    if (c.oturum) oturum = c.oturum;
    return c;
  }

  // ---- iskelet ----
  const panel = el('panel');
  panel.querySelector('.ust').insertAdjacentHTML('afterend', `
    <nav class="od-sekmeler" id="odSekmeler" style="display:none" aria-label="Portal bölümleri"><div>
      <button class="od-sekme aktif" type="button" data-b="deneme">Denemeler</button>
      <button class="od-sekme" type="button" data-b="ders" id="odSekmeDers" hidden>Dersler</button>
      <button class="od-sekme" type="button" data-b="test">Testler <b id="odSayiT" hidden></b></button>
      <button class="od-sekme" type="button" data-b="havuz" id="odSekmeHavuz" hidden><span>Soru<span class="od-genis"> Havuzu</span></span></button>
      <button class="od-sekme" type="button" data-b="yazili" id="odSekmeYaz" hidden><span>Yazılı<span class="od-genis">ya Hazırlanıyorum</span></span></button>
      <button class="od-sekme" type="button" data-b="etkinlik" id="odSekmeEtk" hidden>Etkinlikler</button>
      <button class="od-sekme" type="button" data-b="proje" id="odSekmeProje" hidden>Proje<span class="od-genis"> ve Bursluluk</span></button>
      <button class="od-sekme" type="button" data-b="yarisma" id="odSekmeYar" hidden>Yarışma</button>
      <button class="od-sekme" type="button" data-b="kitap"><span>Kitap<span class="od-genis"> Ödevleri</span></span> <b id="odSayiK" hidden></b></button>
      <button class="od-sekme" type="button" data-b="program">Rehberlik <b id="odSayiP" hidden></b></button>
    </div></nav>
    <main id="odAlan"></main>`);
  document.body.insertAdjacentHTML('beforeend', `
    <section id="odTest" aria-label="Online test"></section>
    <section id="odProg" aria-label="Çalışma programı"></section>
    <section id="odHv" aria-label="Soru havuzu"></section>
    <dialog class="od-pencere" id="odPencere"></dialog>`);
  const alan = el('odAlan'), test = el('odTest'), pencere = el('odPencere');

  // Güvenlik ağı: tam ekran bir pencere (yıldız, test, program, soru havuzu) açık değilken sayfa kaydırması kilitli kalmasın
  function kaydirmaAc() {
    const tam = ['odTest', 'odProg', 'odHv'].some(id => { const x = el(id); return x && x.classList.contains('acik'); });
    if (!tam && document.body.style.overflow === 'hidden') document.body.style.overflow = '';
    if (!document.querySelector('.oy') && document.documentElement.style.overflow === 'hidden') document.documentElement.style.overflow = '';
  }
  setInterval(kaydirmaAc, 1500);

  let acikSekme = 'deneme', etkOyun = null, yazOyun = null;
  function sekme(b) {
    kaydirmaAc();
    if (window.ObirYarisma) window.ObirYarisma.sekmeKapat();
    acikSekme = b;
    projeOyun = null; if (b === 'proje') alan.innerHTML = '';
    etkOyun = null;                                  // Etkinlikler sekmesine dönünce baştan (istasyon haritası)
    if (yazOyun) { yazOyun.kapat(); yazOyun = null; }
    el('odAlan').classList.remove('yz-kok');
    el('odAlan').classList.remove('et-kok');         // etkinlik.css düğme sıfırlaması öteki sekmelere geçmesin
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
  // logo: açık ekranı kapatıp portalın ana sayfasına (Denemeler, sayfa başı) döner
  document.addEventListener('click', async e => {
    const a = e.target.closest('.ana-logo'); if (!a || !(panel.contains(a) || a.closest('#odTest,#odProg,#odHv'))) return;
    e.preventDefault();
    if (t) { await testKapat(); if (t) return; }
    hvKapat(); programKapat();
    sekme('deneme');
  });

  // ---- liste ----
  const bekleyenOnline = () => veri.online.filter(o => o.durum === 'bekliyor');
  const bekleyenKitap = () => veri.kitap.filter(o => !o.durum && o.kontrol >= veri.bugun && !o.gecmis);
  // yeni (bu cihazda henüz açılmamış) programlar
  const gorulen = () => { try { return JSON.parse(localStorage.getItem('obir-program') || '[]'); } catch (_) { return []; } };
  const goruldu = id => { try { localStorage.setItem('obir-program', JSON.stringify([...new Set([...gorulen(), id])].slice(-60))); } catch (_) {} };
  const haftaSon = h => { const d = gun(h); d.setDate(d.getDate() + 6); return iso(d); };
  const yeniProgram = () => veri.program.filter(p => p.sonuc === null && haftaSon(p.hafta) >= veri.bugun && !gorulen().includes(p.id));
  const ROZET = {yapti: ['Yaptı', 'iyi'], yarim: ['Yarım', 'orta'], yapmadi: ['Yapmadı', 'kotu'], gelmedi: ['Derse gelmedi', '']};

  const sonGun = o => o.bitis || o.kontrol;
  // biten ödevler: yapılmayan da sayılır. Derse gelmeyen ve sonucu henüz girilmeyen kitap ödevi yüzdeye girmez.
  const testler = (l = veri.online) => l.filter(o => o.durum !== 'bekliyor').map(o => ({t: o.bitis, y: o.durum === 'yapildi' ? 1 : 0}));
  const kitaplar = (l = veri.kitap) => l.filter(o => o.durum && o.durum !== 'gelmedi').map(o => ({t: o.kontrol, y: {yapti: 1, yarim: .5, yapmadi: 0}[o.durum]}));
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
    return `<article class="od-kart ${o.durum}"><div class="od-ust"><div><div class="od-ders">${esc(o.ders)}</div><h5>${esc(o.baslik)}</h5>${o.durum === 'yapildi' ? yCip(o.id) : ''}</div>${r}</div><p>${alt}</p>${o.not ? `<p>${esc(o.not)}</p>` : ''}${d}</article>`;
  }
  function kitapKart(o) {
    const bekler = !o.durum && o.kontrol >= veri.bugun && !o.gecmis;
    const r = o.durum ? ROZET[o.durum] : bekler ? ['Bekliyor', 'orta'] : ['Kontrol sonucu bekleniyor', ''];
    return `<article class="od-kart ${bekler ? 'bekliyor' : o.durum === 'yapmadi' ? 'suresi' : ''}"><div class="od-ust"><div><div class="od-ders">${esc(o.ders)}</div><h5>${esc(o.kitap)}</h5>${o.durum === 'yapti' ? yCip(o.id) : ''}</div><span class="od-rozet ${r[1]}">${r[0]}</span></div>
      <p><b>${esc(o.bolum)}</b></p>${o.not ? `<p>${esc(o.not)}</p>` : ''}<p>Verildi: ${tarih(o.verildi)} · Kontrol: ${tarih(o.kontrol)}</p></article>`;
  }
  function haftalar(liste, kart, bitti, bos) {
    if (!liste.length) return `<div class="od-bos">${bos}</div>`;
    const g = {}, bh = hafta(veri.bugun);
    liste.forEach(o => (g[hafta(sonGun(o))] = g[hafta(sonGun(o))] || []).push(o));
    return Object.keys(g).sort().map(h => {              // yalnız güncel ödevler gelir: en yakın hafta üstte
      const b = bitti.filter(x => hafta(x.t) === h), y = yuzde(b);
      return `<section class="od-hafta${h === bh ? ' bu' : ''}"><div class="od-bas"><h4>${haftaYaz(h)} ödev haftası</h4>${h === bh ? '<span class="od-rozet koyu">Bu hafta</span>' : ''}${
        y === null ? '' : `<span class="od-rozet ${renk(y)}">${sayi(b.reduce((a, x) => a + x.y, 0))}/${b.length} yapıldı · %${y}</span>`}</div><div class="od-liste">${g[h].map(kart).join('')}</div></section>`;
    }).join('');
  }
  // Süresi dolan ödevler (kararı sunucu verir: o.gecmis) kapalı "Geçmiş ödevler" bölümünde, her hafta ayrıca katlanır.
  // Açık/kapalı durumu saklanır: bir testin sonucu kapatılınca liste yeniden çizilir, bölüm kapanmamalı.
  const gecAcik = {};
  function gecmisBolum(tur, liste, kart, biten) {
    if (!liste.length) return '';
    const g = {}; liste.forEach(o => (g[hafta(sonGun(o))] = g[hafta(sonGun(o))] || []).push(o));
    const acik = (k, ilk) => `data-gec="${k}"${(k in gecAcik ? gecAcik[k] : ilk) ? ' open' : ''}`;
    const yok = liste.filter(o => o.durum === 'suresi' || o.durum === 'yapmadi').length, kontrol = liste.filter(o => tur === 'kitap' && !o.durum).length;
    return `<details class="od-gecmis" ${acik(tur, false)}><summary><b>Geçmiş ödevler (${liste.length})</b>${yok ? `<span class="od-rozet kotu">${yok} yapılmadı</span>` : ''}${
      kontrol ? `<span class="od-rozet">${kontrol} kontrol sonucu bekleniyor</span>` : ''}</summary>${Object.keys(g).sort().reverse().map((h, i) => {
      const b = biten(g[h]), y = yuzde(b);
      return `<details class="od-gec-hafta" ${acik(tur + h, !i)}><summary><b>${haftaYaz(h)}</b>${
        y === null ? `<span class="od-rozet">${g[h].length} ödev</span>` : `<span class="od-rozet ${renk(y)}">${sayi(b.reduce((a, x) => a + x.y, 0))}/${b.length} yapıldı</span>`}</summary><div class="od-liste">${g[h].map(kart).join('')}</div></details>`;
    }).join('')}</details>`;
  }
  alan.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.gec; if (k) gecAcik[k] = e.target.open; }, true);
  // ---- rehberlik ----
  // Oran: rehberliğin girdiği yüzde; girilmediyse biten haftanın otomatik oranı (p.oto, sunucu hesaplar). İkisi de yoksa null.
  const pOto = p => p.sonuc === null && typeof p.oto === 'number', pOran = p => typeof p.sonuc === 'number' ? p.sonuc : pOto(p) ? p.oto : null;
  function programOzet() {
    const L = veri.program.filter(p => pOran(p) !== null), bd = donem(veri.bugun), ay = veri.bugun.slice(0, 7);
    const ort = l => l.length ? Math.round(l.reduce((a, p) => a + pOran(p), 0) / l.length) : null;
    const kutu = (ad, l) => { const y = ort(l); return `<div><span>${ad}</span><b${y === null ? '' : ` class="${renk(y)}"`}>${y === null ? '–' : '%' + y + (l.some(pOto) ? '<sup style="font-size:.5em;line-height:0">*</sup>' : '')}</b></div>`; };
    const son = L.filter(p => donem(haftaSon(p.hafta)) === bd);
    const cubuk = [...son].sort((a, b) => a.hafta < b.hafta ? -1 : 1).slice(-12).map(p =>
      `<li><b>%${pOran(p)}${pOto(p) ? '*' : ''}</b><div><i class="${renk(pOran(p))}" style="height:${Math.max(4, pOran(p))}%"></i></div><small>${gun(p.hafta).getDate()} ${AY[gun(p.hafta).getMonth()].slice(0, 3)}</small></li>`).join('');
    return `<section class="od-karne"><h4>Program yapma durumu</h4><div class="od-ozet">${kutu('Son hafta', L.slice(0, 1))}${kutu(AY[+ay.slice(5) - 1], L.filter(p => haftaSon(p.hafta).slice(0, 7) === ay))}${kutu(bd.slice(-1) + '. dönem', son)}</div>${
      cubuk ? `<h5 class="od-alt">Haftalık program düzeni</h5><ol class="od-cubuk">${cubuk}</ol>` : ''}${son.some(pOto) || L.slice(0, 1).some(pOto) ? '<p><b>* Otomatik oran:</b> Online testlerden, soru havuzundan ve yaptığın kitap ödevlerinden hesaplanır. Kendi kaynağından çözdüklerin, rehber öğretmenin kontrol edince eklenir.</p>' : ''}<p>Son yüzdeyi rehberlik öğretmenimiz kitapları kontrol ederek belirler. Derse gelinmeyen hafta ortalamaya girmez.</p></section>`;
  }
  function programKart(p) {
    const r = typeof p.sonuc === 'number' ? [`%${p.sonuc} yapıldı`, renk(p.sonuc)] : p.sonuc === 'gelmedi' ? ['Derse gelmedi', '']
      : p.hafta > veri.bugun ? [`${tarih(p.hafta)} başlıyor`, ''] : haftaSon(p.hafta) >= veri.bugun ? ['Devam ediyor', 'orta'] : pOto(p) ? [`%${p.oto} · otomatik`, renk(p.oto)] : ['Kontrol bekleniyor', ''];
    return `<article class="od-kart ${p.sonuc === null && haftaSon(p.hafta) >= veri.bugun ? 'bekliyor' : ''}"><div class="od-ust"><div><div class="od-ders">${p.bireysel ? 'Sana özel program' : 'Sınıf programı'}</div><h5>${esc(p.baslik)}</h5></div><span class="od-rozet ${r[1]}">${r[0]}</span></div>
      ${p.not ? `<p>${esc(p.not)}</p>` : ''}${pOran(p) !== null ? `<div class="od-ilerle"><i class="${renk(pOran(p))}" style="width:${pOran(p)}%"></i></div>` : ''}<button class="od-btn sari" type="button" data-prog="${esc(p.id)}">Programı görüntüle</button></article>`;
  }
  // ---- bugünün programı ----
  let seciliGun = null;
  const DERS_RENK = [['türkçe', '#e58f8f'], ['matematik', '#6ea3e8'], ['paragraf', '#a98ae0'], ['fen', '#4fc0b0'], ['sosyal', '#86c67c'], ['inkılap', '#86c67c'], ['t.c.', '#86c67c'], ['ingilizce', '#9a86e6'], ['din', '#f0a765']];
  const dersRenk = d => (DERS_RENK.find(x => d.toLocaleLowerCase('tr').startsWith(x[0])) || [, '#c9c5b8'])[1];
  // ---- çalışma programından düşme ----
  // O gün portalda çözülen sorular (online test + soru havuzu) programdaki ilgili satırdan düşülür.
  // Paragraf soruları önce "Paragraf" satırına, sığmayan kısmı dersin satırına gider. Fiziken çözülenleri rehber öğretmeni kontrol eder.
  // Türkçe küçültmeyi tanımayan tarayıcıda "İ" → "i̇" (noktalı i + birleşen nokta) olur; o nokta atılır, yoksa İnkılap/İngilizce eşleşmez.
  const kucuk = s => String(s || '').toLocaleLowerCase('tr').replace(/i̇/g, 'i');
  const DERS_KOK = [['paragraf', 'paragraf'], ['matematik', 'matematik'], ['türkçe', 'türkçe'], ['fen', 'fen'], ['sosyal', 'sosyal'], ['ingilizce', 'ingilizce'], ['din', 'din']];
  // 8. sınıfın sosyal dersi İnkılap'tır: programda "Sosyal Bilgiler" yazsa da aynı satırdan düşer (_odev-ortak.php program_ders_kok ile aynı).
  // İnkılap her yazılışıyla: "T.C. İnkılap Tarihi", "İnkılap Tarihi", "T.C. İnkılap Tarihi ve Atatürkçülük", "TC İnkılap" …
  // "Yeni Nesil Matematik" ödevleri programdaki Matematik satırından düşer.
  const dersKok = d => /ink[ıi]lap|atatürk|^t\.?\s?c\b/.test(kucuk(d)) ? 'sosyal' : /matematik/.test(kucuk(d)) ? 'matematik'
    : (DERS_KOK.find(k => kucuk(d).startsWith(k[0])) || [, ''])[1];
  const paragrafMi = (d, k) => /paragraf|okuduğunu anlama|okuma/.test(kucuk(d + ' ' + k));
  // Bütün program günleri birlikte hesaplanır: önce o gün çözülen test/havuz soruları, sonra kontrol edilen kitap ödevleri
  // (verildiği günden kontrol gününe kadarki, bugünü geçmeyen günlere eşit dağıtılır; iki haftaya taşan ödev iki haftaya yayılır).
  let dzOnbellek = null;
  function dusumTum() {
    if (dzOnbellek && dzOnbellek.veri === veri) return dzOnbellek.g;
    const G = {};
    veri.program.forEach(p => Object.entries(p.gunler || {}).forEach(([t, v]) => {
      if (G[t]) return;
      G[t] = {sat: (v.isler || []).map((x, i) => ({i, ad: x.ders, kok: dersKok(x.ders), hedef: x.soru || 0, test: 0, havuz: 0, kitap: 0})).filter(x => x.hedef && x.kok), artan: 0};
    }));
    const koy = (t, c, n) => {                   // t gününde c'nin derslerine en çok n soru yerleştirir; yerleşeni döndürür
      let kal = n;
      for (const k of [paragrafMi(c.ders, c.konu) ? 'paragraf' : '', dersKok(c.ders)].filter(Boolean)) {
        for (const s of G[t].sat.filter(s => s.kok === k)) { const al = Math.min(s.hedef - s.test - s.havuz - s.kitap, kal); if (al > 0) { s[c.kaynak] += al; kal -= al; } }
        if (!kal) break;
      }
      return n - kal;
    };
    // Önce her soru çözüldüğü günün satırına; sığmayan kısmı aynı program haftasında o dersin diğer günlerine
    // (önce geride kalan günler, yakından uzağa; sonra ileriki günler). Yine artan "programın dışında" sayılır.
    const hafta = {};
    veri.program.forEach(p => { const l = Object.keys(p.gunler || {}).filter(t => G[t]).sort(); l.forEach(t => { if (!hafta[t]) hafta[t] = l; }); });
    const kalanlar = (veri.calisma || []).filter(c => c.kaynak !== 'kitap' && G[c.t]).map(c => ({c, kal: c.n - koy(c.t, c, c.n)}));
    kalanlar.forEach(x => {
      const l = hafta[x.c.t] || [], once = l.filter(t => t < x.c.t).reverse(), sonra = l.filter(t => t > x.c.t);
      for (const t of [...once, ...sonra]) { if (!x.kal) break; x.kal -= koy(t, x.c, x.kal); }
      G[x.c.t].artan += x.kal;
    });
    (veri.calisma || []).filter(c => c.kaynak === 'kitap').forEach(c => {
      let gunler = Object.keys(G).filter(t => t >= c.bas && t < c.bit && t <= veri.bugun).sort();
      if (!gunler.length) gunler = Object.keys(G).filter(t => t >= c.bas && t <= c.bit && t <= veri.bugun).sort();
      let kal = c.n;
      gunler.forEach((t, j) => { if (kal > 0) kal -= koy(t, c, Math.ceil(kal / (gunler.length - j))); });
      gunler.forEach(t => { if (kal > 0) kal -= koy(t, c, kal); });      // o gün dersi olmayan / dolu günlerin payı diğer günlere
    });
    Object.values(G).forEach(d => { d.sat.forEach(s => { s.cozulen = s.test + s.havuz + s.kitap; }); d.toplam = d.sat.reduce((a, s) => a + s.cozulen, 0); });
    dzOnbellek = {veri, g: G};
    return G;
  }
  const dusum = (v, t) => dusumTum()[t] || {sat: [], artan: 0, toplam: 0};
  const kaynakYaz = s => [s.test ? `testte ${s.test}` : '', s.havuz ? `havuzda ${s.havuz}` : '', s.kitap ? `kitap ödevinde ~${s.kitap}` : ''].filter(Boolean).join(' · ');
  // bugünkü düşüşler bu cihazda gösterildi mi; yeni düşüş varsa animasyonla bildirilir
  // Bu haftanın programında (bugüne kadarki günler) yeni düşüş varsa animasyonla bildirir. Bugün değişmişse "bugün kalan", yoksa "bu hafta kalan" gösterilir.
  async function programDusBildir() {
    if (!veri || !YZ() || !YZ().programDus || !veri.yildiz) return;
    const p = gunlukProgram(), b = veri.bugun;
    if (!p) return;
    const G = dusumTum(), gunler = Object.keys(p.gunler || {}).filter(t => G[t]).sort(), an = 'obir-dus-' + veri.yildiz.kim;
    let gor; try { gor = JSON.parse(localStorage.getItem(an) || '{}'); } catch (_) { return; }
    if (gor.p !== p.id) gor = {p: p.id, s: {}};         // yeni program haftası: sıfırdan
    const once = gor.s || {}, satirlar = [];
    gunler.forEach(t => G[t].sat.forEach(s => {
      const k = t + '|' + s.i;
      if (s.cozulen > (once[k] || 0)) satirlar.push({t, s, once: once[k] || 0});
    }));
    if (!satirlar.length) return;
    const yeniS = {}; gunler.forEach(t => G[t].sat.forEach(s => { yeniS[t + '|' + s.i] = s.cozulen; }));
    try { localStorage.setItem(an, JSON.stringify({p: p.id, s: yeniS})); } catch (_) { return; }
    const bugunMu = satirlar.some(x => x.t === b) && G[b], kapsam = bugunMu ? [b] : gunler;
    const hedef = kapsam.reduce((a, t) => a + G[t].sat.reduce((x, s) => x + s.hedef, 0), 0), simdi = kapsam.reduce((a, t) => a + G[t].toplam, 0);
    const onceT = kapsam.reduce((a, t) => a + G[t].sat.reduce((x, s) => x + (once[t + '|' + s.i] || 0), 0), 0);
    const gunAd = t => t === b ? '' : ` · ${GUN[gun(t).getDay()]}`;
    await YZ().programDus({satirlar: satirlar.map(x => ({ad: x.s.ad + gunAd(x.t), hedef: x.s.hedef, once: x.once, sonra: x.s.cozulen, alt: kaynakYaz(x.s)})),
      kalanOnce: hedef - onceT, kalanSonra: hedef - simdi, cozulen: satirlar.reduce((a, x) => a + x.s.cozulen - x.once, 0), kalanEtiket: bugunMu ? 'Bugün kalan' : 'Bu hafta kalan'});
  }
  function gunlukProgram() {       // bugünü kapsayan program, yoksa sıradaki
    const l = veri.program.filter(p => Object.keys(p.gunler || {}).length && haftaSon(p.hafta) >= veri.bugun).sort((a, b) => a.hafta < b.hafta ? -1 : 1);
    return l[0] || null;
  }
  function gunlukCiz() {
    const p = gunlukProgram();
    if (!p) return '';
    const gl = Array.from({length: 7}, (_, i) => { const d = gun(p.hafta); d.setDate(d.getDate() + i); return iso(d); });
    const b = veri.bugun, g = gl.includes(seciliGun) ? seciliGun : gl.includes(b) ? b : gl[0], v = p.gunler[g] || {isler: [], yazili: [], yarin: []};
    const soru = v.isler.reduce((a, x) => a + (x.soru || 0), 0), dz = dusum(v, g), dzi = {};      // ileriki güne de, o derse önceden çözülen sorular düşmüş olabilir
    dz.sat.forEach(s => { dzi[s.i] = s; });
    const yarinMi = (() => { const d = gun(b); d.setDate(d.getDate() + 1); return iso(d) === g; })();
    const bas = g === b ? 'Bugünün programı' : yarinMi ? 'Yarının programı' : `${GUN[gun(g).getDay()]} programı`;
    const dugme = gl.map(x => { const d = gun(x), y = p.gunler[x] && p.gunler[x].yazili.length;
      return `<button class="odg-gun${x === g ? ' secili' : ''}${x === b ? ' bugun' : ''}" type="button" data-gun="${x}" aria-pressed="${x === g}" aria-label="${tarih(x)}${x === b ? ', bugün' : ''}${y ? ', yazılı var' : ''}"><small>${['Paz','Pzt','Sal','Çar','Per','Cum','Cmt'][d.getDay()]}</small><b>${d.getDate()}</b>${y ? '<i></i>' : ''}</button>`; }).join('');
    const uyari = [...v.yazili.map(x => `<div class="odg-yazili bugun"><b>${g === b ? 'Bugün' : GUN[gun(g).getDay()]}: ${esc(x)} yazılısı</b><span>Başarılar!</span></div>`),
                   ...v.yarin.map(x => `<div class="odg-yazili"><b>${g === b ? 'Yarın' : 'Ertesi gün'}: ${esc(x)} yazılısı</b><span>Son tekrarını yap</span></div>`)].join('');
    const is = v.isler.map((x, i) => { const s = dzi[i], tm = s && s.cozulen >= s.hedef;
      return `<li class="${tm ? 'tamam' : ''}" style="--r:${dersRenk(x.ders)}"><div><b>${esc(x.ders)}</b>${x.konu ? `<span>${esc(x.konu)}</span>` : ''}${x.ek ? `<em>${esc(x.ek)}</em>` : ''}${
        s && s.cozulen ? `<i class="odg-bar"><u style="width:${s.cozulen / s.hedef * 100}%"></u></i><em class="odg-dus">${tm ? 'Portalda tamamladın' : `Portalda ${s.cozulen} soru çözdün`} (${kaynakYaz(s)})</em>` : ''}</div>${
        x.soru ? (tm ? '<strong class="odg-ok" aria-label="Tamam">✓</strong>' : `<strong>${s && s.cozulen ? x.soru - s.cozulen : x.soru}<small>${s && s.cozulen ? 'kaldı' : 'soru'}</small></strong>`) : ''}</li>`; }).join('')
      + (v.kitap ? `<li style="--r:#8d8a80"><div><b>Kitap okuma</b></div><strong class="yazi">${esc(v.kitap)}</strong></li>` : '');
    const kalan = soru - dz.toplam;
    return `<section class="odg"><div class="odg-ust"><div><h4>${bas}</h4><p>${tarih(g)}${dz.toplam ? ` · portalda ${dz.toplam} soru çözüldü` : ''}</p></div>${soru ? `<div class="odg-top"><b>${dz.toplam ? kalan : soru}</b><small>${dz.toplam ? (kalan ? 'soru kaldı' : 'hepsi tamam') : 'soru'}</small></div>` : ''}</div>
      <div class="odg-gunler">${dugme}</div><div class="odg-ic">${uyari}${is ? `<ul>${is}</ul>` : '<p class="odg-yok">Bu gün için program yazılmamış.</p>'}${
        dz.artan ? `<p class="odg-ek">Programın dışında ${dz.artan} soru daha çözdün. Harika!</p>` : ''}${
        soru ? `<p class="odg-hatir"><b>Unutma:</b> Online test ve soru havuzunda çözdüğün sorular programından kendiliğinden düşer; <b>Altın Sorular 2 soru sayılır</b>. O gün programında o ders yoksa, aynı haftada o dersin olduğu başka günden düşer. Portal dışında, kitabından ya da istediğin kaynaktan çözdüğün soruları da kontrol gününde rehber öğretmenine göstermeyi unutma.</p>` : ''}${v.cumle ? `<blockquote>${esc(v.cumle)}</blockquote>` : ''}
      <button class="od-btn sade" type="button" data-prog="${esc(p.id)}">Programın tamamını gör</button></div></section>`;
  }
  function programCiz() {
    const g = {}, b = veri.bugun, bu = h => h <= b && b <= haftaSon(h);      // program haftası Cumartesi–Cuma
    veri.program.forEach(p => (g[p.hafta] = g[p.hafta] || []).push(p));
    const liste = Object.keys(g).sort().reverse().map(h => `<section class="od-hafta${bu(h) ? ' bu' : ''}"><div class="od-bas"><h4>${haftaYaz(h)} çalışma programı</h4>${
      bu(h) ? '<span class="od-rozet koyu">Bu hafta</span>' : h > b ? '<span class="od-rozet koyu">Gelecek hafta</span>' : ''}</div><div class="od-liste">${g[h].map(programKart).join('')}</div></section>`).join('');
    return gunlukCiz() + programOzet() + (liste || '<div class="od-bos">Henüz çalışma programı eklenmedi.</div>')
      + '<div class="od-bos od-rnd"><b>Programla ilgili görüşmek ister misiniz?</b><button class="od-btn" type="button" data-rnd>Rehberlikten randevu isteyin</button></div>';
  }
  let prog = null;
  const prAlan = el('odProg');
  // Portalda hazırlanan program (PDF'i yok): program-sablon.js şablonu + yazdırma
  function programSablonAc(p) {
    if (!window.ObirProgram) return;
    const gl = Array.from({length: 7}, (_, i) => { const d = gun(p.hafta); d.setDate(d.getDate() + i); return {t: iso(d), v: p.gunler[iso(d)] || {isler: []}}; });
    const m = {baslik: p.sinifAd || '', hafta: `${p.haftaTop > 1 ? p.haftaNo + '. Hafta · ' : ''}${haftaYaz(p.hafta)}`, ad: (el('ogrAd') || {}).textContent || '',
               sinif: (el('ogrSube') || {}).textContent || '', hoca: p.hoca ? `${p.hoca} · Rehber Öğretmen` : 'Rehber Öğretmen', not: p.not};
    const html = window.ObirProgram.sayfa(m, gl);
    prog = {id: p.id, p, url: [], nesil};
    prAlan.classList.add('acik'); document.body.style.overflow = 'hidden';
    prAlan.innerHTML = `<div class="odt-ust"><div><a href="sonuc.html" class="ana-logo" aria-label="Portal ana sayfasına dön"><img src="assets/obir-logo-kucuk.svg" alt="Obir"></a><div class="ad">${esc(p.baslik)}<small>${haftaYaz(p.hafta)} · ${p.bireysel ? 'Sana özel' : 'Sınıf programı'}</small></div><button class="odt-kapat" type="button" data-kapat>Kapat</button></div></div>
      <div class="odp-ic"><div style="overflow-x:auto"><div class="ps-kap" style="min-width:640px">${html}</div></div><div class="od-dugmeler" style="justify-content:center"><button class="od-btn sari" type="button" data-yazdir>Yazdır / PDF olarak kaydet</button></div></div>`;
    prAlan.querySelector('[data-yazdir]').onclick = () => { if (!window.ObirProgram.yazdir([html], p.baslik)) sor('Pencere açılamadı', 'Tarayıcı açılır pencereyi engelledi. İzin verip tekrar deneyin.', 'Tamam', 'Kapat'); };
    goruldu(p.id);
  }
  async function programAc(id, dugme) {
    const p = veri.program.find(x => x.id === id);
    if (!p) return;
    if (!p.sayfa.length) return programSablonAc(p);
    dugme.disabled = true;
    prog = {id, p, url: [], nesil};
    prAlan.classList.add('acik'); document.body.style.overflow = 'hidden';
    prAlan.innerHTML = `<div class="odt-ust"><div><a href="sonuc.html" class="ana-logo" aria-label="Portal ana sayfasına dön"><img src="assets/obir-logo-kucuk.svg" alt="Obir"></a><div class="ad">${esc(p.baslik)}<small>${haftaYaz(p.hafta)} · ${p.bireysel ? 'Sana özel' : 'Sınıf programı'}</small></div><button class="odt-kapat" type="button" data-kapat>Kapat</button></div></div><div class="odp-ic">${
      p.sayfa.map((_, i) => `<figure id="odp${i}"><div class="od-bos">Yükleniyor…</div></figure>`).join('')}</div>`;
    const benim = prog;
    for (let i = 0; i < p.sayfa.length; i++) {
      try {
        const v = new FormData(); v.append('oturum', oturum); v.append('id', id); v.append('n', i + 1);
        const r = await fetch('odev-dosya.php', {method: 'POST', body: v, cache: 'no-store'});
        if (await oturumHatasiMi(r)) return;
        if (!r.ok) { let m = ''; try { m = (await r.json()).mesaj; } catch (_) {} throw new Error(m || 'Program açılamadı.'); }
        const b = await r.blob();
        if (prog !== benim || benim.nesil !== nesil) return;
        const u = URL.createObjectURL(b); benim.url.push(u);
        const ad = `Obir-Program-${p.hafta}${p.sayfa.length > 1 ? '-' + (i + 1) : ''}.${p.sayfa[i]}`, pdf = p.sayfa[i] === 'pdf';
        el('odp' + i).innerHTML = (pdf ? '<div class="od-bos">Program PDF dosyası olarak eklendi.</div>' : `<button class="odp-resim" type="button" aria-label="Yakınlaştır"><img src="${u}" alt="${esc(p.baslik)}, ${i + 1}. sayfa"></button>`)
          + `<figcaption>${pdf ? `<a class="od-btn" href="${u}" target="_blank" rel="noopener">Aç</a>` : '<span>Yakınlaştırmak için dokun</span>'}<a class="od-btn sari" href="${u}" download="${ad}">İndir</a></figcaption>`;
      } catch (h) { if (prog === benim) el('odp' + i).innerHTML = `<div class="od-bos">${esc(h instanceof TypeError ? 'Bağlantı kurulamadı. Kapatıp tekrar deneyin.' : h.message)}</div>`; }
    }
    if (prog === benim && benim.url.length) goruldu(id);
    dugme.disabled = false;
  }
  function programKapat() {
    if (!prog) return;
    prog.url.forEach(u => URL.revokeObjectURL(u)); prog = null;
    prAlan.classList.remove('acik'); prAlan.innerHTML = ''; document.body.style.overflow = '';
    if (veri) listeCiz();
  }
  prAlan.addEventListener('click', e => {
    if (e.target.closest('[data-kapat]')) return programKapat();
    const r = e.target.closest('.odp-resim'); if (r) r.classList.toggle('buyuk');
  });

  // ---- dersler ve devamsızlık ----
  let dersGun = 0;
  const ekDk = (s, dk) => { const [a, b] = s.split(':').map(Number), t = a * 60 + b + dk; return `${Math.floor(t / 60)}.${String(t % 60).padStart(2, '0')}`; };
  function dersCiz() {
    const n = gun(veri.bugun).getDay() || 7, gl = [1,2,3,4,5,6,7].filter(x => veri.dersler.some(d => d.g === x));
    let g = dersGun && gl.includes(dersGun) ? dersGun : gl.includes(n) ? n : (gl.find(x => x > n) || gl[0]);
    const l = veri.dersler.filter(d => d.g === g).sort((a, b) => a.saat < b.saat ? -1 : 1);
    const ad = x => GUN[x % 7];
    const program = gl.length ? `<section class="od-karne"><h4>Ders programı</h4><div class="od-dgun">${gl.map(x => `<button type="button" data-dgun="${x}" aria-pressed="${x === g}">${ad(x)}${x === n ? '<small>Bugün</small>' : ''}</button>`).join('')}</div>
      <ol class="od-dersler">${l.map(d => `<li><time>${d.saat.replace(':', '.')}<small>${ekDk(d.saat, 40)}</small></time>${d.foto ? `<img src="${esc(d.foto)}" alt="">` : ''}<div><b>${esc(d.ders)}</b><span>${esc(d.hoca)}</span></div></li>`).join('')}</ol>${l.length ? `<p>Çıkış ${ekDk(l[l.length - 1].saat, 40)}</p>` : ''}</section>` : '';
    const k = Object.entries(veri.devam || {}).sort((a, b) => a[0] < b[0] ? 1 : -1), bd = donem(veri.bugun), ay = veri.bugun.slice(0, 7);
    const say = (f, d) => k.filter(x => f(x[0]) && x[1] === d).length;
    const DV = {gelmedi: ['Gelmedi', 'kotu'], gec: ['Geç geldi', 'orta'], izinli: ['İzinli', '']};
    return program + `<section class="od-karne" style="margin-top:18px"><h4>Devamsızlık</h4><div class="od-ozet"><div><span>${AY[+ay.slice(5) - 1]}: gelmediği gün</span><b>${say(t => t.slice(0, 7) === ay, 'gelmedi')}</b></div><div><span>${bd.slice(-1)}. dönem: gelmediği gün</span><b>${say(t => donem(t) === bd, 'gelmedi')}</b></div><div><span>${bd.slice(-1)}. dönem: geç kaldığı gün</span><b>${say(t => donem(t) === bd, 'gec')}</b></div></div>${
      k.length ? `<ul class="od-devam">${k.slice(0, 60).map(([t, d]) => `<li><span>${tarih(t)}</span><span class="od-rozet ${DV[d][1]}">${DV[d][0]}</span></li>`).join('')}</ul>` : '<p>Kayıtlı devamsızlık yok.</p>'}</section>`;
  }

  // ---- deneme sonuçlarına göre öneri (Denemeler sekmesinin üstünde) ----
  // Sunucu son 3 denemeden eksik konuları çıkarır; havuzda çözülmemiş sorusu olanlar önerilir. Öğretmenin önerdiği konu
  // her zaman gösterilir, ötekiler her girişte sırayla döner (en çok 2 kart). Yaklaşan etüt / sınıfta tekrar da burada görünür.
  let oneri = null;
  // özet kutularının (hero'ya binen) hemen altına; içerik öncesine konursa sayfanın -60px üst boşluğu kartları örter
  (panel.querySelector('main.icerik .istat-grid') || panel.querySelector('main.icerik')).insertAdjacentHTML(panel.querySelector('main.icerik .istat-grid') ? 'afterend' : 'afterbegin', '<section id="odOneri" aria-label="Sana önerilenler" hidden></section>');
  const onAlan = el('odOneri');
  const ONERI_SOZ = ['Küçük bir tekrar büyük fark yaratır.', 'Bu konuyu birlikte güçlendirelim!', 'Birkaç soru, bir sonraki denemede fark olarak döner.',
    'Eksikler, gelişme fırsatıdır.', 'Bugün çözdüğün, denemede işine yarayacak.', 'Bir set çöz, farkı gör!', 'Zayıf halka güçlenince zincir sağlamlaşır.'];
  async function oneriGetir() {
    const benim = nesil;
    try { const c = await iste('oneri'); if (benim === nesil) { oneri = c; oneriCiz(); } } catch (_) {}
  }
  function oneriCiz() {
    if (!oneri || !veri || !veri.yildiz) { onAlan.hidden = true; return; }
    const hocaL = oneri.oneriler.filter(x => x.hoca), diger = oneri.oneriler.filter(x => !x.hoca);
    if (oneri.sira === undefined) {                  // girişte bir kez: bu cihazda sıradaki konulara geç
      try { const an = 'obir-oneri-' + veri.yildiz.kim; oneri.sira = +(localStorage.getItem(an) || 0); localStorage.setItem(an, oneri.sira + 1); } catch (_) { oneri.sira = 0; }
    }
    const sec = [...hocaL];
    for (let i = 0; sec.length < 2 && i < diger.length; i++) sec.push(diger[(oneri.sira + i) % diger.length]);
    oneri.gosterilen = sec.slice(0, 2);
    const kart = (x, i) => `<article class="odo-kart"><div class="odo-yildiz" aria-hidden="true">${YZ() ? YZ().ikon(26) : '★'}</div><div class="odo-ic"><small>${x.hoca ? `${esc(x.hoca)} önerdi` : 'Sana özel öneri'} · ${esc(x.ders)}</small>
      <h4>${esc(x.konu)}</h4><p>${x.deneme > 1 ? `Son denemelerinde bu konudan çıkan ${x.soru} sorudan ${x.dogru} doğru yaptın.` : `${esc(x.son.ad)} sonucunda bu konuda ${x.son.soru} sorudan ${x.son.dogru} doğru yaptın.`} ${esc(ONERI_SOZ[(oneri.sira + i) % ONERI_SOZ.length])}</p></div>
      <button class="od-btn sari" type="button" data-oneri="${i}">${Math.min(10, x.yeni)} soru çöz</button></article>`;
    const etut = oneri.etutler.map(x => `<article class="odo-kart etut"><div class="odo-yildiz" aria-hidden="true">📅</div><div class="odo-ic"><small>${x.tur === 'etut' ? 'Etüt' : 'Sınıfta tekrar'}${x.hoca ? ` · ${esc(x.hoca)}` : ''}</small>
      <h4>${tarih(x.tarih)}${x.saat ? ' ' + esc(x.saat.replace(':', '.')) : ''}${x.bit ? ' – ' + esc(x.bit.replace(':', '.')) : ''}</h4><p>${esc(x.ders)}${x.konu ? ` · ${esc(x.konu)}` : ''}${x.not ? ` · ${esc(x.not)}` : ''}</p></div></article>`).join('');
    onAlan.hidden = !(sec.length || oneri.etutler.length);
    onAlan.innerHTML = `<div class="odo"><h4 class="odo-bas">Senin için seçtiklerimiz</h4>${etut}${oneri.gosterilen.map(kart).join('')}</div>`;
  }
  onAlan.addEventListener('click', e => {
    const b = e.target.closest('[data-oneri]'); if (!b || !oneri) return;
    const x = oneri.gosterilen[+b.dataset.oneri];
    if (x) hvSetAc(x.havuz, x.konu, 'yeni', b);
  });

  // ---- soru havuzu ----
  // Öğrenci yalnız kendi sınıfının, öğretmenin onayladığı sorularını görür. Her soru bir kez sayılır (ilk deneme);
  // doğru cevap ve çözüm test bitince sunucudan gelir (yanlışta önce ipucu + bir düzeltme). Yıldız: her 15 ilk denemede doğru = +1, günde en çok 5; günde en çok 150 soru.
  let hv = null, hs = null;
  const hvAlan = el('odHv');
  function hvGrafik(gr) {
    const renk = ['#1e2b4a', '#e0b400', '#3f9c78', '#b5533c'], E = gr.etiket, S = gr.seri, en = Math.max(...S.flatMap(s => s.v)), ad = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000].find(x => en / x <= 5) || en / 5, ust = Math.ceil(en / ad) * ad;
    const y = d => 190 - d / ust * 172, gen = 470 / E.length, bw = Math.min(38, gen * .78 / S.length); let t = '';
    for (let d = 0; d <= ust; d += ad) t += `<line x1="40" x2="512" y1="${y(d)}" y2="${y(d)}" stroke="#e2ded2"/><text x="34" y="${y(d) + 5}" text-anchor="end">${d}</text>`;
    E.forEach((e, i) => { const m = 40 + gen * (i + .5), x0 = m - bw * S.length / 2; S.forEach((s, j) => t += `<rect x="${x0 + j * bw + 2}" y="${y(s.v[i])}" width="${bw - 4}" height="${190 - y(s.v[i])}" rx="3" fill="${renk[j]}"/><text x="${x0 + (j + .5) * bw}" y="${y(s.v[i]) - 4}" text-anchor="middle">${s.v[i]}</text>`); t += `<text x="${m}" y="211" text-anchor="middle">${esc(e)}</text>`; });
    S.forEach((s, j) => t += `<rect x="${90 + j * 110}" y="226" width="14" height="14" rx="3" fill="${renk[j]}"/><text x="${110 + j * 110}" y="239">${esc(s.ad)}</text>`);
    return `<svg class="odh-g" viewBox="0 0 520 248" role="img" aria-label="${esc(E.map((e, i) => e + ': ' + S.map(s => s.ad + ' ' + s.v[i]).join(', ')).join('; '))}">${t}</svg>`;
  }
  function hvSayac(s, g) {
    const dolu = s.esik - s.kalan, tamam = s.bugun >= s.gunluk;
    return `<section class="odh-sayac"><div><small>Havuz yıldızı</small><b>${tamam ? 'Bugünkü havuz yıldızların tamam!' : `Sıradaki yıldıza ${s.kalan} doğru`}</b>
      <div class="odh-cubuk"><i style="width:${dolu / s.esik * 100}%"></i></div><small>${dolu}/${s.esik} doğru · Bugün ${s.bugun}/${s.gunluk} yıldız · Toplam ${s.dogru} doğru topladın</small>${
      g ? `<small class="odh-gun${g.doldu ? ' doldu' : ''}">Bugün çözdüğün soru: ${g.n}/${g.sinir}${g.doldu ? ' · Bugünlük bu kadar, yarın devam!' : ''}</small>` : ''}</div>
      <p>Testi bitirince cevapların birlikte kontrol edilir. Yanlışlarını ipucuyla bir kez düzeltebilirsin. İlk denemede topladığın her ${s.esik} doğru 1 yıldız (günde en çok ${s.gunluk}). <span class="odh-x-rozet kucuk">★ 2 PUAN</span> rozetli <strong>Altın Sorular</strong> yıldız hedefinde 2 doğru sayılır, programından da 2 soru düşer. Günde en çok ${g ? g.sinir : 100} soru çözebilirsin.</p></section>`;
  }
  // konusu okulda henüz işlenmemiş olabilecek sorular (yıllık plan haftası): sunucu 'islenir' (cuma) gönderirse gösterilir, hafta geçince kendiliğinden kalkar
  function hvHafta(cuma) {
    const b = gun(cuma), a = gun(cuma); a.setDate(a.getDate() - 4);
    return a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${AY[b.getMonth()]}` : `${a.getDate()} ${AY[a.getMonth()]} – ${b.getDate()} ${AY[b.getMonth()]}`;
  }
  function hvDers(d) {
    const bitti = d.cozulen >= d.toplam, lgs = d.seviye === 'lgs';
    const test = (k, t) => { const tam = t.cozulen >= t.soru;
      return `<button class="odh-test${tam ? ' tamam' : t.cozulen ? ' yarim' : ''}" type="button" data-hvset="${esc(d.id)}" data-konu="${esc(k.ad)}" data-mod="test" data-test="${t.n}" title="${tam ? 'Çözüldü; yeniden çözebilirsin (sayaca girmez)' : ''}"><b>Test ${t.n}</b><small>${tam ? `✓ ${t.dogru}/${t.soru} doğru` : t.cozulen ? `${t.soru - t.cozulen} soru kaldı` : `${t.soru} soru`}</small>${t.erken && !tam ? `<small class="odh-erken">📅 ${t.erken} soru ileri konudan</small>` : ''}</button>`; };
    return `<section class="od-hafta${lgs ? ' odh-lgs' : ''}"><div class="od-bas"><h4>${esc(lgs ? d.ad.replace(/\s*·\s*LGS Seviyesi$/, '') : d.ad)}</h4>${lgs ? '<span class="odh-lgs-rozet">LGS Seviyesi</span>' : ''}<span class="od-rozet ${bitti ? 'iyi' : ''}">${d.cozulen}/${d.toplam} soru çözüldü</span></div>${
      lgs ? '<p class="odh-lgs-not">LGS tarzında, bağlam temelli ve çok adımlı sorular; Altın Sorular da burada. Acele etme: önce verilenleri dikkatle oku, sonra çöz.</p>' : ''}
      <div class="odh-dugmeler">${bitti ? '<span class="odh-bitti">Hepsini çözdün! Yeni sorular eklendikçe burada görünecek.</span>' : `<button class="od-btn ${lgs ? 'lgs' : 'sari'}" type="button" data-hvset="${esc(d.id)}" data-konu="">Karışık 10 soru</button>`}${
        d.yanlis ? `<button class="od-btn sade" type="button" data-hvset="${esc(d.id)}" data-konu="" data-mod="yanlis">Yanlışlarım (${d.yanlis})</button>` : ''}</div>
      <div class="odh-konular">${d.konular.map(k => `<div class="odh-konu"><span><b>${esc(k.ad)}</b><small>${k.cozulen >= k.toplam ? 'Hepsi çözüldü' : `${k.toplam - k.cozulen} yeni soru`} · ${k.dogru} doğru${k.yanlis ? ` · ${k.yanlis} yanlış` : ''}</small></span><i><em style="width:${k.cozulen / k.toplam * 100}%"></em></i><div class="odh-testler">${k.testler.map(t => test(k, t)).join('')}</div></div>`).join('')}</div></section>`;
  }
  async function havuzCiz(yeniden) {
    const proje = acikSekme === 'proje';             // aynı veri iki sekmede: proje kartları yalnız Proje ve Bursluluk'ta
    if (!hv || yeniden) {
      if (!hv && !proje) alan.innerHTML = '<div class="od-bos">Yükleniyor…</div>';
      try { hv = await iste('havuz'); }
      catch (h) { if (h.message && (acikSekme === 'havuz' || acikSekme === 'proje')) alan.innerHTML = `<div class="od-bos">${esc(h.message)}<br><br><button class="od-btn sade" type="button" data-hvyenile>Tekrar dene</button></div>`; return; }
      if ((acikSekme !== 'havuz' && acikSekme !== 'proje') || !veri) return;
    }
    if (acikSekme === 'proje') return projeBanka();
    const olagan = hv.dersler.filter(d => d.seviye !== 'proje');
    if (yVar() && olagan.length) YZ().havuzuAc();
    alan.innerHTML = yildizKart() + hvSayac(hv.sayac, hv.gun) + (olagan.length ? olagan.map(hvDers).join('')
      : '<div class="od-bos">Soru havuzu hazırlanıyor. Öğretmenlerimiz soruları onayladıkça burada birikecek.</div>');
  }
  // ---- Proje ve Bursluluk (4. sınıf, 2026-12-20) ----  Soru bankası (seviye 'proje' havuzları) + etkinlik merkezi (grup 'proje')
  // Sınav bilgisi: Sivas İl MEM 2026 şartnameleri (proje-bursluluk-4/ARASTIRMA.md). 2027 takvimi açıklanınca güncellenir.
  let projeBol = 'banka', projeOyun = null;
  const PROJE_SINAV = [['Türkçe', 15, 15, 15], ['Matematik', 15, 15, 15], ['Fen Bilimleri', 10, 10, 10], ['Sosyal Bilgiler', 10, 10, 10], ['Din Kültürü', 5, 10, 10], ['İngilizce', 5, 5, 10], ['Toplam', 60, 65, 70], ['Süre (dk)', 100, 100, 120]];
  function projeCiz() {
    if (projeOyun && el('odProjeIc')) return;        // etkinlik sürerken liste yenilenirse oyun kapanmasın
    projeOyun = null;
    const sek = (b, ik, ad, alt) => `<button type="button" data-pbol="${b}" aria-pressed="${projeBol === b}"><i aria-hidden="true">${ik}</i><span><b>${ad}</b><small>${alt}</small></span></button>`;
    alan.innerHTML = `<section class="odp-ust"><h3>Proje ve Bursluluk Hazırlık</h3><p>Proje okulu ve bursluluk sınavlarına adım adım hazırlan: soru çöz, etkinlik yap, yıldız topla.</p>
      <details><summary>Sınavda beni ne bekliyor?</summary><p>Sivas’ta 2026 sınavları <b>6, 7 ve 14 Haziran</b>’da yapıldı. 2027 tarihleri henüz açıklanmadı. Tabloda 2026’daki soru sayıları var:</p>
        <div class="odp-tablo"><table><tr><th>Ders</th><th>Proje AİHL</th><th>Merkez İHO</th><th>Bilişim</th></tr>${PROJE_SINAV.map(r => `<tr><td>${r[0]}</td>${r.slice(1).map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</table></div>
        <p>Sorular 4 seçenekli. Yanlış cevap doğruyu götürmez: <b>boş bırakma!</b></p></details></section>
      <div class="odp-bol">${sek('banka', '📚', 'Soru Bankası', 'Testler ve yanlışlarım')}${sek('etkinlik', '🎯', 'Etkinlik Merkezi', 'Oyna, yıldız topla')}</div><div id="odProjeIc"></div>`;
    if (projeBol === 'etkinlik' && window.ObirEtkinlik) projeOyun = window.ObirEtkinlik.baslat(el('odProjeIc'), {...etkKaynak, liste: () => iste('etkinlik', {grup: 'proje'})}, {yildizKazandi: () => listeGetir(false)}) || true;
    else { el('odProjeIc').innerHTML = '<div class="od-bos">Yükleniyor…</div>'; havuzCiz(); }
  }
  function projeBanka() {
    if (!el('odProjeIc')) return projeCiz();         // hata iletisi ya da başka içerik ekranın yerini aldıysa baştan kur
    if (projeBol !== 'banka') return;
    const l = hv.dersler.filter(d => d.seviye === 'proje');
    if (yVar() && l.length) YZ().havuzuAc();
    el('odProjeIc').innerHTML = hvSayac(hv.sayac, hv.gun) + (l.some(d => d.konular.some(k => k.erken)) ? '<p class="odh-erken-not">📅 <b>İleri konu</b> işareti, okulda henüz işlenmemiş olabilecek soruları gösterir. “Karışık 10 soru” önce işlenen konulardan gelir.</p>' : '') + (l.length ? l.map(hvDers).join('') : '<div class="od-bos">Sorular hazırlanıyor. Çok yakında burada!</div>');
  }
  const HV_DINLEN = 'Bugün 150 soruyu tamamladın, harika bir çalışma! Bugün dinlen; yarın tekrar gel ve yıldız kazanmaya devam et.';
  async function hvSetAc(id, konu, mod, dugme, test) {
    dugme.disabled = true;
    try {
      if (!hv) hv = await iste('havuz');               // öneri kartından açılınca havuz özeti henüz yok
      const c = await iste('havuz_set', {id, konu, mod, test: test || ''});
      if (c.limit) { if (hv) hv.gun = c.gun; await sor('Bugünlük bu kadar', HV_DINLEN, 'Tamam', 'Kapat'); return havuzCiz(true); }
      if (!c.sorular.length) { await sor('Soru kalmadı', mod === 'yanlis' ? 'Tekrar edilecek yanlışın yok.' : 'Bu bölümdeki soruların hepsini çözdün.', 'Tamam', 'Kapat'); return havuzCiz(true); }
      const d = hv.dersler.find(x => x.id === id);
      hs = {id, ad: d ? d.ad : 'Soru havuzu', lgs: !!d && d.seviye === 'lgs', konu, mod, test: test || 0, tekrar: !!c.tekrar, sorular: c.sorular, i: 0,
            cevap: {}, sonuc: null, duz: {}, dsec: null, faz: 'coz', sayac: hv.sayac, gun: c.gun};
      hvAlan.classList.add('acik'); document.body.style.overflow = 'hidden';
      hvCiz();
    } catch (h) { if (h.message) await sor('Açılamadı', h.message, 'Tamam', 'Kapat'); }
    finally { dugme.disabled = false; }
  }
  const hvA = s => s.id + ':' + s.no;
  // faz: coz (cevaplar işaretlenir, kontrol yok) → karne (test bitti) → incele (soru soru; yanlışta ipucu + bir düzeltme)
  function hvCiz() {
    const n = hs.sorular.length, s = hs.sorular[hs.i];
    const isaretli = hs.sorular.filter(x => hs.cevap[hvA(x)]).length;
    const ustBilgi = hs.faz === 'karne' ? 'Sonuç' : hs.faz === 'incele' ? `İnceleme · ${hs.i + 1}/${n}` : `${hs.i + 1}/${n}`;
    const ust = `<div class="odt-ust"><div><a href="sonuc.html" class="ana-logo" aria-label="Portal ana sayfasına dön"><img src="assets/obir-logo-kucuk.svg" alt="Obir"></a><div class="ad">${esc(hs.ad)}<small>${esc(hs.konu || 'Karışık')}${hs.test ? ` · Test ${hs.test}` : ''}${hs.mod === 'yanlis' ? ' · Yanlışlarım' : ''}${hs.tekrar ? ' · Tekrar' : ''} · ${ustBilgi}</small></div><button class="odt-kapat" type="button" data-hv="kapat">Kapat</button></div><div class="odt-cubuk"><i style="width:${(hs.faz === 'coz' ? isaretli : n) / n * 100}%"></i></div></div>`;
    let govde, alt;
    if (hs.faz === 'karne') {
      const l = Object.values(hs.sonuc), dogru = l.filter(x => x.dogruMu).length, yanlis = l.filter(x => !x.dogruMu && !x.bos).length, bos = l.filter(x => x.bos).length;
      const duzeltilecek = hs.sorular.filter(x => !hs.sonuc[hvA(x)].dogruMu && !hs.duz[hvA(x)]).length;
      const y = Math.round(dogru / n * 100), say = l.filter(x => x.sayildi), altin = say.filter(x => x.puan === 2).length;
      govde = `<div class="odt-karne"><div class="odt-halka" style="--y:${y}"><span>${dogru}/${n}</span></div><div><h3>${dogru === n ? 'Hepsi doğru, harika!' : y >= 70 ? 'Çok iyi gidiyorsun' : y >= 50 ? 'İyi iş' : 'Tekrar seni güçlendirir'}</h3><p>${dogru} doğru · ${yanlis} yanlış${bos ? ` · ${bos} boş` : ''}.${hs.mod === 'yanlis' || hs.tekrar ? ' Tekrar çözümleri sayaca girmez.' : ''}</p>${
        altin ? `<p><span class="odh-x-rozet kucuk">★ 2 PUAN</span> ${altin} Altın Soru bildin: yıldız hedefine <b>${say.length + altin} doğru</b> eklendi.</p>` : ''}${
        duzeltilecek ? `<p>${duzeltilecek} soruyu ipucuyla düzeltebilirsin. Düzeltmeler yıldız sayacına eklenmez ama konuyu pekiştirir.</p>` : ''}</div></div>${
        hs.gun && hs.gun.doldu ? `<div class="od-kutu"><b>Bugünlük bu kadar</b>${HV_DINLEN}</div>` : ''}${hvSayac(hs.sayac, hs.gun)}`;
      alt = `<button class="od-btn sade" type="button" data-hv="kapat">Kapat</button><span class="durum"></span>${
        duzeltilecek ? `<button class="od-btn" type="button" data-hv="duzelt">Yanlışlarımı düzelt (${duzeltilecek})</button>` : ''}<button class="od-btn ${duzeltilecek ? 'sade' : 'sari'}" type="button" data-hv="incele">Soruları incele</button>${
        !duzeltilecek && !(hs.gun && hs.gun.doldu) ? `<button class="od-btn sari" type="button" data-hv="yeniset">${hs.mod === 'yanlis' ? 'Yanlışlara devam' : hs.mod === 'test' ? 'Konuya dön' : 'Yeni 10 soru'}</button>` : ''}`;
    } else {
      const a = hvA(s), r = hs.sonuc && hs.sonuc[a], dz = hs.duz[a], inc = hs.faz === 'incele';
      const duzeltebilir = inc && r && !r.dogruMu && !dz;
      const secler = s.sec.map((x, j) => {
        const h = HARF[j]; let c = '', em = '', kapali = false;
        if (!inc) { if (hs.cevap[a] === h) c = ' secili'; }
        else if (r.dogruMu) { kapali = true; if (r.dogru === h) { c = ' dogru'; em = 'Doğru'; } }
        else if (dz) { kapali = true; if (dz.dogru === h) { c = ' dogru'; em = dz.dogruMu ? 'Düzelttin' : 'Doğru cevap'; } else if (dz.c === h) { c = ' yanlis'; em = '2. deneme'; } else if (r.c === h) { c = ' yanlis'; em = 'İlk cevabın'; } }
        else { if (r.c === h) { c = ' yanlis'; em = 'İlk cevabın'; kapali = true; } else if (hs.dsec === h) c = ' secili'; }
        return `<button class="od-sec${c}" type="button" data-hh="${h}"${kapali ? ' disabled' : ` aria-pressed="${(inc ? hs.dsec : hs.cevap[a]) === h}"`}><i>${h}</i><span>${x}</span>${em ? `<em>${em}</em>` : ''}</button>`;
      }).join('');
      let geri = '';
      if (inc && r.dogruMu) geri = `<div class="od-kutu yesil"><b>Doğru!</b>${r.sayildi ? (r.puan === 2 ? 'Altın Soru: yıldız sayacına 2 doğru olarak eklendi.' : 'Yıldız sayacına eklendi.') : 'Bu soruyu daha önce çözdüğün için sayaca eklenmedi.'}</div><div class="od-kutu yesil"><b>Çözüm</b>${r.cozum}</div>`;
      else if (inc && dz) geri = `<div class="od-kutu${dz.dogruMu ? ' yesil' : ''}"><b>${dz.dogruMu ? 'Düzelttin!' : `Doğru cevap ${dz.dogru}`}</b>${dz.dogruMu ? 'İpucunu iyi kullandın. Düzeltmeler yıldız sayacına eklenmez.' : 'Çözümü dikkatle incele; bu soru “Yanlışlarım” bölümünde seni bekliyor.'}</div><div class="od-kutu yesil"><b>Çözüm</b>${dz.cozum}</div>`;
      else if (duzeltebilir) geri = `<div class="od-kutu odh-ipucu"><b>İpucu</b>${esc(r.ipucu || '')}</div><div class="od-kutu"><b>${r.bos ? 'Bu soruyu boş bıraktın' : 'Bir düzeltme hakkın var'}</b>İpucunu okuyup yeni cevabını seç.<br><br><button class="od-btn" type="button" data-hv="duzgonder"${hs.dsec ? '' : ' disabled'}>Düzeltmeyi gönder</button></div>`;
      govde = `<div class="odt-soru${hs.lgs ? ' odh-lgs' : ''}"><div class="kafa"><b>${hs.i + 1}</b><span>${`${s.puan === 2 ? 'Altın Soru' : s.tur === 'baglam' ? 'Bağlam temelli' : 'Kazanım'} · ${esc(s.konu)}`}</span>${s.puan === 2 ? '<em class="odh-x-rozet" title="İlk denemede doğru cevaplarsan 2 doğru sayılır">★ 2 PUAN</em>' : ''}${hs.lgs ? '<em class="odh-lgs-rozet">LGS Seviyesi</em>' : ''}</div>${s.islenir && !(inc && hs.sonuc[hvA(s)].dogruMu) ? `<p class="odh-erken-not">📅 <b>İleri konu:</b> Okulda <b>${hvHafta(s.islenir)}</b> haftasında işlenmesi planlanıyor; henüz görmemiş olabilirsin.${inc ? '' : ' Bilmiyorsan boş bırak: boş soru yanlış sayılmaz, konu işlenince yeniden çözersin.'}</p>` : ''}${s.puan === 2 && !inc ? '<p class="odh-x-not">Bu bir <b>Altın Soru</b>: ilk denemede doğru cevaplarsan yıldız sayacına <b>2 doğru</b> olarak eklenir.</p>' : ''}<div class="odt-govde">
        ${s.metin || s.gorsel || s.grafik || s.resim ? `<div class="odh-m">${s.metin}${s.resim && /^[A-Za-z0-9+/=]+$/.test(s.resim) ? `<button type="button" class="odh-rz" aria-label="Yakınlaştır"><img src="data:image/jpeg;base64,${s.resim}" alt="${esc(s.galt || '')}"></button>` : ''}${s.gorsel ? `<button type="button" class="odh-rz odh-rzg" aria-label="Görseli yakınlaştır"><img class="odh-g" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(s.gorsel).replace(/'/g, '%27')}" alt="${esc(s.galt || '')}"></button>` : ''}${s.grafik ? hvGrafik(s.grafik) : ''}</div>` : ''}
        <div class="odt-kok odh-kok">${s.kok}</div><div class="od-secler odh-secler">${secler}</div>${geri}</div></div>`;
      const nokta = `<div class="odh-nokta">${hs.sorular.map((x, j) => { const rr = hs.sonuc && hs.sonuc[hvA(x)], d2 = hs.duz[hvA(x)];
        const c = !inc ? (hs.cevap[hvA(x)] ? ' dolu' : '') : rr.dogruMu ? ' dogru' : d2 ? (d2.dogruMu ? ' duzeldi' : ' yanlis') : ' yanlis';
        return `<button type="button" class="${c}${j === hs.i ? ' simdi' : ''}" data-hgit="${j}" aria-label="${j + 1}. soru">${j + 1}</button>`; }).join('')}</div>`;
      const geriB = hs.i > 0 ? '<button class="od-btn sade" type="button" data-hv="geri">Önceki</button>' : '<span></span>';
      if (!inc) alt = nokta + `<div class="odh-altsira">${geriB}<span class="durum" id="odhDurum" role="status">${isaretli}/${n} işaretlendi</span>${hs.i < n - 1
        ? '<button class="od-btn sari" type="button" data-hv="ileri">Sonraki soru</button>' : `<button class="od-btn" type="button" data-hv="bitir">Testi bitir</button>`}</div>`;
      else alt = nokta + `<div class="odh-altsira">${geriB}<span class="durum" id="odhDurum" role="status"></span>${hs.i < n - 1
        ? `<button class="od-btn sari" type="button" data-hv="ileri">${hs.sadeceYanlis ? 'Sonraki yanlış' : 'Sonraki soru'}</button>` : '<button class="od-btn sari" type="button" data-hv="karne">Sonuca dön</button>'}</div>`;
    }
    hvAlan.innerHTML = ust + `<div class="odt-ic">${govde}</div><div class="odt-alt"><div class="${hs.faz === 'karne' ? '' : 'odh-alt'}">${alt}</div></div>`;
  }
  function hvYildiz(kalemler, sayac, onceki) {
    if (!yVar()) return;
    const eski = {}; yodev('havuz').forEach(k => eski[k.k] = k.y);
    const once = ydonem();
    veri.yildiz.kalemler = ykal().filter(k => !k.k.startsWith('havuz:')).concat(kalemler);
    const yeni = kalemler.filter(k => !eski[k.k]);
    if (yeni.length) {
      const v = yOku(); if (v) { yeni.forEach(k => v.g[k.k] = k.y); yYaz(v); }
      const sonra = ydonem();
      YZ().bildir({kalemler: yeni, once, sonra, baslik: 'Havuz yıldızı!'}).then(() => ySeviye(v, sonra));
    } else if (onceki && sayac.bugun > onceki.bugun && sayac.bugun >= sayac.gunluk) YZ().pop('Bugünkü havuz yıldızların tamam. Yarın yeniden!');
  }
  function hvKapat() {
    if (!hs) return;
    hs = null; hvAlan.classList.remove('acik'); hvAlan.innerHTML = ''; document.body.style.overflow = '';
    if (veri && (acikSekme === 'havuz' || acikSekme === 'proje')) havuzCiz(true);
    if (veri) { listeGetir(false); oneriGetir(); }     // çözülen sorular programdan düşsün; gelişen konu önerilerden çıksın
  }
  const hvYeniden = () => { const y = hvAlan.scrollTop; hvCiz(); hvAlan.scrollTop = y; };
  const hvGit = i => { hs.i = i; hs.dsec = null; hvCiz(); hvAlan.scrollTop = 0; };
  hvAlan.addEventListener('click', async e => {
    const rz = e.target.closest('.odh-rz'); if (rz) { rz.classList.toggle('buyuk'); return; }      // soru resmi: dokununca büyür (2026-12-15)
    if (!hs) return;
    const nb = e.target.closest('[data-hgit]');
    if (nb && hs.faz !== 'karne') { const j = +nb.dataset.hgit; if (hs.sadeceYanlis) { hs.sadeceYanlis = false; } return hvGit(j); }
    const b = e.target.closest('[data-hh],[data-hv]'); if (!b || b.disabled) return;
    if (b.dataset.hh) {
      const a = hvA(hs.sorular[hs.i]);
      if (hs.faz === 'coz') { hs.cevap[a] = hs.cevap[a] === b.dataset.hh ? undefined : b.dataset.hh; if (!hs.cevap[a]) delete hs.cevap[a]; }
      else if (hs.faz === 'incele') hs.dsec = hs.dsec === b.dataset.hh ? null : b.dataset.hh;
      return hvYeniden();
    }
    const g = b.dataset.hv, n = hs.sorular.length;
    if (g === 'kapat') {
      if (hs.faz === 'coz' && Object.keys(hs.cevap).length && !await sor('Test bitmedi', 'Testi bitirmeden çıkarsan işaretlediğin cevaplar kaydedilmez. Çıkmak istiyor musun?', 'Çık', 'Teste dön')) return;
      return hvKapat();
    }
    // incelemede "Sonraki yanlış": yalnız düzeltilecek sorular arasında dolaşır
    const sonrakiYanlis = i => { for (let j = i + 1; j < n; j++) { const r = hs.sonuc[hvA(hs.sorular[j])]; if (!r.dogruMu && !hs.duz[hvA(hs.sorular[j])]) return j; } return -1; };
    if (g === 'ileri') { if (hs.faz === 'incele' && hs.sadeceYanlis) { const j = sonrakiYanlis(hs.i); if (j < 0) { hs.faz = 'karne'; hs.sadeceYanlis = false; return hvGit(0); } return hvGit(j); } return hvGit(Math.min(hs.i + 1, n - 1)); }
    if (g === 'geri') return hvGit(Math.max(hs.i - 1, 0));
    if (g === 'karne') { hs.faz = 'karne'; hs.sadeceYanlis = false; return hvGit(0); }
    if (g === 'incele') { hs.faz = 'incele'; hs.sadeceYanlis = false; return hvGit(0); }
    if (g === 'duzelt') { const j = sonrakiYanlis(-1); if (j < 0) return; hs.faz = 'incele'; hs.sadeceYanlis = true; return hvGit(j); }
    if (g === 'yeniset') { const {id, konu, mod, test} = hs; hvKapat(); return mod === 'test' ? undefined : hvSetAc(id, konu, mod, b, test); }
    if (g === 'bitir') {
      const bos = hs.sorular.filter(x => !hs.cevap[hvA(x)]).length;
      if (bos && !await sor('Boş soru var', `${bos} soruyu boş bıraktın. Boş sorular sayılmaz; sonra ipucuyla cevaplayabilirsin. Testi yine de bitirmek istiyor musun?`, 'Testi bitir', 'Teste dön')) return;
      if (bos === n) return;
      const benim = hs; b.disabled = true;
      try {
        const c = await iste('havuz_bitir', {cevaplar: JSON.stringify(hs.sorular.map(x => ({id: x.id, no: x.no, c: hs.cevap[hvA(x)] || ''})))});
        if (hs !== benim) return;
        const onceki = hs.sayac;
        hs.sonuc = {}; c.sonuc.forEach(r => { hs.sonuc[r.id + ':' + r.no] = r; });
        hs.sayac = c.sayac; hs.gun = c.gun; hs.faz = 'karne'; hs.i = 0;
        if (hv) { hv.sayac = c.sayac; hv.gun = c.gun; }
        hvCiz(); hvAlan.scrollTop = 0;
        hvYildiz(c.yildiz, c.sayac, onceki);
        if (c.gun && c.gun.doldu) setTimeout(() => { if (hs === benim) sor('Bugünlük bu kadar', HV_DINLEN, 'Tamam', 'Kapat'); }, 1800);
      } catch (h) { if (h.message && hs === benim) { const d = el('odhDurum'); if (d) { d.textContent = h.message; d.classList.add('hata'); } b.disabled = false; } }
      return;
    }
    if (g === 'duzgonder' && hs.dsec) {
      const benim = hs, s = hs.sorular[hs.i], sec = hs.dsec; b.disabled = true;
      try {
        const c = await iste('havuz_duzelt', {id: s.id, no: s.no, c: sec});
        if (hs !== benim) return;
        hs.duz[hvA(s)] = {...c, c: sec}; hs.dsec = null; hvYeniden();
      } catch (h) { if (h.message && hs === benim) { const d = el('odhDurum'); if (d) { d.textContent = h.message; d.classList.add('hata'); } b.disabled = false; } }
    }
  });

  // ---- canlı yarışma (yarisma-sekme.js) ----  Bütün sınıflar ilanları görür; odaya yalnız kendi sınıfınınkinden girilir (sunucu denetler)
  const yarVar = () => !!(window.ObirYarisma && veri && oturum !== 'ornek' && veri.havuzSinif);
  const yarSecenek = () => { const benim = nesil; return {sinif: veri.havuzSinif, jeton: () => benim === nesil ? oturum : 'bitti', jetonYaz: j => { if (benim === nesil) oturum = j; }, kapandi: bitti => { if (benim === nesil && bitti) listeGetir(true); }}; };
  // ---- ana sayfada yarışma duyurusu (2026-12-28) ----  Öğrencinin kendi sınıfının sıradaki yarışması, geri sayımla; yarışma yoksa görünmez
  el('odSekmeler').insertAdjacentHTML('afterend', '<section id="odYar" aria-label="Canlı yarışma duyurusu" hidden></section>');
  const yarAlan = el('odYar'); let yd = null;
  function yarKapat() { if (yd) { clearInterval(yd.z); yd = null; } yarAlan.hidden = true; yarAlan.innerHTML = ''; }
  async function yarDuyuru() {
    if (!yarVar()) { yarKapat(); return; }
    const benim = nesil; let y;
    try { y = (await window.ObirYarisma.iste(yarSecenek(), 'ozet')).yarisma; } catch (_) { return; }
    if (benim !== nesil || !veri) return;
    yarKapat();
    if (!y || y.evre === 'son') return;
    const Y = window.ObirYarisma, bas = performance.now(), [yl, ay, gn] = y.bas.slice(0, 10).split('-').map(Number), bg = gun(veri.bugun);
    const fark = Math.round((new Date(yl, ay - 1, gn, 12) - new Date(bg.getFullYear(), bg.getMonth(), bg.getDate(), 12)) / 86400000);
    const ne = fark === 0 ? 'Bugün' : fark === 1 ? 'Yarın' : Y.gunYaz(y.bas) + ' günü';
    yarAlan.innerHTML = `<div class="yd"><div class="yd-yuz">${window.ObirLogo.yuz()}</div><div class="yd-yazi"><small>🏆 Canlı yarışma</small><h3>${+y.sinif}. sınıflar yarışıyor!</h3><p>${ne} saat <b>${Y.saatte(y.bas)}</b> · ${+y.soru} soru · Bitiren herkes yıldız kazanır ⭐</p></div><div class="yd-say" role="timer" aria-label="Yarışmaya kalan süre"></div><button type="button" class="yd-git"></button></div>`;
    const sayac = yarAlan.querySelector('.yd-say'), dugme = yarAlan.querySelector('.yd-git'), ben = yd = {son: performance.now()};
    const ciz = () => {
      const k = y.kalan - (performance.now() - bas), s = Math.max(0, Math.floor(k / 1000)), acik = y.hazir && k <= y.kapi * 1000;
      sayac.innerHTML = k > 0 ? [...(s >= 86400 ? [['gün', s / 86400]] : []), ['saat', s / 3600 % 24], ['dakika', s / 60 % 60], ['saniye', s % 60]].map(x => `<div><b>${String(Math.floor(x[1])).padStart(2, '0')}</b>${x[0]}</div>`).join('') : '<strong>Yarışma başladı!</strong>';
      const yazi = acik ? 'Yarışmaya gir' : 'Yarışma sayfasına git'; if (dugme.textContent !== yazi) dugme.textContent = yazi;
      yarAlan.firstChild.classList.toggle('acik', acik);
      if (!document.hidden && performance.now() - ben.son > (acik ? 60000 : 300000)) { ben.son = performance.now(); yarDuyuru(); }   // saat değişirse ya da yarışma biterse
    };
    dugme.onclick = () => sekme('yarisma');
    ciz(); yd.z = setInterval(ciz, 1000); yarAlan.hidden = false;
  }
  // ---- Etkinlikler (etkinlik.js, 2026-12-15) ----  Cevaplar sunucuda denetlenir; istasyon yıldızı liste yenilenince kutlanır
  const etkVar = () => !!(window.ObirEtkinlik && veri && oturum !== 'ornek' && veri.etkinlikVar);
  const projeVar = () => !!(veri && oturum !== 'ornek' && veri.projeVar);
  const etkKaynak = {
    liste: () => iste('etkinlik'),
    istasyon: async (u, s) => (await iste('etkinlik_ist', {u, s})).istasyon,
    kontrol: (u, s, k, c) => iste('etkinlik_kontrol', {u, s, k, c: JSON.stringify(c)}),
    bitir: (u, s) => iste('etkinlik_bitir', {u, s})
  };
  // ---- Yazılıya Hazırlanıyorum (yazili.js, 2026-12-21) ----  Puanlama sunucuda; ölçütler ve örnek cevaplar bitmeden gelmez
  const yazVar = () => !!(window.ObirYazili && veri && oturum !== 'ornek' && veri.yaziliVar);
  const yazKaynak = {
    liste: () => iste('yazili'), ac: c => iste('yazili_ac', {c}), gun: (ders, t) => iste('yazili_gun', {ders, t}),
    taslak: (c, a, s) => iste('yazili_taslak', {c, a, s: JSON.stringify(s)}),
    bitir: (c, s) => iste('yazili_bitir', {c, s: JSON.stringify(s)}), duzelt: (c, s) => iste('yazili_duzelt', {c, s: JSON.stringify(s)})
  };
  function listeCiz() {
    el('odSekmeYaz').hidden = !yazVar();
    if (yazVar() && yVar()) YZ().yaziliyiAc();
    if (acikSekme === 'yazili' && yazVar()) { if (!yazOyun) yazOyun = window.ObirYazili.baslat(alan, yazKaynak, {bitti: () => listeGetir(false)}); return; }
    el('odSekmeEtk').hidden = !etkVar();
    if (etkVar() && yVar()) YZ().etkinligiAc();
    if (acikSekme === 'etkinlik' && etkVar()) { if (!etkOyun) etkOyun = window.ObirEtkinlik.baslat(alan, etkKaynak, {yildizKazandi: () => listeGetir(false)}); return; }
    el('odSekmeDers').hidden = !(veri.dersler.length || Object.keys(veri.devam).length);
    el('odSekmeHavuz').hidden = !veri.havuzSinif;
    const yar = yarVar(); el('odSekmeYar').hidden = !yar;
    el('odSekmeProje').hidden = !projeVar();
    if (acikSekme === 'havuz') { havuzCiz(); return; }
    if (acikSekme === 'proje' && projeVar()) { projeCiz(); return; }
    [['odSayiP', yeniProgram().length], ['odSayiT', bekleyenOnline().length], ['odSayiK', bekleyenKitap().length]].forEach(([i, n]) => { el(i).hidden = !n; el(i).textContent = n; });
    if (acikSekme === 'yarisma' && yar) { window.ObirYarisma.sekme(alan, yarSecenek()); return; }
    if (acikSekme === 'ders') { alan.innerHTML = dersCiz(); return; }
    if (acikSekme === 'program') { alan.innerHTML = programCiz(); return; }
    const kt = acikSekme === 'kitap', hepsi = kt ? veri.kitap : veri.online, kart = kt ? kitapKart : testKart, biten = kt ? kitaplar : testler;
    const guncel = hepsi.filter(o => !o.gecmis);
    const bos = !hepsi.length ? (kt ? 'Henüz kitap ödevi verilmedi.' : 'Henüz test verilmedi.')
      : `Şu an ${kt ? 'güncel kitap ödevin' : 'açık testin'} yok. Eskiler aşağıda, “Geçmiş ödevler” bölümünde.`;
    alan.innerHTML = yildizKart() + ozet() + haftalar(guncel, kart, biten(guncel), bos) + gecmisBolum(kt ? 'kitap' : 'test', hepsi.filter(o => o.gecmis), kart, biten);
  }
  alan.addEventListener('click', e => { const b = e.target.closest('[data-ac]'); const pb = e.target.closest('[data-prog]'); if (b) testAc(b.dataset.ac, b); else if (e.target.closest('[data-dgun]')) { dersGun = +e.target.closest('[data-dgun]').dataset.dgun; listeCiz(); alan.querySelector(`[data-dgun="${dersGun}"]`).focus({preventScroll: true}); } else if (e.target.closest('[data-gun]')) { const x = e.target.closest('[data-gun]').dataset.gun; seciliGun = x; listeCiz(); alan.querySelector(`[data-gun="${x}"]`).focus({preventScroll: true}); } else if (pb) programAc(pb.dataset.prog, pb); else if (e.target.closest('[data-rnd]')) el('rndAc').click(); else if (e.target.closest('[data-yenile]')) listeGetir(false); });

  alan.addEventListener('click', e => {
    if (e.target.closest('[data-yildiz-kural]') && yVar()) YZ().kurallar(ydonem());
    const h = e.target.closest('[data-hvset]'); if (h && !h.disabled) hvSetAc(h.dataset.hvset, h.dataset.konu || '', h.dataset.mod || 'yeni', h, +h.dataset.test || 0);
    if (e.target.closest('[data-hvyenile]')) havuzCiz(true);
    const pb = e.target.closest('[data-pbol]'); if (pb && pb.dataset.pbol !== projeBol) { projeBol = pb.dataset.pbol; projeOyun = null; projeCiz(); }
  });

  async function listeGetir(uyar) {
    try {
      const c = await iste('liste');
      if (!c.acik) { el('odSekmeler').style.display = 'none'; return; }
      veri = {program: [], dersler: [], devam: {}, ...c};
      el('odSekmeler').style.display = '';
      listeCiz();
      yarDuyuru();                                     // beklenmez: duyuru kartı öteki pencereleri geciktirmesin
      if (uyar) oneriGetir();
      const benim = nesil;
      await yildizBildir();                            // yıldız ekranları önce, bekleyen ödev penceresi sonra
      if (benim !== nesil || !veri) return;
      await programDusBildir();                        // portalda çözülen sorular programdan düştüyse
      if (benim !== nesil || !veri) return;
      await duyuruBildir();                            // bir kerelik duyuru (programdan düşme kuralı)
      if (benim !== nesil || !veri) return;
      if (uyar && (bekleyenOnline().length || bekleyenKitap().length || yeniProgram().length)) uyariAc();
    } catch (h) {
      if (!h.message) return;
      el('odSekmeler').style.display = '';
      alan.innerHTML = `<div class="od-bos">${esc(h.message)}<br><br><button class="od-btn sade" type="button" data-yenile>Tekrar dene</button></div>`;
    }
  }

  // ---- pencereler ----
  // Bir kerelik duyuru: aynı haftada başka günden düşme (2026-12-08). Yalnız günlük programı olana, her cihazda bir kez, 20 Aralık'a kadar.
  function duyuruBildir() {
    const an = 'obir-duyuru-programdus';
    if (!veri || veri.bugun > '2026-12-20' || !gunlukProgram()) return;
    try { if (localStorage.getItem(an)) return; localStorage.setItem(an, '1'); } catch (_) { return; }
    pencere.innerHTML = `<h2>📌 Programında yenilik</h2><p>Online testte ve soru havuzunda çözdüğün sorular programından düşer.</p>
      <p>Artık o gün programında o ders yoksa, sorular <b>aynı haftada o dersin olduğu başka bir günden</b> düşer. Örneğin bugün programında matematik yoksa, çözdüğün matematik soruları haftanın matematik olan gününden düşer. Hiçbir sorun boşa gitmez!</p>
      <div class="od-dugmeler"><button class="od-btn sari" type="button" data-p="git">Programımı gör</button><button class="od-btn sade" type="button" data-p="kapat">Tamam</button></div>`;
    return new Promise(coz => {
      pencere.onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; if (b.dataset.p === 'git') git = true; pencere.close(); };
      let git = false;
      pencere.addEventListener('close', () => { if (git) sekme('program'); coz(); }, {once: true});
      pencere.showModal();
    });
  }
  function uyariAc() {
    const o = bekleyenOnline(), k = bekleyenKitap(), pr = yeniProgram(), n = o.length + k.length;
    const hedef = o.length ? 'test' : k.length ? 'kitap' : 'program';
    pencere.innerHTML = `<h2>${!n ? 'Yeni çalışma programın hazır' : (n === 1 ? 'Bekleyen bir ödevin' : `Bekleyen ${n} ödevin`) + (pr.length ? ' ve yeni programın var' : ' var')}</h2><ul>${
      o.map(x => `<li>${esc(x.ders)}: ${esc(x.baslik)}<small>${haftaYaz(hafta(x.bitis))} ödev haftası</small><small>${x.soru} soruluk test · Son gün ${bitisYaz(x.bitis)}</small></li>`).join('')}${
      k.map(x => `<li>${esc(x.kitap)}<small>${haftaYaz(hafta(x.kontrol))} ödev haftası</small><small>${esc(x.bolum)} · Kontrol ${tarih(x.kontrol)}</small></li>`).join('')}${
      pr.map(x => `<li>${esc(x.baslik)}<small>${haftaYaz(x.hafta)} · Rehberlik</small></li>`).join('')}</ul>
      <div class="od-dugmeler"><button class="od-btn sari" type="button" data-p="git">${{test: 'Testlere git', kitap: 'Kitap ödevlerine git', program: 'Programı gör'}[hedef]}</button><button class="od-btn sade" type="button" data-p="kapat">Sonra</button></div>`;
    pencere.onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; pencere.close(); if (b.dataset.p === 'git') sekme(hedef); };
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
      t.sayfaUrl = [];
      if (t.bilgi.sayfa) sayfalariGetir(t);
      if (!t.sonuc) { const ilk = t.sorular.findIndex((_, i) => !t.cevap[i+1]); t.i = ilk < 0 ? 0 : ilk; }
      else t.i = -1;                                   // -1: sonuç özeti
      test.classList.add('acik');
      document.body.style.overflow = 'hidden';
      testCiz();
    } catch (h) {
      if (h.message) await sor('Test açılamadı', h.message, 'Tamam', 'Kapat');
    } finally { if (dugme) dugme.disabled = false; }
  }
  // sayfalı test: görseller bir kez indirilir
  async function sayfalariGetir(benim) {
    // soru biçiminde önce bulunduğu soru, sonra ötekiler
    const sira = Array.from({length: benim.bilgi.sayfa}, (_, i) => i);
    if (benim.bilgi.bicim === 'soru') { await null; const b = Math.max(0, benim.i); sira.splice(b, 1); sira.unshift(b); }
    for (const i of sira) {
      for (let d = 0; d < 3 && t === benim && !benim.sayfaUrl[i]; d++) {
        try {
          const v = new FormData(); v.append('oturum', oturum); v.append('id', benim.id); v.append('n', i + 1);
          const r = await fetch('odev-dosya.php', {method: 'POST', body: v, cache: 'no-store'});
          if (await oturumHatasiMi(r)) return;
          if (!r.ok) throw new Error();
          const u = URL.createObjectURL(await r.blob());
          if (t !== benim) return URL.revokeObjectURL(u);
          benim.sayfaUrl[i] = u;
        } catch (_) { await new Promise(b => setTimeout(b, 900 * (d + 1))); }
      }
      if (t !== benim) return;
      if (benim.bilgi.bicim === 'soru') { if (benim.i === i) { const k = el('otq'); if (k) k.innerHTML = soruResmi(i); } continue; }
      const f = el('ots' + i);
      if (f) f.innerHTML = benim.sayfaUrl[i] ? `<img src="${benim.sayfaUrl[i]}" alt="Test, ${i + 1}. sayfa">` : '<div class="od-bos">Sayfa yüklenemedi. Testten çıkıp tekrar girin; cevapların kayıtlı.</div>';
    }
  }
  const soruResmi = i => t.sayfaUrl[i] ? `<img src="${t.sayfaUrl[i]}" alt="${i + 1}. soru">` : '<div class="od-bos">Yükleniyor…</div>';
  const soruBicim = () => t.bilgi.bicim === 'soru';
  const sayfaKutu = () => t.bilgi.sayfa && !soruBicim() ? `<div class="ots" id="ots"><div class="ots-ust"><span>Test sayfaları</span><button type="button" data-buyut>${t.buyut ? 'Küçült' : 'Büyüt'}</button></div><div class="ots-ic${t.buyut ? ' buyuk' : ''}" id="otsIc">${
    Array.from({length: t.bilgi.sayfa}, (_, i) => `<figure id="ots${i}">${t.sayfaUrl[i] ? `<img src="${t.sayfaUrl[i]}" alt="Test, ${i + 1}. sayfa">` : '<div class="od-bos">Yükleniyor…</div>'}</figure>`).join('')}</div></div>` : '';
  async function testKapat() {
    clearTimeout(zaman);
    if (t && !t.sonuc && t.degisti) {
      await kaydet();
      if (t && t.degisti && !await sor('Kaydedilemedi', 'Son cevapların kaydedilemedi. Yine de çıkmak istiyor musun?', 'Çık', 'Testte kal')) return;
    }
    ekraniKapat();
    if (veri) listeGetir(false);
  }
  function ekraniKapat() { if (t && t.sayfaUrl) t.sayfaUrl.forEach(u => u && URL.revokeObjectURL(u)); t = null; test.classList.remove('acik'); test.innerHTML = ''; document.body.style.overflow = ''; }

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
    const harfli = t.bilgi.sayfa && s.sec.every((x, j) => x === HARF[j]);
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
    } else govde = `<div class="od-secler${harfli ? ' yan' : ''}">` + s.sec.map((x, j) => {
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
      return `<button class="od-sec${c}" type="button" data-h="${h}"${kapali ? ' disabled' : ''}${!r ? ` aria-pressed="${t.cevap[i+1] === h}"` : ''}><i>${h}</i>${harfli ? '' : `<span>${bicim(x)}</span>`}${em ? `<em>${em}</em>` : ''}</button>`;
    }).join('') + '</div>';
    let alt = '';
    if (r) {
      // ipucu yoksa (öğretmenin görselle yüklediği testlerde ipucu sonradan eklenir) genel bir yol gösterilir
      const ipucu = (r.hatirlatma || '').trim();
      const genel = s.tip === 'acik' ? 'Soruyu yeniden oku ve senden tam olarak ne istendiğini belirle. Cevabını, istenen her parçayı karşılayacak şekilde tam cümleyle yaz.'
        : 'Soruyu acele etmeden baştan oku. Soru kökündeki “değildir, yanlıştır, ulaşılamaz” gibi ifadelere dikkat et. Şıkları tek tek ele; iki şık arasında kaldıysan ikisini de soruyla yeniden karşılaştır.';
      if (hatali && !r.duzeldi) alt += `<div class="od-kutu"><b>Tekrar et: ${esc(r.kazanim)}</b>${ipucu ? `İpucu: ${esc(ipucu)}` : esc(genel)}</div>`;
      if (r.cozum) alt += `<div class="od-kutu yesil"><b>${s.tip === 'acik' ? 'Örnek cevap' : 'Çözüm'}</b>${esc(r.cozum)}</div>`;
      if (acikDuzelt) alt += `<div class="od-kutu"><b>Bir düzeltme hakkın var</b>${ipucu ? 'İpucunu okuyup yeni cevabını ver.' : 'Yukarıdakileri düşünüp yeni cevabını ver.'}<br><br><button class="od-btn" type="button" id="odtDuzelt"${t.duzelt ? '' : ' disabled'}>Düzeltmeyi gönder</button></div>`;
      else if (hatali && r.duzeltme && !r.duzeldi && !t.sonuc.cevaplarAcik) alt += `<div class="od-kutu">Düzeltme hakkını kullandın. Doğru cevap ${bitisYaz(t.sonuc.bitis)} itibarıyla açılacak.</div>`;
    }
    return `<div class="odt-soru"><div class="kafa"><b>${i+1}</b><span>Soru ${i+1} / ${t.sorular.length}</span></div><div class="odt-govde">
      ${s.metin ? `<div class="odt-metin${/\[\[/.test(s.metin) ? ' numarali' : ''}">${bicim(s.metin)}</div>` : ''}${soruBicim() ? `<button type="button" class="otq" id="otq" aria-label="Yakınlaştır">${soruResmi(i)}</button>` : t.bilgi.sayfa ? '' : `<div class="odt-kok">${bicim(s.kok)}</div>`}${govde}${alt}</div></div>`;
  }
  function ozetGovde() {
    const s = t.sonuc, tekrar = {};
    s.satir.forEach((r, i) => { if (['yanlis', 'bos', 'yarim'].includes(r.durum) && !r.duzeldi) (tekrar[r.kazanim] = tekrar[r.kazanim] || []).push(i+1); });
    const ks = Object.keys(tekrar);
    const bas = s.yuzde === null ? 'Cevapların bize ulaştı' : s.yuzde === 100 ? 'Hepsi doğru, harika!' : s.yuzde >= 70 ? 'Çok iyi iş çıkardın' : s.yuzde >= 50 ? 'İyi gidiyorsun' : 'Tekrarla daha iyi olacak';
    return `<div class="odt-karne"><div class="odt-halka" style="--y:${s.yuzde || 0}"><span>${s.yuzde === null ? '–' : '%' + s.yuzde}</span></div><div><h3>${bas}</h3><p>${s.dogru} doğru · ${s.yarim ? s.yarim + ' yarım · ' : ''}${s.yanlis} yanlış · ${s.bos} boş</p>${s.duzeltilen ? `<p>${s.duzeltilen} soru düzelttin: %${s.ilkYuzde} → %${s.yuzde}</p>` : ''}${s.bekliyor ? `<p>${s.bekliyor} yazılı cevabın değerlendiriliyor; başarı yüzden sonra güncellenir.</p>` : ''}</div></div>
      ${yildizOzet(s)}${ks.length ? `<div class="odt-tekrar"><h4>Tekrar etmen gereken kazanımlar</h4><ul>${ks.map(k => `<li>${esc(k)}<small>${tekrar[k].join(', ')}. soru</small></li>`).join('')}</ul></div>
      <p class="od-kutu">${s.cevaplarAcik ? 'Soru numaralarına dokunarak doğru cevapları ve çözümleri görebilirsin.' : `Kırmızı ve gri numaralara dokun: her yanlış ya da boş soru için bir düzeltme hakkın var (açık uçlu sorular hariç). Düzelttiğin her soru yarım puan kazandırır. Doğru cevapların tamamı ${bitisYaz(s.bitis)} itibarıyla açılacak.`}</p>` : ''}`;
  }
  function testCiz(yukari = true) {
    const eskiK = el('otsIc'), kx = eskiK ? [eskiK.scrollTop, eskiK.scrollLeft] : t.kaydir;
    if (kx) t.kaydir = kx;
    const n = t.sorular.length, son = t.i === n - 1;
    const dolu = t.sonuc ? n : harfSayisi();
    const alt = t.sonuc
      ? `<button class="od-btn sade" type="button" data-g="geri"${t.i < 0 ? ' disabled' : ''}>${t.i === 0 ? 'Özet' : 'Geri'}</button><span class="durum"></span><button class="od-btn" type="button" data-g="ileri"${son ? ' disabled' : ''}>${t.i < 0 ? 'Soruları incele' : 'İleri'}</button>`
      : `<button class="od-btn sade" type="button" data-g="geri"${t.i === 0 ? ' disabled' : ''}>Geri</button><span class="durum" id="odtDurum" role="status"></span>${
        son || harfSayisi() === n ? '<button class="od-btn sari" type="button" data-g="bitir">Testi bitir</button>' : ''}${son ? '' : '<button class="od-btn" type="button" data-g="ileri">İleri</button>'}`;
    test.innerHTML = `<div class="odt-ust"><div><a href="sonuc.html" class="ana-logo" aria-label="Portal ana sayfasına dön"><img src="assets/obir-logo-kucuk.svg" alt="Obir"></a><div class="ad">${esc(t.bilgi.baslik)}<small id="odtSay">${esc(t.bilgi.ders)} · ${t.sonuc ? 'Sonuç' : `${harfSayisi()}/${n} cevaplandı`}</small></div><button class="odt-kapat" type="button" data-g="kapat">${t.sonuc ? 'Kapat' : 'Kaydet ve çık'}</button></div><div class="odt-cubuk"><i style="width:${dolu / n * 100}%"></i></div></div>
      <div class="odt-ic"><div class="odt-nolar">${nolar()}</div>${t.i < 0 ? ozetGovde() : sayfaKutu() + soruGovde(t.i)}${t.bilgi.kaynak ? `<p class="odt-kaynak">Kaynak: ${esc(t.bilgi.kaynak)}</p>` : ''}</div><div class="odt-alt"><div>${alt}</div></div>`;
    if (yukari && (!t.bilgi.sayfa || soruBicim())) test.scrollTop = 0;
    if (yukari && t.bilgi.sayfa && t.i < 0) test.scrollTop = 0;
    if (el('otsIc') && t.kaydir) { el('otsIc').scrollTop = t.kaydir[0]; el('otsIc').scrollLeft = t.kaydir[1]; }
  }
  function git(i) { t.i = i; t.duzelt = null; testCiz(); }

  test.addEventListener('click', async e => {
    if (!t) return;
    const no = e.target.closest('[data-no]'), sec = e.target.closest('.od-sec'), g = e.target.closest('[data-g]');
    if (e.target.closest('#otq')) { el('otq').classList.toggle('buyuk'); return; }
    if (e.target.closest('[data-buyut]')) { t.buyut = !t.buyut; const k = el('otsIc'); k.classList.toggle('buyuk', t.buyut); e.target.closest('[data-buyut]').textContent = t.buyut ? 'Küçült' : 'Büyüt'; return; }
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
      try { const c = await iste('duzelt', {id: t.id, soru: t.i + 1, cevap: t.duzelt}); const eski = t.sonuc; t.sonuc = c.sonuc; t.duzelt = null; testCiz(false); yildizDuzelt(t.id, eski, c.sonuc); }
      catch (h) { if (h.message && t) { await sor('Gönderilemedi', h.message, 'Tamam', 'Kapat'); b.disabled = false; } }
      return;
    }
    if (!g || g.disabled) return;
    if (g.dataset.g === 'geri') git(t.i - 1);
    else if (g.dataset.g === 'ileri') git(t.i + 1);
    else if (g.dataset.g === 'kapat') testKapat();
    else if (g.dataset.g === 'bitir') bitir(g);
    else if (g.dataset.g === 'kutlama') yildizKutla(t.id, t.sonuc, true);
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
      yildizKutla(t.id, t.sonuc);
    } catch (h) { if (h.message && t) { durumYaz(h.message, true); b.disabled = false; } }
  }
  pencere.addEventListener('cancel', () => {});
  document.addEventListener('visibilitychange', () => { if (document.hidden && t && !t.sonuc && t.degisti) kaydet(); });
  window.addEventListener('beforeunload', e => { if (t && !t.sonuc && t.degisti) e.preventDefault(); });

  // ---- giriş / çıkış ----
  function temizle() {
    if (window.ObirYarisma) window.ObirYarisma.odaKapat();
    yarKapat();                                      // önceki öğrencinin geri sayımı kalmasın
    nesil++; oturum = ''; veri = null; seciliGun = null; dersGun = 0; clearTimeout(zaman); hvKapat(); hv = null; oneri = null; onAlan.hidden = true; onAlan.innerHTML = '';
    if (pencere.open) pencere.close();
    if (YZ() && YZ().temizle) YZ().temizle();        // önceki öğrencinin yıldız ekranları kalmasın
    ekraniKapat(); alan.innerHTML = ''; programKapat(); el('odSayiT').hidden = el('odSayiK').hidden = el('odSayiP').hidden = true;
    el('odSekmeler').style.display = 'none'; sekme('deneme');
  }
  window.addEventListener('obir-giris', e => { temizle(); oturum = e.detail || ''; if (oturum) listeGetir(true); });
  window.addEventListener('obir-cikis', temizle);
  // sonuc.html?ornek=1: örnek giriş bu dosya yüklenmeden (defer) yapılmış olabilir; olay kaçtıysa burada başlat
  try { if (typeof ornekMod !== 'undefined' && ornekMod && panel.classList.contains('acik') && !oturum) { oturum = 'ornek'; listeGetir(true); } } catch (_) {}
})();
