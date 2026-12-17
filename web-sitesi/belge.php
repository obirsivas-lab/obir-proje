<?php
// Obir Kurs Merkezi · 2027 Bursluluk Sınavı kişiye özel giriş belgesi.
// Veri koda yazılmaz: public_html'in yanındaki obir-veri/burs-belgeler.json (portal-araclari/burs_belge.py üretir).
// Link: belge.php?k=<10 harflik anahtar>. Anahtarsız ya da yanlış anahtarla hiçbir öğrenci bilgisi görünmez.
header('Content-Type: text/html; charset=utf-8');
header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store');
header('Referrer-Policy: no-referrer');

function belge_bul($k) {
    if (!preg_match('/^[A-Za-z0-9]{10}$/', $k)) return null;
    $adaylar = [];
    if (!empty($_SERVER['DOCUMENT_ROOT'])) $adaylar[] = dirname(rtrim($_SERVER['DOCUMENT_ROOT'], '/')) . '/obir-veri/burs-belgeler.json';
    $adaylar[] = dirname(__DIR__) . '/obir-veri/burs-belgeler.json';
    foreach ($adaylar as $a) {
        if (is_file($a)) {
            $j = json_decode((string)file_get_contents($a), true);
            return (is_array($j) && isset($j[$k]) && is_array($j[$k])) ? $j[$k] : null;
        }
    }
    return null;
}
function h($s) { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }
// Türkçe ek: ek_al('Azra','in') → "Azra'nın", ek_al('Oğuz','i') → "Oğuz'u"
function ek_al($ad, $tur) {
    preg_match_all('/[aeıioöuüAEIİOÖUÜ]/u', $ad, $m);
    $son = $m[0] ? strtr(end($m[0]), ['A'=>'a','E'=>'e','I'=>'ı','İ'=>'i','O'=>'o','Ö'=>'ö','U'=>'u','Ü'=>'ü']) : 'e';
    $u = ['a'=>'ı','ı'=>'ı','e'=>'i','i'=>'i','o'=>'u','u'=>'u','ö'=>'ü','ü'=>'ü'][$son];
    $sesliBiter = (bool)preg_match('/[aeıioöuüAEIİOÖUÜ]$/u', $ad);
    return $ad . "'" . ($tur === 'in' ? ($sesliBiter ? 'n' : '') . $u . 'n' : ($sesliBiter ? 'y' : '') . $u);
}
function dk($saat, $fark) { [$s, $d] = array_map('intval', explode(':', $saat)); $t = $s * 60 + $d + $fark; return sprintf('%02d:%02d', intdiv($t, 60), $t % 60); }

// Belge takibi: sayfa açılınca ("ac") ve "Takvime ekle"ye basılınca ("takvim") tarayıcı buraya kısa bir POST atar.
// Yalnız geçerli anahtar için obir-odev/belge-iz.json'a ilk/son zaman ve sayı yazılır; IP, telefon, cihaz bilgisi tutulmaz.
// Sayfa sunucuda açılınca değil tarayıcıda çalışınca sayılır: WhatsApp'ın link önizlemesi "açtı" saymasın.
function iz_yaz($k, $iz) {
    $kok = !empty($_SERVER['DOCUMENT_ROOT']) ? dirname(rtrim($_SERVER['DOCUMENT_ROOT'], '/\\')) : dirname(__DIR__);
    if (!is_dir($kok . '/obir-odev')) return;
    $f = @fopen($kok . '/obir-odev/belge-iz.json', 'c+');
    if (!$f) return;
    if (flock($f, LOCK_EX)) {
        $m = stream_get_contents($f);
        $v = $m === '' ? [] : json_decode($m, true);
        if (is_array($v)) {   // okunamayan dosyanın üzerine yazma
            date_default_timezone_set('Europe/Istanbul');
            $s = date('c');
            $x = $v[$k] ?? [];
            $o = $iz === 'takvim' ? 't' : 'a';
            if (empty($x[$o . '1'])) $x[$o . '1'] = $s;
            $x[$o] = $s;
            $x[$o . 'n'] = (int)($x[$o . 'n'] ?? 0) + 1;
            $v[$k] = $x;
            ftruncate($f, 0); rewind($f);
            fwrite($f, json_encode($v, JSON_UNESCAPED_UNICODE));
            fflush($f);
        }
        flock($f, LOCK_UN);
    }
    fclose($f);
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    $k = (string)($_GET['k'] ?? '');
    $iz = (string)($_POST['iz'] ?? '');
    if (($iz === 'ac' || $iz === 'takvim') && belge_bul($k)) iz_yaz($k, $iz);
    http_response_code(204);
    exit;
}

