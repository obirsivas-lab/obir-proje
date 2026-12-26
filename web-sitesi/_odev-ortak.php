<?php
// Ödev portalı ortak yardımcıları (odev-api.php ve odev-yonetim.php kullanır). Doğrudan açılmaz.
// Ödev kayıtları public_html'in YANINDAKİ obir-odev/ klasöründedir; deneme paketi (obir-veri) yenilenince etkilenmez.
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) { http_response_code(404); exit; }

date_default_timezone_set('Europe/Istanbul');
require_once __DIR__ . '/_yarisma.php';
require_once __DIR__ . '/_yazili.php';
require_once __DIR__ . '/_portal-kayit.php';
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
    $v = pk_portal_duzenle($v);                          // panelden yeni kayıtlar (_portal-kayit.php); kayıt şartı yalnız öğrenci girişinde
    $gd = json_oku(odev_klasor() . '/grup.json', []);
    if ($gd) foreach ($v['ogrenciler'] as &$o) if (!empty($o['oid']) && isset($gd[$o['oid']])) $o['grup'] = $gd[$o['oid']];
    unset($o);
    return $v;
}

// ---- öğrenci oturumu ----
// Girişte sonuc-api.php 2 saatlik "karne" anahtarı verir (öğrenci özeti.bitiş.imza; imza portal.json'daki tuz ile).
// Tuz her portal paketi yüklemesinde değişir; ödev portalı bu yüzden ilk istekte onu kendi anahtarıyla değiştirir:
//   o.<oid>.<bitiş>.<imza>  — oid kalıcıdır, imza obir-odev/anahtar.txt'den türetilir (paket yüklemesinden etkilenmez).
// Süre kayar: her istekte yenilenir; öğrenci ODEV_OTURUM_SURE boyunca hiç istek yapmazsa yeniden giriş ister.
// Anahtar yalnız sayfanın belleğinde durur (sekme kapanınca biter); öğrenci listeden çıkarılırsa hemen geçersizleşir.
const ODEV_OTURUM_SURE = 86400;

function oturum_gizli() {
    static $g = null;
    if ($g !== null) return $g;
    $a = @file_get_contents(odev_klasor() . '/anahtar.txt');
    $a = $a === false ? '' : trim($a);
    return $g = preg_match('/^[a-f0-9]{64}$/', $a) ? hash_hmac('sha256', 'ogrenci-oturum', hex2bin($a), true) : '';
}

// Portal oturumunu doğrular. Dönüş: öğrenci kaydı (oid, grup dahil)
function oturum_ogrenci($t) {
    $yeniden = ['ok' => false, 'oturum' => true, 'mesaj' => 'Oturumunuz sona erdi. Devam etmek için yeniden giriş yapın.'];
    $t = (string)$t;
    $gizli = oturum_gizli();
    if ($gizli !== '' && preg_match('/^o\.([a-f0-9]{24})\.(\d{10})\.([a-f0-9]{64})$/', $t, $m)) {
        if (!hash_equals(hash_hmac('sha256', $m[1] . '|' . $m[2], $gizli), $m[3]) || (int)$m[2] < time()) cevap($yeniden, 403);
        $veri = portal_verisi();
        if (!is_array($veri) || !is_array($veri['ogrenciler'] ?? null)) cevap(['ok' => false, 'mesaj' => 'Portal şu an güncelleniyor. Lütfen biraz sonra tekrar deneyin.'], 503);
        foreach ($veri['ogrenciler'] as $o) if (($o['oid'] ?? '') === $m[1]) { if (!pk_erisim_var($o, $veri['olusturma'] ?? '')) cevap($yeniden, 403); return $o; }
        cevap($yeniden, 403);                         // öğrenci listeden çıkarılmış
    }
    if (!preg_match('/^([a-f0-9]{64})\.(\d{10})\.([a-f0-9]{64})$/', $t, $m)) cevap($yeniden, 403);
    if ((int)$m[2] < time()) cevap($yeniden, 403);
    $veri = portal_verisi();
    if (!is_array($veri) || empty($veri['tuz'])) cevap(['ok' => false, 'mesaj' => 'Portal şu an güncelleniyor. Lütfen biraz sonra tekrar deneyin.'], 503);
    $beklenen = hash_hmac('sha256', $m[1] . '|' . $m[2], $veri['tuz'] . '|karne');
    if (!hash_equals($beklenen, $m[3]) || !isset($veri['ogrenciler'][$m[1]]) || !pk_erisim_var($veri['ogrenciler'][$m[1]], $veri['olusturma'] ?? '')) cevap($yeniden, 403);
    return $veri['ogrenciler'][$m[1]];
}

// Geçerli oturum doğrulandıktan SONRA çağrılır: ödev portalının kayan oturum anahtarını verir (gerekmiyorsa null).
// Kurulum anahtarı yoksa eski davranış: karne anahtarı son 1 saatinde 2 saat uzatılır.
function oturum_tazele($t, $ogr = null) {
    $t = (string)$t;
    $oid = (string)($ogr['oid'] ?? '');
    $gizli = oturum_gizli();
    if ($gizli !== '' && preg_match('/^[a-f0-9]{24}$/', $oid)) {
        if (preg_match('/^o\.[a-f0-9]{24}\.(\d{10})\./', $t, $m) && (int)$m[1] - time() > ODEV_OTURUM_SURE - 600) return null;   // 10 dk'da bir yenile
        $b = time() + ODEV_OTURUM_SURE;
        return 'o.' . $oid . '.' . $b . '.' . hash_hmac('sha256', $oid . '|' . $b, $gizli);
    }
    if (!preg_match('/^([a-f0-9]{64})\.(\d{10})\./', $t, $m) || (int)$m[2] - time() > 3600) return null;
    $veri = portal_verisi();
    if (!is_array($veri) || empty($veri['tuz'])) return null;
    $b = time() + 7200;
    return $m[1] . '.' . $b . '.' . hash_hmac('sha256', $m[1] . '|' . $b, $veri['tuz'] . '|karne');
}

// Haftalık program (grup ya da kişiye özel) bu öğrencinin mi? Hafta bittiyse yalnız o hafta listede olanlar.
function program_sahibi($o, $oid, $grup) {
    if (in_array($oid, $o['uyeler'] ?? [], true)) return true;
    return $grup !== '' && in_array($grup, $o['grup'] ?? [], true) && date('Y-m-d') <= hafta_sonu($o['hafta'] ?? '');
}
function hafta_sonu($bas) { return tarih_mi($bas) ? date('Y-m-d', strtotime($bas . ' +6 days')) : ''; }   // program haftası Cumartesi–Cuma

