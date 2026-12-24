/* Yazılıya Hazırlanıyorum (2026-12-21): sınav takvimi → çalışma (sorular tek tek) → ilk puan → bir düzeltme → yazılı kâğıdı.
   Veri kaynağını bilmez; "kaynak" verir: liste(), ac(c), gun(ders, t), taslak(c, aşama, s), bitir(c, s), duzelt(c, s). s = {soru no: yazı}
   Matematikte (s.kutu) her bölüm ayrı kutudur; yazı yine soru başına tek metindir: "a) 12\nb) 3/4", tek kutuda sonucun kendisi.
   Puanlama sunucudadır; ölçütler ve örnek cevaplar çalışma bitmeden gelmez. */
(function () {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const satir = s => esc(s).replace(/\n/g, '<br>');
  const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const tarih = t => { const [y, a, g] = t.split('-').map(Number); return new Date(y, a - 1, g); };
  const gunYaz = t => { const d = tarih(t); return `${d.getDate()} ${AY[d.getMonth()]} ${GUN[d.getDay()]}`; };
  const kalan = (t, bugun) => Math.round((tarih(t) - tarih(bugun)) / 864e5);
  const kalanYaz = n => n === 0 ? 'Bugün' : n === 1 ? 'Yarın' : `${n} gün kaldı`;
  const yildizlar = n => n ? `<span class="yz-y" aria-label="${n} yıldız">★ ${n}</span>` : '';

  function baslat(alan, kaynak, sec = {}) {
    let L = null, C = null, kim = null, i = 0, yazi = {}, kirli = false, zaman = 0, nabiz = 0, kapali = false, gorunen = '';
    alan.classList.add('yz-kok');

    const ciz = (html, ad) => { alan.innerHTML = html; if (ad !== gorunen) { gorunen = ad; if (alan.getBoundingClientRect().top < 0) alan.scrollIntoView({ block: 'start' }); } };
    const q = s => alan.querySelector(s);
    const hataKutu = (h, tekrar) => { ciz(`<div class="yz-bos"><p>${esc(h.message || 'Açılamadı.')}</p><button class="od-btn" data-is="yenile">Tekrar dene</button></div>`, 'hata'); q('[data-is="yenile"]').onclick = tekrar; };

    // ---- giriş: sınav takvimi ----
    async function ana() {
      C = null; clearTimeout(nabiz);
      if (!L) ciz('<div class="yz-bos">Çalışmalar yükleniyor…</div>', 'yuk');
      try { L = await kaynak.liste(); } catch (h) { if (!kapali) hataKutu(h, ana); return; }
      if (!kapali) anaCiz();
    }
    const durum = c => c.asama === 'bitti' ? `<b>${c.ilk === c.son ? c.ilk : `${c.ilk} → ${c.son}`}</b> ${yildizlar(c.yildiz)}`
      : c.asama === 'duzelt' ? `<b>${c.ilk}</b> <em>Düzelt</em>` : c.asama === 'cozuyor' ? '<em>Devam et</em>' : '<em>Başla</em>';
    const siradaki = d => d.calismalar.find(c => c.asama === 'duzelt') || d.calismalar.find(c => c.asama === 'cozuyor') || d.calismalar.find(c => c.asama === 'yeni');
    const eylem = c => c.asama === 'duzelt' ? `${c.ad}: puanını yükselt` : c.asama === 'cozuyor' ? `${c.ad}: devam et` : `${c.no === 1 ? 'İlk çalışmaya' : `${c.no}. çalışmaya`} başla`;
    function dersKart(d, ilk) {
      const n = d.gun ? kalan(d.gun, L.bugun) : null, s = siradaki(d), biten = d.calismalar.filter(c => c.asama === 'bitti').length;
      return `<section class="yz-ders${ilk ? ' ilk' : ''}">
        <div class="yz-ders-ust"><div>${ilk ? `<small>${n === null ? 'Çalışmaya hazır' : 'Sıradaki sınavın'}</small>` : ''}<h3>${esc(d.ders)}</h3>
          <p>${n === null ? 'Sınav günü henüz yazılmadı' : n < 0 ? `${gunYaz(d.gun)}, sınav geçti` : gunYaz(d.gun)}</p></div>
          ${n !== null && n >= 0 ? `<b class="yz-kalan">${kalanYaz(n)}</b>` : `<span class="yz-sayi">${biten} / ${d.calismalar.length}</span>`}</div>
        ${ilk && s ? `<button class="od-btn yz-genis" data-c="${esc(s.id)}">${esc(eylem(s))}</button>` : ''}
        <div class="yz-liste">${d.calismalar.map(c => `<button class="yz-satir ${c.asama}" data-c="${esc(c.id)}"><span>${esc(c.ad)}<small>${c.soru} soru, 100 puan</small></span><span class="yz-durum">${durum(c)}</span></button>`).join('')}</div>
        ${d.ortak ? '' : `<div class="yz-gun"><button class="yz-link" data-gun="${esc(d.ders)}">${d.gun ? 'Okulunda başka gün mü? Değiştir' : 'Sınav gününü ekle'}</button></div>`}
      </section>`;
    }
    function anaCiz() {
      if (!L.dersler.length) { ciz('<div class="yz-bos">Sınıfın için henüz çalışma yok.</div>', 'ana'); return; }
      const sira = d => { if (!d.gun) return 5e3; const n = kalan(d.gun, L.bugun); return n < 0 ? 1e4 - n : n; };
      const l = L.dersler.slice().sort((a, b) => sira(a) - sira(b) || a.ders.localeCompare(b.ders, 'tr'));
      const dolu = l.filter(d => d.calismalar.length), bos = l.filter(d => !d.calismalar.length);
      ciz(`<div class="yz-bas"><h2>Yazılıya Hazırlanıyorum</h2><p>1. dönem 2. yazılılar 4-15 Ocak arasında. Çalışmayı çöz, puanını gör, bir kez düzelt.</p></div>
        ${dolu.map((d, n) => dersKart(d, n === 0)).join('')}
        ${bos.length ? `<section class="yz-ders"><h3>Öteki sınavların</h3><div class="yz-takvim">${bos.map(d => { const n = d.gun ? kalan(d.gun, L.bugun) : null; return `<div><b>${esc(d.ders)}</b><span>${d.gun ? gunYaz(d.gun) : ''}</span><span>${n === null ? '' : n < 0 ? 'Geçti' : kalanYaz(n)}</span><div class="yz-gun">${d.ortak ? '' : `<button class="yz-link" data-gun="${esc(d.ders)}" aria-label="${esc(d.ders)} sınav gününü değiştir">Değiştir</button>`}</div></div>`; }).join('')}</div><p class="yz-bilgi">Bu derslerin çalışmaları henüz eklenmedi. Okulunun günü farklıysa değiştir.</p></section>` : ''}
        ${l.some(d => d.calismalar.some(c => c.no > 3)) ? `<div class="yz-dayanak" role="note"><b>4, 5 ve 6. çalışmalar nasıl hazırlandı?</b><p>Sorular, MEB'in 2. yazılı için yayımladığı çalışmalardaki konular ve soru türleri ile yıllık planlar dikkate alınarak Obir Kurs Merkezi tarafından özgün olarak hazırlandı. Yazılıdaki soruların aynısı değildir; okulunun sınavı farklı olabilir.${l.some(d => d.calismalar.some(c => c.no > 3 && c.id.startsWith('7-turkce-'))) ? ' 7. sınıf Türkçe soruları yıllık plana göre hazırlandı.' : ''}</p></div>` : ''}`, 'ana');
    }
    function gunSor(ders) {
      const d = L.dersler.find(x => x.ders === ders), kutu = [...alan.querySelectorAll('[data-gun]')].find(x => x.dataset.gun === ders).parentNode;
      kutu.innerHTML = `<label>${esc(ders)} sınavın hangi gün? <input type="date" min="${L.bugun}" value="${esc(d.gun || '')}"></label><button class="od-btn sade" data-is="gunyaz">Kaydet</button><p class="yz-hata" role="alert"></p>`;
      kutu.querySelector('input').focus();
      kutu.querySelector('[data-is="gunyaz"]').onclick = async e => {
        const t = kutu.querySelector('input').value;
        if (!t) { kutu.querySelector('.yz-hata').textContent = 'Önce bir gün seç.'; return; }
        e.target.disabled = true;
        try { d.gun = (await kaynak.gun(ders, t)).gun; anaCiz(); } catch (h) { e.target.disabled = false; kutu.querySelector('.yz-hata').textContent = h.message; }
      };
    }

    // ---- çalışma ----
    async function ac(id) {
      ciz('<div class="yz-bos">Çalışma açılıyor…</div>', 'yuk');
      try { const c = await kaynak.ac(id); if (!kapali) al(c); } catch (h) { if (!kapali) hataKutu(h, () => ac(id)); }
    }
    const eksikMi = s => s.ilk.puan < s.puan;
    function al(c) {
      C = c.calisma; kim = c.ogrenci; yazi = {}; kirli = false;
      C.sorular.forEach(s => { yazi[s.no] = s.c ?? ''; });
      if (C.puanlaniyor) { bekle(); return; }
      if (C.asama === 'bitti') kagit();
      else if (C.asama === 'duzelt') ilkPuan();
      else { i = Math.max(0, C.sorular.findIndex(s => !yazi[s.no])); soruCiz(); }
    }
    // başka cihaz ya da kopan bağlantı: puanlama sürüyorsa bitmesini bekle
    function bekle() {
      const id = C.id;
      puanlaniyorCiz(); clearTimeout(nabiz);
      nabiz = setTimeout(async () => { try { const c = await kaynak.ac(id); if (!kapali && C && C.id === id) al(c); } catch (h) { if (!kapali) hataKutu(h, () => ac(id)); } }, 4000);
    }
    const matMi = () => !!C.sorular[0].kutu;
    const puanlaniyorCiz = () => ciz(`<div class="yz-bos" role="status"><span class="yz-don" aria-hidden="true"></span><h3>${matMi() ? 'Sonuçların denetleniyor' : 'Kâğıdın okunuyor'}</h3><p>${matMi() ? 'Cevapların kayıtlı.' : 'Bu genellikle bir dakikadan kısa sürer. Cevapların kayıtlı.'}</p></div>`, 'puan');

    // ---- matematik kutuları ----
    const kutuAyir = y => { const o = {}; String(y || '').split('\n').forEach(s => { const m = s.trim().match(/^([a-h])\)\s*(.*)$/); if (m) o[m[1]] = m[2]; else if (s.trim()) o[''] = s.trim(); }); return o; };
    const kutuBirlestir = (s, o) => s.kutu.filter(k => (o[k.h] || '').trim()).map(k => (k.h ? `${k.h}) ` : '') + o[k.h].trim()).join('\n');
    const elYaz = (s, y) => s.kutu ? s.kutu.map(k => { const v = kutuAyir(y)[k.h]; return (k.h ? `${k.h}) ` : '') + (v ? esc(v) + (k.birim && !v.endsWith(k.birim) ? ' ' + esc(k.birim) : '') : '–'); }).join('<br>') : satir(y);
    function kutular(s, dz) {
      const o = kutuAyir(yazi[s.no]), acik = s.kutu.map((k, n) => !(dz && s.ilk.l[n].s === 'V'));
      const tus = [...new Set(s.kutu.flatMap((k, n) => !acik[n] ? [] : { sayi: [',', '/', '−'], kok: ['√', ',', '/'], kume: [','] }[k.tur] || []))];
      return `<div class="yz-kutular">${s.kutu.map((k, n) => {
        const ad = `${s.no}. soru${k.h ? ` ${k.h} bölümü` : ''} sonucu${k.birim ? `, birimi ${k.birim}` : ''}`, bas = k.h ? `<b>${k.h})</b>` : '<b>Sonuç</b>';
        if (!acik[n]) return `<div class="yz-kutu tamam">${bas}<span>${esc(o[k.h] || '')} ${esc(k.birim)}</span><i>✓ Tamam</i></div>`;
        if (k.tur === 'sec') return `<div class="yz-kutu sec" role="radiogroup" aria-label="${esc(ad)}">${bas}<div>${k.sec.map(x => `<label><input type="radio" name="yzk${n}" data-k="${k.h}" value="${esc(x)}"${o[k.h] === x ? ' checked' : ''}><span>${esc(x)}</span></label>`).join('')}</div></div>`;
        return `<label class="yz-kutu${k.tur === 'yazi' ? ' uzun' : ''}">${bas}<input type="text" data-k="${k.h}" value="${esc(o[k.h] || '')}" maxlength="${k.tur === 'yazi' ? 120 : 40}" inputmode="${k.tur === 'sayi' ? 'decimal' : 'text'}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="${esc(ad)}"><span>${esc(k.birim)}</span></label>`;
      }).join('')}</div>${tus.length ? `<div class="yz-tus" role="group" aria-label="Matematik tuşları">${tus.map(t => `<button type="button" data-tus="${t}" aria-label="${{ ',': 'virgül', '/': 'kesir çizgisi', '−': 'eksi', '√': 'karekök' }[t]}">${t}</button>`).join('')}</div>` : ''}`;
    }
    function kutuBagla(s, yazildi) {
      const l = [...alan.querySelectorAll('.yz-kutular input')]; if (!l.length) return;
      let sonK = l.find(x => x.type === 'text');
      l.forEach(x => { x.onfocus = () => { if (x.type === 'text') sonK = x; };
        x.oninput = () => { const o = kutuAyir(yazi[s.no]); o[x.dataset.k] = x.value; yazi[s.no] = kutuBirlestir(s, o); yazildi(); }; });
      alan.querySelectorAll('[data-tus]').forEach(b => { b.onpointerdown = e => e.preventDefault();
        b.onclick = () => { if (!sonK || sonK.value.length >= sonK.maxLength) return; sonK.setRangeText(b.dataset.tus, sonK.selectionStart, sonK.selectionEnd, 'end'); sonK.focus(); sonK.oninput(); }; });
    }

    const metinler = s => s.m.map(n => { const m = C.metinler[n - 1]; return `<details class="yz-metin" open><summary>${m.startsWith('<svg') ? 'Görsel' : `${n}. metin`}</summary>${m.startsWith('<svg') ? `<div class="yz-svg">${m}</div>` : `<p>${satir(m)}</p>`}</details>`; }).join('');
    const isaret = { V: ['✓', 'Tamam'], E: ['+', 'Eksik'], Y: ['!', 'Düzelt'] };
    const donut = l => `<ul class="yz-donut">${l.map(x => `<li class="${x.s}"><b aria-label="${isaret[x.s][1]}">${isaret[x.s][0]}</b><span>${esc(x.y)}</span></li>`).join('')}</ul>`;
    function soruCiz() {
      const s = C.sorular[i], dz = C.asama === 'duzelt', tam = dz && !eksikMi(s), son = i === C.sorular.length - 1, yz = C.sorular.filter(x => x.yazim);
      ciz(`<div class="yz-ust"><button class="yz-link" data-is="ana">‹ Çalışmalar</button><b>${esc(C.ders)}, ${esc(C.ad)}</b><span>${i + 1} / ${C.sorular.length}</span></div>
        <div class="yz-nolar" role="group" aria-label="Sorular">${C.sorular.map((x, n) => `<button data-no="${n}" aria-label="${x.no}. soru${dz ? (eksikMi(x) ? ', eksiği var' : ', tamam') : yazi[x.no] ? ', yazıldı' : ''}" class="${n === i ? 'bu' : ''} ${dz ? (eksikMi(x) ? 'eksik' : 'tam') : yazi[x.no] ? 'dolu' : ''}"${n === i ? ' aria-current="true"' : ''}>${x.no}</button>`).join('')}</div>
        ${!dz && !i && C.ders === 'Türkçe' ? `<div class="yz-uyari" role="note"><b>Başlamadan önce: yazımına dikkat et</b><ul><li>Cümleye büyük harfle başla, sonuna noktasını koy.</li><li>Özel adları büyük yaz, eklerini kesme işaretiyle ayır: <b>Kerem'in</b></li><li>Birinin sözünü tırnak içine al.</li></ul>${yz.length ? `<p>${yz.map(x => x.no).join(' ve ')}. soruda yazım ve noktalama da puanlanır.</p>` : ''}</div>` : ''}
        ${!dz && !i && ['Fen Bilimleri', 'Sosyal Bilgiler', 'T.C. İnkılap Tarihi'].includes(C.ders) ? `<div class="yz-uyari" role="note"><b>Başlamadan önce</b><ul><li>a, b, c bölümlerinin hepsini cevapla; her cevabın başına harfini yaz.</li><li>"Nedenini yaz" diyen yerde hem cevabı hem nedenini yaz.</li><li>Senden iki örnek isteniyorsa ikisini de yaz.</li></ul></div>` : ''}
        ${!dz && !i && C.ders === 'İngilizce' ? `<div class="yz-uyari" role="note"><b>Başlamadan önce: cevaplarını İngilizce yaz</b><ul><li>a, b, c bölümlerinin hepsini cevapla; her cevabın başına harfini yaz.</li><li>Okuma sorularında kısa cevap yeter. Cevabı metinde ara.</li><li>"Write" ile başlayan sorularda senden istenen bilgileri tek tek kontrol et. Kelimelerin yazımına dikkat et.</li></ul></div>` : ''}
        ${!dz && !i && s.kutu ? `<div class="yz-uyari" role="note"><b>Başlamadan önce</b><p>Burada yalnız sonucun denetlenir. <strong>Okuldaki yazılıda çözüm yolun da puan alır; yalnız sonucu yazarsan puan kaybedersin.</strong></p><div class="yz-ornekkagit"><b>Yazılı kâğıdında böyle yaz</b><p>Soru: Tanesi 12 TL olan defterden 4 tane alan Ece 100 TL veriyor. Kaç TL para üstü alır? Açıkla.</p><dl><dt>Verilenler</dt><dd>4 defter, tanesi 12 TL, verilen para 100 TL</dd><dt>İşlemler</dt><dd>4 · 12 = 48 TL<br>100 − 48 = 52 TL</dd><dt>Sonuç</dt><dd>52 TL para üstü alır. <i>(Birimi unutma.)</i></dd><dt>Açıklama</dt><dd>Defterler 48 TL tuttuğu için geriye 52 TL kalır. <i>(Soru “açıkla” diyorsa yaz.)</i></dd></dl></div><ul><li>Soruyu defterinde böyle çöz, buraya yalnız sonucu yaz.</li><li>Birim kutunun yanında yazıyor; ayrıca yazman gerekmez.</li><li>Kesri 3/4, ondalık sayıyı 0,75 biçiminde yaz. İkisi de kabul edilir.</li></ul></div>` : ''}
        <div class="yz-cift${s.m.length ? '' : ' tek'}">${s.m.length ? `<div>${metinler(s)}</div>` : ''}
        <article class="yz-soru"><div class="yz-soru-ust"><b>${s.no}. soru</b><span>${dz ? `${s.ilk.puan} / ${s.puan} puan` : `${s.puan} puan`}</span></div>
          <p>${satir(s.soru)}</p>
          ${s.yazim && !tam ? `<p class="yz-yazim"><b>Yazım ve noktalama ${s.yazim} puan.</b> Üç ya da daha çok yanlışta bu puanı alamazsın.</p>` : ''}
          ${dz ? donut(s.ilk.l) : ''}
          ${tam ? `<div class="yz-cevap">${elYaz(s, yazi[s.no])}</div><p class="yz-not">Bu soru tamam.</p>`
          : s.kutu ? `${kutular(s, dz)}<p class="yz-not" id="yzKayit" role="status"></p>`
          : `<textarea id="yzYazi" rows="6" maxlength="2500"${C.ders === 'İngilizce' ? ' lang="en" spellcheck="false" autocorrect="off" autocapitalize="off"' : ''} aria-label="${s.no}. sorunun cevabı" placeholder="Cevabını buraya yaz">${esc(yazi[s.no])}</textarea><p class="yz-not" id="yzKayit" role="status"></p>`}
          <div class="yz-alt">${i ? '<button class="od-btn sade" data-is="geri">Önceki</button>' : '<span></span>'}
            ${son ? `<button class="od-btn sari" data-is="bitir">${dz ? 'Düzeltmeyi bitir' : 'Bitir ve puanla'}</button>` : '<button class="od-btn" data-is="ileri">Sonraki soru</button>'}</div>
          <div id="yzOnay"></div></article></div>
        <p class="yz-bilgi">${s.kutu ? 'Yazılıda çözüm yolun da puan alır: işlemlerini defterine adım adım yaz.' : 'Cevapların yapay zekâ ile puanlanır. Adın gönderilmez; cevabına da adını, telefonunu ya da adresini yazma.'}</p>`, `soru${C.id}${i}${C.asama}`);
      const t = q('#yzYazi');
      const yazildi = () => { kirli = true; q('#yzKayit').textContent = ''; clearTimeout(zaman); zaman = setTimeout(kaydet, 1500); };
      if (t) t.oninput = () => { yazi[s.no] = t.value; yazildi(); };
      if (s.kutu) kutuBagla(s, yazildi);
    }
    async function kaydet() {
      clearTimeout(zaman);
      if (!kirli || !C) return;
      kirli = false;
      const id = C.id, a = C.asama;
      try { await kaynak.taslak(id, a, yazi); if (C && C.id === id && !kirli && q('#yzKayit')) q('#yzKayit').textContent = 'Kaydedildi'; }
      catch (_) { kirli = true; if (q('#yzKayit')) q('#yzKayit').textContent = 'Kaydedilemedi. İnternetini kontrol et; yazmaya devam edebilirsin.'; }
    }
    function bitirSor() {
      const dz = C.asama === 'duzelt', bos = C.sorular.filter(s => !yazi[s.no].trim() || s.kutu && s.kutu.some(k => !kutuAyir(yazi[s.no])[k.h])).map(s => s.no), hic = C.sorular.every(s => !yazi[s.no].trim());
      const k = q('#yzOnay');
      if (!dz && hic) { k.innerHTML = '<p class="yz-hata" role="alert">Henüz hiçbir soruya cevap yazmadın.</p>'; return; }
      const degisen = dz && C.sorular.some(s => eksikMi(s) && yazi[s.no].trim() && yazi[s.no].trim() !== s.ilk.c);
      k.innerHTML = `<div class="yz-onay" role="alert"><p>${dz ? (degisen ? 'Düzeltme hakkın bir tane. Bitirince cevapların kapanır.' : 'Hiçbir cevabını değiştirmedin. Bitirirsen düzeltme hakkın kapanır.')
        : bos.length ? `${bos.join(', ')}. ${bos.length > 1 ? 'sorular' : 'soru'}${matMi() ? 'da boş kutu var' : ' boş'}. Yine de bitirmek istiyor musun?` : 'Kâğıdını vermeye hazır mısın?'}${!dz && C.ders === 'Türkçe' ? ' Yazımını ve noktalamanı son kez kontrol et.' : ''}</p>
        <button class="od-btn" data-is="${dz ? 'duzelt' : 'ver'}">${dz ? 'Bitir' : 'Kâğıdı ver'}</button><button class="od-btn sade" data-is="vazgec">Dön</button></div>`;
      k.querySelector('button').focus(); k.scrollIntoView({ block: 'nearest' });
    }
    async function gonder(yol) {
      clearTimeout(zaman); kirli = false;
      const id = C.id, s = { ...yazi };
      puanlaniyorCiz();
      let c;
      try { c = await kaynak[yol](id, s); }
      catch (h) {
        if (kapali || !C) return;
        // bağlantı koptuysa sunucu puanlamayı bitirmiş olabilir: önce bugünkü duruma bak
        try { const g = await kaynak.ac(id); if (g.calisma.puanlaniyor || g.calisma.asama !== C.asama && g.calisma.asama !== 'cozuyor') { al(g); return; } } catch (_) { /* aşağıda söylenir */ }
        if (kapali) return;
        const no = matMi() && /^(\d+)\. soru/.exec(h.message || ''); if (no) i = C.sorular.findIndex(s => s.no === +no[1]);      // okunamayan sonucun sorusuna git
        soruCiz(); q('#yzOnay').innerHTML = `<p class="yz-hata" role="alert">${esc(h.message || 'Gönderilemedi. Biraz sonra yeniden dene.')}</p>`; q('#yzOnay').scrollIntoView({ block: 'nearest' });
        return;
      }
      if (kapali) return;
      al(c);
      if (C.asama === 'bitti' && sec.bitti) sec.bitti();           // yıldız kutlaması portalın listesinden gelir
    }

    // ---- ilk puan ----
    const daire = (p, ad, r) => `<div class="yz-not-daire ${r}"><b>${p}</b><span>${ad}</span></div>`;
    function ilkPuan() {
      const e = C.sorular.filter(eksikMi);
      ciz(`<div class="yz-ust"><button class="yz-link" data-is="ana">‹ Çalışmalar</button><b>${esc(C.ders)}, ${esc(C.ad)}</b><span></span></div>
        <div class="yz-ilk">${daire(C.ilk, 'İlk puanım', 'kir')}
          <h3>${e.length} soruda puanını yükseltebilirsin</h3><p>İpuçlarını oku ve cevaplarını düzelt. Bir düzeltme hakkın var; tamam olan yerlerden puan kaybetmezsin.</p>
          <div class="yz-alt"><button class="od-btn sari" data-is="duzeltbasla">Cevaplarımı düzelt</button></div></div>
        <div class="yz-liste">${C.sorular.map((s, n) => `<button class="yz-satir ${eksikMi(s) ? 'duzelt' : 'bitti'}" data-no="${n}"><span>${s.no}. soru<small>${eksikMi(s) ? 'Eksiği var' : 'Tamam'}</small></span><span class="yz-durum"><b>${s.ilk.puan} / ${s.puan}</b></span></button>`).join('')}</div>`, 'ilk');
    }

    // ---- yazılı kâğıdı ----
    function kagit() {
      const top = (C.yildiz || []).reduce((a, k) => a + k.y, 0), ayni = C.ilk === C.son;
      ciz(`<div class="yz-ust"><button class="yz-link" data-is="ana">‹ Çalışmalar</button><b>${esc(C.ders)}, ${esc(C.ad)}</b><span></span></div>
        <article class="yz-kagit"><header><div><img class="yz-logo" src="yazili-logo.svg" alt="Obir Kurs Merkezi"><h2>${esc(C.ders)} yazılı çalışması</h2>
            <dl><div><dt>Adı soyadı</dt><dd>${esc(kim.ad)}</dd></div><div><dt>Sınıfı</dt><dd>${esc(kim.sinif)}</dd></div><div><dt>Tarih</dt><dd>${gunYaz(C.bitis)}</dd></div></dl></div>
            <div class="yz-puanlar">${daire(C.ilk, 'İlk puanım', ayni ? 'yes' : 'kir')}${ayni ? '' : daire(C.son, 'Düzeltilmiş puanım', 'yes')}</div></header>
          ${top ? `<div class="yz-yildiz"><b>★ ${top} yıldız</b><span>${C.yildiz.map(k => `${esc(k.ad)} +${k.y}`).join(', ')}</span></div>` : ''}
          ${matMi() ? '<p class="yz-karsilastir"><b>Şimdi defterine bak.</b> Defterindeki çözümü, her sorunun altındaki adım adım çözümle karşılaştır. Eksik adımın varsa tamamla; okuldaki yazılıda o adımlar da puan alır.</p>' : ''}
          ${C.sorular.map(s => { const d = s.son.c !== s.ilk.c; return `<section class="yz-ks"><div class="yz-kn"><b>${s.son.puan}</b><i>${s.puan}</i></div><div>
            <h4>${s.no}. ${satir(s.soru)}</h4>
            <p class="yz-el${d ? ' eski' : ''}">${s.ilk.c ? elYaz(s, s.ilk.c) : 'Boş bırakıldı'}</p>${d ? `<p class="yz-el"><small>Düzelttim (${s.ilk.puan} → ${s.son.puan})</small>${elYaz(s, s.son.c)}</p>` : ''}
            <details><summary>${s.kutu ? 'Değerlendirme ve adım adım çözüm' : 'Değerlendirme ve örnek cevap'}</summary>${donut(s.son.l)}<p class="yz-ornek"><b>${s.kutu ? 'Çözüm:<br>' : 'Örnek cevap:'}</b> ${satir(s.ornek)}</p></details></div></section>`; }).join('')}
          <p class="yz-bilgi">${matMi() ? 'Burada yalnız sonuçlar puanlandı' : 'Bu kâğıdı yapay zekâ puanladı'}; okul notu değildir. Yanlış olduğunu düşündüğün yeri öğretmenine göster.</p></article>`, 'kagit');
    }

    alan.addEventListener('click', tikla);
    function tikla(e) {
      const b = e.target.closest('button'); if (!b || kapali || b.disabled) return;
      if (b.dataset.c) return ac(b.dataset.c);
      if (b.dataset.gun) return gunSor(b.dataset.gun);
      if (b.dataset.no) { kaydet(); i = +b.dataset.no; return soruCiz(); }
      const is = { ana: () => { kaydet().then(ana); }, geri: () => { kaydet(); i--; soruCiz(); }, ileri: () => { kaydet(); i++; soruCiz(); }, bitir: bitirSor, ver: () => gonder('bitir'), duzelt: () => gonder('duzelt'),
        vazgec: () => { q('#yzOnay').innerHTML = ''; }, duzeltbasla: () => { i = Math.max(0, C.sorular.findIndex(eksikMi)); soruCiz(); } }[b.dataset.is];
      if (is) is();
    }
    ana();
    return { kapat: () => { kaydet(); kapali = true; clearTimeout(nabiz); clearTimeout(zaman); alan.removeEventListener('click', tikla); } };
  }
  window.ObirYazili = { baslat };
})();
