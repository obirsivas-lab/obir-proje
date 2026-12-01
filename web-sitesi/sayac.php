<?php
// Obir ziyaretçi sayacı. Yalnızca TOPLAM sayı tutar: çerez, IP, isim ya da tarayıcı kimliği KAYDEDİLMEZ.
// Veri web'den erişilemeyen yerde durur: public_html'in yanındaki obir-sayac/GGGG-AA-GG.json
header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store');

function bitir($kod = 204) { http_response_code($kod); exit; }

if ($_SERVER['REQUEST_METHOD'] !== 'POST') bitir(405);
$koken = $_SERVER['HTTP_ORIGIN'] ?? ($_SERVER['HTTP_REFERER'] ?? '');
if (!preg_match('#^https://(www\.)?obirkurs\.com\.tr(/|$)#', $koken)) bitir();
if (preg_match('/bot|crawl|spider|slurp|facebookexternalhit|facebookcatalog|headless|lighthouse|preview/i', $_SERVER['HTTP_USER_AGENT'] ?? 'bot')) bitir();

$olaylar = ['ziyaret', 'sayfa', 'wa', 'tel', 'form', 'burs', 'randevu', 'sonuc-giris'];
$sayfalar = ['ana', 'bursluluk', 'sonuc', 'kvkk', 'diger'];
$o = (string)($_POST['o'] ?? '');
$s = (string)($_POST['s'] ?? '');
$k = (string)($_POST['k'] ?? '');
if (!in_array($o, $olaylar, true) || !in_array($s, $sayfalar, true) || !preg_match('/^[a-z0-9-]{1,30}$/', $k)) bitir(400);
// Cloudflare'in ülke bilgisi: yalnızca Türkiye / yurt dışı ayrımı için
$ulke = (($_SERVER['HTTP_CF_IPCOUNTRY'] ?? 'TR') === 'TR') ? 'tr' : 'yd';

date_default_timezone_set('Europe/Istanbul');
$kok = !empty($_SERVER['DOCUMENT_ROOT']) ? dirname(rtrim($_SERVER['DOCUMENT_ROOT'], '/')) : dirname(__DIR__);
$klasor = $kok . '/obir-sayac';
if (!is_dir($klasor) && !@mkdir($klasor, 0700)) bitir(500);

$f = @fopen($klasor . '/' . date('Y-m-d') . '.json', 'c+');
if (!$f) bitir(500);
if (!flock($f, LOCK_EX)) { fclose($f); bitir(500); }
$veri = json_decode((string)stream_get_contents($f), true);
if (!is_array($veri)) $veri = [];
$dilim = substr(date('H:i'), 0, 4);          // 10 dakikalık dilim, örn. "17:2"
$anahtar = $o . '|' . $s . '|' . $k . '|' . $ulke;
if (!isset($veri[$dilim])) $veri[$dilim] = [];
if (!isset($veri[$dilim][$anahtar]) && count($veri[$dilim]) >= 200) { $anahtar = $o . '|diger|diger|' . $ulke; }
$veri[$dilim][$anahtar] = (int)($veri[$dilim][$anahtar] ?? 0) + 1;
rewind($f);
ftruncate($f, 0);
fwrite($f, json_encode($veri));
fflush($f);
flock($f, LOCK_UN);
fclose($f);
// bekleyen form başvurusu varsa arkada Google'a aktar (ziyaretçi beklemez)
http_response_code(204);
if (function_exists('litespeed_finish_request')) litespeed_finish_request();
elseif (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
try { require __DIR__ . '/_kuyruk.php'; kuyruk_isle(2); } catch (Throwable $e) { }
exit;
