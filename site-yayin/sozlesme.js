/* Kayıt ve ödeme sözleşmesi (yönetim paneli > Finans > Yeni Kayıt). Veri finans-api.php'den, oturum çereziyle.
   T.C. ve adres sunucuda saklanmaz: çıktıda boş bırakılır, elle yazılır. Düzen MEB öğrenci kayıt sözleşmesi örneğinden (K12 kayıt zarfı, K12NET-INCELEME.md); bizim ek maddeler Özel Hususlar'da; avukat okuması bekliyor. */
(() => {
  'use strict';
  const kok = document.getElementById('kok');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const tl = x => Number(x || 0).toLocaleString('tr-TR', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const trh = s => s ? s.slice(0, 10).split('-').reverse().join('.') : '';
  const tel = w => w ? '0 ' + String(w).replace(/^90/, '').replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4') : '';
  const OB = {pesin: 'Peşin (nakit / havale)', kk_tek: 'Kredi kartı tek çekim', kk_taksit: 'Kredi kartı taksitli (banka taksiti)', kurum: 'Kurum taksiti'};
  const BOS = '<span style="display:inline-block;min-width:38mm;border-bottom:1px dotted #888">&nbsp;</span>';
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
      const r = await fetch('finans-api.php', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Obir': '1'}, body: JSON.stringify({islem: 'sozlesme', yil: q.get('yil') || undefined, id: q.get('id') || ''}), credentials: 'same-origin', cache: 'no-store'});
      c = await r.json();
    } catch (_) { c = {ok: false, mesaj: 'Bağlantı kurulamadı.'}; }
    if (!c.ok) { kok.innerHTML = `<p class="hata">${esc(c.mesaj || 'Sözleşme açılamadı.')}${c.giris ? '<br><br><a href="yonetim.html">Yönetim paneline giriş yapın</a>' : ''}</p>`; return; }
    const s = c.sozlesme, o = c.ogrenci, yil = c.yil, veli = o.veliler[0] || {ad: ''}, v2 = o.veliler[1];
    const tk = s.taksitler || [], yari = Math.ceil(tk.length / 2);
    const tkS0 = (t, i) => t ? `<td>${i + 1}${i === 0 && s.odemeBicimi === 'kurum' && tk.length > 1 && t.tutar !== (tk[1] || {}).tutar ? ' (Peşinat)' : ''}</td><td>${trh(t.vade)}</td><td class="t">${tl(t.tutar)} ₺</td>` : '<td></td><td></td><td></td>';
    document.title = `Sözleşme ${s.id} – ${o.ad}`;
    const UST = `<span class="ornek">DENEME</span><div class="ust"><img src="assets/obir-logo.svg" alt="Obir"><div class="kurum"><b>ÖZEL O BİR SOSYAL ETKİNLİK VE GELİŞİM MERKEZİ</b>Kardeşler Mah. Bağdat Cad. 51-48 Sk. No: 8A · Sivas<br>0533 229 80 58 · obirkurs.com.tr</div></div>`;
    const PARAF = n => `<div class="paraf"><span>Sözleşme No ${esc(s.id)} · Sayfa ${n} / 3</span><span>Veli paraf: ________</span></div>`;
    const kdvO = k => k.kdv != null ? +k.kdv : 10, khK = k => Math.round(k.net / (1 + kdvO(k) / 100) * 100) / 100;   // fiyat KDV dahil; oran kalemde (varsayılan %10, yaz kursu dahil)
    const khTop = s.kalemler.reduce((a, k) => a + khK(k), 0), kh = x => x === s.net ? khTop : x;
    const pes = s.odemeBicimi === 'kurum' && tk.length > 1 && tk[0].tutar !== tk[1].tutar ? tk[0] : null, tks = pes ? tk.slice(1) : tk;
    kok.innerHTML = `<div class="ekran"><b>Deneme dönemi:</b> portal sözleşmesi. Düzen, MEB'in öğrenci kayıt sözleşmesi örneğine (K12 kayıt zarfı) göre hazırlandı; hukuki metin avukata okutulana kadar TASLAK'tır ve deneme döneminde esas kayıt K12net'tedir. T.C., doğum tarihi, adres, meslek ve e-posta elle doldurulur. <button type="button" id="yz">Yazdır / PDF</button></div>
<div class="sayfa">${UST}
  <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:10px">
    <div><h1>ÖĞRENCİ KAYIT VE ÖDEME SÖZLEŞMESİ</h1><div class="kucuk">Özel Öğretim Kursu · ${esc(yil)} Eğitim Yılı · ${s.devam ? 'Kayıt Yenileme' : 'Yeni Kayıt'}</div></div>
    <table style="width:auto"><tr><th>Sözleşme No</th><td>${esc(s.id)}</td></tr><tr><th>Kayıt Tarihi</th><td>${trh(s.tarih)}</td></tr></table></div>
  <h2>1. Kurum Bilgileri</h2>
  <table class="bilgi"><tr><td>Kurumun Adı</td><td colspan="3">Özel O Bir Sosyal Etkinlik ve Gelişim Merkezi</td></tr>
    <tr><td>Adresi</td><td>Kardeşler Mah. Bağdat Cad. 51-48 Sk. No: 8A · Sivas</td><td>Telefon</td><td>0533 229 80 58</td></tr>
    <tr><td>Kurum Açma İzni</td><td>12.07.2024 tarihli, E-64874322-410.03-110129837 sayılı</td><td>Kurum Kodu</td><td>99927770</td></tr>
    <tr><td>İş Yeri Açma ve Çalışma Ruhsatı</td><td colspan="3">Sivas Valiliği Makamının 12.07.2024 tarihli ve E-64874322-410.03-110131001 sayılı ruhsatı</td></tr></table>
  <h2>2. Öğrenci Bilgileri</h2>
  <table class="bilgi"><tr><td>Adı Soyadı</td><td>${esc(o.ad)}</td><td>T.C. Kimlik No</td><td>${BOS}</td></tr>
    <tr><td>Öğrenci No</td><td>${esc(o.no)}</td><td>Sınıf / Şube</td><td>${esc(String(o.sinif).replace(/^0/, ''))}. sınıf${o.sube ? ' · ' + esc(o.sube) : ''}</td></tr>
    <tr><td>Doğum Tarihi</td><td>${BOS}</td><td>Okulu</td><td>${esc(o.okul)}</td></tr>
    <tr><td>Ev Adresi</td><td colspan="3" style="height:8mm">&nbsp;</td></tr></table>
  <h2>3. Veli / Vasi Bilgileri (ödemeden sorumlu kişi)</h2>
  <table class="bilgi"><tr><td>Adı Soyadı</td><td>${esc(veli.ad)}</td><td>T.C. Kimlik No</td><td>${BOS}</td></tr>
    <tr><td>Yakınlığı</td><td>${esc(veli.yakinlik)}</td><td>Mesleği</td><td>${BOS}</td></tr>
    <tr><td>Cep Telefonu</td><td>${esc(tel(veli.wa))}</td><td>İş Telefonu</td><td>${BOS}</td></tr>
    <tr><td>E-posta</td><td>${BOS}</td><td>2. Veli / Tel</td><td>${v2 ? esc(v2.ad) + ' · ' + esc(tel(v2.wa)) : ''}</td></tr>
    <tr><td>Ev Adresi (tebligat)</td><td colspan="3" style="height:8mm">&nbsp;</td></tr>
    <tr><td>İş Adresi</td><td colspan="3" style="height:8mm">&nbsp;</td></tr></table>
  <h2>4. Ödeme Bilgileri</h2>
  <table><tr><th>Ücret Kalemi</th><th class="t">Kurumun İlan Ettiği Ücret</th><th class="t">İndirim</th><th class="t">Öğrenci İçin Belirlenen</th><th class="t">KDV</th><th class="t">KDV Hariç</th></tr>
    ${s.kalemler.map(k => `<tr><td>${esc(k.ad)}</td><td class="t">${tl(k.liste)} ₺</td><td class="t">${k.indTutar ? (k.indOran ? '%' + String(k.indOran).replace('.', ',') + ' · ' : '') + tl(k.indTutar) + ' ₺' : '–'}</td><td class="t">${tl(k.net)} ₺</td><td class="t">%${kdvO(k)} · ${tl(k.net - khK(k))} ₺</td><td class="t">${tl(khK(k))} ₺</td></tr>`).join('')}
    <tr class="top"><td>TOPLAM (KDV dahil)</td><td class="t">${tl(s.liste)} ₺</td><td class="t">${tl(s.indirim)} ₺</td><td class="t">${tl(s.net)} ₺</td><td class="t">${tl(s.net - kh(s.net))} ₺</td><td class="t">${tl(kh(s.net))} ₺</td></tr></table>
  <table class="bilgi" style="margin-top:6px"><tr><td>Ödeme Şekli</td><td>${esc(OB[s.odemeBicimi] || '')}</td><td>Peşinat</td><td>${pes ? tl(pes.tutar) + ' ₺ · ' + trh(pes.vade) : 'Yok'}</td></tr>
    <tr><td>Taksit Sayısı / Tutarı</td><td>${tks.length} × ${tks.length ? tl(tks[0].tutar) + ' ₺' : '–'}${tks.length > 1 && tks[tks.length - 1].tutar !== tks[0].tutar ? ' (son taksit ' + tl(tks[tks.length - 1].tutar) + ' ₺)' : ''}</td><td>Taksit Başlangıç – Bitiş</td><td>${tks.length ? trh(tks[0].vade) + ' – ' + trh(tks[tks.length - 1].vade) : ''}</td></tr>
    <tr><td>İndirim / Burs</td><td>${s.indirim > 0 ? 'Var' : 'Yok'}</td><td>Nedeni</td><td>${esc(s.indirimAciklama || (s.indirim > 0 ? '' : '–'))}</td></tr></table>
  <h2>5. Borç Kabulü</h2>
  <p style="margin:3px 0;text-align:justify">Ben, yukarıda bilgileri yazılı veli <b>${esc(veli.ad)}</b>, öğrencim <b>${esc(o.ad)}</b> için ${esc(yil)} eğitim yılında alınacak eğitim hizmetinin bedeli olan <b>${tl(s.net)} ₺ (${esc(yaziyla(s.net))})</b> tutarını, 3. sayfadaki ödeme planına göre, belirtilen vadelerde ödemeyi kabul ve taahhüt ederim. Yapılan ödemeler makbuzla bu tutardan düşülür.</p>
  <div class="imza"><div>Kurum Yetkilisi<br>Kaşe / İmza</div><div>Veli / Vasi<br><b>${esc(veli.ad)}</b> · İmza</div></div>
  ${PARAF(1)}
</div>
<div class="sayfa">${UST}
  <h2 style="margin-top:0">A. Genel Hususlar</h2>
  <ol class="madde">
    <li>Bu sözleşme Millî Eğitim Bakanlığı Özel Öğretim Kurumları Yönetmeliği hükümlerine göre düzenlenmiştir; sözleşmede yer almayan konularda Yönetmelik hükümleri uygulanır.</li>
    <li>Kurum, bir sonraki eğitim yılının ücretlerini Ocak–Mayıs ayları arasında ilan eder. Bu sözleşme yalnız ${esc(yil)} eğitim yılı içindir.</li>
    <li>Kayıt yenileyen öğrencinin ücretine, bu sözleşmedeki ücret üzerinden, Yönetmelikte belirtilen artış sınırının (bir önceki yılın ortalama Yurt içi ÜFE ve TÜFE oranlarının ortalamasına 5 puan eklenerek bulunan oran) üzerinde artış yapılmaz.</li>
    <li>Ücretler kurumda makbuz karşılığı ya da kurumun banka hesabına ödenir; öğrenciye ait ücret bilgileri Bakanlığın e-Özel sistemine işlenir.</li>
    <li>İndirim ve burslar kurumun ilan ettiği esaslara göre uygulanır ve 4. maddede gösterilir.</li>
    <li>Ücretini ödemeyen öğrencinin bir sonraki eğitim yılı kaydı yenilenmeyebilir.</li>
    <li><b>Ücret iadesi:</b> kayıttan ayrılmak isteyen veli bunu kuruma yazılı olarak bildirir. Eğitim başlamadan ayrılmada ücretin %10'u; eğitim başladıktan sonra ayrılmada %10 ile birlikte devam edilen süreye düşen ücret kesilir. <b>Bu kesintilere ek olarak</b> öğrenciye teslim edilmiş kitap ve yayınların iade günündeki etiket fiyatı üzerinden bedeli, öğrencinin girdiği deneme sınavlarının uygulandıkları tarihteki ücreti ve ödemeler için kurumun ödediği banka / POS komisyonları da düşülür; kalanı iade edilir. Kurumdan kaynaklanan nedenle eğitim verilemeyen süreye ait ücret iade edilir. İade, yazılı başvurudan sonra en geç 30 gün içinde yapılır.</li>
    <li>Veli, adres ve telefon değişikliğini 15 gün içinde kuruma bildirir. Bildirilmezse 3. maddedeki ev adresine yapılan bildirimler geçerli sayılır.</li>
  </ol>
  <h2>B. Özel Hususlar</h2>
  <ol class="madde" start="9">
    <li>Taksitler vade gününde ödenir. Vade günü tatile denk gelirse ilk iş günü son ödeme günüdür.</li>
    <li>Fazla yapılan ödeme sonraki taksitten düşülür; eksik yapılan ödemede taksitin kalan kısmı açık kalır ve makbuzda gösterilir.</li>
    <li>Vadesinde ödenmeyen tutar için, vade tarihinden ödeme gününe kadar yasal faiz oranında gecikme faizi istenebilir.</li>
    <li><b>Toplu ödeme (muacceliyet):</b> art arda en az iki taksitin ödenmemesi ve ödenmeyen tutarın toplam borcun en az %10'u olması hâlinde kurum, veliye yazılı olarak (SMS, e-posta veya tebligat adresine) en az 30 gün süre verir; bu sürede ödeme yapılmazsa kalan borcun tamamı ödenmesi gereken hâle gelir.</li>
    <li>Kredi kartı taksitli ödemelerde kurum, ödemenin tamamını tahsil etmiş sayılır; bankaya olan taksitler veli ile banka arasındadır.</li>
    <li>7. maddedeki kesintiler teslim edilen ve uygulanan kadarıyla yapılır ve iade hesabında ayrı ayrı gösterilir. Hesaba göre iade edilecek tutar ödenmiş tutardan fazlaysa fark veliye ödenir, azsa kalan borç veliden tahsil edilir.</li>
    <li>Öğrenci ve veliye ait kişisel veriler 6698 sayılı KVKK kapsamında, yalnız eğitim hizmeti ve bu sözleşmenin yürütülmesi için işlenir; aydınlatma metni veliye ayrıca verilmiştir.</li>
    <li>Uyuşmazlıklarda, parasal sınırlar içinde tüketici hakem heyetleri, aşan durumlarda tüketici mahkemeleri yetkilidir.</li>
    <li>Bu sözleşme iki nüsha düzenlenmiş, her sayfası taraflarca imzalanıp paraflanmış ve bir nüshası veliye verilmiştir.</li>
    ${s.aciklama ? `<li>${esc(s.aciklama)}</li>` : ''}
  </ol>
  <p style="margin:12px 0 0">Sözleşmenin tamamını okudum, ödeme planını ve borç tutarını kabul ediyorum.</p>
  <div class="imza"><div>Kurum Yetkilisi<br>Kaşe / İmza</div><div>Veli / Vasi<br><b>${esc(veli.ad)}</b> · Tarih / İmza</div></div>
  ${PARAF(2)}
</div>
<div class="sayfa">${UST}
  <h2 style="margin-top:0">Ödeme Planı</h2>
  <table class="bilgi"><tr><td>Öğrenci</td><td>${esc(o.no)} – ${esc(o.ad)}</td><td>Ödenecek (KDV dahil)</td><td>${tl(s.net)} ₺ · KDV ${tl(s.net - kh(s.net))} ₺</td></tr></table>
  <table style="margin-top:6px"><tr><th>No</th><th>Vade</th><th class="t">Ödenecek</th><th class="t">Ödenen</th><th>Ödeme Hesabı</th><th>Ödeme Tarihi</th><th>Makbuz No</th></tr>
    ${tk.map((t, i) => `<tr><td>${i + 1}${pes && i === 0 ? ' (Peşinat)' : ''}</td><td>${trh(t.vade)}</td><td class="t">${tl(t.tutar)} ₺</td><td></td><td></td><td></td><td></td></tr>`).join('')}
    <tr class="top"><td colspan="2">TOPLAM</td><td class="t">${tl(s.net)} ₺</td><td colspan="4"></td></tr></table>
  <div class="kucuk">Ödeme yolları: kurumda nakit veya kredi kartı (POS), ya da kurum banka hesabına havale/EFT (açıklamaya öğrenci adı yazılır). Her ödeme için makbuz verilir.</div>
  <div class="imza"><div>Kurum Yetkilisi<br>Kaşe / İmza</div><div>Veli / Vasi<br><b>${esc(veli.ad)}</b> · İmza</div></div>
  ${PARAF(3)}
</div>`;
    document.getElementById('yz').onclick = () => print();
  })();
})();
