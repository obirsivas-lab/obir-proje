<?php
// Sayaç panelinin verisi (sayac-panel.html). Şifre: public_html'in yanındaki obir-sayac/sifre.txt
// Dosyaya düz yazılan şifre ilk başarılı girişte özetine (password_hash) çevrilir.
header('Content-Type: application/json; charset=utf-8');
header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store, max-age=0');
header('X-Content-Type-Options: nosniff');

function cevap($veri, $kod = 200) {
    http_response_code($kod);
    echo json_encode($veri, JSON_UNESCAPED_UNICODE);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') cevap(['ok' => false, 'mesaj' => 'Geçersiz istek.'], 405);

date_default_timezone_set('Europe/Istanbul');
$kok = !empty($_SERVER['DOCUMENT_ROOT']) ? dirname(rtrim($_SERVER['DOCUMENT_ROOT'], '/')) : dirname(__DIR__);
$klasor = $kok . '/obir-sayac';
$sifreDosya = $klasor . '/sifre.txt';
$kayitli = is_file($sifreDosya) ? trim((string)file_get_contents($sifreDosya)) : '';
$kayitli = preg_replace('/^\xEF\xBB\xBF/', '', $kayitli);
if (strlen($kayitli) < 8) cevap(['ok' => false, 'kurulum' => true, 'mesaj' => 'Panel şifresi henüz kurulmamış.'], 503);
$ozetli = strpos($kayitli, '$2y$') === 0;

$giris = false;
$cerez = (string)($_COOKIE['obir_panel'] ?? '');
if (preg_match('/^(\d{10})\.([a-f0-9]{64})$/', $cerez, $m) && (int)$m[1] > time()
    && hash_equals(hash_hmac('sha256', 'panel|' . $m[1], $kayitli), $m[2])) $giris = true;

if (!$giris) {
    $sifre = (string)($_POST['sifre'] ?? '');
    if ($sifre === '') cevap(['ok' => false, 'giris' => true, 'mesaj' => ''], 401);
    // aynı IP'den 5 hatalı denemede 15 dakika kilit (IP'nin özeti, geçici)
    $iz = sys_get_temp_dir() . '/obir_sayac_' . hash('sha256', 'obir-sayac' . ($_SERVER['HTTP_CF_CONNECTING_IP'] ?? $_SERVER['REMOTE_ADDR'] ?? ''));
    $hatalar = is_file($iz) ? array_values(array_filter(explode(',', (string)@file_get_contents($iz)), function ($z) { return (int)$z > time() - 900; })) : [];
    if (count($hatalar) >= 5) cevap(['ok' => false, 'giris' => true, 'mesaj' => 'Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.'], 429);
    $dogru = $ozetli ? password_verify($sifre, $kayitli) : hash_equals($kayitli, $sifre);
    if (!$dogru) {
        usleep(400000);
        $hatalar[] = time();
        @file_put_contents($iz, implode(',', $hatalar), LOCK_EX);
        cevap(['ok' => false, 'giris' => true, 'mesaj' => 'Şifre yanlış.'], 403);
    }
    @unlink($iz);
    if (!$ozetli) {
        $ozet = password_hash($sifre, PASSWORD_BCRYPT);
        if ($ozet && @file_put_contents($sifreDosya, $ozet, LOCK_EX) !== false) $kayitli = $ozet;
    }
    $bitis = time() + 30 * 86400;
    setcookie('obir_panel', $bitis . '.' . hash_hmac('sha256', 'panel|' . $bitis, $kayitli),
        ['expires' => $bitis, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Strict']);
}

$gunler = [];
for ($i = 0; $i < 31; $i++) {
    $gun = date('Y-m-d', time() - $i * 86400);
    $yol = $klasor . '/' . $gun . '.json';
    if (is_file($yol)) {
        $d = json_decode((string)file_get_contents($yol), true);
        if (is_array($d)) $gunler[$gun] = $d;
    }
}
require __DIR__ . '/_kuyruk.php';
cevap(['ok' => true, 'bekleyen' => kuyruk_sayisi(), 'simdi' => date('Y-m-d H:i'), 'gunler' => $gunler]);
