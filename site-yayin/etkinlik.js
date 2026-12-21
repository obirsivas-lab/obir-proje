/* Obir Etkinlikler (2026-12-15): test olmayan, oyunlaştırılmış etkinlikler — doğru/yanlış, boşluk doldurma, eşleştirme,
   kutulara ayırma, sıralama. Ünite → istasyon (konu) → etkinlikler.
   Motor veri kaynağını bilmez; "kaynak" verir:
     liste()            → {uniteler:[{id, ders, unite, sinif, yildiz, yildizMax, istasyonlar:[{id, ad, ikon, toplam, cozulen, ilkDogru, yildiz}]}], esik}
     istasyon(u, s)     → {ad, ikon, etkinlikler:[görünüm]}   (cevaplar yok)
     kontrol(u, s, k, c)→ {dogru, cevap, aciklama}            (cevap/aciklama yalnız yanlışta)
     bitir(u, s)        → {toplam, ilkDogru, yildiz, yeniYildiz}
   Görünüm: dy {m:[{k,t}]} · bosluk {havuz, m:[{k,t}]} · kutu {kutular, m:[{k,t}]} · eslestir {m:[{k,t}], sag:[…]} · sirala {m:[{k, baslik, adimlar(karışık)}]}
   Yıldız: bir oyunda (istasyon baştan sona) ilk cevapların %esik'i doğruysa, istasyon başına bir kez; öğretmen ekranı ilk oyunu görür.
   Ilk deneme sayılır: yanlış yapılan tekli madde istasyon sonunda tekrar sorulur (puan getirmez). */
