/* "Örnek öğrenciyle dene" için ödev portalının sahte sunucusu. Yalnız örnek modda yüklenir (odev.js), hiçbir istek ağa gitmez.
   Ela Demirtaş (6-A): bu haftanın testleri, kitap ödevleri, çalışma programı, soru havuzu, öneriler ve yıldızlar. Tarihler bugüne göre kurulur.
   window.ObirOrnek(islem, alanlar) → sunucunun döndüreceği biçimde cevap. Durum sayfa açık kaldıkça bellekte tutulur. */
(() => {
  'use strict';
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const bugunD = new Date(); bugunD.setHours(12, 0, 0, 0);
  const gun = n => { const d = new Date(bugunD); d.setDate(d.getDate() + n); return iso(d); };
  const pzt = (() => { const d = new Date(bugunD); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; })();
  const hg = n => { const d = new Date(pzt); d.setDate(d.getDate() + n); return iso(d); };     // bu haftanın n. günü (0 = Pazartesi)
  const BUGUN = iso(bugunD);

  // ---- sorular (özgün, 6. sınıf) ----
  const S = (kok, sec, dogru, kazanim, cozum, metin = '') => ({tip: 'sec', kok, sec, dogru, kazanim, cozum, metin, hatirlatma: 'Çözümü dikkatle oku, benzer bir soruyu kendin dene.'});
  const TESTLER = {
    'ornek-kesir': {baslik: 'Kesirlerle İşlemler', ders: 'Matematik', bitis: hg(6) + 'T20:00', sorular: [
      S('3/4 + 1/8 işleminin sonucu kaçtır?', ['4/12', '7/8', '5/8', '1'], 'B', 'Kesirlerle toplama yapar', 'Paydalar 8 yapılır: 6/8 + 1/8 = 7/8.'),
      S('2/3 ile 3/5 kesirlerinden hangisi büyüktür?', ['2/3', '3/5', 'Eşittir', 'Karşılaştırılamaz'], 'A', 'Kesirleri karşılaştırır', '10/15 ile 9/15 karşılaştırılır; 2/3 daha büyüktür.'),
      S('5/6 − 1/3 işleminin sonucu kaçtır?', ['4/3', '1/2', '4/6', '2/3'], 'B', 'Kesirlerle çıkarma yapar', '1/3 = 2/6; 5/6 − 2/6 = 3/6 = 1/2.'),
      S('Bir pizzanın 3/8\'ini Ali, 2/8\'ini Ayşe yedi. Geriye pizzanın ne kadarı kaldı?', ['5/8', '3/8', '1/2', '2/8'], 'B', 'Kesir problemlerini çözer', 'Yenen 5/8, kalan 8/8 − 5/8 = 3/8.'),
      S('2/5 × 15 işleminin sonucu kaçtır?', ['6', '5', '30', '3'], 'A', 'Kesirle doğal sayıyı çarpar', '15\'in 5\'te biri 3, 2 katı 6.'),
      S('1 1/2 kesrinin bileşik kesir hâli hangisidir?', ['2/3', '3/2', '1/2', '4/2'], 'B', 'Tam sayılı kesri bileşik kesre çevirir', '1 tam = 2/2; 2/2 + 1/2 = 3/2.'),
    ]},
    'ornek-paragraf': {baslik: 'Paragrafta Ana Düşünce', ders: 'Türkçe', bitis: hg(3) + 'T20:00', yapildi: {B: 1}, sorular: [
      S('Paragrafın ana düşüncesi en iyi hangisidir?', ['Kitap okumak zaman alır.', 'Düzenli okuma, düşünme becerisini geliştirir.', 'Kütüphaneler sessizdir.', 'Herkes aynı kitabı sevmez.'], 'B', 'Paragrafın ana düşüncesini belirler', 'Paragraf, okumanın düşünmeye katkısını anlatıyor.', 'Her gün biraz kitap okuyan çocuklar yeni sözcükler öğrenir, olaylar arasında bağlantı kurmayı alışkanlık hâline getirir. Okudukça soru sormayı, farklı bakış açılarını anlamayı öğrenirler.'),
    ]},
  };
  // ---- soru havuzu ----
  const HAVUZ = {
    'ornek-mat': {ad: '6. sınıf Matematik', ders: 'Matematik', sorular: [
      ['Yeni Nesil Sorular', {...S('Kırtasiyede bir defter 40 TL’dir. Defterlerde “3 al 2 öde” kampanyası vardır: her 3 defterden 1’i ücretsizdir. Ela sınıfı için 7 defter alacaktır. Ela en az kaç TL öder?', ['160', '200', '240', '280'], 'B', 'Kampanyalı alışverişi plana göre hesaplar', '7 defter = 3 + 3 + 1. İki üçlüde 2’şer defter ödenir, tek defter ayrıca ödenir: (2 + 2 + 1) × 40 = 200 TL.'), puan: 2}],
      ['Kesir, Ondalık ve Yüzde Problemleri', S('Bir sınıftaki 24 öğrencinin %25\'i gözlüklüdür. Kaç öğrenci gözlüklüdür?', ['4', '6', '8', '12'], 'B', 'Yüzde hesaplar', '24\'ün dörtte biri 6.')],
      ['Kesir, Ondalık ve Yüzde Problemleri', S('0,75 sayısının kesir hâli hangisidir?', ['3/4', '7/5', '1/4', '75/10'], 'A', 'Ondalık gösterimi kesre çevirir', '0,75 = 75/100 = 3/4.')],
      ['Kesir, Ondalık ve Yüzde Problemleri', S('120 TL\'lik bir ürüne %10 indirim yapılırsa yeni fiyat kaç TL olur?', ['100', '108', '110', '112'], 'B', 'Yüzde problemlerini çözer', '120\'nin %10\'u 12; 120 − 12 = 108.')],
      ['Çarpanlar, Katlar ve Bölünebilme', S('Aşağıdakilerden hangisi 3 ile tam bölünür?', ['124', '235', '342', '451'], 'C', '3 ile bölünebilme kuralını uygular', '3+4+2 = 9 ve 9, 3\'ün katıdır.')],
      ['Çarpanlar, Katlar ve Bölünebilme', S('36 sayısının kaç tane doğal sayı böleni vardır?', ['6', '8', '9', '12'], 'C', 'Bir sayının bölenlerini bulur', '1, 2, 3, 4, 6, 9, 12, 18, 36: 9 bölen.')],
      ['Çarpanlar, Katlar ve Bölünebilme', S('12 ile 18\'in en büyük ortak böleni kaçtır?', ['2', '3', '6', '36'], 'C', 'Ortak bölen bulur', 'Ortak bölenler 1, 2, 3, 6; en büyüğü 6.')],
    ]},
    'ornek-mat-lgs': {ad: '6. sınıf Matematik · LGS Seviyesi', ders: 'Matematik', seviye: 'lgs', sorular: [
      ['Kesir, Ondalık ve Yüzde Problemleri', S('Bir kırtasiyede defterin fiyatı 40 TL’dir. Kırtasiye önce bu fiyata %25 zam yapıyor, bir hafta sonra yeni fiyat üzerinden %20 indirim yapıyor. Ela, indirimli fiyattan 3 defter alıp kasaya 150 TL veriyor.<br><br>Ela’nın alacağı para üstü kaç TL’dir?', ['20', '30', '36', '42'], 'B', 'Yüzde problemlerini çözer', 'Zamlı fiyat 40 + 10 = 50 TL. İndirim 50’nin %20’si = 10 TL, yeni fiyat 40 TL. 3 defter 120 TL; para üstü 150 − 120 = 30 TL. 36 TL’yi bulan, zam ve indirimi 40 TL üzerinden hesaplamıştır.')],
      ['Çarpanlar, Katlar ve Bölünebilme', S('Bir bahçıvan 48 lale ve 72 gül fidanını, her sırada yalnız bir tür fidan ve bütün sıralarda eşit sayıda fidan olacak biçimde diziyor. Sıra sayısı olabildiğince az olacaktır.<br><br>Buna göre bahçıvan kaç sıra oluşturur?', ['5', '6', '10', '24'], 'A', 'Ortak bölen problemlerini çözer', 'Sıra sayısının az olması için her sıradaki fidan sayısı en büyük ortak bölen olmalı: EBOB(48, 72) = 24. Lale 48 / 24 = 2 sıra, gül 72 / 24 = 3 sıra; toplam 5 sıra. 24, sıra sayısı değil, her sıradaki fidan sayısıdır.')],
    ]},
    'ornek-fen': {ad: '6. sınıf Fen Bilimleri', ders: 'Fen Bilimleri', sorular: [
      ['Sürat ve Hız', S('120 km yolu 2 saatte giden bir aracın sürati kaç km/sa\'tir?', ['40', '60', '80', '240'], 'B', 'Sürati hesaplar', 'Sürat = yol / zaman = 120 / 2 = 60 km/sa.')],
      ['Sürat ve Hız', S('Sürati 5 m/s olan bir bisikletli 20 saniyede kaç metre yol alır?', ['4', '25', '50', '100'], 'D', 'Alınan yolu hesaplar', 'Yol = sürat × zaman = 5 × 20 = 100 m.')],
      ['Güneş Sistemi', S('Güneş\'e en yakın gezegen hangisidir?', ['Venüs', 'Merkür', 'Mars', 'Dünya'], 'B', 'Gezegenleri sıralar', 'Sıra: Merkür, Venüs, Dünya, Mars...')],
    ]},
  };
  // ---- durum ----
  const D = {
    yanit: {'ornek-paragraf': {gonderildi: hg(Math.max(0, Math.min(2, (bugunD.getDay() + 6) % 7))) + 'T18:20:00', cevap: {1: 'B'}, duzeltme: {}}},
    taslak: {},
    havuz: {},                                    // "id:no" → {c, d, z}
    havuzOnce: 12,
    havuzGun: 0,                                  // bugün çözülen soru (günlük sınır 100)                                // örnek öğrenci daha önce 12 soruyu ilk denemede doğru çözmüş: 3 doğru daha → yıldız
  };
  const durum = (t, y) => {                       // degerlendir() karşılığı
    let dogru = 0, yanlis = 0, bos = 0, dz = 0, duzHata = 0;
    t.sorular.forEach((s, i) => { const c = y.cevap[i + 1]; if (!c) bos++; else if (c === s.dogru) dogru++; else yanlis++;
      if (c !== s.dogru) { duzHata++; if (y.duzeltme[i + 1] === s.dogru) dz++; } });
    const n = t.sorular.length;
    return {dogru, yarim: 0, yanlis, bos, bekliyor: 0, duzeltilen: dz, duzHata, ilkYuzde: Math.round(dogru * 100 / n), yuzde: Math.round((dogru + dz / 2) * 100 / n)};
  };
  const testYildiz = (id, t, y, o) => {
    const k = (e, n, ad) => ({k: id + ':' + e, y: n, ad, t: t.bitis.slice(0, 10), ref: t.baslik});
    const l = [k('teslim', 1, 'Testi teslim ettin')], hata = o.yanlis + o.bos;
    const b = !hata ? [3, 'Kusursuz: hepsi doğru'] : o.ilkYuzde >= 85 ? [2, 'İlk denemede %85 ve üstü'] : o.ilkYuzde >= 70 ? [1, 'İlk denemede %70 ve üstü'] : null;
    if (b) l.push(k('basari', b[0], b[1]));
    if (o.duzeltilen && o.duzeltilen >= o.duzHata) l.push(k('duzelt', 1, 'Hatalarının hepsini düzelttin'));
    return l;
  };
  const sonucGorunum = id => {
    const t = TESTLER[id], y = D.yanit[id], o = durum(t, y);
    return {...o, gonderildi: y.gonderildi, cevaplarAcik: false, bitis: t.bitis, yildiz: testYildiz(id, t, y, o),
      satir: t.sorular.map((s, i) => { const c = y.cevap[i + 1] || null, dz = y.duzeltme[i + 1] || null, duzeldi = dz === s.dogru, dur = !c ? 'bos' : c === s.dogru ? 'dogru' : 'yanlis';
        return {tip: 'sec', c, durum: dur, kazanim: s.kazanim, hatirlatma: s.hatirlatma, duzeltme: dz, duzeldi, not: '', ...(dur === 'dogru' || duzeldi ? {dogru: s.dogru, cozum: s.cozum} : {})}; })};
  };
  // ---- çalışma programı (Mine Hoca'nın 6. sınıf düzeni) ----
  const SOZ = ['İyi bir başlangıç yarım başarıdır, ilk adımı at!', 'Her çözdüğün soru seni hedefe biraz daha yaklaştırır.', 'Hata yapmaktan korkma, her hata yeni bir şey öğretir.',
    'Zorlandığın an, gelişmeye en yakın olduğun andır.', 'Düzenli çalışma sende alışkanlık olmaya başladı, aferin!', 'Küçük emeklerin birikir, büyük sonuçlara dönüşür.', 'Haftayı tamamladın, kendinle gurur duy!'];
  const MOLA = ['Çalışma bitince sevdiğin bir içecekle kısa bir mola ver.', 'Sevdiğin müziği aç, birkaç dakika rahatça dinlen.', 'Akşam yürüyüş ya da bisiklet turuyla zihnini tazele.',
    'Sevdiğin bir dizi ya da filmden bir bölüm izle.', 'Bu akşam ailenle sevdiğin bir yemeğin keyfini çıkar.', 'Arkadaşlarınla ya da ailenle oyun oyna, bol bol gül!', 'Güzelce dinlen, yeni hafta için enerji topla.'];
  const programGunleri = bas => { const g = {};
    for (let i = 0; i < 7; i++) { const d = new Date(bas); d.setDate(d.getDate() + i);
      g[iso(d)] = {isler: [{ders: 'Ödevlerini yap', konu: '', soru: 0}, {ders: 'Okul konularını tekrar et', konu: '', soru: 0}, {ders: 'Paragraf', konu: '', soru: 20},
        {ders: i % 2 ? 'Fen Bilimleri' : 'Matematik', konu: 'Konu tekrarı', soru: 30}, {ders: ['Türkçe', 'Sosyal Bilgiler', 'İngilizce', 'Din Kültürü'][i % 4], konu: 'Konu tekrarı', soru: 25},
        {ders: 'Mola', konu: MOLA[i], soru: 0}], yazili: i === 3 ? ['Fen Bilimleri'] : [], yarin: i === 2 ? ['Fen Bilimleri'] : [], kitap: '30-45 dakika', cumle: SOZ[i]}; }
    return g; };
  const gecenPzt = (() => { const d = new Date(pzt); d.setDate(d.getDate() - 7); return d; })();

  function liste() {
    const online = Object.entries(TESTLER).map(([id, t]) => {
      const r = {id, ders: t.ders, baslik: t.baslik, soru: t.sorular.length, bitis: t.bitis, not: '', verildi: hg(0)};
      const y = D.yanit[id];
      if (y) { const o = durum(t, y); return {...r, durum: 'yapildi', dogru: o.dogru, yarim: 0, yanlis: o.yanlis, bos: o.bos, bekliyorPuan: 0, yuzde: o.yuzde, duzeltilen: o.duzeltilen}; }
      return {...r, durum: 'bekliyor', isaretli: Object.keys(D.taslak[id] || {}).length};
    });
    online.push({id: 'ornek-gecen', ders: 'Fen Bilimleri', baslik: 'Güneş Sistemi', soru: 12, bitis: iso(new Date(gecenPzt.getTime() + 6 * 864e5)) + 'T20:00', not: '', verildi: iso(gecenPzt),
      durum: 'yapildi', dogru: 9, yarim: 0, yanlis: 2, bos: 1, bekliyorPuan: 0, yuzde: 75, duzeltilen: 0});
    const simdi = new Date(), gecti = s => simdi >= new Date(s);      // sunucudaki gecmis_mi() karşılığı
    online.forEach(o => { o.gecmis = gecti(o.bitis + ':00'); });
    online.sort((a, b) => a.bitis < b.bitis ? 1 : -1);
    const kitap = [{id: 'ornek-kitap1', ders: 'Matematik', kitap: 'Fenomen Matematik', bolum: '21-24 arası testler', verildi: iso(gecenPzt), kontrol: iso(new Date(gecenPzt.getTime() + 5 * 864e5)), durum: 'yapti', not: ''},
                   {id: 'ornek-kitap2', ders: 'Türkçe', kitap: 'Fenomen Türkçe', bolum: 'Paragraf: Test 5-7', verildi: hg(0), kontrol: hg(5), durum: null, not: ''}];
    kitap.forEach(o => { const d = new Date(o.kontrol + 'T12:00:00'); d.setDate(d.getDate() + (7 - d.getDay()) % 7); o.gecmis = gecti(iso(d) + 'T20:00:00'); });
    const program = [{id: 'ornek-prog', ders: 'Rehberlik', not: 'Günlük toplam 75 soru: 20 paragraf + 30 sayısal + 25 sözel.', verildi: hg(0), baslik: '6. sınıf çalışma programı', hafta: hg(0), sayfa: [], bireysel: false, sonuc: null,
                      gunler: programGunleri(pzt), hoca: '', sinifAd: '6. Sınıf', haftaNo: 1, haftaTop: 1},
                     {id: 'ornek-prog-gecen', ders: 'Rehberlik', not: '', verildi: iso(gecenPzt), baslik: '6. sınıf çalışma programı', hafta: iso(gecenPzt), sayfa: [], bireysel: false, sonuc: 85,
                      gunler: programGunleri(gecenPzt), hoca: '', sinifAd: '6. Sınıf', haftaNo: 1, haftaTop: 1}];
    // çözülen sorular (programdan düşer)
    const calisma = [];
    Object.entries(D.yanit).forEach(([id, y]) => { const t = TESTLER[id], o = durum(t, y); const n = o.dogru + o.yanlis;
      if (n) calisma.push({t: y.gonderildi.slice(0, 10), ders: t.ders, konu: t.baslik, n, kaynak: 'test'}); });
    const hk = {};
    Object.entries(D.havuz).forEach(([a, r]) => { const [hid, no] = a.split(':'), h = HAVUZ[hid], k = r.z + '|' + h.ders + '|' + h.sorular[+no][0]; hk[k] = (hk[k] || 0) + (r.p || 1); });
    Object.entries(hk).forEach(([k, n]) => { const [t, ders, konu] = k.split('|'); calisma.push({t, ders, konu, n, kaynak: 'havuz'}); });
    calisma.push({kaynak: 'kitap', bas: iso(gecenPzt), bit: iso(new Date(gecenPzt.getTime() + 5 * 864e5)), ders: 'Matematik', konu: '21-24 arası testler', n: 48, ad: 'Fenomen Matematik'});
    // yıldızlar
    const yk = [];
    Object.entries(D.yanit).forEach(([id, y]) => { const t = TESTLER[id]; yk.push(...testYildiz(id, t, y, durum(t, y))); });
    const gb = iso(new Date(gecenPzt.getTime() + 6 * 864e5));
    yk.push({k: 'ornek-gecen:teslim', y: 1, ad: 'Testi teslim ettin', t: gb, ref: 'Güneş Sistemi'}, {k: 'ornek-gecen:basari', y: 1, ad: 'İlk denemede %70 ve üstü', t: gb, ref: 'Güneş Sistemi'},
            {k: 'ornek-kitap1:kitap', y: 1, ad: 'Kitap ödevini yaptın', t: gb, ref: 'Fenomen Matematik'}, {k: 'hafta:' + iso(gecenPzt), y: 2, ad: 'Tam hafta: bütün ödevler yapıldı', t: gb, ref: 'Geçen hafta'},
            {k: 'ornek-prog-gecen:program', y: 2, ad: 'Çalışma programının %85 kadarını yaptın', t: gb, ref: '6. sınıf çalışma programı'},
            {k: 'havuz:eski', y: 3, ad: 'Önceki havuz yıldızları', t: gb, ref: 'Soru havuzu'});
    const dogruH = D.havuzOnce + Object.values(D.havuz).reduce((n, r) => n + (r.d ? r.p || 1 : 0), 0);
    for (let i = 1; i <= Math.floor(dogruH / 15); i++) yk.push({k: 'havuz:' + i, y: 1, ad: '15 doğru topladın', t: BUGUN, ref: 'Soru havuzu'});
    return {ok: true, acik: true, bugun: BUGUN, kitap, online, program, dersler: [], devam: {}, havuzSinif: 6, calisma, yildiz: {kim: 'ornek-ela', kalemler: yk}};
  }
  const sayac = () => { const n = D.havuzOnce + Object.values(D.havuz).reduce((n, r) => n + (r.d ? r.p || 1 : 0), 0);
    const bugunY = Object.values(D.havuz).reduce((n, r) => n + (r.d ? r.p || 1 : 0), 0) + D.havuzOnce >= 15 ? 1 : 0;
    return {dogru: n, esik: 15, kalan: 15 - n % 15, bugun: bugunY, gunluk: 4}; };
  const havuzYildiz = () => { const n = D.havuzOnce + Object.values(D.havuz).reduce((n, r) => n + (r.d ? r.p || 1 : 0), 0), l = [];
    for (let i = 1; i <= Math.floor(n / 15); i++) l.push({k: 'havuz:' + i, y: 1, ad: '15 doğru topladın', t: BUGUN, ref: 'Soru havuzu'});
    return l; };

  window.ObirOrnek = (islem, a) => {
    if (islem === 'liste') return liste();
    if (islem === 'oneri') return {ok: true, oneriler: [
      {ders: 'Matematik', konu: 'Kesir, Ondalık ve Yüzde Problemleri', havuz: 'ornek-mat', yeni: HAVUZ['ornek-mat'].sorular.filter((s, i) => s[0].startsWith('Kesir') && !D.havuz['ornek-mat:' + i]).length, basari: 40, son: {ad: 'Madalyon 1. Deneme', soru: 5, dogru: 2, tarih: hg(-14)}, cozulen: 0, hoca: ''},
      {ders: 'Fen Bilimleri', konu: 'Sürat ve Hız', havuz: 'ornek-fen', yeni: 2, basari: 50, son: {ad: 'Madalyon 1. Deneme', soru: 2, dogru: 1, tarih: hg(-14)}, cozulen: 0, hoca: ''}].filter(x => x.yeni),
      etutler: [{tur: 'etut', tarih: gun(2), saat: '15:00', ders: 'Matematik', konu: 'Kesirler', hoca: '', not: 'Kurs binası, 2. kat'}]};
    // havuz: konular sabit testlere bölünür (olağan 10'ar, LGS en az 6), test sonunda kontrol, ipuçlu düzeltme, günde en çok 100 soru
    const parca = (n, lgs) => { if (!n) return []; const t = lgs ? Math.max(1, Math.min(Math.ceil(n / 10), Math.floor(n / 6))) : Math.ceil(n / 10);
      return lgs ? Array.from({length: t}, (_, i) => Math.floor(n / t) + (i < n % t ? 1 : 0)) : Array.from({length: t}, (_, i) => i < t - 1 ? 10 : n - 10 * (t - 1)); };
    const testler = (id, konu) => { const h = HAVUZ[id], l = h.sorular.map((x, i) => i).filter(i => h.sorular[i][0] === konu), r = []; let j = 0;
      parca(l.length, h.seviye === 'lgs').forEach(b => { r.push(l.slice(j, j + b)); j += b; }); return r; };
    const ipucu = s => s.ipucu || 'Soru kökünü yeniden oku, verilenleri tek tek yaz ve seçtiğin şıkkın neden olamayacağını düşün.';
    const gun = () => ({n: D.havuzGun, sinir: 100, doldu: D.havuzGun >= 100});
    const ogr = (id, i) => { const [k, s] = HAVUZ[id].sorular[i]; return {id, no: String(i), tur: s.puan || HAVUZ[id].seviye ? 'baglam' : 'kazanim', konu: k, kazanim: s.kazanim, metin: '', kok: s.kok, sec: s.sec, ...(s.puan ? {puan: s.puan} : {})}; };
    if (islem === 'havuz') return {ok: true, sinif: 6, sayac: sayac(), gun: gun(), dersler: Object.entries(HAVUZ).map(([id, h]) => {
      const kon = {}; h.sorular.forEach(([k], i) => { const r = D.havuz[id + ':' + i]; kon[k] = kon[k] || {ad: k, toplam: 0, cozulen: 0, dogru: 0, yanlis: 0}; kon[k].toplam++; if (r) { kon[k].cozulen++; kon[k][r.d ? 'dogru' : 'yanlis']++; } });
      const l = Object.values(kon), t = x => l.reduce((s, k) => s + k[x], 0);
      l.forEach(k => { k.testler = testler(id, k.ad).map((q, n) => ({n: n + 1, soru: q.length, cozulen: q.filter(i => D.havuz[id + ':' + i]).length, dogru: q.filter(i => (D.havuz[id + ':' + i] || {}).d).length})); });
      return {id, ad: h.ad, ders: h.ders, seviye: h.seviye || '', konular: l, toplam: t('toplam'), cozulen: t('cozulen'), dogru: t('dogru'), yanlis: t('yanlis')}; })};
    if (islem === 'havuz_set') { const h = HAVUZ[a.id]; if (!h) return {ok: false, mesaj: 'Bu soru havuzu bulunamadı.'};
      if (D.havuzGun >= 100) return {ok: true, limit: true, gun: gun(), sorular: []};
      let l, tekrar = false;
      if (a.mod === 'test') { const q = testler(a.id, a.konu)[+a.test - 1]; if (!q) return {ok: false, mesaj: 'Bu test bulunamadı.'}; l = q.filter(i => !D.havuz[a.id + ':' + i]); if (!l.length) { l = q; tekrar = true; } }
      else l = h.sorular.map((x, i) => i).filter(i => (!a.konu || h.sorular[i][0] === a.konu) && (a.mod === 'yanlis' ? D.havuz[a.id + ':' + i] && !D.havuz[a.id + ':' + i].d : !D.havuz[a.id + ':' + i])).slice(0, 10);
      return {ok: true, mod: a.mod, tekrar, gun: gun(), sorular: l.map(i => ogr(a.id, i))}; }
    if (islem === 'havuz_bitir') { const cl = JSON.parse(a.cevaplar || '[]'), sonuc = [];
      for (const x of cl) { const h = HAVUZ[x.id], s = h && h.sorular[+x.no] && h.sorular[+x.no][1]; if (!s) return {ok: false, mesaj: 'Bu testteki bir soru artık havuzda değil.'};
        if (!x.c) { sonuc.push({id: x.id, no: x.no, c: '', bos: true, dogruMu: false, ipucu: ipucu(s)}); continue; }
        D.havuzGun++;
        const an = x.id + ':' + x.no, ilk = !D.havuz[an], d = x.c === s.dogru;
        if (ilk) D.havuz[an] = {c: x.c, d: d ? 1 : 0, z: BUGUN, ...(s.puan ? {p: s.puan} : {})};
        sonuc.push({id: x.id, no: x.no, c: x.c, dogruMu: d, ilk, sayildi: ilk && d, puan: s.puan || 1, ...(d ? {dogru: s.dogru, cozum: s.cozum} : {ipucu: ipucu(s)})}); }
      return {ok: true, sonuc, sayac: sayac(), yildiz: havuzYildiz(), gun: gun()}; }
    if (islem === 'havuz_duzelt') { const h = HAVUZ[a.id], s = h && h.sorular[+a.no] && h.sorular[+a.no][1]; if (!s) return {ok: false, mesaj: 'Bu soru artık havuzda değil.'};
      return {ok: true, dogruMu: a.c === s.dogru, dogru: s.dogru, cozum: s.cozum}; }
    const t = TESTLER[a.id];
    if (!t) return {ok: false, mesaj: 'Bu örnek ekranda yalnız örnek testler açılır.'};
    const bilgi = {id: a.id, baslik: t.baslik, ders: t.ders, kaynak: 'Obir örnek soruları', bitis: t.bitis, sayfa: 0, bicim: ''};
    const sorular = t.sorular.map(s => ({tip: 'sec', metin: s.metin, kok: s.kok, sec: s.sec}));
    if (islem === 'ac') return D.yanit[a.id] ? {ok: true, test: bilgi, sorular, sonuc: sonucGorunum(a.id)} : {ok: true, test: bilgi, sorular, taslak: D.taslak[a.id] || {}};
    if (islem === 'taslak') { D.taslak[a.id] = JSON.parse(a.cevaplar); return {ok: true, kayitli: Object.keys(D.taslak[a.id]).length}; }
    if (islem === 'bitir') { if (!D.yanit[a.id]) D.yanit[a.id] = {gonderildi: BUGUN + 'T' + new Date().toTimeString().slice(0, 8), cevap: JSON.parse(a.cevaplar), duzeltme: {}}; return {ok: true, sonuc: sonucGorunum(a.id)}; }
    if (islem === 'duzelt') { const y = D.yanit[a.id]; if (!y) return {ok: false, mesaj: 'Önce testi bitirin.'};
      if (y.duzeltme[a.soru]) return {ok: false, mesaj: 'Bu sorudaki düzeltme hakkınızı kullandınız.'};
      y.duzeltme[a.soru] = a.cevap; return {ok: true, sonuc: sonucGorunum(a.id)}; }
    return {ok: false, mesaj: 'Örnek ekranda bu işlem yapılamaz.'};
  };
})();
