/* Tahsilat makbuzu (yönetim paneli > Finans > Tahsilat). Veri finans-api.php'den, oturum çereziyle. */
(() => {
  'use strict';
  const kok = document.getElementById('kok');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const tl = x => Number(x || 0).toLocaleString('tr-TR', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const trh = s => s ? s.slice(0, 10).split('-').reverse().join('.') : '';
  // tutarı yazıyla: 12000 -> "On İki Bin"
  const BIR = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz'], ON = ['', 'On', 'Yirmi', 'Otuz', 'Kırk', 'Elli', 'Altmış', 'Yetmiş', 'Seksen', 'Doksan'];
  const uc = n => { const y = Math.floor(n / 100), o = Math.floor(n % 100 / 10), b = n % 10; return [y ? (y > 1 ? BIR[y] + ' ' : '') + 'Yüz' : '', ON[o], BIR[b]].filter(Boolean).join(' '); };
  function yaziyla(x) {
    let n = Math.floor(x); const kr = Math.round((x - n) * 100);
    if (!n && !kr) return 'Sıfır Türk Lirası';
    const k = [];
    for (const ad of ['', 'Bin', 'Milyon', 'Milyar']) { const p = n % 1000; n = Math.floor(n / 1000); if (p) k.unshift(ad === 'Bin' && p === 1 ? 'Bin' : (uc(p) + (ad ? ' ' + ad : ''))); if (!n) break; }
    return ((k.length ? k.join(' ') + ' Türk Lirası' : '') + (kr ? ' ' + uc(kr) + ' Kuruş' : '')).trim();
  }
  const q = new URLSearchParams(location.search);
  (async () => {
    let c;
    try {
      const r = await fetch('finans-api.php', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Obir': '1'}, body: JSON.stringify({islem: 'makbuz', yil: q.get('yil') || undefined, no: q.get('no') || ''}), credentials: 'same-origin', cache: 'no-store'});
      c = await r.json();
    } catch (_) { c = {ok: false, mesaj: 'Bağlantı kurulamadı.'}; }
    if (!c.ok) { kok.innerHTML = `<p class="hata">${esc(c.mesaj || 'Makbuz açılamadı.')}${c.giris ? '<br><br><a href="yonetim.html">Yönetim paneline giriş yapın</a>' : ''}</p>`; return; }
    const m = c.makbuz, o = c.ogrenci, s = c.sozlesme, top = m.satirlar.reduce((a, x) => a + x.tutar, 0);
    const kasa = m.satirlar.map(x => esc(x.kasa)).join(' + ');
    const kisaltma = m.dagilim.length > 1 ? `Ödeme, vadesi en eski taksitten başlanarak ${m.dagilim.length} taksite dağıtılmıştır.` : '';
    document.title = `Makbuz ${m.no} – ${o.ad}`;
    const tamSayfa = () => `<div class="sayfa yarim">
      <span class="ornek">DENEME</span>${m.iptal ? '<span class="iptal-damga">İPTAL</span>' : ''}
      <div class="ust"><img src="assets/obir-logo.svg" alt="Obir"><div class="kurum"><b>ÖZEL O BİR SOSYAL ETKİNLİK VE GELİŞİM MERKEZİ</b>Kardeşler Mah. Bağdat Cad. 51-48 Sk. No: 8A · Sivas<br>0533 229 80 58 · obirkurs.com.tr</div></div>
      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:10px">
        <div><h1>TAHSİLAT MAKBUZU</h1><div class="kucuk">${esc(c.yil.replace('-', '–'))} Eğitim Yılı</div></div>
        <table style="width:auto"><tr><th>Makbuz No</th><td>${esc(m.no)}</td></tr><tr><th>Ödeme Tarihi</th><td>${trh(m.tarih)}${m.saat ? ' ' + esc(m.saat) : ''}</td></tr></table></div>
      <table class="bilgi" style="margin-top:10px">
        <tr><td>Öğrenci</td><td>${esc(o.no)} – ${esc(o.ad)} (${esc(String(o.sinif).replace(/^0/, ''))}${o.sube ? ' · ' + esc(o.sube) : ''})</td><td>Sözleşme</td><td>${s ? trh(s.tarih) + ' · ' + tl(s.net) + ' ₺' : ''}</td></tr>
        <tr><td>Velisi</td><td>${esc(o.veli)}${o.yakinlik ? ' (' + esc(o.yakinlik) + ')' : ''}</td><td>Ödeme Şekli</td><td>${kasa}</td></tr></table>
      <h2>Bu makbuzla ödenen</h2>
      <table><tr><th>Taksit</th><th>Vade</th><th class="t">Taksit Tutarı</th><th class="t">Ödenen</th><th>Ücret Kalemi</th></tr>
        ${m.dagilim.map(d => `<tr><td>${d.taksitNo}. Taksit</td><td>${trh(d.vade)}</td><td class="t">${tl(d.taksit)} ₺</td><td class="t">${tl(d.tutar)} ₺</td><td>${esc(d.kalem)}</td></tr>`).join('')}
        ${m.satirlar.length > 1 ? m.satirlar.map(x => `<tr><td colspan="3" class="kucuk">${esc(x.kasa)}</td><td class="t kucuk">${tl(x.tutar)} ₺</td><td></td></tr>`).join('') : ''}
        <tr class="top"><td colspan="3">TOPLAM</td><td class="t">${tl(top)} ₺</td><td></td></tr></table>
      <div class="tutar-yazi">Yalnız ${esc(yaziyla(top))} (${tl(top)} ₺) tahsil edilmiştir.</div>
      ${kisaltma ? `<div class="kucuk">${kisaltma}</div>` : ''}${m.aciklama ? `<div class="kucuk">Not: ${esc(m.aciklama)}</div>` : ''}
      ${(m.duzeltme || []).length ? `<div class="kucuk">Düzeltildi: ${m.duzeltme.map(d => trh(d.zaman) + ' · ' + esc(d.kim)).join('; ')}</div>` : ''}
      ${m.iptal ? `<div class="kucuk" style="color:#c0392b"><b>İptal edildi:</b> ${trh(m.iptal.zaman)} · ${esc(m.iptal.kim)} · ${esc(m.iptal.neden)}</div>` : ''}
      <div class="imza"><div>Ödemeyi Alan<br><b>${esc(m.alan)}</b></div><div>Ödeyen (Veli)<br><b>${esc(o.veli)}</b></div></div>
      ${s ? `<div class="ikili" style="margin-top:6px">
        <div><h2>Ödemeler</h2><table><tr><th>Tarih</th><th>Makbuz</th><th class="t">Tutar</th></tr>${c.odemeler.map(t => `<tr><td>${trh(t.tarih)}</td><td>${esc(t.makbuz)}</td><td class="t">${tl(t.tutar)}</td></tr>`).join('')}
          <tr class="top"><td colspan="2">TOPLAM</td><td class="t">${tl(c.odemeler.reduce((a, t) => a + t.tutar, 0))}</td></tr></table></div>
        <div><h2>Kalan Taksitler</h2><table><tr><th>Taksit</th><th>Vade</th><th class="t">Kalan</th></tr>${s.kalanTaksit.map(t => `<tr><td>${t.no}</td><td>${trh(t.vade)}</td><td class="t">${tl(t.kalan)}</td></tr>`).join('') || '<tr><td colspan="3">Kalan taksit yok</td></tr>'}
          <tr class="top"><td colspan="2">TOPLAM</td><td class="t">${tl(s.kalan)}</td></tr></table></div></div>
      <p class="kucuk" style="margin-top:10px">Sözleşme tutarı ${tl(s.net)} ₺${s.iade ? ' · İade ' + tl(s.iade) + ' ₺' : ''} · Kalan ${tl(s.kalan)} ₺. Bu makbuz fatura yerine geçmez.</p>` : ''}
    </div>`;
    // yarım A4 (148 mm): kesme çizgili; iki nüshada üstü veli, altı kurum nüshası (kullanıcı isteği 2026-12-26)
    const sonraki = s && s.kalanTaksit.length ? s.kalanTaksit[0] : null;
    const odenenTop = c.odemeler.reduce((a, t) => a + t.tutar, 0);
    const yarim = nusha => `<div class="mk-yarim">
      ${m.iptal ? '<span class="iptal-damga mk-damga">İPTAL</span>' : ''}<span class="ornek">DENEME</span>
      <div class="ust mk-ust"><img src="assets/obir-logo.svg" alt="Obir"><div class="kurum"><b>ÖZEL O BİR SOSYAL ETKİNLİK VE GELİŞİM MERKEZİ</b>Kardeşler Mah. Bağdat Cad. 51-48 Sk. No: 8A · Sivas · 0533 229 80 58</div></div>
      <div class="mk-bas"><div><h1>TAHSİLAT MAKBUZU</h1><div class="kucuk">${esc(c.yil.replace('-', '–'))} Eğitim Yılı${nusha ? ' · <b>' + nusha + '</b>' : ''}</div></div>
        <table style="width:auto"><tr><th>Makbuz No</th><td>${esc(m.no)}</td></tr><tr><th>Ödeme Tarihi</th><td>${trh(m.tarih)}${m.saat ? ' ' + esc(m.saat) : ''}</td></tr></table></div>
      <table class="bilgi mk-t">
        <tr><td>Öğrenci</td><td>${esc(o.no)} – ${esc(o.ad)} (${esc(String(o.sinif).replace(/^0/, ''))}${o.sube ? ' · ' + esc(o.sube) : ''})</td><td>Ödeme Şekli</td><td>${kasa}</td></tr>
        <tr><td>Velisi</td><td>${esc(o.veli)}${o.yakinlik ? ' (' + esc(o.yakinlik) + ')' : ''}</td><td>Sözleşme</td><td>${s ? trh(s.tarih) + ' · ' + tl(s.net) + ' ₺' : ''}</td></tr></table>
      <table class="mk-t"><tr><th>Taksit</th><th>Vade</th><th class="t">Taksit Tutarı</th><th class="t">Ödenen</th><th>Ücret Kalemi</th></tr>
        ${m.dagilim.map(d => `<tr><td>${d.taksitNo}. Taksit</td><td>${trh(d.vade)}</td><td class="t">${tl(d.taksit)} ₺</td><td class="t">${tl(d.tutar)} ₺</td><td>${esc(d.kalem)}</td></tr>`).join('')}
        ${m.satirlar.length > 1 ? m.satirlar.map(x => `<tr><td colspan="3" class="kucuk">${esc(x.kasa)}</td><td class="t kucuk">${tl(x.tutar)} ₺</td><td></td></tr>`).join('') : ''}
        <tr class="top"><td colspan="3">TOPLAM</td><td class="t">${tl(top)} ₺</td><td></td></tr></table>
      <div class="tutar-yazi mk-yazi">Yalnız ${esc(yaziyla(top))} (${tl(top)} ₺) tahsil edilmiştir.</div>
      ${s ? `<div class="kucuk mk-ozet">Sözleşme ${tl(s.net)} ₺ · Bugüne kadar ödenen ${tl(odenenTop)} ₺ · <b>Kalan ${tl(s.kalan)} ₺</b>${sonraki ? ` · Sıradaki taksit ${trh(sonraki.vade)}: ${tl(sonraki.kalan)} ₺` : ''}</div>` : ''}
      ${m.aciklama ? `<div class="kucuk">Not: ${esc(m.aciklama)}</div>` : ''}${m.iptal ? `<div class="kucuk" style="color:#c0392b"><b>İptal edildi:</b> ${trh(m.iptal.zaman)} · ${esc(m.iptal.kim)} · ${esc(m.iptal.neden)}</div>` : ''}
      <div class="imza mk-imza"><div>Ödemeyi Alan<br><b>${esc(m.alan)}</b></div><div>Ödeyen (Veli)<br><b>${esc(o.veli)}</b></div></div>
      <div class="kucuk mk-dip">Bu makbuz fatura yerine geçmez.</div></div>`;
    const bicimler = {yarim: ['Yarım A4', () => `<div class="sayfa mk-a4">${yarim('')}<div class="mk-kes">✂ kesme çizgisi</div></div>`],
      iki: ['İki nüsha (veli + kurum)', () => `<div class="sayfa mk-a4">${yarim('Veli nüshası')}<div class="mk-kes">✂ kesme çizgisi</div>${yarim('Kurum nüshası')}</div>`],
      tam: ['Tam sayfa (ödeme geçmişiyle)', tamSayfa]};
    let bicim = (() => { try { return bicimler[localStorage.getItem('obir-makbuz-bicim')] ? localStorage.getItem('obir-makbuz-bicim') : 'yarim'; } catch (_) { return 'yarim'; } })();
    const ciz = () => {
      kok.innerHTML = `<div class="ekran"><b>Deneme dönemi:</b> portal makbuzu. Esas kayıt ve makbuz K12net'tedir.<br>
        <label>Kâğıt: <select id="mkb">${Object.entries(bicimler).map(([k, [a]]) => `<option value="${k}"${k === bicim ? ' selected' : ''}>${a}</option>`).join('')}</select></label> <button type="button" id="yz">Yazdır / PDF</button></div>${bicimler[bicim][1]()}`;
      document.body.classList.toggle('mk-kenarsiz', bicim !== 'tam');
      document.getElementById('mkb').onchange = e => { bicim = e.target.value; try { localStorage.setItem('obir-makbuz-bicim', bicim); } catch (_) {} ciz(); };
      document.getElementById('yz').onclick = () => window.print();
    };
    ciz();
  })();
})();
