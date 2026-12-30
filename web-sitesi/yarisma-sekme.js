/* Portaldaki Yarışma sekmesi ve yarışma odasının açılması (öğrenci: odev.js, öğretmen: yarisma-hoca.js kullanır).
   Sekme gölge ağaçta (shadow DOM) çizilir: kendi biçimleri portalın biçimleriyle karışmaz. */
(() => {
  'use strict';
  const {TEPKI, yuz, tepkiVer, oduller} = window.ObirLogo;
  const SURUM = '3';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'], GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const saat = b => b.slice(11, 16).replace(':', '.');
  const gunYaz = b => { const [y, m, d] = b.slice(0, 10).split('-').map(Number); return `${d} ${AY[m - 1]} ${GUN[new Date(y, m - 1, d, 12).getDay()]}`; };
  const IP = ['✨ Altın Soru sürpriz belirir, sakın kaçırma!', '🎉 Yarışmayı bitiren herkes yıldız kazanır!', '😎 Tepkini seç, arkadaşlarını güldür!', '⚡ Altın Soruda herkes kazanabilir!'];

  // jeton: () => öğrenci oturumu (öğretmende boş) · jetonYaz: yenilenen oturum
  async function iste(o, islem, ek = {}) {
    const f = new FormData(), j = o.jeton(), h = {};
    if (j) f.append('oturum', j); else h['X-Obir'] = '1';
    f.append('islem', islem); for (const k in ek) f.append(k, ek[k]);
    const a = new AbortController(), z = setTimeout(() => a.abort(), 12000);
    let c;
    try { c = await (await fetch('yarisma-api.php', {method: 'POST', body: f, headers: h, cache: 'no-store', credentials: 'same-origin', signal: a.signal})).json(); }
    catch (_) { throw new Error('Bağlantı kurulamadı. İnterneti kontrol edip tekrar deneyin.'); }
    finally { clearTimeout(z); }
    if (typeof c.oturum === 'string') o.jetonYaz(c.oturum);
    if (!c.ok) { const e = new Error(c.mesaj || 'Bir sorun oluştu.'); e.onay = c.onay; throw e; }
    return c;
  }

  // ---- oda ----
  let oda = null;
  function odaKapat(geri = true) {
    if (!oda) return;
    const o = oda; oda = null;
    o.kutu.remove(); document.body.style.overflow = o.kaydir; window.ObirYarismaOrt = null;
    if (geri && history.state && history.state.obirYarisma) history.back();
    if (o.kapandi) o.kapandi(o.bitti);
  }
  window.addEventListener('popstate', () => odaKapat(false));          // telefonun geri tuşu portaldan çıkarmasın
  function odaAc(id, o) {
    odaKapat();
    const kutu = document.createElement('div');
    kutu.style.cssText = 'position:fixed;inset:0;z-index:80;background:#f4f2ec';
    kutu.innerHTML = `<iframe src="yarisma-oda.html?v=${SURUM}" title="Canlı yarışma" allow="screen-wake-lock" style="width:100%;height:100%;border:0;display:block"></iframe>`;
    oda = {kutu, kaydir: document.body.style.overflow, kapandi: o.kapandi, bitti: false};
    window.ObirYarismaOrt = {id, jeton: o.jeton, jetonYaz: o.jetonYaz, kapat: () => odaKapat(), bitti: () => { if (oda) oda.bitti = true; }};
    document.body.style.overflow = 'hidden'; document.body.append(kutu);
    try { history.pushState({obirYarisma: 1}, ''); } catch (_) {}
  }

  // ---- öğrenci sekmesi ----
  // Diğer sınıfların (ve kendi sınıfının daha sonraki) yarışmaları: yalnız ilan, giriş düğmesi yok
  const kalanYaz = b => { const [y, m, d] = b.slice(0, 10).split('-').map(Number), n = new Date(); const g = Math.round((new Date(y, m - 1, d) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 86400000); return g <= 0 ? 'Bugün' : g === 1 ? 'Yarın' : g + ' gün kaldı'; };
  const ILAN = x => `<section class="ilan"><div class="sinif"><b>${+x.sinif}</b>sınıf</div><div><h2>${x.benim ? 'Sıradaki yarışmanız' : x.sinif + '. sınıflar yarışıyor!'} 🎉</h2><p class="gun">${gunYaz(x.bas)}, saat ${saat(x.bas)}</p><p>${x.kalan > 0 ? kalanYaz(x.bas) : 'Şu anda sürüyor'} · ${x.soru} soru · ${x.benim ? 'Bu da sizin sınıfınızın.' : `🔒 Yalnız ${x.sinif}. sınıflar girebilir`}</p></div></section>`;
  const SAYFA = (s, y, ilan) => `
    <link rel="stylesheet" href="yarisma-ortak.css?v=${SURUM}"><link rel="stylesheet" href="yarisma-sekme.css?v=${SURUM}">
    <div class="sayfa">
    ${y ? `<section class="afis"><div><h1>Yıldız avı ${gunYaz(y.bas)} günü saat ${saatte(y.bas)}! ⭐</h1><p>${s}. sınıflar, ${y.soru} soru, hep birlikte! Yarışmayı bitiren herkes yıldız kazanır.</p><p class="ipucu" id="ipucu"></p><div class="sayac" id="say" role="timer" aria-label="Yarışmaya kalan süre"></div><button type="button" class="gir" id="gir"></button><p class="kapi" id="kapi"></p></div><div class="oduller">${oduller()}</div></section>`
      : `<section class="afis"><div><h1>Yıldızlar sizi bekliyor! ⭐</h1><p>Şu anda sizin sınıfınız için planlanmış bir yarışma yok. Yenisi belli olunca geri sayım burada başlar. Beklemek istemiyorsanız sınıfça isteyin!</p><p class="ipucu" id="ipucu"></p></div><div id="uyku">${yuz()}</div></section>`}
    ${ilan.map(ILAN).join('')}
    <section class="surpriz"><i>🎁</i><div><b>Altın Soru sürpriz belirir. Sakın kaçırma!</b><span>Ne zaman çıkacağını kimse bilmez. Süresi kısadır, doğru yapan herkes 1 yıldız kazanır.</span></div></section>
    <div class="iki">
    <section class="kart iste"><h2>🙋 Sınıfça yarışma isteyin</h2><p>Yarışmalar genellikle <strong>akşam 20.00’den sonra</strong> yapılır. Sınıfınız için yarışma istiyorsanız aranızda anlaşın ve <strong>kurum idarecilerine sınıfça talepte bulunun</strong>.</p><p>Size uygun günü ve istediğiniz dersleri de söyleyebilirsiniz. Yarışmanın günü ve saati kesinleşince bu sayfada duyurulur.</p></section>
    <section class="kart"><h2>🎮 Nasıl oynanır?</h2><ul class="adim" id="adim"><li data-c="#F6D70C"><div><strong>İşaretle:</strong> Sorular herkese aynı anda açılır. Şıkkını seçince logon sarı olur; süre bitene kadar değiştirebilirsin.</div></li><li data-c="#1f9d6a"><div><strong>Bildin mi?</strong> Süre bitince logon yeşil olur, sıralaman yükselir.</div></li><li data-c="#d2493c"><div><strong>Olmadı mı?</strong> Logon kırmızı olur. Üzülme, sıradaki soruda yakalarsın!</div></li></ul></section>
    <section class="kart genis"><h2>⭐ Nasıl yıldız kazanılır?</h2><ul class="kazan"><li><i>🏁</i><b>+1</b>Yarışmayı sonuna kadar bitir</li><li><i>🎯</i><b>+1</b>Her 5 doğruda bir</li><li><i>🎁</i><b>+1</b>Altın Soru'yu bil</li><li><i>🤝</i><b>+1</b>Sınıfça %70 doğruya ulaşın, bitiren herkes kazansın</li><li><i>🏆</i><b>+3 +2 +1</b>İlk üçe kürsü yıldızı</li></ul></section>
    <section class="kart genis"><h2>😎 Tepkini seç!</h2><p>Soru bitince tepkini seç, herkese göster. Şimdi dene:</p><div class="tepkiler" id="tepkiler">${TEPKI.map(([t, a]) => `<button type="button" data-t="${t}">${yuz()}${a}</button>`).join('')}</div></section>
    <section class="kart genis"><h2>🎒 Katılmadan önce</h2><ul class="adim"><li><i>🔋</i><div>Telefonunu ya da bilgisayarını şarj et, internetini kontrol et.</div></li><li><i>✏️</i><div>Yanına kâğıt ve kalem al.</div></li><li><i>🔄</i><div>Bağlantın koparsa kendiliğinden yeniden bağlanır. Sayfa kapanırsa portala yeniden giriş yapıp bu sekmeden gir; cevapların ve puanın durur, sıradaki sorudan devam edersin.</div></li></ul></section>
    </div></div>`;
  let acik = null;
  function sekmeKapat() { if (acik) { clearInterval(acik.z1); clearInterval(acik.z2); clearTimeout(acik.z3); acik = null; } }
  // kap: boş öğe · o: {sinif, jeton, jetonYaz, kapandi}
  async function sekme(kap, o) {
    sekmeKapat();
    const ben = acik = {};
    kap.innerHTML = '<p style="padding:40px 16px;text-align:center;font-weight:700">Yükleniyor…</p>';
    let y = null, ilan = [], h = 0;
    try { const c = await iste(o, 'ozet'); y = c.yarisma; ilan = c.ilanlar || []; h = performance.now(); }
    catch (e) {
      if (ben !== acik) return;
      kap.innerHTML = `<div class="od-bos">${esc(e.message)}<br><br><button class="od-btn sade" type="button">Tekrar dene</button></div>`;
      kap.querySelector('button').onclick = () => sekme(kap, o); return;
    }
    if (ben !== acik) return;
    kap.innerHTML = '<div></div>';
    const kok = kap.firstChild.attachShadow({mode: 'open'}); kok.innerHTML = SAYFA(o.sinif, y, ilan);
    const $ = i => kok.getElementById(i);
    [...$('adim').children].forEach(l => { l.insertAdjacentHTML('afterbegin', yuz()); l.firstChild.style.color = l.dataset.c; });
    kok.querySelectorAll('#tepkiler button').forEach(b => b.onclick = () => tepkiVer(b.querySelector('.yuz'), b.dataset.t));
    const afis = kok.querySelector('.afis');
    for (let i = 0; i < 9; i++) afis.insertAdjacentHTML('beforeend', `<span class="yildiz" aria-hidden="true" style="left:${46 + i * 6}%;top:${[8, 86, 46, 92, 4, 70, 10, 88, 48][i]}%;opacity:${.22 + i % 3 * .12};animation-delay:-${i * .7}s">⭐</span>`);
    let n = 0;
    const canli = () => {
      if (document.hidden) return;
      $('ipucu').innerHTML = `<span>${IP[n % 4]}</span>`; kok.querySelectorAll('.odul').forEach(x => tepkiVer(x.querySelector('.yuz'), x.dataset.t));
      if ($('uyku')) tepkiVer($('uyku').firstChild, ['dans', 'roket', 'gozluk'][n % 3]);
      tepkiVer($('adim').children[n % 3].firstChild, ['dans', 'gozluk', 'agla'][n % 3]);
      const b = kok.querySelectorAll('#tepkiler button')[n % 8]; tepkiVer(b.querySelector('.yuz'), b.dataset.t); n++;
    };
    canli(); ben.z1 = setInterval(canli, 3600);
    if (y) {
      let kapiAcik = null;
      const say = () => {
        const k = y.kalan - (performance.now() - h), s = Math.max(0, Math.floor(k / 1000)), a = y.hazir && k <= y.kapi * 1000;
        $('say').innerHTML = (s >= 86400 ? [['gün', s / 86400], ['saat', s / 3600 % 24], ['dakika', s / 60 % 60]] : [['saat', s / 3600], ['dakika', s / 60 % 60], ['saniye', s % 60]]).map(x => `<div><b>${String(Math.floor(x[1])).padStart(2, '0')}</b>${x[0]}</div>`).join('');
        const hal = !a ? 'kapali' : k > 0 ? 'bekle' : y.evre === 'son' ? 'son' : 'suruyor'; if (hal === kapiAcik) return; kapiAcik = hal;
        const g = $('gir'), [sa, dk] = y.bas.slice(11, 16).split(':').map(Number), q = (sa * 60 + dk - y.kapi / 60 + 1440) % 1440;
        g.disabled = !a; g.classList.toggle('kilitli', !a);
        g.textContent = a ? 'Yarışmaya gir' : `🔒 Oda ${String(Math.floor(q / 60)).padStart(2, '0')}.${String(q % 60).padStart(2, '0')}’te açılacak`.replace(/(\d\d)\.(\d\d)’te/, (_, a, d) => `${a}.${d}’${ek(+d || +a)}`);
        $('kapi').textContent = !a ? 'Yarışma odasına son 5 dakikada girebilirsin.' : k > 0 ? 'Oda açıldı, yerini al! Yarışma birazdan başlıyor.' : y.evre === 'son' ? 'Yarışma bitti; sonuçlara bakabilirsin.' : 'Yarışma başladı, hâlâ katılabilirsin!';
      };
      const tazele = async () => { try { const c = (await iste(o, 'ozet')).yarisma; if (ben !== acik) return; if (!c || c.id !== y.id || c.bas !== y.bas || c.hazir !== y.hazir) return sekme(kap, o); y = c; h = performance.now(); kapiAcik = null; say(); } catch (_) {} };
      $('gir').onclick = () => odaAc(y.id, o);
      say(); ben.z2 = setInterval(say, 1000); const don = () => { ben.z3 = setTimeout(async () => { if (!oda && !document.hidden) await tazele(); if (ben === acik) don(); }, 60000); }; don();
    }
  }
  // sayının okunuşuna göre bulunma eki (20.25’te, 20.30’da, 20.40’ta, 20.00’de)
  function ek(d) { const b = d % 10, o = Math.floor(d / 10); return b ? ['', 'de', 'de', 'te', 'te', 'te', 'da', 'de', 'de', 'da'][b] : ['de', 'da', 'de', 'da', 'ta', 'de'][o] || 'da'; }
  // tam saatte ek saate göre gelir: 19.00’da, 20.00’de
  function saatte(b) { return saat(b) + '’' + ek(+b.slice(14, 16) || +b.slice(11, 13)); }
  window.ObirYarisma = {sekme, sekmeKapat, odaAc, odaKapat, iste, gunYaz, saat, saatte};
})();