$k = (string)($_GET['k'] ?? '');
$b = belge_bul($k);
if (!$b) usleep(400000);   // anahtar denemeyi yavaşlat

$WA = '905332298058';
$ADRES = 'Kardeşler Mahallesi, Bağdat Caddesi, 51-48 Sokak No: 8A, Uygun AVM arkası · Sivas';
$HARITA = 'https://www.google.com/maps/search/?api=1&query=Obir+Kurs+Merkezi+Sivas';
?><!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sınav Giriş Belgesi – Obir Kurs Merkezi</title>
<!-- WhatsApp link önizlemesi: öğrenci adı bilerek yazılmaz (link başkasına iletilirse bilgi sızmasın) -->
<meta property="og:title" content="2027 Bursluluk Sınavı · Giriş Belgesi">
<meta property="og:description" content="Belgenizi görüntüleyin, telefonunuza kaydedin. Obir Kurs Merkezi">
<meta property="og:image" content="https://obirkurs.com.tr/assets/obir-paylasim.png">
<meta name="robots" content="noindex, nofollow">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&display=swap" rel="stylesheet">
<?php if ($b): ?><script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script><?php endif; ?>
<style>
:root{--ink:#1D1D20;--ink2:#2E2E33;--sari:#F6D70C;--sari-soft:#fff8cc;--krem:#F7F5EE;--bg:#f4f2ec;--kart:#fff;--metin:#1f1f24;--soluk:#696971;--cizgi:#e7e4db;--yesil:#1f9d6a}
*{box-sizing:border-box;margin:0;padding:0}
html{overflow-x:clip;scroll-behavior:smooth}
body{font-family:Nunito,system-ui,sans-serif;background:var(--bg);color:var(--metin);-webkit-font-smoothing:antialiased;line-height:1.5}
a{color:inherit;text-decoration:none}
button{font-family:inherit;border:0;background:none;cursor:pointer;color:inherit}
.ust{background:var(--ink);padding:14px 16px;display:flex;justify-content:center}
.ust img{height:50px}
.hero{background:linear-gradient(170deg,var(--ink2),var(--ink));color:var(--krem);padding:26px 16px 110px;text-align:center;position:relative;overflow:hidden}
.hero::before{content:"";position:absolute;width:420px;height:420px;border-radius:50%;border:3px solid var(--sari);border-color:var(--sari) transparent transparent transparent;left:-220px;top:-120px;transform:rotate(-30deg);opacity:.5}
.hero .rozet{display:inline-flex;align-items:center;gap:8px;background:rgba(31,157,106,.18);color:#5fe0a8;font-weight:900;font-size:13px;padding:6px 12px;border-radius:999px}
.hero .rozet i{width:8px;height:8px;border-radius:50%;background:#5fe0a8}
.hero h1{font-size:clamp(26px,6vw,36px);font-weight:900;letter-spacing:-.6px;line-height:1.12;margin:14px auto 6px;max-width:520px}
.hero h1 span{color:var(--sari)}
.hero p{color:#b8b5aa;font-weight:700}
.sayac{display:flex;justify-content:center;gap:8px;margin-top:20px}
.sayac div{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);border-radius:14px;min-width:68px;padding:10px 6px}
.sayac b{display:block;font-size:28px;font-weight:900;color:#fff;line-height:1}
.sayac small{font-size:11.5px;font-weight:800;color:#9e9b90;text-transform:uppercase;letter-spacing:1px}

.kap{max-width:560px;margin:0 auto;padding:0 16px}

/* bilet */
.bilet{margin-top:-84px;position:relative;filter:drop-shadow(0 26px 40px rgba(0,0,0,.22));animation:yuksel .8s .1s cubic-bezier(.2,.8,.2,1) both}
.bilet-ust,.bilet-alt{background:var(--kart)}
.bilet-ust{border-radius:24px 24px 0 0;overflow:hidden}
.bilet-alt{border-radius:0 0 24px 24px;padding:18px 20px 22px}
.bilet-bant{background:var(--sari);color:var(--ink);padding:14px 20px;display:flex;justify-content:space-between;align-items:center;gap:10px}
.bilet-bant b{font-size:14px;font-weight:900;letter-spacing:1.5px;text-transform:uppercase;line-height:1.2}
.bilet-bant span{font-size:12.5px;font-weight:900;background:var(--ink);color:var(--sari);padding:5px 9px;border-radius:8px;white-space:nowrap}
.ogr{padding:18px 20px 6px}
.ogr small{display:block;font-size:12px;font-weight:800;color:var(--soluk);text-transform:uppercase;letter-spacing:1px}
.ogr b{font-size:26px;font-weight:900;letter-spacing:-.5px;line-height:1.15}
.ogr .alt{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.ogr .alt span{font-size:13px;font-weight:800;background:#f1eee6;padding:5px 10px;border-radius:8px}
.bilgi-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:14px 20px 20px}
.bilgi{background:#faf8f3;border:1px solid var(--cizgi);border-radius:16px;padding:12px 14px}
.bilgi small{display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:900;color:var(--soluk);text-transform:uppercase;letter-spacing:.8px}
.bilgi b{display:block;font-size:17px;font-weight:900;margin-top:3px;line-height:1.25}
.bilgi.gen{grid-column:1/-1}
.delik{height:28px;background:var(--kart);position:relative;
  -webkit-mask:radial-gradient(circle 14px at 0 50%,transparent 98%,#000) left/51% 100% no-repeat,radial-gradient(circle 14px at 100% 50%,transparent 98%,#000) right/51% 100% no-repeat;
          mask:radial-gradient(circle 14px at 0 50%,transparent 98%,#000) left/51% 100% no-repeat,radial-gradient(circle 14px at 100% 50%,transparent 98%,#000) right/51% 100% no-repeat}
.delik::after{content:"";position:absolute;left:22px;right:22px;top:50%;border-top:2.5px dashed #ddd9cd}
.qr-alan{display:flex;gap:18px;align-items:center}
.qr{width:150px;height:150px;flex:none;border-radius:16px;border:2px solid var(--ink);padding:9px;background:#fff;position:relative;display:grid;place-items:center}
.qr img,.qr canvas{width:100%!important;height:100%!important;image-rendering:pixelated}
.qr .tara{position:absolute;left:8px;right:8px;height:3px;border-radius:3px;background:var(--sari);box-shadow:0 0 12px 2px rgba(246,215,12,.8);animation:tara 2.6s ease-in-out 2 forwards, gizle .3s 5.2s forwards;top:10px}
@keyframes gizle{to{opacity:0}}
.qr-yazi b{display:block;font-size:17px;font-weight:900;line-height:1.25}
.qr-yazi span{display:block;font-size:13.5px;color:var(--soluk);font-weight:700;margin-top:4px}
.qr-yazi .no{display:inline-block;margin-top:10px;font-family:ui-monospace,Consolas,monospace;font-weight:800;font-size:15px;background:#f1eee6;padding:5px 9px;border-radius:8px;letter-spacing:1px}
.aksiyonlar{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px}
.aks{display:flex;flex-direction:column;align-items:center;gap:6px;background:var(--kart);border:1px solid var(--cizgi);border-radius:16px;padding:13px 6px;font-weight:900;font-size:13px;transition:transform .2s,border-color .2s}
.aks:hover{transform:translateY(-2px);border-color:var(--ink)}
.aks.ana{background:var(--ink);color:var(--sari);border-color:var(--ink)}

section.b{margin-top:34px}
h2.bb{font-size:23px;font-weight:900;letter-spacing:-.4px;line-height:1.2;margin-bottom:12px}
.kurallar{background:var(--kart);border:1px solid var(--cizgi);border-radius:20px;padding:6px 18px}
.kural{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-top:1px dashed var(--cizgi);font-weight:700;font-size:15px}
.kural:first-child{border-top:0}
.kural i{font-style:normal;font-size:20px;line-height:1.2;flex:none;width:26px;text-align:center}

.veli-sunum{background:var(--ink);color:var(--krem);border-radius:24px;padding:22px;position:relative;overflow:hidden}
.veli-sunum::after{content:"";position:absolute;width:260px;height:260px;border-radius:50%;border:3px solid var(--sari);border-color:transparent var(--sari) transparent transparent;right:-140px;bottom:-120px;opacity:.5;transform:rotate(20deg)}
.veli-sunum .etk{display:inline-block;font-size:12px;font-weight:900;color:var(--sari);background:rgba(246,215,12,.12);padding:5px 10px;border-radius:8px;letter-spacing:1px;text-transform:uppercase}
.veli-sunum h3{font-size:21px;font-weight:900;margin:10px 0 6px;line-height:1.2}
.veli-sunum p{color:#b8b5aa;font-weight:600;font-size:15px}
.zaman{display:grid;gap:10px;margin-top:16px;position:relative;z-index:1}
.zaman div{display:grid;grid-template-columns:62px 1fr;gap:10px;align-items:center;font-weight:800;font-size:14.5px}
.zaman b{background:#2c2c32;border-radius:10px;padding:6px 0;text-align:center;color:var(--sari);font-size:14px}

.gelecek-bas{display:flex;align-items:center;gap:12px;margin-bottom:6px}
.gelecek-bas .ok{width:44px;height:44px;border-radius:14px;background:var(--sari);display:grid;place-items:center;font-weight:900;font-size:18px;flex:none}
.gelecek-p{color:var(--soluk);font-weight:600;margin-bottom:14px}
.prog-kartlar{display:grid;gap:12px}
.pkart{background:var(--kart);border:1px solid var(--cizgi);border-radius:20px;padding:18px;position:relative;overflow:hidden;opacity:0;transform:translateY(20px);transition:opacity .6s, transform .6s cubic-bezier(.2,.8,.2,1)}
.pkart.gorundu{opacity:1;transform:none}
.pkart h4{font-size:19px;font-weight:900}
.pkart p{color:var(--soluk);font-weight:600;font-size:14.5px;margin:4px 0 12px}
.gunler{display:flex;gap:5px;flex-wrap:wrap}
.gunler span{font-size:12.5px;font-weight:900;padding:6px 9px;border-radius:9px;background:#efece4;color:#a29f94}
.gunler span.on{background:var(--ink);color:var(--sari)}
.pkart .toplam{position:absolute;top:16px;right:16px;font-size:12.5px;font-weight:900;background:var(--sari-soft);color:#6d6000;padding:5px 9px;border-radius:8px}
.pkart.oneri{border:2px solid var(--ink)}
.farklar{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
.fark{background:var(--sari-soft);border-radius:16px;padding:14px;font-weight:800;font-size:14px;line-height:1.35}
.fark b{display:block;font-size:22px;font-weight:900;color:var(--ink)}
.cta{display:grid;gap:10px;margin-top:16px}
.btn{display:flex;align-items:center;justify-content:center;gap:9px;font-weight:900;font-size:16px;padding:15px;border-radius:14px;transition:transform .2s}
.btn:hover{transform:translateY(-2px)}
.btn-sari{background:var(--sari);color:var(--ink);box-shadow:0 14px 30px -14px rgba(246,215,12,.8)}
.btn-wa{background:#25D366;color:#06351a}
.sonuc-not{display:flex;gap:14px;align-items:center;background:var(--kart);border:1.5px dashed #d8d4c8;border-radius:20px;padding:18px}
.sonuc-not .ik{width:46px;height:46px;border-radius:14px;background:var(--ink);display:grid;place-items:center;flex:none}
.sonuc-not b{display:block;font-weight:900;font-size:16px}
.sonuc-not span{color:var(--soluk);font-weight:600;font-size:14px}
footer{text-align:center;color:var(--soluk);font-size:12.5px;font-weight:700;padding:34px 16px 40px}

@keyframes belir{from{opacity:0}to{opacity:1}}
@keyframes yuksel{from{opacity:0;transform:translateY(30px)}to{opacity:1;transform:none}}
@keyframes balon{to{opacity:1;transform:none}}
@keyframes tara{0%,100%{top:10px}50%{top:calc(100% - 13px)}}
@media (max-width:400px){
  .qr{width:124px;height:124px}
  .qr-alan{gap:14px}
  .bilgi b{font-size:15.5px}
  .sayac div{min-width:60px}
}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}.pkart{opacity:1;transform:none}.wa-balon{opacity:1;transform:none}}

/* yazdır / PDF: yalnızca bilet */
#belge{display:block}
.yok{max-width:460px;margin:40px auto;background:#fff;border:1px solid var(--cizgi);border-radius:24px;padding:28px 22px;text-align:center}
.yok h1{font-size:22px;font-weight:900;margin-bottom:8px}
.yok p{color:var(--soluk);font-weight:600;margin-bottom:18px}
@media print{
  body{background:#fff}
  .hero,.aksiyonlar,section.b,footer,.ust{display:none!important}
  .bilet{margin:0;filter:none;animation:none}
  .bilet-ust,.bilet-alt,.delik{border:1px solid #ccc}
  .qr .tara{display:none}
  .kap{max-width:none}
}
</style>
</head>
<body>
<?php if (!$b): ?>
<div class="ust"><img src="assets/obir-logo.svg" alt="Obir Kurs Merkezi"></div>
<div class="yok">
  <h1>Belge bulunamadı</h1>
  <p>Bağlantı eksik kopyalanmış olabilir. WhatsApp mesajındaki bağlantıya doğrudan dokunun ya da bize yazın, belgenizi yeniden gönderelim.</p>
  <a class="btn btn-wa" href="https://wa.me/<?= $WA ?>">WhatsApp'tan yazın</a>
</div>
<?php else:
  $ad = (string)$b['ad']; $ilk = explode(' ', $ad)[0]; $sinif = (int)$b['sinif']; $saat = (string)$b['saat'];
  $sonraki = $sinif + 1;
?>
<section id="belge">
  <div class="ust"><img src="assets/obir-logo.svg" alt="Obir Kurs Merkezi"></div>
  <div class="hero">
    <span class="rozet"><i></i>Başvurunuz onaylandı</span>
    <h1><?= h(ek_al($ilk, 'in')) ?> giriş belgesi <span>hazır</span></h1>
    <p>Sınava kalan süre</p>
    <div class="sayac" id="sayac">
      <div><b id="sGun">0</b><small>gün</small></div>
      <div><b id="sSaat">0</b><small>saat</small></div>
      <div><b id="sDk">0</b><small>dakika</small></div>
    </div>
  </div>

  <div class="kap">
    <div class="bilet" id="bilet">
      <div class="bilet-ust">
        <div class="bilet-bant"><b>2027 Bursluluk Sınavı<br>Giriş Belgesi</b><span><?= $sinif ?>. SINIF</span></div>
        <div class="ogr">
          <small>Öğrenci</small>
          <b><?= h($ad) ?></b>
        </div>
        <div class="bilgi-grid">
          <div class="bilgi"><small>📅 Tarih</small><b>7 Şubat 2027<br>Pazar</b></div>
          <div class="bilgi"><small>⏰ Saat</small><b><?= h($saat) ?><br><span style="font-size:13px;color:var(--soluk)">Kapı açılışı: <?= h(dk($saat, -30)) ?></span></b></div>
          <div class="bilgi gen"><small>🚪 Derslik</small><b>Derslik <?= (int)$b['derslik'] ?></b></div>
          <div class="bilgi gen"><small>📍 Yer</small><b>Obir Kurs Merkezi<br><span style="font-size:13.5px;color:var(--soluk)"><?= h($ADRES) ?></span></b></div>
        </div>
      </div>
      <div class="delik"></div>
      <div class="bilet-alt">
        <div class="qr-alan">
          <div class="qr"><div id="qrKod"></div><div class="tara"></div></div>
          <div class="qr-yazi">
            <b>Kapıda bu kodu gösterin</b>
            <span>Görevlimiz telefonunuzdan okutur, girişiniz saniyeler içinde yapılır.</span>
            <div class="no"><?= h($b['no']) ?></div>
          </div>
        </div>
      </div>
    </div>

    <div class="aksiyonlar">
      <button class="aks ana" id="pdfBtn"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>PDF indir</button>
      <button class="aks" id="takvimBtn"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/><path d="M12 14v4M10 16h4"/></svg>Takvime ekle</button>
      <a class="aks" href="<?= h($HARITA) ?>" target="_blank" rel="noopener"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="10" r="2.5"/></svg>Yol tarifi</a>
    </div>

    <section class="b">
      <h2 class="bb">Sınav günü yanınızda olsun</h2>
      <div class="kurallar">
        <div class="kural"><i>📱</i><span>Bu belge (telefonda veya çıktı olarak)</span></div>
        <div class="kural"><i>✏️</i><span>Kurşun kalem, silgi ve kalemtıraş</span></div>
        <div class="kural"><i>💧</i><span>Su ve küçük bir atıştırmalık</span></div>
        <div class="kural"><i>📵</i><span>Öğrenci telefonu sınav süresince veliye teslim edilir</span></div>
        <div class="kural"><i>⏳</i><span>Sınav başlangıcı <?= h($saat) ?> · son giriş <?= h(dk($saat, 15)) ?> (sonrasında salona alınmaz)</span></div>
      </div>
    </section>

    <section class="b">
      <div class="veli-sunum">
        <span class="etk">Veliler için</span>
        <h3>Veli bilgilendirmesi</h3>
        <p>Sınav günü veliler için kısa bir bilgilendirme yapacağız. Yerini ve saatini sınavdan önce göndereceğimiz hatırlatma mesajında paylaşacağız.</p>
      </div>
    </section>

    <section class="b">
      <div class="gelecek-bas"><span class="ok"><?= $sonraki ?>.</span><h2 class="bb" style="margin:0"><?php
        if ($sinif >= 7) echo 'Seneye LGS yılı: ' . h($ilk) . ' hazır mı?';
        else echo 'Seneye ' . $sonraki . '. sınıfta ' . h(ek_al($ilk, 'i')) . ' neler bekliyor?';
      ?></h2></div>
      <p class="gelecek-p"><?php
        if ($sinif <= 4) echo 'Ortaokula geçiş, Maarif Modeli ile birlikte yeni soru tipleri ve yeni bir çalışma düzeni demek. Programlarımız bu geçişi kolaylaştırmak için tasarlandı.';
        elseif ($sinif >= 7) echo '8. sınıf, LGS ile geçen yoğun bir yıl. Okuduğunu anlama ve beceri temelli sorulara erken başlayan öğrenci, LGS yılına bir adım önde girer.';
        else echo 'Maarif Modeli ile birlikte sorular giderek daha çok okuduğunu anlama ve yorum istiyor. Küçük sınıflarda, yakından takip edilerek çalışmak bu farkı kapatır.';
      ?></p>
      <div class="farklar">
        <div class="fark"><b>8–10</b>kişilik butik sınıflar</div>
        <div class="fark"><b>Online</b>deneme sonuçları ve ödev takibi</div>
      </div>
      <div class="cta">
        <a href="index.html#programlar" class="btn btn-sari">Programlarımızı inceleyin</a>
        <a href="https://wa.me/<?= $WA ?>" class="btn btn-wa"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Z"/></svg>Sorunuz mu var? WhatsApp'tan yazın</a>
      </div>
    </section>
  </div>
  <footer>© Obir Kurs Merkezi · Bu belge kişiye özeldir, lütfen paylaşmayın.</footer>
</section>

<script>
const $ = s => document.querySelector(s);
const B = <?= json_encode(['no' => $b['no'], 'ad' => $ad, 'saat' => $saat, 'k' => $k], JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
const [SS, SD] = B.saat.split(':').map(Number);
const SINAV = new Date(Date.UTC(2027, 1, 7, SS - 3, SD));   // Türkiye saati (UTC+3)

const qrVeri = 'https://obirkurs.com.tr/belge.php?k=' + B.k;
if (window.QRCode) new QRCode($('#qrKod'), {text: qrVeri, width: 256, height: 256, colorDark: '#1D1D20', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M});
else $('#qrKod').innerHTML = '<span style="font-size:14px;font-weight:900;text-align:center;display:block">' + B.no + '</span>';

function sayacGuncelle(){
  const fark = Math.max(0, SINAV - new Date());
  $('#sGun').textContent = Math.floor(fark / 864e5);
  $('#sSaat').textContent = Math.floor(fark % 864e5 / 36e5);
  $('#sDk').textContent = Math.floor(fark % 36e5 / 6e4);
}
sayacGuncelle(); setInterval(sayacGuncelle, 30000);

$('#pdfBtn').addEventListener('click', () => print());

// Belge takibi (yönetim, idare portalı Bursluluk sekmesinde görür): açıldı / takvime ekle'ye basıldı
function iz(t) {
  const v = new URLSearchParams({iz: t}), u = 'belge.php?k=' + encodeURIComponent(B.k);
  try { if (navigator.sendBeacon && navigator.sendBeacon(u, v)) return; } catch (_) {}
  fetch(u, {method: 'POST', body: v, keepalive: true}).catch(() => {});
}
iz('ac');

$('#takvimBtn').addEventListener('click', () => {
  iz('takvim');
  const z = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Obir Kurs Merkezi//TR', 'BEGIN:VEVENT',
    'UID:' + B.no + '@obirkurs.com.tr', 'DTSTAMP:' + z(new Date()), 'DTSTART:' + z(SINAV), 'DTEND:' + z(new Date(+SINAV + 90 * 6e4)),
    'SUMMARY:2027 Bursluluk Sınavı – ' + B.ad, 'LOCATION:Obir Kurs Merkezi\\, Sivas',
    'DESCRIPTION:Kapı sınavdan 30 dakika önce açılır. Giriş belgesini telefonunuzda hazır bulundurun.',
    'BEGIN:VALARM', 'TRIGGER:-PT12H', 'ACTION:DISPLAY', 'DESCRIPTION:Yarın bursluluk sınavı', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], {type: 'text/calendar'}));
  a.download = 'bursluluk-sinavi.ics'; a.click();
});
</script>
<?php endif; ?>
</body>
</html>
