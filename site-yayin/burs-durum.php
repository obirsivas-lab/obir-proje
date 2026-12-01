<?php
// Obir Kurs Merkezi · bursluluk kontenjan durumu, oturum bazında (kişisel veri içermez)
// Son bilinen durum HEMEN döner; 60 saniyeden eskiyse Google'dan arkada tazelenir (sayfa Google'ı beklemez).
header('Content-Type: application/json; charset=utf-8');
header('X-Robots-Tag: noindex');
header('Cache-Control: no-store');
require __DIR__ . '/_form-ortak.php';

$onbellek = sys_get_temp_dir() . '/obir_burs_durum2.json';
$kilit = $onbellek . '.kilit';
$eski = is_file($onbellek) ? (string)file_get_contents($onbellek) : '';
$taze = $eski !== '' && filemtime($onbellek) > time() - 60;
echo $eski !== '' ? $eski : json_encode(['ok' => false]);
if ($taze || (is_file($kilit) && filemtime($kilit) > time() - 45)) exit;
@touch($kilit);
if (function_exists('litespeed_finish_request')) litespeed_finish_request();
elseif (function_exists('fastcgi_finish_request')) fastcgi_finish_request();

$adres = form_adresi('burs-adresi.txt');
if (!$adres) exit;
[$kod, $yer, $icerik] = istek($adres . '?islem=durum');
if ($kod === 302 && $yer) [, , $icerik] = istek($yer);
$j = json_decode((string)$icerik, true);
if (!is_array($j) || !isset($j['kalan'])) exit;
$sonuc = ['ok' => true, 'dolu' => (int)$j['kalan'] <= 0, 'oturumlar' => new stdClass()];
foreach ((array)($j['oturumlar'] ?? []) as $saat => $kalan) {
    if (!preg_match('/^\d{2}:\d{2}$/', (string)$saat)) continue;
    if (!is_array($sonuc['oturumlar'])) $sonuc['oturumlar'] = [];
    $kalan = max(0, (int)$kalan);
    // veliye yalnızca son 30 yerde sayı gösterilir
    $sonuc['oturumlar'][$saat] = ['dolu' => $kalan === 0, 'kalan' => ($kalan > 0 && $kalan <= 30) ? $kalan : null];
}
@file_put_contents($onbellek, json_encode($sonuc, JSON_UNESCAPED_UNICODE), LOCK_EX);
@unlink($kilit);
