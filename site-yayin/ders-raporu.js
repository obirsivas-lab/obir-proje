/* Aylık ders işleyiş raporu (A4 yatay, 2026-12-28): sınıf raporu ve öğretmen raporu. Toner için koyu zemin yok.
   ObirDersRaporu.yazdir({ay: 'Ocak 2027', haftalar: [{t, son}], raporlar: [{etiket, hoca: true|false, onay, satirlar}]}) */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const hafta = h => { const [, a, g] = h.t.split('-').map(Number), [, b, s] = h.son.split('-').map(Number); return a === b ? `${g} – ${s} ${AY[b - 1]}` : `${g} ${AY[a - 1]} – ${s} ${AY[b - 1]}`; };
  const konu = (h, plan) => h.yok ? 'Ders işlenmedi' : [...(h.k || []).map(id => (plan || []).find(x => x[0] === id)).filter(Boolean).map(x => x[1]), h.ks, h.tek ? 'Tekrar ve soru çözümü' : '', h.yzl ? 'Yazılıya hazırlık' : ''].filter(Boolean).join(', ');
  const durum = d => ({ayni: 'Planla aynı', geri: `${d[1]} hafta geride`, ileri: `${d[1]} hafta önde`, bekle: 'Henüz yeni konu yok'}[d[0]] || '');
  const NOT = {tema: 'MEB planı tema ve metin üzerinden; konu karşılaştırılmaz', yok: 'MEB planı yok', ortak: 'İki öğretmenli ders; karşılaştırılmaz', bekle: 'Yeni konu işaretlenmedi'};
  const gun = z => z ? z.slice(0, 10).split('-').reverse().join('.') : '';
  function sayfa(o, r) {
    let onceki = '';
    const sat = r.satirlar.map(s => {
      const yeni = r.hoca && onceki && onceki !== s.ad[0]; onceki = s.ad[0];
      const h = s.h.map(x => { const k = konu(x, o.planlar[s.plan]); return `<td class="${x.yok || !k ? 'bos' : ''}"><b>${esc(k || (s.eski || x.tatil || x.t > o.bugun ? '' : 'Girilmedi'))}</b>${x.meb ? `<i>MEB: ${x.meb === k ? 'aynı konu' : esc(x.meb)}</i>` : ''}</td>`; }).join('');
      const d = s.durum[0], im = {geri: '▼ ', ileri: '▲ ', ayni: '✓ '}[d];
      return `<tr${yeni ? ' class="yeni"' : ''}><th>${esc(r.hoca ? s.ad : s.ders)}<span>${esc(r.hoca ? s.ders : s.hoca)}</span></th>${h}<td class="d ${d}">${im ? im + durum(s.durum) : `<small>${NOT[d] || ''}</small>`}${s.neden ? `<small>${esc(s.neden)}</small>` : ''}</td>${r.hoca ? '' : `<td class="im">${o.onay[s.pid] ? `Onay<br>${gun(o.onay[s.pid])}` : ''}</td>`}</tr>`;
    }).join('');
    return `<section class="${r.satirlar.length > 8 ? 'uzun' : ''}"><div class="ust"><img src="assets/obir-logo-acik.svg" alt="Obir"><div><h1>Aylık Ders İşleyiş Raporu</h1><p>${esc(o.ay)}</p></div><div class="s${r.hoca ? ' hoca' : ''}">${esc(r.etiket)}</div></div>
      <table><colgroup><col style="width:30mm">${o.haftalar.map(() => '<col>').join('')}<col style="width:31mm">${r.hoca ? '' : '<col style="width:20mm">'}</colgroup><thead><tr><th>${r.hoca ? 'Sınıf' : 'Ders'}</th>${o.haftalar.map(h => `<th>${hafta(h)}</th>`).join('')}<th>Ay sonu durumu</th>${r.hoca ? '' : '<th>İmza</th>'}</tr></thead><tbody>${sat}</tbody></table>
      <div class="alt"><div class="g">Değerlendirme</div>${r.hoca ? `<div class="m">${esc(r.etiket)} · imza${o.onay[r.satirlar[0].pid] ? `<small>Portalda onaylandı: ${gun(o.onay[r.satirlar[0].pid])}</small>` : '<small>Henüz onaylanmadı</small>'}</div>` : ''}<div class="m">Kurum Müdürü</div></div></section>`;
  }
  const CSS = `@page{size:A4 landscape;margin:9mm 10mm}*{box-sizing:border-box;margin:0;padding:0}body{font-family:Nunito,sans-serif;color:#1d1d20;font-size:8.6pt;line-height:1.28;background:#fff}
section{max-width:277mm;margin:0 auto;break-after:page}section:last-of-type{break-after:auto}.ust{display:flex;align-items:center;gap:7mm;border-bottom:.6mm solid #1d1d20;padding-bottom:3mm;margin-bottom:3mm}.ust img{height:14mm;width:auto}.ust h1{font-size:16pt;font-weight:900;line-height:1.15}.ust p{font-weight:700;font-size:10pt}.ust .s{margin-left:auto;font-size:21pt;font-weight:900;border:.6mm solid #1d1d20;border-radius:3mm;padding:.5mm 5mm}.ust .s.hoca{font-size:16pt;padding:1.2mm 5mm}
table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:.25mm solid #888;padding:1.5mm 1.8mm;vertical-align:top;text-align:left;overflow-wrap:break-word}thead{display:table-header-group}thead th{border-bottom:.6mm solid #1d1d20;font-weight:900;font-size:8.8pt;vertical-align:middle}tr{break-inside:avoid}tr.yeni>*{border-top:.6mm solid #1d1d20}
tbody tr{height:16.5mm}.uzun tbody tr{height:9.6mm}.uzun th,.uzun td{padding:.6mm 1.6mm}.uzun tbody th span,.uzun td i{margin-top:.2mm}.uzun .alt div{height:16mm}tbody th{font-size:9.6pt;font-weight:900}tbody th span{display:block;font-weight:600;font-size:8pt;margin-top:.6mm}td b{display:block;font-weight:800}td i{display:block;color:#555;font-weight:600;font-size:7.6pt;margin-top:.8mm}td.bos b{font-weight:600;color:#666}
td.d{font-weight:900;font-size:9.4pt;vertical-align:middle}td small,.m small{font-weight:600;font-size:7.4pt;color:#555;line-height:1.2;display:block}td.geri{border:.7mm solid #1d1d20}td.im{font-size:7.4pt;color:#555;font-weight:700}
.alt{display:flex;gap:6mm;margin-top:3.5mm;break-inside:avoid}.alt div{border:.25mm solid #888;border-radius:2mm;padding:2mm 3mm;height:19mm;font-weight:800}.alt{break-before:avoid}tbody tr:last-child{break-after:avoid}.alt .g{flex:1}.alt .m{width:62mm}@media screen{body{padding:10mm}section{margin-bottom:14mm}}`;
  function yazdir(o) {
    const w = window.open('', '_blank');
    if (!w) return false;
    w.document.open();
    w.document.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${esc(o.raporlar.length === 1 ? o.raporlar[0].etiket + ' · ' : '')}${esc(o.ay)} ders işleyiş raporu</title><base href="${location.href.replace(/[^/]*$/, '')}">
      <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800;900&display=swap" rel="stylesheet"><style>${CSS}</style></head><body>${o.raporlar.map(r => sayfa(o, r)).join('')}<script>document.fonts.ready.then(()=>setTimeout(()=>print(),300))<\/script></body></html>`);
    w.document.close();
    return true;
  }
  window.ObirDersRaporu = {yazdir, konu, durum, hafta};
})();
