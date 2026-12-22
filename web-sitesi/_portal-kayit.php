<?php
// Portal ile kayıt/finans bağı (2026-12-22). Doğrudan açılmaz; bağımlılığı yoktur (sonuc-api.php ve _odev-ortak.php kullanır).
//  1) Yönetim panelinden yapılan YENİ KAYIT, portal paketi beklenmeden sonuç ve ödev portalına girer:
//     obir-finans/yeni-kayit.json {ogrenciler: {sha256(kayit-tuz|tc|dogum): {ad, sube, oid, grup, sonuclar: [], yeniKayit: tarih}}}
//     (T.C. saklanmaz; giriş anahtarı kalıcı "kayit-tuz.txt" ile üretilir, portal paketi yüklenince değişmez).
//  2) Kayıt şartı (kullanıcı kararı 2026-12-22): kurs öğrencisi o eğitim yılına aktif sözleşmesi yoksa portala giremez.
//     Dışarıdan denemeye katılanlar (grubu yok) etkilenmez. Finans verisi o yıl için yoksa ya da portal listesinden eskiyse
//     finans verisinde hiç görünmeyen öğrenci kapatılmaz (yeni gelen K12 kaydı finans aktarımını beklerken kilitlenmesin).
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) { http_response_code(404); exit; }

function pk_kok() { return !empty($_SERVER['DOCUMENT_ROOT']) ? dirname(rtrim($_SERVER['DOCUMENT_ROOT'], '/\\')) : dirname(__DIR__); }
function pk_json($yol) { if (!is_file($yol)) return null; $v = json_decode((string)@file_get_contents($yol), true); return is_array($v) ? $v : null; }
function pk_egitim_yili($t = null) { $t = $t ?? time(); $y = (int)date('Y', $t); return (int)date('n', $t) >= 9 ? $y . '-' . ($y + 1) : ($y - 1) . '-' . $y; }
function pk_kayit_tuz() { $a = trim((string)@file_get_contents(pk_kok() . '/obir-finans/kayit-tuz.txt')); return preg_match('/^[a-f0-9]{32,64}$/', $a) ? $a : ''; }

function pk_portal_duzenle(array $v) {   // yalnız yeni kayıtları ekler
    if (!is_array($v['ogrenciler'] ?? null)) return $v;
    $yk = pk_json(pk_kok() . '/obir-finans/yeni-kayit.json');
    if ($yk && is_array($yk['ogrenciler'] ?? null)) {
        $var = [];
        foreach ($v['ogrenciler'] as $o) if (!empty($o['oid'])) $var[$o['oid']] = true;
        // gelecek yıla kaydı yapılan YENİ öğrenci, o yıl başlayınca (Eylül) girer
        foreach ($yk['ogrenciler'] as $k => $o) if (!empty($o['oid']) && !isset($var[$o['oid']]) && !isset($v['ogrenciler'][$k]) && ($o['yil'] ?? pk_egitim_yili()) <= pk_egitim_yili()) $v['ogrenciler'][$k] = $o;
    }
    return $v;
}

// Kayıt şartı yalnız ÖĞRENCİ GİRİŞİNDE uygulanır (sonuc-api, ödev portalı oturumu); öğretmen listeleri etkilenmez.
function pk_erisim_var(array $o, $portalOlusturma = '') {
    if (($o['grup'] ?? '') === '' || !empty($o['dis']) || empty($o['oid'])) return true;   // dışarıdan katılan
    static $ak = false;
    if ($ak === false) $ak = pk_json(pk_kok() . '/obir-finans/aktif-oid.json');
    $yil = pk_egitim_yili();
    if (!$ak || !is_array($ak[$yil]['aktif'] ?? null)) return true;         // o yılın finans verisi yok: şart uygulanmaz
    if (in_array($o['oid'], $ak[$yil]['aktif'], true)) return true;
    $guncel = (string)($ak[$yil]['olusturma'] ?? '') !== '' && (string)$ak[$yil]['olusturma'] >= substr((string)$portalOlusturma, 0, 19);
    return !($guncel || in_array($o['oid'], $ak[$yil]['bilinen'] ?? [], true));
}
