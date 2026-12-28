/* Haftalık ders özeti görseli: sınıfın bütün ders notlarını tek PNG'ye çizer (tarayıcıda, canvas). 2026-12-28 */
(() => {
  'use strict';
  const G = 1080, KENAR = 44, AILE = 'Nunito, system-ui, sans-serif';
  const RENK = {'Türkçe': '#d2493c', 'Matematik': '#2f6fd0', 'Yeni Nesil Matematik': '#6a4fc9', 'Fen Bilimleri': '#1f8f5f', 'Sosyal Bilgiler': '#c26a00', 'İnkılap Tarihi': '#c26a00',
                'İngilizce': '#b8327f', 'Okuduğunu Anlama ve Mantık': '#0f8a94', 'Mantık': '#0f8a94', 'Mantık ve Rehberlik': '#0f8a94'};
  const SIRA = Object.keys(RENK);
  const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const sirala = l => [...l].sort((a, b) => ((SIRA.indexOf(a.ders) + 99) % 99 - (SIRA.indexOf(b.ders) + 99) % 99) || a.hoca.localeCompare(b.hoca, 'tr'));
  function aralik(bas, son) {
    const [y, a, g] = bas.split('-').map(Number), [y2, a2, g2] = son.split('-').map(Number);
    return `${g}${a !== a2 || y !== y2 ? ' ' + AY[a - 1] : ''}${y !== y2 ? ' ' + y : ''} – ${g2} ${AY[a2 - 1]} ${y2}`;
  }
  // Yazı tipi yüklenmeden çizilirse sistem yazı tipine düşer; Türkçe harfler ayrı dosyada olduğu için örnek metinle istenir
  let hazir = null;
  const hazirla = () => hazir || (hazir = Promise.all([
    ...[700, 800, 900].map(w => document.fonts.load(`${w} 36px Nunito`, 'Aağüşıöç ĞÜŞİÖÇ')),
    new Promise(c => { const r = new Image(); r.onload = () => c(r); r.onerror = () => c(null); r.src = 'assets/obir-logo.svg'; }),
  ]).then(x => x[3]).catch(() => null));
  function satirla(c, metin, en) {
    const l = []; let s = '';
    for (let k of metin.split(/\s+/).filter(Boolean)) {
      while (c.measureText(k).width > en) {                        // boşluksuz çok uzun söz: harften böl
        let n = k.length; while (n > 1 && c.measureText(k.slice(0, n)).width > en) n--;
        if (s) { l.push(s); s = ''; }
        l.push(k.slice(0, n)); k = k.slice(n);
      }
      const y = s ? s + ' ' + k : k;
      if (c.measureText(y).width > en) { l.push(s); s = k; } else s = y;
    }
    if (s) l.push(s);
    return l;
  }
  // {ad: '6-A', bas, son, dersler: [{ders, hoca, metin}]} → canvas
  async function ciz(v) {
    const logo = await hazirla();
    const dersler = sirala(v.dersler.filter(d => d.metin));
    const cv = document.createElement('canvas'), c = cv.getContext('2d');
    const UST = 286, ALT = 84, ARA = 20, IC = 34, en = G - 2 * KENAR - 2 * IC;
    let p, H, kutu;
    for (p of [38, 35, 32]) {                                      // uzun haftada yazı biraz küçülür, okunur kalır
      c.font = `700 ${p}px ${AILE}`;
      kutu = dersler.map(d => { const l = satirla(c, d.metin, en); return {...d, l, h: 70 + 24 + l.length * Math.round(p * 1.36) + 12 + 48}; });
      H = UST + 34 + kutu.reduce((a, k) => a + k.h + ARA, 0) + ALT - ARA + 24;
      if (H <= 2160) break;
    }
    cv.width = G; cv.height = H;
    const yaz = (t, x, y, f, r, hiza = 'left') => { c.font = `${f} ${AILE}`; c.fillStyle = r; c.textAlign = hiza; c.fillText(t, x, y); };
    const kose = (x, y, w, h, r) => {                              // roundRect eski telefonlarda yok
      c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    };
    c.textBaseline = 'alphabetic';
    c.fillStyle = '#f7f5ee'; c.fillRect(0, 0, G, H);
    c.fillStyle = '#1d1d20'; c.fillRect(0, 0, G, UST);
    c.fillStyle = '#f6d70c'; c.fillRect(0, UST, G, 10);
    if (logo) c.drawImage(logo, KENAR, 32, 262, 262 * 204 / 542);
    c.font = `900 54px ${AILE}`;
    const aw = Math.ceil(c.measureText(v.ad).width) + 64;
    c.fillStyle = '#f6d70c'; kose(G - KENAR - aw, 38, aw, 86, 24); c.fill();
    yaz(v.ad, G - KENAR - aw / 2, 100, '900 54px', '#1d1d20', 'center');
    yaz('Bu hafta derslerde ne yaptık?', KENAR, 205, '900 50px', '#ffffff');
    yaz(aralik(v.bas, v.son), KENAR, 254, '800 34px', '#f6d70c');
    let y = UST + 10 + 34;
    for (const k of kutu) {
      const r = RENK[k.ders] || '#55555d', w = G - 2 * KENAR;
      c.fillStyle = '#ffffff'; kose(KENAR, y, w, k.h, 26); c.fill();
      c.save(); kose(KENAR, y, w, k.h, 26); c.clip(); c.fillStyle = r; c.fillRect(KENAR, y, w, 64); c.restore();
      c.strokeStyle = r; c.lineWidth = 4; kose(KENAR, y, w, k.h, 26); c.stroke();
      yaz(k.ders, KENAR + IC, y + 45, '900 38px', '#ffffff');
      k.l.forEach((s, i) => yaz(s, KENAR + IC, y + 70 + 18 + p * .82 + i * Math.round(p * 1.36), `700 ${p}px`, '#1f1f24'));
      yaz(k.hoca, G - KENAR - IC, y + k.h - 24, '900 30px', r, 'right');
      y += k.h + ARA;
    }
    yaz('Obir Kurs Merkezi · obirkurs.com.tr', G / 2, H - 36, '800 28px', '#62626b', 'center');
    return cv;
  }
  const ad = v => `${v.ad.replace(/[^0-9A-Za-zÇĞİÖŞÜçğıöşü-]+/g, '-')}-ders-ozeti-${v.bas}.png`;
  async function dosya(v) {
    const cv = await ciz(v);
    const b = await new Promise(c => cv.toBlob(c, 'image/png'));
    if (!b) throw new Error('Görsel hazırlanamadı.');
    return new File([b], ad(v), {type: 'image/png'});
  }
  window.ObirDersNotu = {ciz, dosya, sirala, aralik};
})();
