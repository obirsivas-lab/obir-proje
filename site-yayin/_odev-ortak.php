<?php
// Ödev portalı ortak yardımcıları (odev-api.php ve odev-yonetim.php kullanır). Doğrudan açılmaz.
// Ödev kayıtları public_html'in YANINDAKİ obir-odev/ klasöründedir; deneme paketi (obir-veri) yenilenince etkilenmez.
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) { http_response_code(404); exit; }

date_default_timezone_set('Europe/Istanbul');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, max-age=0');
header('X-Robots-Tag: noindex, nofollow');
header('X-Content-Type-Options: nosniff');

function cevap($veri, $kod = 200) {
    http_response_code($kod);
    echo json_encode($veri, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function odev_kok() {
    return !empty($_SERVER['DOCUMENT_ROOT']) ? dirname(rtrim($_SERVER['DOCUMENT_ROOT'], '/\\')) : dirname(__DIR__);
}
function odev_klasor() { return odev_kok() . '/obir-odev'; }

// Dosya yoksa $yoksa döner. Dosya var ama okunamıyorsa null (bozuk veri boş sanılıp üzerine yazılmasın).
function json_oku($yol, $yoksa = []) {
    if (!is_file($yol)) return $yoksa;
    $m = @file_get_contents($yol);
    if ($m === false) return null;
    $v = json_decode($m, true);
    return is_array($v) ? $v : null;
}

// Önce yan dosyaya yazar, sonra yerine koyar: yarım kalan yazma eski veriyi bozmaz.
function json_yaz($yol, array $veri) {
    $d = dirname($yol);
    if (!is_dir($d) && !@mkdir($d, 0700, true)) return false;
    $j = json_encode($veri, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    if ($j === false) return false;
    $g = $yol . '.' . bin2hex(random_bytes(4)) . '.yeni';
    if (@file_put_contents($g, $j) !== strlen($j)) { @unlink($g); return false; }
    @chmod($g, 0600);
    if (@rename($g, $yol)) return true;
    @unlink($g);
    return false;
}

// Aynı anda tek yazan
function kilitle() {
    $k = @fopen(odev_klasor() . '/.kilit', 'c');
    if (!$k || !flock($k, LOCK_EX)) return null;
    return $k;
}
function kilit_ac($k) { if ($k) { flock($k, LOCK_UN); fclose($k); } }

function tarih_mi($t) {
    return is_string($t) && preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $t, $m) && checkdate((int)$m[2], (int)$m[3], (int)$m[1]);
}

// Portal verisi + şube değişiklikleri (obir-odev/grup.json: {oid: grup}); portal paketi yeniden yüklenmeden geçerli olur
function portal_verisi() {
    $v = json_oku(odev_kok() . '/obir-veri/portal.json', null);
    if (!is_array($v) || !is_array($v['ogrenciler'] ?? null)) return $v;
    $gd = json_oku(odev_klasor() . '/grup.json', []);
    if ($gd) foreach ($v['ogrenciler'] as &$o) if (!empty($o['oid']) && isset($gd[$o['oid']])) $o['grup'] = $gd[$o['oid']];
    unset($o);
    return $v;
}

// Portal oturumunu doğrular (anahtarı sonuc-api.php girişte verir). Dönüş: öğrenci kaydı (oid, grup dahil)
function oturum_ogrenci($t) {
    $yeniden = ['ok' => false, 'oturum' => true, 'mesaj' => 'Oturum süresi doldu. Lütfen çıkış yapıp yeniden giriş yapın.'];
    if (!preg_match('/^([a-f0-9]{64})\.(\d{10})\.([a-f0-9]{64})$/', (string)$t, $m)) cevap($yeniden, 403);
    if ((int)$m[2] < time()) cevap($yeniden, 403);
    $veri = portal_verisi();
    if (!is_array($veri) || empty($veri['tuz'])) cevap(['ok' => false, 'mesaj' => 'Portal şu an güncelleniyor. Lütfen biraz sonra tekrar deneyin.'], 503);
    $beklenen = hash_hmac('sha256', $m[1] . '|' . $m[2], $veri['tuz'] . '|karne');
    if (!hash_equals($beklenen, $m[3]) || !isset($veri['ogrenciler'][$m[1]])) cevap($yeniden, 403);
    return $veri['ogrenciler'][$m[1]];
}

// Oturumun bitmesine 1 saatten az kaldıysa yeni oturum anahtarı verir (geçerli oturum doğrulandıktan SONRA çağrılır)
function oturum_tazele($t) {
    [$a, $bitis] = explode('.', (string)$t);
    if ((int)$bitis - time() > 3600) return null;
    $veri = portal_verisi();
    if (!is_array($veri)) return null;
    $b = time() + 7200;
    return $a . '.' . $b . '.' . hash_hmac('sha256', $a . '|' . $b, $veri['tuz'] . '|karne');
}

// Haftalık program (grup ya da kişiye özel) bu öğrencinin mi? Hafta bittiyse yalnız o hafta listede olanlar.
function program_sahibi($o, $oid, $grup) {
    if (in_array($oid, $o['uyeler'] ?? [], true)) return true;
    return $grup !== '' && in_array($grup, $o['grup'] ?? [], true) && date('Y-m-d') <= hafta_sonu($o['hafta'] ?? '');
}
function hafta_sonu($bas) { return tarih_mi($bas) ? date('Y-m-d', strtotime($bas . ' +6 days')) : ''; }   // program haftası Cumartesi–Cuma

// ---- test soruları ----  tip: sec (çoktan seçmeli) · kisa (kısa yazılı, sistem puanlar) · acik (açık uçlu; olası cevaplara açıkça uyan hemen puan alır, kalanı kurum değerlendirir)
function tip($s) { return $s['tip'] ?? 'sec'; }

// Kısa cevap karşılaştırması: büyük/küçük harf, boşluk, sondaki nokta ve ondalık virgül/nokta farkı önemsiz
function kisa_duz($t) {
    $t = strtr((string)$t, ['İ' => 'i', 'I' => 'ı', 'Ç' => 'ç', 'Ğ' => 'ğ', 'Ö' => 'ö', 'Ş' => 'ş', 'Ü' => 'ü', 'Â' => 'â', 'Î' => 'î', 'Û' => 'û', '’' => "'", ',' => '.']);
    $t = preg_replace('/\s+/u', '', strtolower($t));
    return rtrim((string)$t, '.!');
}
// Açık uçlu: noktalama ve büyük/küçük harf önemsiz; sözcük başından eşleşir ("edilgen" -> "edilgendir" uyar)
function metin_duz($t) {
    $t = strtolower(strtr((string)$t, ['İ' => 'i', 'I' => 'ı', 'Ç' => 'ç', 'Ğ' => 'ğ', 'Ö' => 'ö', 'Ş' => 'ş', 'Ü' => 'ü', 'Â' => 'a', 'â' => 'a', 'Î' => 'i', 'î' => 'i']));
    return ' ' . trim((string)preg_replace('/[^\p{L}\p{N}]+/u', ' ', $t)) . ' ';
}
// Yalnız açık uyum TAM puan verir. Emin olunmayan hiçbir cevap kendiliğinden yanlış ya da yarım sayılmaz.
function acik_uyuyor($s, $c) {
    $d = metin_duz($c);
    foreach ($s['olasi'] ?? [] as $o) if ($d === metin_duz($o)) return true;
    $olcut = $s['olcut'] ?? [];
    if (!$olcut) return false;
    $kalan = $d;
    foreach ($olcut as $secenekler) {
        $var = false;
        foreach ($secenekler as $x) {
            $x = rtrim(metin_duz($x));
            if (strpos($d, $x) !== false) { $var = true; $kalan = str_replace($x, ' ', $kalan); }
        }
        if (!$var) return false;
    }
    // ölçütlerin dışında kalan bir olumsuzlama varsa ("edilgen değildir") göz gerekir
    return !preg_match('/ (değil|yok|hayır)/u', $kalan);
}
// Kısa cevap: 'dogru' | 'yakin' (beklenen söz geçiyor ama emin değiliz; kurum değerlendirir) | 'yanlis'
// "toplandı" beklenirken "elmalar toplandı" da doğrudur. Sayılarda ve "tam" işaretli sorularda yalnız tam eşleşme doğrudur.
function kisa_sonuc($s, $c) {
    $ascii = function ($t) { return strtr($t, ['ç' => 'c', 'ğ' => 'g', 'ı' => 'i', 'ö' => 'o', 'ş' => 's', 'ü' => 'u', 'â' => 'a', 'î' => 'i', 'û' => 'u']); };
    $d = metin_duz($c);
    $yakin = false;
    foreach ($s['kabul'] ?? [] as $k) {
        if (kisa_duz($c) === kisa_duz($k) || $ascii(kisa_duz($c)) === $ascii(kisa_duz($k))) return 'dogru';
        $kd = metin_duz($k);
        if (trim($kd) === '' || strpos($ascii($d), $ascii($kd)) === false) continue;
        $yakin = true;
        $fazla = count(preg_split('/ +/', trim($d))) - count(preg_split('/ +/', trim($kd)));
        if (empty($s['tam']) && !preg_match('/\d/', $k) && $fazla <= 3 && !preg_match('/ (değil|yok|hayır|veya|ya da|yahut|belki|ve|hem) ?/u', $d)) return 'dogru';
    }
    return $yakin ? 'yakin' : 'yanlis';
}
// true / false; açık uçluda null
function dogru_mu($s, $c) {
    if (tip($s) === 'acik') return null;
    if ($c === null || $c === '') return false;
    if (tip($s) === 'sec') return $c === $s['dogru'];
    return kisa_sonuc($s, $c) === 'dogru';
}
function soru_durumu($s, $y, $n) {
    $c = $y['cevap'][$n] ?? null;
    if ($c === null) return 'bos';
    if (tip($s) === 'sec') return dogru_mu($s, $c) ? 'dogru' : 'yanlis';
    $oto = tip($s) === 'kisa' ? ['dogru' => 100, 'yakin' => null, 'yanlis' => 0][kisa_sonuc($s, $c)] : (acik_uyuyor($s, $c) ? 100 : null);
    $p = $y['puan'][$n]['p'] ?? $oto;   // elle verilen puan her zaman geçerli
    return $p === null ? 'bekliyor' : ($p >= 100 ? 'dogru' : ($p > 0 ? 'yarim' : 'yanlis'));
}
// Sayıları ve başarı yüzdesini hesaplar. Henüz değerlendirilmemiş cevaplar yüzdeye girmez.
function degerlendir($test, array $y) {
    $say = ['dogru' => 0, 'yarim' => 0, 'yanlis' => 0, 'bos' => 0, 'bekliyor' => 0];
    $dz = 0;
    foreach ($test['sorular'] as $i => $s) {
        $n = (string)($i + 1);
        $d = soru_durumu($s, $y, $n);
        $say[$d]++;
        if (($d === 'yanlis' || $d === 'bos') && isset($y['duzeltme'][$n]) && dogru_mu($s, $y['duzeltme'][$n])) $dz++;
    }
    $payda = count($test['sorular']) - $say['bekliyor'];
    // düzeltilen soru yarım puan getirir; ilk seferde doğru yapmak hep daha değerlidir
    $ham = $say['dogru'] + $say['yarim'] / 2;
    $oran = function ($x) use ($payda) { return $payda ? (int)round($x * 100 / $payda) : null; };
    return array_merge($y, $say, ['duzeltilen' => $dz, 'ilkYuzde' => $oran($ham), 'yuzde' => $oran($ham + $dz / 2)]);
}
