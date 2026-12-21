<?php
// Finans servisi (yonetim.html > Finans). Varsayılan RET: önce oturum, sonra kişi bazlı finans yetkisi, sonra işlem bazlı izin.
require __DIR__ . '/_personel-ortak.php';
require __DIR__ . '/_finans-ortak.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') pdur('Geçersiz istek.', 405);
if (($_SERVER['HTTP_X_OBIR'] ?? '') !== '1' || stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) pdur('Geçersiz istek.', 400);
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 20000) pdur('İstek çok büyük.', 413);
$g = json_decode((string)file_get_contents('php://input'), true);
if (!is_array($g)) pdur('Geçersiz istek.');
$islem = (string)($g['islem'] ?? '');

$ben = personel();                                   // giriş yoksa 401
$yetki = finans_yetki($ben['pid']);
if ($yetki === '') pdur('Bu bölüme erişiminiz yok.', 403);

// işlem => gereken yetki ('tam' yalnız Fırat Bey; 'giris' Müjgan Hanım + Fırat Bey)
const FINANS_ISLEM = [
    'durum' => 'giris',
    'ozet' => 'tam', 'kurucu' => 'tam', 'kasalar' => 'tam', 'rapor' => 'tam',
];
if (!isset(FINANS_ISLEM[$islem])) pdur('Geçersiz istek.', 400);
if (FINANS_ISLEM[$islem] === 'tam' && $yetki !== 'tam') pdur('Bu bölüme erişiminiz yok.', 403);

if ($islem === 'durum') cevap(['ok' => true, 'yetki' => $yetki, 'hazir' => is_file(finans_klasor() . '/2026-2027.json')]);

// Veri henüz sunucuya yüklenmedi (kullanıcı onayı bekleniyor)
pdur('Finans verisi henüz yüklenmedi.', 503);
