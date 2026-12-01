<?php
// Form kuyruğu: başvuru önce buraya (web'den erişilemeyen obir-kuyruk klasörü) anında yazılır, veliye hemen cevap verilir;
// Google E-Tablo'ya aktarım arkadan yapılır. Aktarılan kayıt silinir; Google takılırsa kendiliğinden yeniden denenir.
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) { http_response_code(404); exit; }

require_once __DIR__ . '/_form-ortak.php';

function kuyruk_klasor() {
    $kok = !empty($_SERVER['DOCUMENT_ROOT']) ? dirname(rtrim($_SERVER['DOCUMENT_ROOT'], '/')) : dirname(__DIR__);
    $k = $kok . '/obir-kuyruk';
    if (!is_dir($k) && !@mkdir($k, 0700)) return null;
    return $k;
}

function kuyruk_yaz($yol, array $kayit) {
    $json = json_encode($kayit, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    if ($json === false) return false;
    $gecici = $yol . '.yeni';
    if (@file_put_contents($gecici, $json, LOCK_EX) !== strlen($json)) { @unlink($gecici); return false; }
    @chmod($gecici, 0600);
    return @rename($gecici, $yol);
}

// Başvuruyu kuyruğa koyar. Dönüş: true = güvenle kaydedildi
function kuyruga_ekle(array $alanlar, $hedef = 'form-adresi.txt') {
    $k = kuyruk_klasor();
    if (!$k) return false;
    $id = date('YmdHis') . '-' . bin2hex(random_bytes(6));
    $alanlar['kayit'] = $id;      // Google betiği aynı kaydı ikinci kez yazmasın diye
    return kuyruk_yaz($k . '/' . $id . '.json', ['hedef' => $hedef, 'alanlar' => $alanlar, 'deneme' => 0, 'sonraki' => 0]);
}

function kuyruk_sayisi() {
    $k = kuyruk_klasor();
    return $k ? count(glob($k . '/*.json') ?: []) : 0;
}

// Sırası gelen kayıtları Google'a aktarır. Aynı anda yalnız bir işleyici çalışır.
function kuyruk_isle($enFazla = 2) {
    $k = kuyruk_klasor();
    if (!$k) return;
    $dosyalar = glob($k . '/*.json') ?: [];
    if (!$dosyalar) return;
    $kilit = @fopen($k . '/.kilit', 'c');
    if (!$kilit) return;
    if (!flock($kilit, LOCK_EX | LOCK_NB)) { fclose($kilit); return; }
    ignore_user_abort(true);
    @set_time_limit(240);
    $islenen = 0;
    foreach ($dosyalar as $yol) {
        if ($islenen >= $enFazla) break;
        $r = json_decode((string)@file_get_contents($yol), true);
        if (!is_array($r) || empty($r['alanlar'])) continue;
        if ((int)($r['sonraki'] ?? 0) > time()) continue;
        $islenen++;
        // önce bir sonraki denemeyi ileri al: işlem yarıda kesilirse hemen ikinci kez gönderilmesin
        $bekle = [60, 120, 300, 600, 1200];
        $r['deneme'] = (int)($r['deneme'] ?? 0) + 1;
        $r['sonraki'] = time() + ($bekle[$r['deneme'] - 1] ?? 1800);
        if (!kuyruk_yaz($yol, $r)) continue;
        [$gitti, $neden] = tabloya_gonder($r['alanlar'], $r['hedef']);
        if ($gitti) { @unlink($yol); continue; }
        if ($neden === 'script:dolu') {
            // kontenjan tam bu sırada dolduysa başvuru kaybolmasın: bilgi talepleri tablosuna yedek liste olarak düşsün
            $a = $r['alanlar'];
            $yedek = ['ad' => $a['veli'] ?? '', 'tel' => $a['tel'] ?? '', 'program' => 'Bursluluk YEDEK LİSTE', 'sinif' => $a['sinif'] ?? '',
                      'mesaj' => 'Kontenjan dolduktan sonra gelen bursluluk başvurusu · Öğrenci: ' . ($a['ogrenci'] ?? '') . ' · Okul: ' . ($a['okul'] ?? '')
                                 . ' · Oturum: ' . ($a['seans'] ?? '') . ' · No: ' . ($a['no'] ?? '') . ' · VELİYE BİLDİRİN',
                      'kaynak' => 'bursluluk', 'kayit' => $a['kayit'] ?? ''];
            kuyruk_yaz($yol, ['hedef' => 'form-adresi.txt', 'alanlar' => $yedek, 'deneme' => 0, 'sonraki' => 0]);
        }
    }
    flock($kilit, LOCK_UN);
    fclose($kilit);
}

// Cevabı veliye hemen gönderir, sonra arkada aktarımı yapar.
function kuyruk_cevapla(array $cevap) {
    http_response_code(200);
    echo json_encode($cevap, JSON_UNESCAPED_UNICODE);
    if (function_exists('litespeed_finish_request')) litespeed_finish_request();
    elseif (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
    else exit;                       // arkada çalışamıyorsak aktarımı sayaç isteği ya da cron yapar
    try { kuyruk_isle(2); } catch (Throwable $e) { }
    exit;
}