function grubunda($o, $grup) { return $grup !== '' && in_array($grup, $o['grup'] ?? [], true); }
function bitti_mi($o) { return time() >= (int)strtotime($o['bitis'] ?? '1970-01-01'); }
// Ödev "Geçmiş ödevler"e geçti mi? Online test: son gün ve saati dolunca. Kitap: kontrol gününün bulunduğu haftanın Pazar 20.00'sinde
// (hafta içi kontrol edilen ödevin sonucu o hafta sonuna kadar ana listede görünür). Yalnız görünüm içindir; puan ve yüzdeyi etkilemez.
function gecmis_mi($o) {
    if (($o['tur'] ?? '') === 'online') return bitti_mi($o);
    $t = (string)($o['kontrol'] ?? '');
    if (!tarih_mi($t)) return false;
    $g = strtotime($t . ' 12:00');
    return time() >= strtotime(date('Y-m-d', strtotime('+' . (7 - (int)date('N', $g)) . ' days', $g)) . ' 20:00');
}
function yanit_yolu($id, $oid) { return odev_klasor() . '/yanit/' . $id . '/' . $oid . '.json'; }
// Ödev öğrenciye açıldı mı? Verildiği gün açılır; Pazartesi başlayan online test ve kitap ödevi, önceki haftanın testleri kapanınca
// (Pazar 20.00) hemen açılır (kullanıcı kararı, 2026-12-13). Program günü gelince görünür.
function acildi_mi($o, $simdi = null) {
    $simdi = $simdi ?? time(); $v = (string)($o['verildi'] ?? '');
    if ($v <= date('Y-m-d', $simdi)) return true;
    return in_array($o['tur'] ?? '', ['online', 'kitap'], true) && tarih_mi($v) && date('N', strtotime($v . ' 12:00')) === '1' && $simdi >= strtotime('-1 day', strtotime($v . ' 20:00'));
}
// Ödev öğrencinin mi? Süre bittiyse yalnız ödev verildiğinde listede olanlar sayılır (sonradan kayıt olan eski ödevlerden sorumlu değil).
function sorumlu($o, $oid, $grup, $gecti) {
    return in_array($oid, $o['uyeler'] ?? [], true) || (!$gecti && grubunda($o, $grup));
}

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
    $dz = 0; $duzHata = 0;
    foreach ($test['sorular'] as $i => $s) {
        $n = (string)($i + 1);
        $d = soru_durumu($s, $y, $n);
        $say[$d]++;
        if (($d === 'yanlis' || $d === 'bos') && tip($s) !== 'acik') $duzHata++;      // düzeltme hakkı olan hatalar
        if (($d === 'yanlis' || $d === 'bos') && isset($y['duzeltme'][$n]) && dogru_mu($s, $y['duzeltme'][$n])) $dz++;
    }
    $payda = count($test['sorular']) - $say['bekliyor'];
    // düzeltilen soru yarım puan getirir; ilk seferde doğru yapmak hep daha değerlidir
    $ham = $say['dogru'] + $say['yarim'] / 2;
    $oran = function ($x) use ($payda) { return $payda ? (int)round($x * 100 / $payda) : null; };
    return array_merge($y, $say, ['duzeltilen' => $dz, 'duzHata' => $duzHata, 'ilkYuzde' => $oran($ham), 'yuzde' => $oran($ham + $dz / 2)]);
}

// ---- Obir Yıldız ----  Yıldızlar saklanmaz; her seferinde kayıtlı sonuçlardan hesaplanır (kurallar değişirse geçmiş de tutarlı olur).
// Kalem: k (benzersiz anahtar), y (yıldız), ad, t (ödevin son günü: hafta ve dönem buna göre), ref (ödevin adı)
// Online test: teslim +1 · ilk denemede %70+ +1, %85+ +2, hatasız +3 (yazılı cevaplar değerlendirilince) · hataların hepsi düzeltildi +1
function yildiz_test($id, $tarih, $ref, array $y, $test = null) {
    if (empty($y['gonderildi'])) return [];
    $tarih = substr((string)$tarih, 0, 10);
    $kalem = function ($ek, $n, $ad) use ($id, $tarih, $ref) { return ['k' => $id . ':' . $ek, 'y' => $n, 'ad' => $ad, 't' => $tarih, 'ref' => (string)$ref]; };
    $l = [$kalem('teslim', 1, 'Testi teslim ettin')];
    $hata = (int)($y['yanlis'] ?? 0) + (int)($y['bos'] ?? 0) + (int)($y['yarim'] ?? 0);
    if ((int)($y['bekliyor'] ?? 0) === 0 && isset($y['ilkYuzde'])) {
        $p = (int)$y['ilkYuzde'];
        $b = $hata === 0 ? [3, 'Kusursuz: hepsi doğru'] : ($p >= 85 ? [2, 'İlk denemede %85 ve üstü'] : ($p >= 70 ? [1, 'İlk denemede %70 ve üstü'] : null));
        if ($b) $l[] = $kalem('basari', $b[0], $b[1]);
    }
    $dz = (int)($y['duzeltilen'] ?? 0);
    if ($dz > 0) {
        $h = $y['duzHata'] ?? (is_array($test) ? degerlendir($test, $y)['duzHata'] : null);   // eski kayıtlarda alan yok
        if ($h !== null && $dz >= (int)$h) $l[] = $kalem('duzelt', 1, 'Hatalarının hepsini düzelttin');
    }
    return $l;
}
function yildiz_kitap($id, $tarih, $ref, $durum) {
    return $durum === 'yapti' ? [['k' => $id . ':kitap', 'y' => 1, 'ad' => 'Kitap ödevini yaptın', 't' => substr((string)$tarih, 0, 10), 'ref' => (string)$ref]] : [];
}
// Rehberlik programı: kontrol yüzdesine göre (%50+ +1, %75+ +2, %90+ +3). 8. sınıflarda kontrol haftalık, diğerlerinde 2 haftada bir;
// yıldız her kontrol edilen program için bir kez verilir. Derse gelinmeyen ya da henüz kontrol edilmeyen program yıldız getirmez.
function yildiz_program($id, $hafta, $ref, $sonuc) {
    if (!is_int($sonuc) && !is_float($sonuc)) return [];
    $p = (int)$sonuc;
    $n = $p >= 90 ? 3 : ($p >= 75 ? 2 : ($p >= 50 ? 1 : 0));
    return $n ? [['k' => $id . ':program', 'y' => $n, 'ad' => 'Çalışma programının %' . $p . ' kadarını yaptın', 't' => hafta_sonu($hafta) ?: substr((string)$hafta, 0, 10), 'ref' => (string)$ref]] : [];
}

// Soru havuzu (öğrenci ekranı açılınca bağlanacak): ödevden daha zor kazanılır.
// Yalnız İLK kez DOĞRU çözülen sorular sayılır (aynı soruyu tekrar çözmek, yanlış ya da boş sayılmaz).
// Her 15 doğru = +1 yıldız; günde en çok 5 havuz yıldızı (75 doğru; 2026-12-14 öncesi günlerde 4, geçmiş yıldızlar değişmesin diye). Kısa testler tek başına yıldız getirmez, sayaç dönem boyunca birikir.
// $dogrular: ilk kez doğru çözülen her soru için çözüldüğü gün ('Y-m-d'), herhangi bir sırada.
const HAVUZ_ESIK = 15, HAVUZ_GUNLUK = 5, HAVUZ_GUNLUK_ESKI = 4, HAVUZ_GUNLUK_YENI_BAS = '2026-12-14';
function yildiz_havuz(array $dogrular) {
    sort($dogrular);
    $l = []; $say = 0; $gunde = [];
    foreach ($dogrular as $g) {
        if (++$say < HAVUZ_ESIK) continue;
        $say = 0;
        if (($gunde[$g] ?? 0) >= ($g < HAVUZ_GUNLUK_YENI_BAS ? HAVUZ_GUNLUK_ESKI : HAVUZ_GUNLUK)) continue;      // o günün sınırı dolduysa bu 15 doğru yıldızsız geçer
        $gunde[$g] = ($gunde[$g] ?? 0) + 1;
        $l[] = ['k' => 'havuz:' . (count($l) + 1), 'y' => 1, 'ad' => HAVUZ_ESIK . ' doğru topladın', 't' => $g, 'ref' => 'Soru havuzu'];
    }
    return $l;
}

// Kitap ödevinin yaklaşık soru sayısı (öğretmen sayı girmiyor): "51-55 arası testler" / "Test 3-6" → test sayısı, "5 test" → 5,
// sayı yoksa 2 test. Bir test 12 soru sayılır. Yalnız çalışma programından düşmek için kullanılır.
const KITAP_TEST_SORU = 12, KITAP_VARSAYILAN_TEST = 2;
function kitap_soru_tahmini($metin) {
    $t = (string)$metin;
    $test = 0;
    if (preg_match('/(\d{1,3})\s*[-–—]\s*(\d{1,3})/u', $t, $m) && (int)$m[2] > (int)$m[1]) $test = (int)$m[2] - (int)$m[1] + 1;
    elseif (preg_match('/(\d{1,2})\s*(adet\s*)?test/iu', $t, $m)) $test = (int)$m[1];
    if ($test < 1 || $test > 30) $test = KITAP_VARSAYILAN_TEST;
    return $test * KITAP_TEST_SORU;
}

