<?php
// GEÇİCİ: canlı yarışma yük denemesi (2026-12-13). Deneme bitince siteden silinir; 23:00'ten sonra kendiliğinden kapanır.
// Kendi klasörünü (obir-yarisma-deneme/) ve kendi kilidini kullanır; obir-odev'e dokunmaz, öğrenci bilgisi döndürmez.
date_default_timezone_set('Europe/Istanbul');
$bas = microtime(true);
$anahtar = (string)($_POST['anahtar'] ?? '');
if (time() > strtotime('2026-12-13 23:00:00') || ($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST'
    || !hash_equals('f88570b50e836f10f5d852a532bdf173f2431caade64856b86f913b3ae785ceb', hash('sha256', $anahtar))) { http_response_code(404); exit; }
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, max-age=0');

function cik($v, $kod = 200) {
    global $bas;
    http_response_code($kod);
    echo json_encode($v + ['ms' => round((microtime(true) - $bas) * 1000, 1)]);
    exit;
}
$kok = dirname(rtrim($_SERVER['DOCUMENT_ROOT'], '/\\'));
$d = $kok . '/obir-yarisma-deneme';
$is = (string)($_POST['is'] ?? '');

if ($is === 'sil') {
    foreach (['durum.json', 'durum.yeni', '.kilit'] as $f) @unlink("$d/$f");
    if (is_dir($d)) @rmdir($d);
    cik(['ok' => !is_dir($d)]);
}
if (!is_dir($d) && !@mkdir($d, 0700, true) && !is_dir($d)) cik(['ok' => false, 'neden' => 'klasor'], 500);

// Gerçek portalda her istekte yapılan öğrenci doğrulamasının yükü: dosya okunur, sonucu kullanılmaz.
if ($is === 'durum' || $is === 'cevap') {
    $v = json_decode((string)@file_get_contents($kok . '/obir-veri/portal.json'), true);
    $portal = is_array($v); unset($v);
}
function oku($y) { $v = json_decode((string)@file_get_contents($y), true); return is_array($v) ? $v : []; }
$y = "$d/durum.json";

if ($is === 'durum') {
    $s = (int)($_POST['soru'] ?? 0);
    $v = oku($y);
    cik(['ok' => true, 'portal' => $portal, 'saat' => time(), 'isaretleyen' => array_keys($v["s$s"] ?? [])]);
}
if ($is === 'cevap' || $is === 'sifirla') {
    $o = (int)($_POST['ogr'] ?? -1); $s = (int)($_POST['soru'] ?? 0); $c = (string)($_POST['sik'] ?? '');
    if ($is === 'cevap' && ($o < 0 || $o > 39 || $s < 1 || $s > 40 || !in_array($c, ['A', 'B', 'C', 'D'], true))) cik(['ok' => false], 400);
    $k = @fopen("$d/.kilit", 'c');
    if (!$k || !flock($k, LOCK_EX)) cik(['ok' => false, 'neden' => 'kilit'], 500);
    $v = $is === 'sifirla' ? [] : oku($y);
    if ($is === 'cevap') $v["s$s"]["o$o"] = $c;
    $j = json_encode((object)$v);
    $ok = @file_put_contents("$d/durum.yeni", $j) === strlen($j) && @rename("$d/durum.yeni", $y);
    flock($k, LOCK_UN); fclose($k);
    cik(['ok' => $ok], $ok ? 200 : 500);
}
if ($is === 'rapor') cik(['ok' => true, 'kayit' => (object)oku($y)]);
cik(['ok' => false], 400);
