<?php
// Haftalık çalışma programı dosyası (görsel / PDF). Yalnız programın sahibi öğrencinin oturumuyla açılır.
// Dosyalar web'den erişilemeyen obir-odev/program/ klasöründedir; oturum adres çubuğuna yazılmaz (POST).
require __DIR__ . '/_odev-ortak.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') cevap(['ok' => false, 'mesaj' => 'Geçersiz istek.'], 405);
$ogr = oturum_ogrenci($_POST['oturum'] ?? '');
$oid = (string)($ogr['oid'] ?? '');
$id = (string)($_POST['id'] ?? '');
$n = (int)($_POST['n'] ?? 1);
$yok = ['ok' => false, 'mesaj' => 'Program bulunamadı.'];
if (!preg_match('/^[a-f0-9]{24}$/', $oid) || !preg_match('/^[a-z0-9-]{4,40}$/', $id) || $n < 1 || $n > 20) cevap($yok, 404);
$depo = json_oku(odev_klasor() . '/odevler.json', ['odevler' => []]);
$o = is_array($depo) ? ($depo['odevler'][$id] ?? null) : null;
$grup = (string)($ogr['grup'] ?? '');
$turler = ['jpg' => 'image/jpeg', 'png' => 'image/png', 'pdf' => 'application/pdf'];
if (($o['tur'] ?? '') === 'program') {
    if (!isset($o['sayfa'][$n - 1])) cevap($yok, 404);
    $sonuc = json_oku(odev_klasor() . '/program/' . $id . '.json', []);
    if (!program_sahibi($o, $oid, $grup) && !isset($sonuc[$oid])) cevap($yok, 404);
    $tip = $o['sayfa'][$n - 1];
    $yol = odev_klasor() . '/program/' . $id . '-' . $n . '.' . $tip;
} elseif (($o['tur'] ?? '') === 'online' && !empty($o['sayfa']) && $n <= (int)$o['sayfa'] && ($o['verildi'] ?? '9') <= date('Y-m-d')) {
    // test sayfası: süresi dolan testi yalnız çözmüş olan görür
    $bitti = time() >= (int)strtotime($o['bitis'] ?? '1970-01-01');
    $y = json_oku(odev_klasor() . '/yanit/' . $id . '/' . $oid . '.json', []);
    $benim = in_array($oid, $o['uyeler'] ?? [], true) || ($grup !== '' && in_array($grup, $o['grup'] ?? [], true));
    if (empty($y['gonderildi']) && ($bitti || !$benim)) cevap($yok, 404);
    $tip = 'jpg';
    $yol = odev_klasor() . '/testsayfa/' . $id . '-' . $n . '.jpg';
} else cevap($yok, 404);
if (!isset($turler[$tip]) || !is_file($yol)) cevap($yok, 404);
header('Content-Type: ' . $turler[$tip]);
header('Content-Length: ' . filesize($yol));
header('Cache-Control: private, no-store, max-age=0');
readfile($yol);