// ---- deneme analizi: eksik konular ----
// Son 3 deneme (en yeni ağırlık 1, sonra 0.7, 0.5). Kazanım, deneme-eslesme.json ile havuz konusuna bağlanır; bağlanamayan kazanım kendi adıyla kalır.
// Eksik: en az 2 soru ve ağırlıklı başarı %60 altı. Sıra: ağırlıklı kaybedilen soru (çok soru kaybettiren önce).
const ANALIZ_DENEME = 3, ANALIZ_SINIR = 0.6;
function deneme_ders_havuz($d) { return $d === 'T.C. İnkılap Tarihi' ? 'İnkılap Tarihi' : $d; }
function deneme_analizi(array $ogr, array $sinavlar, array $eslesme, $hepsi = false) {      // $hepsi: eksik olmayanlar da (öğretmen: önlem sonrası karşılaştırma)
    $l = array_values(array_filter($ogr['sonuclar'] ?? [], function ($r) use ($sinavlar) { return isset($sinavlar[$r['s'] ?? '']); }));
    usort($l, function ($a, $b) use ($sinavlar) { return strcmp($sinavlar[$b['s']]['tarih'], $sinavlar[$a['s']]['tarih']); });
    $agirlik = [1, .7, .5];
    $T = [];
    foreach (array_slice($l, 0, ANALIZ_DENEME) as $j => $r) {
        $s = $sinavlar[$r['s']];
        $dk = [];
        foreach ($s['dersler'] ?? [] as $d) $dk[$d['k']] = $d['ad'];
        $sn = (int)($s['sinifSeviye'] ?? 0);
        foreach ($r['kz'] ?? [] as $z) {
            [$i, $soru, $dg, $yn] = array_pad(array_map('intval', $z), 4, 0);
            $kz = $s['kazanimlar'][$i] ?? null;
            if (!$kz || $soru < 1 || $kz[1] === 'KAZANIM BELİRTİLMEMİŞ') continue;
            $ders = $dk[$kz[0]] ?? $kz[0];
            $konu = $eslesme[$sn . '|' . $ders][$kz[1]] ?? null;
            $key = $ders . '|' . ($konu ?? '#' . $kz[1]);
            if (!isset($T[$key])) $T[$key] = ['sinif' => $sn, 'ders' => $ders, 'konu' => $konu, 'kazanim' => $konu ? '' : $kz[1], 'ws' => 0, 'wd' => 0, 'soru' => 0, 'dogru' => 0, 'yanlis' => 0, 'denemeler' => [],
                                              'son' => ['s' => $r['s'], 'ad' => $s['ad'], 'tarih' => $s['tarih'], 'soru' => 0, 'dogru' => 0]];
            $a = &$T[$key];
            $w = $agirlik[$j];
            $a['ws'] += $w * $soru; $a['wd'] += $w * $dg; $a['soru'] += $soru; $a['dogru'] += $dg; $a['yanlis'] += $yn; $a['denemeler'][$r['s']] = 1;
            if ($a['son']['s'] === $r['s']) { $a['son']['soru'] += $soru; $a['son']['dogru'] += $dg; }
            unset($a);
        }
    }
    $c = [];
    foreach ($T as $a) {
        if (($a['soru'] < 2 && !$hepsi) || $a['ws'] <= 0) continue;
        $b = $a['wd'] / $a['ws'];
        if ($b >= ANALIZ_SINIR && !$hepsi) continue;
        $a['eksik'] = $b < ANALIZ_SINIR && $a['soru'] >= 2;
        $a['basari'] = (int)round($b * 100); $a['kayip'] = round($a['ws'] - $a['wd'], 2);
        $a['deneme'] = count($a['denemeler']);      // konunun çıktığı deneme sayısı (en çok 3)
        unset($a['ws'], $a['wd'], $a['denemeler']);
        $c[] = $a;
    }
    usort($c, function ($x, $y) { return $y['kayip'] <=> $x['kayip'] ?: $x['basari'] <=> $y['basari']; });
    return $c;
}
// Öğretmenin aldığı önlemler: obir-odev/onlem.json {kart: {tur, tarih, saat, not, kim, z, ogrenciler[oid], grup, ders, konu, sinav}}
// tur: etut | tekrar | havuz (öğrencilere bu konudan havuz çalışması önerilir) | kitap | veli
const ONLEM_TUR = ['etut' => 'Etüt', 'tekrar' => 'Sınıfta tekrar', 'havuz' => 'Havuzdan çalışma önerildi', 'kitap' => 'Kitap ödevi', 'veli' => 'Veli görüşmesi'];

// ---- soru havuzu (ortak) ----
// havuz/<id>.json: sorular · havuz/<id>.onay.json: {soruNo: {d: onay|duzelt, not, kim, z, ozet}} ; soru değişirse eski onay düşer
function havuz_idleri() {
    $l = [];
    foreach (glob(odev_klasor() . '/havuz/*.json') ?: [] as $y) if (preg_match('/^([a-z0-9-]{4,40})\.json$/', basename($y), $m)) $l[] = $m[1];
    return $l;
}
// ipucu özete girmez: sonradan ipucu eklemek öğretmen onayını düşürmez
// Konu okulda henüz işlenmemiş olabilir mi: soruda/istasyonda 'islenir' (yıllık planda ilk işlendiği haftanın cuması) geçene kadar evet; sonra işaret kendiliğinden kalkar (2026-12-21)
function islenmedi_mi($s) { return isset($s['islenir']) && date('Y-m-d') <= $s['islenir']; }
function havuz_ozet($s) { unset($s['ipucu']); return substr(hash('sha256', json_encode($s, JSON_UNESCAPED_UNICODE)), 0, 16); }
// soru resmi (2026-12-15, MEB kitabındaki fotoğraflı/taranmış sorular): havuz-resim/<havuz>/<no>-<özet>.jpg (odev-yonetim havuz_resim).
// Soruda yalnız resmin 16 haneli özeti durur; havuz dosyası her istekte okunduğu için resim içine gömülmez, yalnız açılan sorulara eklenir.
function havuz_resim_yolu($hid, $no, $oz) { return odev_klasor() . '/havuz-resim/' . $hid . '/' . $no . '-' . $oz . '.jpg'; }
function havuz_resim_veri($hid, array $s) {
    $oz = (string)($s['resim'] ?? ''); $no = (string)($s['no'] ?? '');
    if (!preg_match('/^[a-f0-9]{16}$/', $oz) || !preg_match('/^[a-z0-9-]{4,40}$/', (string)$hid) || !preg_match('/^[A-Z]{1,3}\d{1,3}$/', $no)) return '';
    $b = @file_get_contents(havuz_resim_yolu($hid, $no, $oz));
    return $b === false ? '' : base64_encode($b);
}
// grubun sınıf seviyesi: 3. ve 4. sınıf kulüplerinin kodu 5_ ile başlar (5_3_MAT, 5_4A_MAT, 5_4B_MAT)
function grup_sinifi($g) { return (int)(preg_match('/^5_([34])/', $g, $m) ? $m[1] : $g); }
// öğrencinin sınıf seviyesi (havuz için): grubundan, grubu yoksa kayıttaki sınıftan. 3-8 dışında 0.
function ogr_sinifi($ogr) {
    $n = ($ogr['grup'] ?? '') !== '' ? grup_sinifi($ogr['grup']) : (int)($ogr['sube'] ?? 0);
    return $n >= 3 && $n <= 8 ? $n : 0;
}
// Grubu olmayan özel ders öğrencisi (Özel Dersler'de portal öğrencisine bağlı, dersi bitmemiş): ödev ekranı açılır,
// sınıfına göre soru havuzu, Etkinlikler, Proje ve Bursluluk görünür; grup ödevi gelmez (kullanıcı kararı, 2026-12-22, Musab Ocak)
// Kayıt portal öğrencisine bağlanmamışsa (oid boş) ad-soyad eşleşmesi yeter (büyük/küçük harf ve Türkçe harf farkı gözetilmez).
function ozel_ders_ogrencisi(array $ogr) {
    $duz = function ($t) { return trim((string)preg_replace('/[^a-z]+/', ' ', strtolower(strtr((string)$t, ['İ' => 'i', 'I' => 'i', 'ı' => 'i', 'Ç' => 'c', 'ç' => 'c', 'Ğ' => 'g', 'ğ' => 'g', 'Ö' => 'o', 'ö' => 'o', 'Ş' => 's', 'ş' => 's', 'Ü' => 'u', 'ü' => 'u', 'Â' => 'a', 'â' => 'a', 'î' => 'i'])))); };
    $oid = (string)($ogr['oid'] ?? ''); $ad = $duz($ogr['ad'] ?? '');
    $v = json_oku(odev_klasor() . '/ozel-ders.json', []);
    foreach (is_array($v['ogr'] ?? null) ? $v['ogr'] : [] as $o) {
        if (!is_array($o) || !empty($o['bitti'])) continue;
        $b = (string)($o['oid'] ?? '');
        if (($b !== '' && $b === $oid) || ($b === '' && $ad !== '' && $duz($o['ad'] ?? '') === $ad)) return true;
    }
    return false;
}
// 3-4. sınıfta "Okuduğunu Anlama ve Mantık" dersi Türkçe havuzuna girer
// Paragraf havuzunu (5-8) Türkçe öğretmeni onaylar
function havuz_dersi($d, $sinif) { return ($sinif <= 4 && $d === 'Okuduğunu Anlama ve Mantık') || $d === 'Paragraf' ? 'Türkçe' : $d; }
// Öğrenciye açık sorular: yalnız dersin öğretmeninin onayladığı ve onaydan sonra değişmemiş olanlar. [no => soru + konu]
function havuz_onayli($id) {
    $h = json_oku(odev_klasor() . '/havuz/' . $id . '.json', null);
    $on = json_oku(odev_klasor() . '/havuz/' . $id . '.onay.json', []);
    if (!is_array($h) || !isset($h['konular']) || !is_array($on)) return [null, []];
    $l = [];
    foreach ($h['konular'] as $k) foreach ($k['sorular'] as $s) {
        $o = $on[$s['no']] ?? null;
        if ($o && ($o['d'] ?? '') === 'onay' && ($o['ozet'] ?? '') === havuz_ozet($s)) $l[$s['no']] = $s + ['konu' => $k['ad']];
    }
    return [$h, $l];
}
// öğrencinin havuz cevapları: obir-odev/havuz-yanit/<oid>.json  {"<havuz>:<no>": {c, d (1 doğru / 0 yanlış), z}} — yalnız ilk deneme
function havuz_yanit_yolu($oid) { return odev_klasor() . '/havuz-yanit/' . $oid . '.json'; }
// bağlam temelli X sorunun (soruda puan: 2) ilk denemedeki doğrusu 2 doğru sayılır; puan cevap anında kayda yazılır ('p')
function havuz_puan($r) { return (int)($r['p'] ?? 1) === 2 ? 2 : 1; }
// "Obir Yıldız'la tanış" penceresi öğrenciye toplam 5 girişte çıkar, sonra hiç görünmez (kullanıcı kararı, 2026-12-14).
// Sayaç sunucudadır: tarayıcı verisi silinse de, başka cihazdan girilse de baştan başlamaz. Kayıt yoksa ve öğrenci portalda soru çözmüşse zaten tanıyor demektir.
const TANIT_SINIR = 5;
function tanit_yolu($oid) { return odev_klasor() . '/tanit/' . $oid . '.json'; }
function tanit_sayisi($oid, $taniyor) {
    $v = json_oku(tanit_yolu($oid), []);
    if (!is_array($v)) return TANIT_SINIR;
    return isset($v['n']) ? (int)$v['n'] : ($taniyor ? TANIT_SINIR : 0);
}
function havuz_yildizlari(array $yanit) {
    $g = [];
    foreach ($yanit as $r) if (!empty($r['d'])) for ($i = 0; $i < havuz_puan($r); $i++) $g[] = substr((string)$r['z'], 0, 10);
    return yildiz_havuz($g);
}
function havuz_sayac(array $yanit) {
    $n = 0; foreach ($yanit as $r) if (!empty($r['d'])) $n += havuz_puan($r);
    $bugun = date('Y-m-d');
    $b = count(array_filter(havuz_yildizlari($yanit), function ($k) use ($bugun) { return $k['t'] === $bugun; }));
    return ['dogru' => $n, 'esik' => HAVUZ_ESIK, 'kalan' => HAVUZ_ESIK - $n % HAVUZ_ESIK, 'bugun' => $b, 'gunluk' => HAVUZ_GUNLUK];
}

