<?php
// Obir Kurs Merkezi · veli portalından rehberlik randevu talebi.
// Öğrenci adı/şubesi tarayıcıdan DEĞİL, imzalı oturum anahtarından (sonuc-api.php verir) okunur.
// Talep, bilgi formuyla aynı Google E-Tablosuna gider; yalnızca aktarılana kadar kuyrukta durur. T.C. / doğum tarihi gönderilmez.

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, max-age=0');
header('X-Robots-Tag: noindex, nofollow');

function cevap($ok, $mesaj, $kod = 200) {
    http_response_code($kod);
    echo json_encode(['ok' => $ok, 'mesaj' => $mesaj], JSON_UNESCAPED_UNICODE);
    exit;
}
function temiz($anahtar, $uzunluk) {
    $d = trim((string)($_POST[$anahtar] ?? ''));
    $d = str_replace(["\r", "\n", "\0"], ' ', $d);
    return mb_substr($d, 0, $uzunluk, 'UTF-8');
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') cevap(false, 'Geçersiz istek.', 405);

// ---- oturum ----
$yeniden = 'Oturum süresi doldu. Lütfen çıkış yapıp yeniden giriş yapın.';
if (!preg_match('/^([a-f0-9]{64})\.(\d{10})\.([a-f0-9]{64})$/', (string)($_POST['oturum'] ?? ''), $m)) cevap(false, $yeniden, 403);
$anahtar = $m[1]; $bitis = $m[2]; $imza = $m[3];
if ((int)$bitis < time()) cevap(false, $yeniden, 403);

$adaylar = [];
if (!empty($_SERVER['DOCUMENT_ROOT'])) $adaylar[] = dirname(rtrim($_SERVER['DOCUMENT_ROOT'], '/')) . '/obir-veri/portal.json';
$adaylar[] = dirname(__DIR__) . '/obir-veri/portal.json';
$veri = null;
foreach ($adaylar as $a) { if (is_file($a)) { $veri = json_decode((string)file_get_contents($a), true); break; } }
if (!is_array($veri) || empty($veri['tuz'])) cevap(false, 'Şu an gönderilemedi. Lütfen bizi arayın: 0533 229 80 58', 503);
$beklenen = hash_hmac('sha256', $anahtar . '|' . $bitis, $veri['tuz'] . '|karne');
if (!hash_equals($beklenen, $imza) || !isset($veri['ogrenciler'][$anahtar])) cevap(false, $yeniden, 403);
$ogr = $veri['ogrenciler'][$anahtar];

// ---- form ----
$ad   = temiz('ad', 80);
$tel  = temiz('tel', 30);
$not  = temiz('not', 500);
$zamanlar = ['farketmez' => 'Fark etmez', 'haftaici' => 'Hafta içi gündüz', 'aksam' => 'Hafta içi akşam', 'haftasonu' => 'Hafta sonu'];
$zaman = $zamanlar[temiz('zaman', 20)] ?? 'Fark etmez';
$rakam = preg_replace('/\D/', '', $tel);
if (mb_strlen($ad, 'UTF-8') < 3) cevap(false, 'Lütfen adınızı ve soyadınızı yazın.', 422);
if (strlen($rakam) < 10 || strlen($rakam) > 12) cevap(false, 'Lütfen geçerli bir telefon numarası yazın.', 422);
if (empty($_POST['kvkk'])) cevap(false, 'Lütfen KVKK onay kutusunu işaretleyin.', 422);

require __DIR__ . '/_kuyruk.php';
if (!hiz_siniri('randevu', 5)) cevap(false, 'Çok fazla talep gönderildi. Lütfen bizi arayın: 0533 229 80 58', 429);

$sube  = (string)($ogr['sube'] ?? '');
$sinif = preg_match('/^\s*([4-8])/', $sube, $sm) ? $sm[1] : '';
$mesaj = 'REHBERLİK RANDEVUSU · Öğrenci: ' . $ogr['ad'] . ($sube !== '' ? ' (' . $sube . ')' : '')
       . ' · Uygun zaman: ' . $zaman . ($not !== '' ? ' · Not: ' . $not : '');
$alanlar = [
    'ad' => $ad, 'tel' => $tel, 'program' => 'Rehberlik Randevusu', 'sinif' => $sinif,
    'mesaj' => $mesaj, 'kaynak' => 'sonuç ekranı',
];
if (kuyruga_ekle($alanlar)) kuyruk_cevapla(['ok' => true, 'mesaj' => 'Talebiniz bize ulaştı. Rehberlik öğretmenimiz randevu için sizi arayacak.']);
[$gitti, $neden] = tabloya_gonder($alanlar);
if (!$gitti) { header('X-Obir-Neden: ' . $neden); cevap(false, 'Şu an gönderilemedi. Lütfen bizi arayın: 0533 229 80 58', 500); }
cevap(true, 'Talebiniz bize ulaştı. Rehberlik öğretmenimiz randevu için sizi arayacak.');
