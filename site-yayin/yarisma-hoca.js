/* Öğretmen portalındaki Yarışma sekmesi: bütün öğretmenler misafir olarak girer, provada yarışır; yönetim saati değiştirir, durdurur, sonucu görür. */
(() => {
  'use strict';
  const Y = window.ObirYarisma, o = {jeton: () => '', jetonYaz: () => {}};
  const EVRE = {kapali: 'Oda kapalı', bekle: 'Oda açık, başlamasını bekliyor', altin: 'Sürüyor', soru: 'Sürüyor', kontrol: 'Sürüyor', sonuc: 'Sürüyor', son: 'Bitti'};
  let sayac = null;
  // u: ogretmen.js yardımcıları {ic, esc, sor, bildir, yonetim, gecerli: () => hâlâ bu sekmede mi}
  async function ciz(u) {
    clearTimeout(sayac);
    const {esc} = u, yenile = () => { if (u.gecerli()) ciz(u); };
    let l;
    try { l = u.yonetim ? (await Y.iste(o, 'yon_liste')).yarismalar : (await Y.iste(o, 'ozet')).yarisma; }
    catch (e) { if (u.gecerli()) { u.ic().innerHTML = `<div class="bos">${esc(e.message)}<div class="dugmeler" style="justify-content:center"><button class="btn sade" id="yrt">Tekrar dene</button></div></div>`; document.getElementById('yrt').onclick = yenile; } return; }
    if (!u.gecerli()) return;
    const kart = y => {
      const suren = !['kapali', 'bekle', 'son'].includes(y.evre), odada = !y.iptal && y.evre !== 'kapali' && y.kalan > -(y.dk * 60000 + 1800000), bitti = y.evre === 'son';
      return `<div class="kart" data-id="${esc(y.id)}"><h4>${y.prova ? 'Prova: ' : ''}${esc(y.baslik)}</h4>
        <p>${y.prova ? 'Yalnız öğretmenler görür ve yarışır; yıldız verilmez' : y.sinif + '. sınıflar'} · ${esc(Y.gunYaz(y.bas))} ${Y.saat(y.bas)} · ${y.soru} soru, yaklaşık ${y.dk} dakika</p>
        <p><b>${y.iptal ? 'İptal edildi' : !y.hazir ? 'Duyuruldu, sorular henüz yüklenmedi' : y.durdu ? 'Durduruldu' : EVRE[y.evre]}</b>${suren ? ` · ${y.no + 1}. soru` : ''}${y.evre === 'kapali' && y.hazir && !y.iptal ? ' · son 5 dakikada açılır' : ''}</p>
        <div class="dugmeler">${odada ? `<button class="btn sari" data-gir>${bitti ? 'Sonuç ekranını aç' : y.prova ? 'Provaya gir' : 'Misafir olarak gir'}</button>` : ''}
        ${u.yonetim ? `${y.prova && !suren ? '<button class="btn sari" data-hemen>1 dakika sonra başlat</button>' : ''}
          ${suren ? (y.durdu ? '<button class="btn sari" data-is="yon_devam">Devam ettir</button>' : '<button class="btn sade" data-is="yon_durdur">Durdur</button>') : ''}
          ${!bitti || y.prova || y.iptal ? '<button class="btn sade" data-saat>Gün ve saati değiştir</button>' : ''}
          ${!bitti && !y.iptal ? '<button class="btn sade" data-iptal>İptal et</button>' : ''}
          ${y.evre !== 'kapali' ? '<button class="btn sade" data-rapor>Sonuçlar</button>' : ''}` : ''}</div><div data-ek></div></div>`;
    };
    u.ic().innerHTML = `<h2 class="bas">Canlı yarışma</h2>${l.length ? l.map(kart).join('') : '<div class="bos">Planlanmış yarışma yok.</div>'}
      <div class="kart"><h4>Nasıl işler?</h4><p>Oda başlangıçtan 5 dakika önce açılır. Öğretmenler kepli logoyla misafir olur; öğrenciler kimlerin geldiğini görür. Öğretmen soruları izler ve tepki gönderir, sıralamaya ve sınıf hedefine girmez.</p></div>`;
    u.ic().onclick = async e => {
      if (!u.gecerli()) return;                 // başka sekmeye geçilmiş
      const b = e.target.closest('button'), k = e.target.closest('[data-id]'); if (!b || !k) return;
      const id = k.dataset.id, y = l.find(x => x.id === id), ek = k.querySelector('[data-ek]');
      const yap = async (islem, p = {}) => { b.disabled = true; try { await Y.iste(o, islem, {id, ...p}); u.bildir('Kaydedildi.'); yenile(); } catch (h) { b.disabled = false; if (h.onay && await u.sor('Yarışma başlamış', h.message, 'Evet, sil ve yeniden planla')) return yap(islem, {...p, onay: '1'}); if (!h.onay) u.bildir(h.message, true); } };
      if (b.dataset.gir !== undefined) return Y.odaAc(id, {...o, kapandi: yenile});
      if (b.dataset.is) return yap(b.dataset.is);
      if (b.dataset.hemen !== undefined) return yap('yon_hemen');
      if (b.dataset.iptal !== undefined) { if (await u.sor('Yarışma iptal edilsin mi?', `${y.baslik} öğrencilerin ekranından kalkar. Sonradan gün ve saat seçerek yeniden açabilirsiniz.`, 'İptal et')) yap('yon_iptal'); return; }
      if (b.dataset.saat !== undefined) {
        ek.innerHTML = `<div class="dugmeler"><input type="datetime-local" aria-label="Yeni gün ve saat" value="${esc(y.bas)}" style="min-height:48px;padding:0 12px;border:2px solid var(--cizgi);border-radius:12px;font:inherit;font-weight:700"><button class="btn sari" data-kaydet>Kaydet</button></div>`; return;
      }
      if (b.dataset.kaydet !== undefined) return yap('yon_saat', {bas: ek.querySelector('input').value.slice(0, 16)});
      if (b.dataset.rapor !== undefined) {
        b.disabled = true;
        try { const r = await Y.iste(o, 'yon_rapor', {id}); ek.innerHTML = rapor(r, esc); } catch (h) { u.bildir(h.message, true); }
        b.disabled = false;
      }
    };
    // süren ya da yaklaşan yarışma varken liste kendini yeniler (açık bir bölüm varsa dokunmaz)
    if (l.some(y => !y.iptal && y.evre !== 'son' && y.kalan < 900000)) {
      const don = () => { sayac = setTimeout(() => { if (!u.gecerli()) return; if (document.hidden || window.ObirYarismaOrt || [...u.ic().querySelectorAll('[data-ek]')].some(x => x.innerHTML)) return don(); ciz(u); }, 10000); }; don();
    }
  }
  function rapor(r, esc) {
    const yz = (a, b) => b ? Math.round(a / b * 100) : 0, katilan = r.kisiler.filter(k => k.gs).length, oran = yz(r.toplam, katilan * r.sorular.length);
    return `<p style="margin-top:14px"><b>${r.bitti ? '' : 'Şu ana kadar: '}${katilan} yarışmacı, ${r.toplam} doğru (%${oran}).</b> Sınıf hedefi ${r.hedef} doğru: ${r.tuttu ? 'tuttu' : r.bitti ? 'tutmadı' : 'henüz tutmadı'}.</p>
      <div style="overflow-x:auto;margin-top:10px"><table class="ozet"><tr><th>Yarışmacı</th><th>Doğru</th><th>Gördüğü soru</th><th>Yıldız</th></tr>${r.kisiler.map((k, i) => `<tr><td>${i + 1}. ${esc(k.ad)}</td><td>${k.d}</td><td>${k.gs}</td><td>${k.y}</td></tr>`).join('')}</table></div>
      ${r.gelmeyen.length ? `<p style="margin-top:10px">Katılmayan: ${r.gelmeyen.map(esc).join(', ')}</p>` : ''}
      <div style="overflow-x:auto;margin-top:14px"><table class="ozet"><tr><th>Soru</th><th>Doğru yapan</th><th>Cevap</th><th>Dağılım</th></tr>${r.sorular.map((s, i) => `<tr><td>${i + 1}. ${esc(s.ders)}${s.ozel ? ' ★' : ''}${s.konu ? ` · ${esc(s.konu)}` : ''}${s.zorluk ? ` (${esc(s.zorluk)})` : ''}</td><td>%${yz(s.sik[s.anahtar] || 0, s.toplam)}</td><td>${s.anahtar}</td><td>${['A', 'B', 'C', 'D', 'E', '-'].filter(x => s.sik[x]).map(x => `${x === '-' ? 'boş' : x} ${s.sik[x]}`).join(' · ')}</td></tr>`).join('')}</table></div>`;
  }
  window.ObirYarismaHoca = {ciz};
})();