// ---- Etkinlikler (kullanıcı kararı 2026-12-15) ----
// Test olmayan, oyunlaştırılmış etkinlikler (doğru/yanlış, boşluk, eşleştirme, kutulara ayırma, sıralama); ünite → istasyon (konu).
// etkinlik/<id>.json: cevaplı tam içerik (odev-yonetim etkinlik_yaz; öğretmen onayı YOK, kullanıcı kararı).
// etkinlik-yanit/<oid>.json: {"<ünite>:<istasyon>": {m: {madde: 0|1} hiç yapılmamışken ilk cevap (öğretmen için),
//   r: {madde: 0|1} süren oyundaki ilk cevap, y: 'Y-m-d' yıldız günü}}
// Yıldız: bir oyunda (istasyon açılınca r sıfırlanır) bütün maddeler cevaplanıp ilk cevapların %ETKINLIK_ESIK'i doğruysa, istasyon başına BİR kez.
// Ünite başına en çok istasyon sayısı kadar (6. sınıf fen 3. ünite: 6; kullanıcı 14'ü çok buldu).
const ETKINLIK_ESIK = 80;
function etkinlik_yanit_yolu($oid) { return odev_klasor() . '/etkinlik-yanit/' . $oid . '.json'; }
function etkinlik_hepsi() {
    static $l = null;
    if ($l !== null) return $l;
    $l = [];
    foreach (glob(odev_klasor() . '/etkinlik/*.json') ?: [] as $y) {
        if (!preg_match('/^([a-z0-9-]{3,40})\.json$/', basename($y), $m)) continue;
        $e = json_oku($y, null);
        if (is_array($e) && !empty($e['istasyonlar'])) $l[$m[1]] = $e;
    }
    return $l;
}
// Proje ve Bursluluk sekmesi (2026-12-20): sınıfın onaylı proje havuzu (<sınıf>-proje-…) ya da grup 'proje' etkinliği var mı
function proje_var($sinif) {
    if (!$sinif) return false;
    foreach (etkinlik_hepsi() as $e) if ((int)($e['sinif'] ?? 0) === (int)$sinif && ($e['grup'] ?? '') === 'proje') return true;
    foreach (havuz_idleri() as $hid) if (strpos($hid, (int)$sinif . '-proje-') === 0 && havuz_onayli($hid)[1]) return true;
    return false;
}
function etkinlik_istasyon(array $e, $sid) { foreach ($e['istasyonlar'] as $s) if ($s['id'] === $sid) return $s; return null; }
function etkinlik_sayi(array $s) { $n = 0; foreach ($s['etkinlikler'] as $x) $n += count($x['m']); return $n; }
// öğrenci görünümü (cevapsız; eşleştirmenin sağı ve sıralama adımları karışık) + cevap tablosu. etkinlik.js gorunum() ile aynı anahtarlar: "<etkinlik>.<madde>"
function etkinlik_gorunum(array $s) {
    $etk = []; $cevap = [];
    foreach ($s['etkinlikler'] as $ei => $e) {
        $v = ['tur' => $e['tur'], 'yonerge' => $e['yonerge'] ?? '', 'm' => []];
        if ($e['tur'] === 'eslestir') {
            foreach ($e['m'] as $i => $m) { $k = $ei . '.' . $i; $cevap[$k] = ['c' => $m['sag']]; $v['m'][] = ['k' => $k, 't' => $m['sol']]; }
            $v['sag'] = array_column($e['m'], 'sag'); shuffle($v['sag']);
        } elseif ($e['tur'] === 'sirala') {
            foreach ($e['m'] as $i => $m) { $k = $ei . '.' . $i; $cevap[$k] = ['c' => $m['adimlar']]; $a = $m['adimlar']; shuffle($a); $v['m'][] = ['k' => $k, 'baslik' => $m['baslik'], 'adimlar' => $a]; }
        } else {
            if (isset($e['havuz'])) $v['havuz'] = $e['havuz'];
            if (isset($e['kutular'])) $v['kutular'] = $e['kutular'];
            foreach ($e['m'] as $i => $m) {
                $k = $ei . '.' . $i;
                $cevap[$k] = ['c' => $e['tur'] === 'dy' ? (bool)$m['d'] : ($e['tur'] === 'kutu' ? (int)$m['k'] : (string)$m['c']), 'a' => $m['a'] ?? ''];
                $v['m'][] = ['k' => $k, 't' => $m['t']];
            }
        }
        $etk[] = $v;
    }
    return [['ad' => $s['ad'], 'ikon' => $s['ikon'] ?? '', 'etkinlikler' => $etk], $cevap];
}
// tek cevabın denetimi; etkinlik.js denetle() ile aynı kural. Sıralamada c = {i, t}: i. sıradaki adım t mi
function etkinlik_denetle(array $kayit, $c) {
    if (is_array($kayit['c'])) {
        $i = is_array($c) && isset($c['i']) && is_int($c['i']) ? $c['i'] : -1;
        $d = $i >= 0 && isset($kayit['c'][$i]) && ($c['t'] ?? null) === $kayit['c'][$i];
        return $d ? ['dogru' => true, 'son' => $i === count($kayit['c']) - 1] : ['dogru' => false, 'cevap' => $kayit['c'][$i] ?? null];
    }
    $d = $kayit['c'] === $c;
    return $d ? ['dogru' => true] : ['dogru' => false, 'cevap' => $kayit['c'], 'aciklama' => $kayit['a'] ?? ''];
}
function etkinlik_yildizlari($oid) {
    $y = json_oku(etkinlik_yanit_yolu($oid), []);
    if (!is_array($y)) return [];
    $E = etkinlik_hepsi(); $l = [];
    foreach ($y as $anahtar => $r) {
        if (empty($r['y']) || !tarih_mi($r['y'])) continue;
        [$eid, $sid] = explode(':', (string)$anahtar) + ['', ''];
        $e = $E[$eid] ?? null; $s = $e ? etkinlik_istasyon($e, $sid) : null;      // içerik kaldırılsa da kazanılan yıldız kalır
        $l[] = ['k' => 'etkinlik:' . $anahtar, 'y' => 1, 'ad' => 'Etkinlik istasyonunu tamamladın' . ($s ? ': ' . $s['ad'] : ''), 't' => $r['y'],
                'ref' => $e ? $e['ders'] . ' · ' . $e['unite'] : 'Etkinlikler'];
    }
    return $l;
}