(function () {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const karistir = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const TUR_AD = { dy: 'Doğru mu, yanlış mı?', bosluk: 'Boşluk doldurma', kutu: 'Kutulara ayır', eslestir: 'Eşleştir', sirala: 'Sırala' };
  const bekle = ms => new Promise(r => setTimeout(r, ms));

  function baslat(alan, kaynak, sec = {}) {
    let liste = null, acikUnite = sec.unite || null;
    alan.classList.add('et-kok');

    async function ana() {
      alan.innerHTML = '<div class="et-yukle">Etkinlikler yükleniyor…</div>';
      try { liste = await kaynak.liste(); }
      catch (h) { alan.innerHTML = `<div class="et-bos">${esc(h.message || 'Etkinlikler açılamadı.')}<br><br><button class="et-btn" data-yenile>Tekrar dene</button></div>`; alan.querySelector('[data-yenile]').onclick = ana; return; }
      if (!liste.uniteler.length) { alan.innerHTML = '<div class="et-bos">Sınıfın için henüz etkinlik yok. Yakında burada olacak!</div>'; return; }
      if (!acikUnite || !liste.uniteler.some(u => u.id === acikUnite)) acikUnite = liste.uniteler.length === 1 ? liste.uniteler[0].id : null;
      acikUnite ? haritaCiz() : uniteCiz();
    }

    const yukari = () => { if (alan.getBoundingClientRect().top < 0) alan.scrollIntoView({ block: 'start', behavior: 'smooth' }); };

    // konunun okulda ilk işlendiği hafta (sunucu yalnız henüz işlenmemişse gönderir); c: cuma
    const hafta = c => { const b = new Date(c + 'T12:00'), a = new Date(b); a.setDate(a.getDate() - 4);
      const y = (d, o) => d.toLocaleDateString('tr-TR', o), g = { day: 'numeric' }, ga = { day: 'numeric', month: 'long' };
      return `${y(a, a.getMonth() === b.getMonth() ? g : ga)}–${y(b, ga)}`; };

    function uniteCiz() {
      const dersler = {};
      liste.uniteler.forEach(u => (dersler[u.ders] = dersler[u.ders] || []).push(u));
      alan.innerHTML = `<div class="et-bas"><h3>Etkinlikler</h3><p>Ders ve ünite seç, istasyonları tamamla, yıldızları topla.</p></div>` +
        Object.keys(dersler).sort().map(d => `<div class="et-ders">${esc(d)}</div><div class="et-uniteler">` + dersler[d].map(u => {
          const top = u.istasyonlar.reduce((a, s) => a + s.toplam, 0), coz = u.istasyonlar.reduce((a, s) => a + s.cozulen, 0);
          return `<button class="et-unite" data-u="${esc(u.id)}"><b>${esc(u.unite)}</b><span>${u.istasyonlar.length} istasyon · ${top} etkinlik</span>
            <div class="et-cubuk"><i style="width:${top ? Math.round(coz / top * 100) : 0}%"></i></div><em>⭐ ${u.yildiz} / ${u.yildizMax}</em></button>`;
        }).join('') + '</div>').join('');
      alan.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { acikUnite = b.dataset.u; haritaCiz(); });
    }

    function haritaCiz() {
      const u = liste.uniteler.find(x => x.id === acikUnite);
      const tek = liste.uniteler.length === 1;
      alan.innerHTML = `
        ${tek ? '' : '<button class="et-geri" data-geri>‹ Üniteler</button>'}
        <div class="et-ust">
          <div><div class="et-ders">${esc(u.ders)} · ${u.sinif}. sınıf</div><h3>${esc(u.unite)}</h3></div>
          <div class="et-yildizlar" title="Bu üniteden kazandığın yıldız"><span>⭐</span><b>${u.yildiz}</b><small>/ ${u.yildizMax}</small></div>
        </div>
        <p class="et-kural">Her istasyonda ilk denemede <b>%${liste.esik}</b> ve üstü doğru yaparsan <b>1 yıldız</b> kazanırsın. Yıldızı alamazsan istasyonu yeniden oyna; her oyunda o oyundaki ilk cevapların sayılır.</p>
        <div class="et-harita">${u.istasyonlar.map((s, i) => {
          const yuzde = s.toplam ? Math.round(s.ilkDogru / s.toplam * 100) : 0, bitti = s.cozulen >= s.toplam;
          return `<button class="et-ist${s.yildiz ? ' yildizli' : bitti ? ' bitti' : ''}" data-s="${esc(s.id)}" style="--i:${i}">
            <span class="et-ikon">${esc(s.ikon || '📘')}</span>
            <span class="et-ist-yazi"><small>${i + 1}. istasyon</small><b>${esc(s.ad)}</b>
              <span class="et-cubuk"><i style="width:${s.toplam ? Math.round(s.cozulen / s.toplam * 100) : 0}%"></i></span>
              <em>${s.cozulen ? `İlk oyunda %${yuzde} doğru` : `${s.toplam} etkinlik`}</em>${s.islenir ? `<em class="et-erken">📅 İleri konu var: okulda en geç ${hafta(s.islenir)} haftasında işlenecek</em>` : ''}</span>
            <span class="et-ist-y">${s.yildiz ? '⭐' : '☆'}</span></button>`;
        }).join('')}</div>`;
      const g = alan.querySelector('[data-geri]'); if (g) g.onclick = uniteCiz;
      alan.querySelectorAll('[data-s]').forEach(b => b.onclick = () => oyna(u, b.dataset.s));
      yukari();
    }

    // ---------------- oyun ----------------
    async function oyna(u, sid) {
      alan.innerHTML = '<div class="et-yukle">İstasyon hazırlanıyor…</div>';
      let ist;
      try { ist = await kaynak.istasyon(u.id, sid); }
      catch (h) { alan.innerHTML = `<div class="et-bos">${esc(h.message || 'Açılamadı.')}<br><br><button class="et-btn" data-geri>Geri</button></div>`; alan.querySelector('[data-geri]').onclick = haritaCiz; return; }
      // kartlar: tekli maddeler tek tek; eşleştirme bir kart; sıralama her dizi bir kart
      const kartlar = [];
      ist.etkinlikler.forEach(e => {
        if (e.tur === 'eslestir') kartlar.push({ e, tur: 'eslestir' });
        else if (e.tur === 'sirala') e.m.forEach(m => kartlar.push({ e, tur: 'sirala', m }));
        else karistir(e.m).forEach(m => kartlar.push({ e, tur: e.tur, m }));
      });
      const toplam = ist.etkinlikler.reduce((a, e) => a + e.m.length, 0);
      const D = { sira: 0, dogru: 0, seri: 0, enSeri: 0, tekrar: [], tekrarda: false, cevaplanan: 0 };
      const kontrol = async (k, c) => kaynak.kontrol(u.id, sid, k, c);

      alan.innerHTML = `<div class="et-oyun">
        <div class="et-oyun-ust"><button class="et-kapat" data-kapat aria-label="İstasyondan çık">✕</button>
          <div class="et-ilerle"><i></i></div><div class="et-seri" title="Art arda doğru">🔥 <b>0</b></div></div>
        <div class="et-oyun-ad">${esc(ist.ikon || '')} ${esc(ist.ad)}</div>
        <div class="et-sahne"></div></div>`;
      yukari();
      const sahne = alan.querySelector('.et-sahne'), ilerle = alan.querySelector('.et-ilerle i'), seriEl = alan.querySelector('.et-seri b');
      alan.querySelector('[data-kapat]').onclick = ana;      // yapılanlar her cevapta kaydedildi
      const guncelle = () => { ilerle.style.width = Math.min(100, Math.round(D.cevaplanan / toplam * 100)) + '%'; seriEl.textContent = D.seri; seriEl.parentNode.classList.toggle('sicak', D.seri >= 3); };
      const sonuc = (dogru, ilk) => {
        if (ilk) { D.cevaplanan++; if (dogru) D.dogru++; }
        if (dogru) { D.seri++; D.enSeri = Math.max(D.enSeri, D.seri); } else D.seri = 0;
        guncelle();
      };

      // tekli kart (dy / bosluk / kutu): seç → kontrol → geri bildirim → devam
      function tekli(kart, ilk) {
        return new Promise(bitti => {
          const { e, m } = kart;
          let secenek = '';
          if (e.tur === 'dy') secenek = `<div class="et-dy"><button class="et-sec yanlis" data-c="0">✗ Yanlış</button><button class="et-sec dogru" data-c="1">✓ Doğru</button></div>`;
          else if (e.tur === 'bosluk') secenek = `<div class="et-havuz">${karistir(e.havuz).map(h => `<button class="et-sec" data-c="${esc(h)}">${esc(h)}</button>`).join('')}</div>`;
          else secenek = `<div class="et-kutular n${e.kutular.length}">${e.kutular.map((x, i) => `<button class="et-sec et-kutu" data-c="${i}">${esc(x)}</button>`).join('')}</div>`;
          const metin = e.tur === 'bosluk' ? esc(m.t).replace('___', '<span class="et-bosluk">?</span>') : esc(m.t);
          sahne.innerHTML = `<div class="et-kart giris">
            <div class="et-tur">${ilk ? TUR_AD[e.tur] : '🔁 Tekrar · ' + TUR_AD[e.tur]}</div>
            <div class="et-yonerge">${esc(e.yonerge)}</div>
            <div class="et-metin${e.tur === 'kutu' ? ' et-buyuk' : ''}">${metin}</div>
            ${secenek}<div class="et-geri-bildirim" aria-live="polite"></div></div>`;
          const kartEl = sahne.firstElementChild, gb = kartEl.querySelector('.et-geri-bildirim');
          kartEl.querySelectorAll('.et-sec').forEach(b => b.onclick = async () => {
            kartEl.querySelectorAll('.et-sec').forEach(x => x.disabled = true);
            b.classList.add('secili');
            const c = e.tur === 'dy' ? b.dataset.c === '1' : e.tur === 'kutu' ? +b.dataset.c : b.dataset.c;
            let r;
            try { r = await kontrol(m.k, c); } catch (h) { gb.innerHTML = `<div class="et-hata">${esc(h.message || 'Kaydedilemedi.')}</div>`; kartEl.querySelectorAll('.et-sec').forEach(x => x.disabled = false); b.classList.remove('secili'); return; }
            sonuc(r.dogru, ilk);
            if (e.tur === 'bosluk') kartEl.querySelector('.et-bosluk').textContent = r.dogru ? c : r.cevap;
            if (r.dogru) {
              b.classList.add('iyi'); kartEl.classList.add('iyi');
              gb.innerHTML = `<div class="et-tebrik">${D.seri >= 3 ? '🔥 ' + D.seri + ' seri!' : ['Harika!', 'Doğru!', 'Süper!', 'Aferin!'][Math.floor(Math.random() * 4)]}</div>`;
              await bekle(750); bitti();
            } else {
              b.classList.add('kotu'); kartEl.classList.add('kotu');
              if (ilk) D.tekrar.push(kart);
              const dogruBtn = [...kartEl.querySelectorAll('.et-sec')].find(x => (e.tur === 'dy' ? (x.dataset.c === '1') === r.cevap : e.tur === 'kutu' ? +x.dataset.c === r.cevap : x.dataset.c === r.cevap));
              if (dogruBtn) dogruBtn.classList.add('iyi');
              const cevapYazi = e.tur === 'dy' ? (r.cevap ? 'Doğru' : 'Yanlış') : e.tur === 'kutu' ? e.kutular[r.cevap] : r.cevap;
              gb.innerHTML = `<div class="et-dogrusu"><b>Doğrusu: ${esc(cevapYazi)}</b>${r.aciklama ? `<p>${esc(r.aciklama)}</p>` : ''}
                ${ilk ? '<small>Bu soru istasyonun sonunda tekrar gelecek.</small>' : ''}<button class="et-btn" data-devam>Devam</button></div>`;
              gb.querySelector('[data-devam]').onclick = bitti; gb.querySelector('[data-devam]').focus();
            }
          });
        });
      }

      // eşleştirme: soldan bir kavram, sağdan karşılığı; her sol kavram bir madde (ilk denemesi sayılır)
      function eslestir(kart) {
        return new Promise(bitti => {
          const { e } = kart, ilkte = {}, yanlisSay = {};
          let secili = null, kalan = e.m.length;
          sahne.innerHTML = `<div class="et-kart giris">
            <div class="et-tur">${TUR_AD.eslestir}</div><div class="et-yonerge">${esc(e.yonerge)} <span>Önce soldan, sonra sağdan seç.</span></div>
            <div class="et-es"><div class="et-es-sol">${karistir(e.m).map(m => `<button class="et-es-k" data-k="${esc(m.k)}">${esc(m.t)}</button>`).join('')}</div>
            <div class="et-es-sag">${e.sag.map(s => `<button class="et-es-k sag" data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div></div>
            <div class="et-geri-bildirim" aria-live="polite"></div></div>`;
          const kartEl = sahne.firstElementChild, gb = kartEl.querySelector('.et-geri-bildirim');
          kartEl.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
            if (b.disabled) return;
            kartEl.querySelectorAll('[data-k]').forEach(x => x.classList.remove('secili'));
            b.classList.add('secili'); secili = b;
          });
          kartEl.querySelectorAll('[data-s]').forEach(b => b.onclick = async () => {
            if (b.disabled) return;
            if (!secili) { gb.innerHTML = '<div class="et-ipucu">Önce soldan bir kavram seç.</div>'; return; }
            const sol = secili, k = sol.dataset.k, ilk = !(k in ilkte);
            let r;
            try { r = await kontrol(k, b.dataset.s); } catch (h) { gb.innerHTML = `<div class="et-hata">${esc(h.message || 'Kaydedilemedi.')}</div>`; return; }
            if (ilk) ilkte[k] = r.dogru;
            sonuc(r.dogru, ilk);
            if (r.dogru) {
              const renk = (e.m.length - kalan) % 6;
              [sol, b].forEach(x => { x.disabled = true; x.classList.remove('secili'); x.classList.add('eslesti', 'r' + renk); });
              secili = null; kalan--; gb.innerHTML = '';
              if (!kalan) { gb.innerHTML = '<div class="et-tebrik">Hepsi eşleşti! 🎉</div>'; await bekle(900); bitti(); }
            } else {
              yanlisSay[k] = (yanlisSay[k] || 0) + 1;
              b.classList.add('salla'); setTimeout(() => b.classList.remove('salla'), 450);
              if (yanlisSay[k] >= 2 && r.cevap) {
                const d = [...kartEl.querySelectorAll('[data-s]')].find(x => x.dataset.s === r.cevap);
                if (d) { d.classList.add('ipucu'); setTimeout(() => d.classList.remove('ipucu'), 1600); }
                gb.innerHTML = '<div class="et-ipucu">Parlayan kutu doğru karşılık.</div>';
              } else gb.innerHTML = '<div class="et-ipucu">Olmadı, başka bir karşılık dene.</div>';
            }
          });
        });
      }

      // sıralama: karışık adımlardan doğru sıradakine dokun; ilk yanlışta madde ilk denemede yanlış sayılır
      function sirala(kart) {
        return new Promise(bitti => {
          const { e, m } = kart;
          let sira = 0, hata = false, yanlisSay = 0;
          sahne.innerHTML = `<div class="et-kart giris">
            <div class="et-tur">${TUR_AD.sirala}</div><div class="et-yonerge">${esc(e.yonerge)}</div>
            <div class="et-metin">${esc(m.baslik)}</div>
            <ol class="et-dizi">${m.adimlar.map(() => '<li></li>').join('')}</ol>
            <div class="et-adimlar">${m.adimlar.map(a => `<button class="et-sec" data-a="${esc(a)}">${esc(a)}</button>`).join('')}</div>
            <div class="et-geri-bildirim" aria-live="polite"></div></div>`;
          const kartEl = sahne.firstElementChild, gb = kartEl.querySelector('.et-geri-bildirim'), yuva = kartEl.querySelectorAll('.et-dizi li');
          kartEl.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
            if (b.disabled) return;
            let r;
            try { r = await kontrol(m.k, { i: sira, t: b.dataset.a, n: m.adimlar.length }); } catch (h) { gb.innerHTML = `<div class="et-hata">${esc(h.message || 'Kaydedilemedi.')}</div>`; return; }
            if (r.dogru) {
              b.disabled = true; b.classList.add('kullanildi');
              yuva[sira].textContent = b.dataset.a; yuva[sira].classList.add('dolu');
              sira++; yanlisSay = 0; gb.innerHTML = '';
              if (sira === m.adimlar.length) {
                sonuc(!hata, true);
                gb.innerHTML = `<div class="et-tebrik">${hata ? 'Sıralama tamam!' : 'Kusursuz sıralama! 🎉'}</div>`;
                await bekle(900); bitti();
              }
            } else {
              if (!hata) { hata = true; D.seri = 0; guncelle(); }
              yanlisSay++;
              b.classList.add('salla'); setTimeout(() => b.classList.remove('salla'), 450);
              if (yanlisSay >= 2 && r.cevap) {
                const d = [...kartEl.querySelectorAll('[data-a]')].find(x => x.dataset.a === r.cevap);
                if (d) { d.classList.add('ipucu'); setTimeout(() => d.classList.remove('ipucu'), 1600); }
                gb.innerHTML = '<div class="et-ipucu">Parlayan adım sıradaki.</div>';
              } else gb.innerHTML = `<div class="et-ipucu">${sira + 1}. sıraya bu gelmez, tekrar dene.</div>`;
            }
          });
        });
      }

      for (const kart of kartlar) {
        if (kart.tur === 'eslestir') await eslestir(kart);
        else if (kart.tur === 'sirala') await sirala(kart);
        else await tekli(kart, true);
      }
      // tekrar destesi: yanlışlar doğru yapılana kadar
      while (D.tekrar.length) {
        const deste = D.tekrar; D.tekrar = [];
        sahne.innerHTML = `<div class="et-kart giris et-ara"><div class="et-ara-ikon">🔁</div><b>Tekrar zamanı</b><p>${deste.length} soruyu yanlış yaptın. Şimdi doğrularını yap, istasyonu bitir.</p><button class="et-btn" data-devam>Başla</button></div>`;
        await new Promise(r => sahne.querySelector('[data-devam]').onclick = r);
        for (const kart of karistir(deste)) {
          const once = D.tekrar.length;
          await tekli(kart, false);
          // tekrar sırasında yine yanlışsa bir tur daha gelir
          if (D.seri === 0 && D.tekrar.length === once) D.tekrar.push(kart);
        }
      }
      let son;
      try { son = await kaynak.bitir(u.id, sid); } catch (h) { son = { toplam, ilkDogru: D.dogru, yildiz: false, yeniYildiz: false }; }
      bitisCiz(u, sid, son);
    }

    function bitisCiz(u, sid, son) {
      const yuzde = son.toplam ? Math.round(son.ilkDogru / son.toplam * 100) : 0;
      const sira = u.istasyonlar.findIndex(s => s.id === sid), sonraki = u.istasyonlar[sira + 1];
      alan.innerHTML = `<div class="et-bitis${son.yeniYildiz ? ' yeni' : ''}">
        <div class="et-bitis-y">${son.yeniYildiz ? '⭐' : son.yildiz ? '⭐' : '🏁'}</div>
        <h3>${son.yeniYildiz ? 'Yıldızı kaptın!' : son.yildiz ? 'İstasyon tamam!' : 'İstasyon bitti!'}</h3>
        <div class="et-yuzde"><b>%${yuzde}</b><span>bu oyunda ilk denemede doğru (${son.ilkDogru} / ${son.toplam})</span></div>
        <p>${son.yeniYildiz ? 'Bu istasyondan 1 yıldız kazandın. Obir Yıldız toplamına eklendi.' : son.yildiz ? 'Bu istasyonun yıldızını daha önce almıştın.' : `Yıldız için bir oyunda ilk denemede %${liste.esik} gerekiyor. Yanlışlarını öğrendin, şimdi tekrar oyna; bu sefer olacak!`}</p>
        <div class="et-bitis-dugme">${sonraki ? `<button class="et-btn" data-s="${esc(sonraki.id)}">Sonraki istasyon ›</button>` : ''}<button class="et-btn sade" data-harita>İstasyonlara dön</button></div></div>`;
      if (son.yeniYildiz && sec.yildizKazandi) sec.yildizKazandi();
      const sb = alan.querySelector('[data-s]');
      alan.querySelector('[data-harita]').onclick = ana;
      if (sb) sb.onclick = async () => { await ana(); const u2 = liste.uniteler.find(x => x.id === u.id); oyna(u2, sb.dataset.s); };
    }

    ana();
    return { yenile: ana };
  }

  // Tam içerikten (cevaplı) öğrenci görünümü + cevap tablosu: önizleme kaynağı kullanır; sunucu aynısını PHP'de yapar (etkinlik_gorunum)
  function gorunum(ist) {
    const cevap = {};
    const etk = ist.etkinlikler.map((e, ei) => {
      const v = { tur: e.tur, yonerge: e.yonerge };
      if (e.tur === 'eslestir') {
        v.m = e.m.map((m, i) => { const k = ei + '.' + i; cevap[k] = { c: m.sag }; return { k, t: m.sol }; });
        v.sag = karistir(e.m.map(m => m.sag));
      } else if (e.tur === 'sirala') {
        v.m = e.m.map((m, i) => { const k = ei + '.' + i; cevap[k] = { c: m.adimlar }; return { k, baslik: m.baslik, adimlar: karistir(m.adimlar) }; });
      } else {
        if (e.havuz) v.havuz = e.havuz;
        if (e.kutular) v.kutular = e.kutular;
        v.m = e.m.map((m, i) => { const k = ei + '.' + i; cevap[k] = { c: e.tur === 'dy' ? m.d : e.tur === 'kutu' ? m.k : m.c, a: m.a || '' }; return { k, t: m.t }; });
      }
      return v;
    });
    return { gorunum: { ad: ist.ad, ikon: ist.ikon, etkinlikler: etk }, cevap };
  }
  // tek cevabın denetimi (önizleme); sunucudaki etkinlik_denetle ile aynı kural
  function denetle(kayit, c) {
    if (Array.isArray(kayit.c)) {              // sıralama: {i, t}
      const dogru = c && kayit.c[c.i] === c.t;
      return { dogru, son: dogru && c.i === kayit.c.length - 1, cevap: dogru ? undefined : kayit.c[c.i] };
    }
    const dogru = kayit.c === c;
    return { dogru, cevap: dogru ? undefined : kayit.c, aciklama: dogru ? undefined : kayit.a };
  }

  window.ObirEtkinlik = { baslat, gorunum, denetle };
})();