// ---- havuz testleri (kullanıcı kararı 2026-12-06) ----
// Öğrenci kartları: olağan kart yalnız kazanım soruları; bağlam temelli ve Altın Sorular (5-8. sınıf) dersin LGS Seviyesi kartında toplanır.
// Sorular havuz dosyasında kalır (cevap anahtarı "<havuz>:<no>" ve öğretmen onayı değişmez); gruplama yalnız gösterimdedir.
// Her konu sabit testlere bölünür: olağan 10'ar soru, LGS Seviyesi en az 6 soru.
// Günde en çok 150 soru (2026-12-14; önce 100); başlanan test yarıda kesilmez, bittikten sonra "yarın gel" denir.
const HAVUZ_GUN_SINIR = 150;
// Paragraf (kullanıcı kararı 2026-12-07): 5-8. sınıfta ayrı ders kartı. Paragraf havuzu (<sınıf>-paragraf-1) ile Türkçe havuzlarındaki
// paragraf konuları (LGS Seviyesi havuzundakiler dahil) burada toplanır; taşıma yalnız gösterimdedir, cevap anahtarı ve onay değişmez.
// Paragraf kartında bağlam / Altın Sorular kendi testlerinde kalır, LGS kartına gitmez.
const PARAGRAF_KONULARI = ['Paragrafta Anlam', 'Paragrafta Derin Anlam'];
function havuz_kart_dersi($h, $s, $sinif) {
    return $sinif >= 5 && ($h['ders'] === 'Paragraf' || ($h['ders'] === 'Türkçe' && in_array($s['konu'], PARAGRAF_KONULARI, true))) ? 'Paragraf' : $h['ders'];
}
function havuz_kartlari($sinif) {
    $k = [];
    foreach (havuz_idleri() as $hid) {
        [$h, $sl] = havuz_onayli($hid);
        if (!$h || (int)$h['sinif'] !== (int)$sinif || !$sl) continue;
        // Proje ve Bursluluk (2026-12-20): her proje havuzu kendi kartı; olağan kartlarla birleşmez, ayrı sekmede gösterilir
        if (($h['seviye'] ?? '') === 'proje') {
            $c = ['id' => $hid, 'ad' => $h['ad'], 'ders' => $h['ders'], 'seviye' => 'proje', 'konular' => [], '_nor' => [$hid, $h['ad']], '_k' => []];
            foreach ($sl as $no => $s) $c['_k'][$s['konu']][] = ['h' => $hid, 'd' => $h['ders'], 'no' => (string)$no, 's' => $s, 'l' => 0];
            $k[$hid . '|proje'] = $c;
            continue;
        }
        $lgs = ($h['seviye'] ?? '') === 'lgs';
        foreach ($sl as $no => $s) {
            $dr = havuz_kart_dersi($h, $s, (int)$sinif); $par = $dr === 'Paragraf';
            $kl = !$par && ($lgs || ($sinif >= 5 && $s['tur'] === 'baglam'));
            $a = $dr . '|' . ($kl ? 'lgs' : '');
            if (!isset($k[$a])) $k[$a] = ['id' => '', 'ad' => '', 'ders' => $dr, 'seviye' => $kl ? 'lgs' : '', 'konular' => [], '_k' => []];
            // kart kimliği: LGS kartında LGS havuzunun id'si, yoksa olağan havuz id'si + "-lgs"; Paragraf kartı her zaman <sınıf>-paragraf-1
            if ($par) $k[$a]['_nor'] = [(int)$sinif . '-paragraf-1', (int)$sinif . '. sınıf Paragraf'];
            elseif ($lgs) { $k[$a]['_lgs'] = [$hid, $h['ad']]; } elseif (!isset($k[$a]['_nor'])) $k[$a]['_nor'] = [$hid, $h['ad']];
            // sıra: LGS kartında LGS havuzu önce; Paragraf kartında Türkçe olağan, Paragraf havuzu, en son Türkçe LGS havuzu (zor olanlar sonda)
            $l = $par ? ($h['ders'] === 'Paragraf' ? 1 : ($lgs ? 2 : 0)) : ($lgs ? 0 : 1);
            $k[$a]['_k'][$s['konu']][] = ['h' => $hid, 'd' => $h['ders'], 'no' => (string)$no, 's' => $s, 'l' => $l];
        }
    }
    foreach ($k as &$c) {
        if (isset($c['_lgs'])) [$c['id'], $c['ad']] = $c['_lgs'];
        elseif ($c['seviye'] !== 'proje') { $c['id'] = $c['_nor'][0] . ($c['seviye'] ? '-lgs' : ''); $c['ad'] = $c['_nor'][1] . ($c['seviye'] ? ' · LGS Seviyesi' : ''); }
        unset($c['_lgs'], $c['_nor']);
        foreach ($c['_k'] as $ad => $l) {
            usort($l, function ($a, $b) { return $a['l'] - $b['l']; });   // 'l' sırası yukarıda (usort kararlı)
            $c['konular'][] = ['ad' => $ad, 'refs' => $l];
        }
        unset($c['_k']);
    }
    unset($c);
    return array_values($k);
}
// n soruyu testlere böler: 10'arlık, artan sorular son testlere birer eklenir (31 → 10+10+11, 22 → 11+11); bir test en çok 11 soru.
// Artan bu sınıra sığmazsa eşit bölünür (13 → 7+6, 24 → 8+8+8): tek tük soruluk son test olmaz. Kullanıcı kararı 2026-12-25.
function havuz_parca($n) {
    if ($n <= 0) return [];
    $t = max(1, intdiv($n, 10)); $ek = $n - 10 * $t;
    if ($ek > $t) { $t = (int)ceil($n / 10); $ek = $n % $t; $b = intdiv($n, $t); return array_merge(array_fill(0, $ek, $b + 1), array_fill(0, $t - $ek, $b)); }
    if ($ek < 0) return [$n];
    return array_merge(array_fill(0, $t - $ek, 10), array_fill(0, $ek, 11));
}
function havuz_testleri(array $refs, $lgs) {
    $l = []; $i = 0;
    $n = count($refs);
    // MEB örnek soru havuzları (id "-meb" ile biter): testler 10'ar soru, artan sorular son testlere eklenir (en çok 12; 53 → 10+10+10+11+12, 54 → 10+10+11+11+12),
    // cılız son test olmaz. Artan 12'lik sınıra sığmazsa eşit bölünür (29 → 10+10+9). Kullanıcı kararı 2026-12-15.
    if ($n && preg_match('/-meb$/', (string)($refs[0]['h'] ?? ''))) {
        $t = max(1, intdiv($n, 10)); $ek = $n - 10 * $t;
        // artan: önce son test 12'ye, sonra öncekiler sondan başlayarak 1'er (54 → 10+10+11+11+12; kullanıcı seçimi 2026-12-15)
        if ($ek <= 2 * $t) { $p = array_fill(0, $t, 10); $e = min(2, $ek); $p[$t - 1] += $e; $ek -= $e;
            while ($ek > 0) for ($k = $t - 2; $k >= 0 && $ek > 0; $k--) if ($p[$k] < 12) { $p[$k]++; $ek--; } }
        else { $t = (int)ceil($n / 10); $p = []; for ($k = 0; $k < $t; $k++) $p[] = intdiv($n, $t) + ($k < $n % $t ? 1 : 0); }
    }
    else $p = havuz_parca($n);
    foreach ($p as $b) { $l[] = array_slice($refs, $i, $b); $i += $b; }
    return $l;
}
// düzeltmede gösterilecek ipucu: soruda yazılı ipucu (yöntemi anlatır, cevabı söylemez); yazılmamışsa kazanıma dayalı yol gösterme.
// Çözümün ilk cümlesi kullanılmaz: denemede çoğu zaman cevabı açık ettiği görüldü (2026-12-06).
function havuz_ipucu(array $s) {
    if (trim((string)($s['ipucu'] ?? '')) !== '') return (string)$s['ipucu'];
    $kz = trim(preg_replace('/^[^·]*·\s*/u', '', (string)($s['kazanim'] ?? '')));
    $gor = isset($s['gorsel']) || isset($s['grafik']) || isset($s['resim']);
    $bas = $kz !== '' ? 'Bu soru şunu ölçüyor: ' . rtrim($kz, '.') . '. ' : '';
    if (trim((string)($s['metin'] ?? '')) !== '' || $gor)
        return $bas . ($gor ? 'Görseldeki bilgileri tek tek oku; ' : 'Metne dön; ') . 'soru kökünün tam olarak ne istediğinin altını çiz. Sonra her şıkkı verilenlerle karşılaştır: seçtiğin şıkta verilenlerle çelişen ya da metinde dayanağı olmayan bir parça var mı?';
    return $bas . 'Bu konudaki kuralı ya da tanımı hatırla, soru kökündeki anahtar kelimelere (değildir, en çok, kesinlikle gibi) dikkat et ve seçtiğin şıkkın neden olamayacağını düşün.';
}
function havuz_gun_yolu($oid) { return odev_klasor() . '/havuz-gun/' . $oid . '.json'; }
function havuz_gun($oid) {
    $g = json_oku(havuz_gun_yolu($oid), []);
    $n = is_array($g) && ($g['t'] ?? '') === date('Y-m-d') ? (int)($g['n'] ?? 0) : 0;
    return ['n' => $n, 'sinir' => HAVUZ_GUN_SINIR, 'doldu' => $n >= HAVUZ_GUN_SINIR];
}

// ödev haftası: son günün bulunduğu Pazartesi–Pazar
function pazartesi($t) { $z = strtotime(substr((string)$t, 0, 10) . ' 12:00'); return date('Y-m-d', strtotime('-' . ((int)date('N', $z) - 1) . ' days', $z)); }
function hafta_yaz($pzt) {
    $AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
    $a = strtotime($pzt . ' 12:00'); $b = strtotime('+6 days', $a);
    return date('j', $a) . (date('n', $a) === date('n', $b) ? '' : ' ' . $AY[date('n', $a) - 1]) . ' – ' . date('j', $b) . ' ' . $AY[date('n', $b) - 1];
}
// Tam hafta: biten bir ödev haftasındaki bütün testler ve kitap ödevleri tam yapıldıysa +2.
// $durumlar: [pazartesi => [1 yapıldı | 0 yapılmadı | null sonuç bekleniyor, ...]] (derse gelinmeyen kitap ödevi hiç eklenmez)
function yildiz_hafta(array $durumlar, $bugun) {
    $l = [];
    foreach ($durumlar as $h => $d) {
        $pazar = date('Y-m-d', strtotime($h . ' +6 days'));
        if (!$d || $pazar >= $bugun || in_array(0, $d, true) || in_array(null, $d, true)) continue;
        $l[] = ['k' => 'hafta:' . $h, 'y' => 2, 'ad' => 'Tam hafta: bütün ödevler yapıldı', 't' => $pazar, 'ref' => hafta_yaz($h) . ' ödev haftası'];
    }
    return $l;
}

// Öğrencinin bütün yıldız kalemleri. Öğrenci ekranı (odev-api liste) ve yönetimin yıldız listesi (ogretmen-api yildiz_liste)
// AYNI hesabı kullanır; toplam = kalemlerin y toplamı, seviye ona göre (yildiz.js SEVIYE).
// Kurallar: kitap/online ödev o öğrencinin olmalı (sorumlu), haftalık program kişiye özel programla değiştirilebilir, derse gelinmeyen kitap ödevi tam haftayı bozmaz.
// $onb: çok öğrenci hesaplanırken kitap/program kontrol dosyaları bir kez okunsun diye paylaşılan önbellek.
function ogrenci_yildizlari($oid, $grup, array $odevler, array &$onb = []) {
    $k = odev_klasor(); $bugun = date('Y-m-d');
    $oku = function ($yol) use (&$onb) { if (!array_key_exists($yol, $onb)) $onb[$yol] = json_oku($yol, []); return $onb[$yol]; };
    $yildiz = []; $haftaDurum = []; $program = [];
    foreach ($odevler as $id => $o) {
        $id = (string)$id;
        if (!preg_match('/^[a-z0-9-]{4,40}$/', $id) || !acildi_mi($o)) continue;
        $tur = $o['tur'] ?? '';
        if ($tur === 'kitap') {
            $kontrol = $oku($k . '/kitap/' . $id . '.json');
            $durum = is_array($kontrol) ? ($kontrol[$oid] ?? null) : null;
            if ($durum === null && !sorumlu($o, $oid, $grup, ($o['kontrol'] ?? '') < $bugun)) continue;
            $yildiz = array_merge($yildiz, yildiz_kitap($id, $o['kontrol'] ?? '', $o['kitap'] ?? '', $durum));
            if ($durum !== 'gelmedi' && tarih_mi($o['kontrol'] ?? '')) $haftaDurum[pazartesi($o['kontrol'])][] = $durum === null ? null : ($durum === 'yapti' ? 1 : 0);
        } elseif ($tur === 'online') {
            $y = json_oku(yanit_yolu($id, $oid), []);
            if (!is_array($y)) $y = [];
            if (empty($y['gonderildi']) && !sorumlu($o, $oid, $grup, bitti_mi($o))) continue;
            $bitis = $o['bitis'] ?? '';
            if (!empty($y['gonderildi'])) {
                // eski kayıtta düzeltme hatası sayısı yoksa test bir kez okunur
                $tst = !isset($y['duzHata']) && (int)($y['duzeltilen'] ?? 0) > 0 ? json_oku($k . '/test/' . $id . '.json', null) : null;
                $yildiz = array_merge($yildiz, yildiz_test($id, $bitis, $o['baslik'] ?? '', $y, $tst));
            }
            if (preg_match('/^\d{4}-\d{2}-\d{2}/', $bitis)) $haftaDurum[pazartesi($bitis)][] = !empty($y['gonderildi']) ? 1 : (bitti_mi($o) ? 0 : null);
        } elseif ($tur === 'program') {
            $sonuc = $oku($k . '/program/' . $id . '.json');
            $s = is_array($sonuc) ? ($sonuc[$oid] ?? null) : null;
            if ($s === null && !program_sahibi($o, $oid, $grup)) continue;
            $program[] = ['id' => $id, 'hafta' => $o['hafta'] ?? '', 'baslik' => $o['baslik'] ?? '', 'bireysel' => !empty($o['bireysel']), 'sonuc' => $s];
        }
    }
    // aynı haftada kişiye özel program varsa grup programının yerine geçer (kontrol yüzdesi grup listesinden gelmiş olabilir)
    $ozel = [];
    foreach ($program as $i => $x) if ($x['bireysel']) $ozel[$x['hafta']] = $i;
    foreach ($program as $i => $x) {
        if ($x['bireysel'] || !isset($ozel[$x['hafta']])) continue;
        if ($program[$ozel[$x['hafta']]]['sonuc'] === null) $program[$ozel[$x['hafta']]]['sonuc'] = $x['sonuc'];
        unset($program[$i]);
    }
    usort($program, function ($a, $b) { return strcmp($b['hafta'] . $b['id'], $a['hafta'] . $a['id']); });
    foreach ($program as $x) $yildiz = array_merge($yildiz, yildiz_program($x['id'], $x['hafta'], $x['baslik'], $x['sonuc']));
    $hy = json_oku(havuz_yanit_yolu($oid), []);
    $yildiz = array_merge($yildiz, havuz_yildizlari(is_array($hy) ? $hy : []));
    $yildiz = array_merge($yildiz, yarisma_yildizlari($oid));       // canlı yarışma (_yarisma.php)
    $yildiz = array_merge($yildiz, etkinlik_yildizlari($oid));      // Etkinlikler sekmesi
    $yildiz = array_merge($yildiz, yazili_yildizlari($oid));        // Yazılıya Hazırlanıyorum
    return array_merge($yildiz, yildiz_hafta($haftaDurum, $bugun));
}

// ---- çalışma programı hesabı (program kontrolü) ----
// Öğrencinin havuzda cevapladığı sorular: gün + ders + konu olarak (eski kayıtta ders/konu yoksa havuzdan okunur)
function havuz_calismasi(array $hy, $bas) {
    static $hvBilgi = [];
    $hk = [];
    foreach ($hy as $a => $r) {
        $t = substr((string)($r['z'] ?? ''), 0, 10);
        if ($t < $bas) continue;
        [$hid, $no] = array_pad(explode(':', (string)$a, 2), 2, '');
        if (!isset($r['dr'])) {
            if (!isset($hvBilgi[$hid])) { $hh = json_oku(odev_klasor() . '/havuz/' . $hid . '.json', null); $m = []; if (is_array($hh)) foreach ($hh['konular'] ?? [] as $kn) foreach ($kn['sorular'] as $s) $m[$s['no']] = $kn['ad']; $hvBilgi[$hid] = ['ders' => $hh['ders'] ?? '', 'konu' => $m]; }
            $r['dr'] = $hvBilgi[$hid]['ders']; $r['kn'] = $hvBilgi[$hid]['konu'][$no] ?? '';
        }
        $kk = $t . '|' . $r['dr'] . '|' . ($r['kn'] ?? '');
        $hk[$kk] = ($hk[$kk] ?? 0) + havuz_puan($r);       // Altın Soru programdan da 2 soru düşer (kullanıcı kararı, 2026-12-14)
    }
    $l = [];
    foreach ($hk as $kk => $n) { [$t, $dr, $kn] = explode('|', $kk, 3); $l[] = ['t' => $t, 'ders' => $dr, 'konu' => $kn, 'n' => $n, 'kaynak' => 'havuz']; }
    return $l;
}
// Sunucuda mbstring yok: Türkçe küçültme elle
function tr_kucuk($s) {
    return strtolower(strtr((string)$s, ['İ' => 'i', 'I' => 'ı', 'Ç' => 'ç', 'Ğ' => 'ğ', 'Ö' => 'ö', 'Ş' => 'ş', 'Ü' => 'ü', "i\u{307}" => 'i']));
}
// odev.js dersKok / paragrafMi ile AYNI kural; biri değişirse diğeri de değişmeli
function program_ders_kok($d) {
    $d = tr_kucuk($d);
    if (preg_match('/ink[ıi]lap|atatürk|^t\.?\s?c\b/u', $d)) return 'sosyal';      // 8. sınıfın sosyal dersi İnkılap'tır; programda hangi adla yazılırsa yazılsın aynı satırdan düşer (2026-12-14)
    if (strpos($d, 'matematik') !== false) return 'matematik';
    foreach (['paragraf', 'türkçe', 'fen', 'sosyal', 'ingilizce', 'din'] as $x) if (strpos($d, $x) === 0) return $x;
    return '';
}
// 8. sınıfta Sosyal Bilgiler dersi yoktur: programda öyle yazılmış satır ve yazılılar İnkılap olarak gösterilir / kaydedilir
function program_inkilap(array $gunler) {
    $cev = function ($d) { return is_string($d) && strpos(tr_kucuk($d), 'sosyal') === 0 ? 'T.C. İnkılap Tarihi' : $d; };
    foreach ($gunler as &$v) {
        if (!is_array($v)) continue;
        foreach ($v['isler'] ?? [] as $i => $x) $v['isler'][$i]['ders'] = $cev($x['ders'] ?? '');
        foreach (['yazili', 'yarin'] as $a) if (isset($v[$a])) $v[$a] = array_map($cev, $v[$a]);
    }
    unset($v);
    return $gunler;
}
function paragraf_mi($d, $k) { return (bool)preg_match('/paragraf|okuduğunu anlama|okuma/u', tr_kucuk($d . ' ' . $k)); }

// Çözülen soruları program günlerinin satırlarına yerleştirir; odev.js dusumTum() ile AYNI kural (öğrencinin gördüğü "kaldı" sayıları).
// $programlar: [{hafta, gunler}] yeniden eskiye sıralı (aynı gün iki programdaysa ilki geçerli); $calisma: odev-api liste'deki biçim.
// Dönen: [gün => ['h' => hafta, 'sat' => [['ad','kok','hedef','test','havuz','kitap'], …]]]
function program_dusum(array $programlar, array $calisma, $bugun) {
    $G = []; $hafta = [];
    foreach ($programlar as $p) foreach ($p['gunler'] as $t => $v) {
        if (isset($G[$t])) continue;
        $sat = [];
        foreach ($v['isler'] ?? [] as $x) if ((int)($x['soru'] ?? 0) > 0) $sat[] = ['ad' => $x['ders'], 'kok' => program_ders_kok($x['ders']), 'hedef' => (int)$x['soru'], 'test' => 0, 'havuz' => 0, 'kitap' => 0];
        $G[$t] = ['h' => $p['hafta'], 'sat' => $sat];
    }
    foreach ($programlar as $p) {
        $l = array_map('strval', array_keys($p['gunler'])); sort($l);
        foreach ($l as $t) if (!isset($hafta[$t])) $hafta[$t] = $l;
    }
    $koy = function ($t, $c, $n) use (&$G) {                     // t gününde c'nin derslerine en çok n soru; yerleşeni döndürür
        $kal = $n;
        foreach (array_filter([paragraf_mi($c['ders'], $c['konu']) ? 'paragraf' : '', program_ders_kok($c['ders'])], 'strlen') as $kok) {
            foreach ($G[$t]['sat'] as &$s) {
                if ($s['kok'] !== $kok) continue;
                $al = min($s['hedef'] - $s['test'] - $s['havuz'] - $s['kitap'], $kal);
                if ($al > 0) { $s[$c['kaynak']] += $al; $kal -= $al; }
            }
            unset($s);
            if ($kal <= 0) break;
        }
        return $n - $kal;
    };
    $kalan = [];
    foreach ($calisma as $c) if ($c['kaynak'] !== 'kitap' && isset($G[$c['t']])) $kalan[] = [$c, $c['n'] - $koy($c['t'], $c, $c['n'])];
    foreach ($kalan as [$c, $kal]) {
        $l = $hafta[$c['t']] ?? [];
        $once = array_reverse(array_filter($l, function ($t) use ($c) { return $t < $c['t']; }));
        $sonra = array_filter($l, function ($t) use ($c) { return $t > $c['t']; });
        foreach (array_merge($once, $sonra) as $t) { if ($kal <= 0) break; $kal -= $koy($t, $c, $kal); }
    }
    $tum = array_map('strval', array_keys($G)); sort($tum);
    foreach ($calisma as $c) {
        if ($c['kaynak'] !== 'kitap') continue;
        $gunler = array_values(array_filter($tum, function ($t) use ($c, $bugun) { return $t >= $c['bas'] && $t < $c['bit'] && $t <= $bugun; }));
        if (!$gunler) $gunler = array_values(array_filter($tum, function ($t) use ($c, $bugun) { return $t >= $c['bas'] && $t <= $c['bit'] && $t <= $bugun; }));
        $kal = $c['n'];
        foreach ($gunler as $j => $t) if ($kal > 0) $kal -= $koy($t, $c, (int)ceil($kal / (count($gunler) - $j)));
        foreach ($gunler as $t) if ($kal > 0) $kal -= $koy($t, $c, $kal);
    }
    return $G;
}

// Öğrencinin $hafta'da başlayan programının durumu; programı yoksa null.
//   id: geçerli program (kişiye özel olan grup programının yerine geçer) · idler: o haftanın bütün programları · d: kayıtlı sonuç
//   on: yalnız online test + havuz yüzdesi (TABAN: sonuç bunun altına inemez) · oto: kontrol edilmiş kitap ödevleri de (tahmini) eklenince
// $onb: çok öğrenci hesaplanırken ortak dosyalar bir kez okunsun.
function program_durumu($oid, $grup, $hafta, array $odevler, array &$onb) {
    $k = odev_klasor(); $bugun = date('Y-m-d');
    $oku = function ($yol) use (&$onb) { if (!array_key_exists($yol, $onb)) $onb[$yol] = json_oku($yol, []); return is_array($onb[$yol]) ? $onb[$yol] : []; };
    $pl = []; $haftaninki = [];
    foreach ($odevler as $id => $o) {
        $id = (string)$id;
        if (($o['tur'] ?? '') !== 'program' || ($o['verildi'] ?? '') > $bugun) continue;
        $d = $oku($k . '/program/' . $id . '.json')[$oid] ?? null;
        if ($d === null && !program_sahibi($o, $oid, $grup)) continue;
        $pl[] = ['id' => $id, 'hafta' => $o['hafta'] ?? '', 'bireysel' => !empty($o['bireysel']), 'baslik' => $o['baslik'] ?? '', 'd' => $d];
        if (($o['hafta'] ?? '') === $hafta) $haftaninki[] = $id;
    }
    if (!$haftaninki) return null;
    $ozel = [];
    foreach ($pl as $i => $x) if ($x['bireysel']) $ozel[$x['hafta']] = $i;
    foreach ($pl as $i => $x) {
        if ($x['bireysel'] || !isset($ozel[$x['hafta']])) continue;
        if ($pl[$ozel[$x['hafta']]]['d'] === null) $pl[$ozel[$x['hafta']]]['d'] = $x['d'];
        unset($pl[$i]);
    }
    usort($pl, function ($a, $b) { return strcmp($b['hafta'] . $b['id'], $a['hafta'] . $a['id']); });
    $bu = null;
    $sekiz = grup_sinifi($grup) === 8;
    foreach ($pl as &$p) { $p['gunler'] = $oku($k . '/programgun/' . $p['id'] . '.json'); if ($sekiz) $p['gunler'] = program_inkilap($p['gunler']); if (!$bu && $p['hafta'] === $hafta) $bu = $p; }
    unset($p);
    // Önceki 3 hafta da okunur: iki haftaya yayılan kitap ödevinin payı önceki haftanın doluluğuna bağlı
    $alt = date('Y-m-d', strtotime($hafta . ' -21 days')); $son = hafta_sonu($hafta);
    $calisma = []; $kitap = [];
    foreach ($odevler as $id => $o) {
        $tur = $o['tur'] ?? '';
        if ($tur === 'kitap') {
            $d = $oku($k . '/kitap/' . $id . '.json')[$oid] ?? null;
            if (($d !== 'yapti' && $d !== 'yarim') || !tarih_mi($o['verildi'] ?? '')) continue;
            $n = kitap_soru_tahmini(($o['bolum'] ?? '') . ' ' . ($o['not'] ?? ''));
            $kitap[] = ['kaynak' => 'kitap', 'bas' => $o['verildi'], 'bit' => $o['kontrol'] ?? '', 'ders' => $o['ders'] ?? '', 'konu' => ($o['bolum'] ?? '') . ' ' . ($o['kitap'] ?? ''), 'n' => $d === 'yarim' ? (int)ceil($n / 2) : $n];
        } elseif ($tur === 'online') {
            if (($o['verildi'] ?? '') > $son || substr((string)($o['bitis'] ?? ''), 0, 10) < $alt) continue;
            $y = json_oku(yanit_yolu($id, $oid), []);
            if (empty($y['gonderildi'])) continue;
            $n = (int)($y['dogru'] ?? 0) + (int)($y['yarim'] ?? 0) + (int)($y['yanlis'] ?? 0) + (int)($y['bekliyor'] ?? 0);
            if ($n) $calisma[] = ['t' => substr($y['gonderildi'], 0, 10), 'ders' => $o['ders'] ?? '', 'konu' => $o['baslik'] ?? '', 'n' => $n, 'kaynak' => 'test'];
        }
    }
    $hy = json_oku(havuz_yanit_yolu($oid), []);
    $calisma = array_merge($calisma, havuz_calismasi(is_array($hy) ? $hy : [], $alt), $kitap);
    $top = ['hedef' => 0, 'test' => 0, 'havuz' => 0, 'kitap' => 0]; $ders = [];
    foreach (program_dusum($pl, $calisma, $bugun) as $g) {
        if ($g['h'] !== $hafta) continue;
        foreach ($g['sat'] as $s) {
            foreach ($top as $a => $_) $top[$a] += $s[$a];
            $v = $ders[$s['ad']] ?? ['ad' => $s['ad'], 'hedef' => 0, 'online' => 0, 'kitap' => 0];
            $v['hedef'] += $s['hedef']; $v['online'] += $s['test'] + $s['havuz']; $v['kitap'] += $s['kitap'];
            $ders[$s['ad']] = $v;
        }
    }
    $yz = function ($n) use ($top) { return $top['hedef'] ? (int)floor($n * 100 / $top['hedef']) : 0; };
    return ['id' => $bu['id'], 'idler' => $haftaninki, 'bireysel' => $bu['bireysel'], 'baslik' => $bu['baslik'], 'd' => $bu['d']] + $top
         + ['on' => $yz($top['test'] + $top['havuz']), 'oto' => $yz($top['test'] + $top['havuz'] + $top['kitap']), 'dersler' => array_values($ders)];
}

// Kontrol izi: program-iz/<program>.json [{z, kim, oid, d, on, oto}] ; öğrencinin son satırı, kontrol anındaki portal yüzdesini tutar.
function program_iz_son($id, $oid, array &$onb) {
    $yol = odev_klasor() . '/program-iz/' . $id . '.json';
    if (!array_key_exists($yol, $onb)) $onb[$yol] = json_oku($yol, []);
    $s = null;
    foreach (is_array($onb[$yol]) ? $onb[$yol] : [] as $x) if (($x['oid'] ?? '') === $oid) $s = $x;
    return $s;
}
function program_iz_yaz($id, array $satirlar) {
    $yol = odev_klasor() . '/program-iz/' . $id . '.json';
    $l = json_oku($yol, []);
    return json_yaz($yol, array_slice(array_merge(is_array($l) ? $l : [], $satirlar), -600));
}
// Kontrolden SONRA işaretlenen kitap ödevi / çözülen soru varsa önerilen yeni yüzde (yoksa null). Kendiliğinden uygulanmaz.
// Öğretmen o kitabı kontrolde zaten saymış olabilir; bunu yalnız o bilir: uyarıda "yap" ya da "kalsın"ı seçer, seçince uyarı kapanır.
function program_oneri($d, $iz, $on, $oto) {
    if (!is_int($d) || !$iz || !isset($iz['oto'])) return null;
    $y = min(100, max($d, $on, $d + $oto - (int)$iz['oto']));
    return $y > $d ? $y : null;
}
