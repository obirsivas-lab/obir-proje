<?php
// Kurum tarafı: portal-araclari/odev.py buradan ödev gönderir, kontrol sonucu işler, yedek çeker.
// Her istek, yalnızca kurum bilgisayarında ve sunucuda (obir-odev/anahtar.txt) duran gizli anahtarla imzalıdır.
// Anahtar hiçbir zaman ağdan geçmez; eski istek yeniden gönderilemez (zaman + tek kullanımlık sayı).
require __DIR__ . '/_personel-ortak.php';
require_once __DIR__ . '/_yarisma.php';
require_once __DIR__ . '/_finans-ortak.php';

function ret($kod = 403) { usleep(300000); cevap(['ok' => false, 'mesaj' => 'Yetkisiz istek.'], $kod); }
function hatali($m, $kod = 400) { cevap(['ok' => false, 'mesaj' => $m], $kod); }

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') hatali('Geçersiz istek.', 405);
$k = odev_klasor();
$anahtar = is_file($k . '/anahtar.txt') ? trim((string)file_get_contents($k . '/anahtar.txt')) : '';
if (!preg_match('/^[a-f0-9]{64}$/', $anahtar)) cevap(['ok' => false, 'kurulum' => true, 'mesaj' => 'Kurulum tamamlanmamış.'], 503);

$zaman = (string)($_SERVER['HTTP_X_OBIR_ZAMAN'] ?? '');
$tek   = (string)($_SERVER['HTTP_X_OBIR_TEK'] ?? '');
$imza  = (string)($_SERVER['HTTP_X_OBIR_IMZA'] ?? '');
if (!preg_match('/^\d{10}$/', $zaman) || !preg_match('/^[a-f0-9]{32}$/', $tek) || !preg_match('/^[a-f0-9]{64}$/', $imza)) ret();
if (abs(time() - (int)$zaman) > 300) ret();
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 4 * 1024 * 1024) ret(413);
$govde = (string)file_get_contents('php://input');
if (!hash_equals(hash_hmac('sha256', $zaman . '|' . $tek . '|' . hash('sha256', $govde), hex2bin($anahtar)), $imza)) ret();

$kilit = kilitle();
if (!$kilit) hatali('Klasöre yazılamıyor (obir-odev).', 500);

// tek kullanımlık sayı
$tekler = json_oku($k . '/tekler.json', []);
if (!is_array($tekler)) $tekler = [];
$tekler = array_filter($tekler, function ($z) { return (int)$z > time() - 900; });
if (isset($tekler[$tek])) ret();
$tekler[$tek] = time();
if (!json_yaz($k . '/tekler.json', $tekler)) hatali('Klasöre yazılamıyor (obir-odev).', 500);

$g = json_decode($govde, true);
if (!is_array($g)) hatali('Geçersiz veri.');
$depo = json_oku($k . '/odevler.json', ['odevler' => []]);
if (!is_array($depo) || !is_array($depo['odevler'] ?? null)) hatali('odevler.json okunamıyor; hiçbir şey değiştirilmedi.', 500);

function kimlik($g) {
    $id = (string)($g['id'] ?? '');
    if (!preg_match('/^[a-z0-9-]{4,40}$/', $id)) hatali('Geçersiz ödev kimliği.');
    return $id;
}
function yazi($v, $n) {                    // tek satır
    if (!is_string($v)) return '';
    $v = trim(preg_replace('/[\x00-\x1F]+/', ' ', $v));
    return preg_match('/^.{0,' . $n . '}/us', $v, $m) ? $m[0] : '';
}
function metin($v, $n) {                   // satır sonları korunur
    if (!is_string($v)) return '';
    $v = trim(preg_replace('/[\x00-\x09\x0B-\x1F]+/', ' ', $v));
    return preg_match('/^.{0,' . $n . '}/us', $v, $m) ? $m[0] : '';
}

switch ($g['islem'] ?? '') {
    case 'durum':
        $p = portal_verisi();
        $oidli = 0; $gruplar = [];
        foreach (is_array($p) ? ($p['ogrenciler'] ?? []) : [] as $o) {
            if (!empty($o['oid'])) $oidli++;
            if (!empty($o['grup'])) $gruplar[$o['grup']] = ($gruplar[$o['grup']] ?? 0) + 1;
        }
        cevap(['ok' => true, 'php' => PHP_VERSION, 'saat' => date('Y-m-d H:i:s'), 'portalSurum' => $p['surum'] ?? null,
               'numaraliOgrenci' => $oidli, 'gruplar' => (object)$gruplar, 'odev' => count($depo['odevler'])]);

    case 'test_gorsel':                    // {id, n, veri: base64 JPEG} ; soru soru kesilmiş test. Görseller bekleme alanına yazılır, odev_yaz ile birlikte yerine geçer
        $id = kimlik($g); $n = $g['n'] ?? 0;
        $ham = base64_decode((string)($g['veri'] ?? ''), true);
        $b = $ham === false ? false : @getimagesizefromstring($ham);
        if (!is_int($n) || $n < 1 || $n > 60 || !$b || $b[2] !== IMAGETYPE_JPEG || strlen($ham) > 1500000 || $b[0] < 120 || $b[1] < 20 || $b[0] > 5000 || $b[1] > 8000) hatali('Soru görseli geçersiz: ' . yazi((string)(is_int($n) ? $n : ''), 4));
        if (!is_dir($k . '/testsayfa') && !@mkdir($k . '/testsayfa', 0700, true)) hatali('Yazılamadı.', 500);
        $yol = $k . '/testsayfa/' . $id . '-' . $n . '.bekleyen';
        if (@file_put_contents($yol, $ham) !== strlen($ham)) hatali('Yazılamadı.', 500);
        @chmod($yol, 0600);
        cevap(['ok' => true]);

    case 'odev_yaz':
        $id = kimlik($g); $o = $g['odev'] ?? null;
        if (!is_array($o) || !tarih_mi($o['verildi'] ?? null) || !is_array($o['grup'] ?? null) || !$o['grup']) hatali('Ödev bilgisi eksik ya da hatalı.');
        $temiz = ['tur' => $o['tur'] ?? '', 'grup' => array_values(array_map(function ($x) { return yazi($x, 60); }, $o['grup'])),
                  'ders' => yazi($o['ders'] ?? '', 60), 'not' => yazi($o['not'] ?? '', 400), 'verildi' => $o['verildi']];
        if (isset($depo['odevler'][$id]) && $depo['odevler'][$id]['tur'] !== $temiz['tur']) hatali('Bu kimlikte başka türde bir ödev var.');
        $temizSoru = [];
        if ($temiz['tur'] === 'kitap') {
            if (!tarih_mi($o['kontrol'] ?? null) || $o['kontrol'] < $o['verildi']) hatali('Kontrol tarihi hatalı.');
            $temiz += ['kitap' => yazi($o['kitap'] ?? '', 120), 'bolum' => yazi($o['bolum'] ?? '', 200), 'kontrol' => $o['kontrol']];
            if ($temiz['kitap'] === '' || $temiz['bolum'] === '') hatali('Kitap ve bölüm boş olamaz.');
        } elseif ($temiz['tur'] === 'online') {
            $bitis = (string)($o['bitis'] ?? '');
            if (!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/', $bitis) || !tarih_mi(substr($bitis, 0, 10)) || strtotime($bitis) === false
                || substr($bitis, 0, 10) < $o['verildi']) hatali('Bitiş zamanı hatalı.');
            $sorular = $o['sorular'] ?? null;
            if (!is_array($sorular) || count($sorular) < 1 || count($sorular) > 60) hatali('Soru sayısı hatalı.');
            foreach (array_values($sorular) as $i => $s) {
                $sec = is_array($s['sec'] ?? null) ? array_values($s['sec']) : [];
                $d = (string)($s['dogru'] ?? '');
                $kok = metin($s['kok'] ?? '', 2000);
                $tp = tip($s);
                $kabul = is_array($s['kabul'] ?? null) ? array_values(array_filter(array_map(function ($x) { return yazi($x, 100); }, $s['kabul']), 'strlen')) : [];
                $olasi = is_array($s['olasi'] ?? null) ? array_values(array_filter(array_map(function ($x) { return metin($x, 500); }, $s['olasi']), 'strlen')) : [];
                $olcut = [];
                foreach (is_array($s['olcut'] ?? null) ? $s['olcut'] : [] as $grupO) {
                    $grupO = is_array($grupO) ? array_values(array_filter(array_map(function ($x) { return yazi($x, 100); }, $grupO), function ($x) { return trim(metin_duz($x)) !== ''; })) : [];
                    if (!$grupO) hatali('Boş ölçüt: ' . ($i + 1) . '. soru');
                    $olcut[] = $grupO;
                }
                if ($kok === '' || yazi($s['kazanim'] ?? '', 200) === '' || !in_array($tp, ['sec', 'kisa', 'acik'], true)
                    || ($tp === 'sec' && (count($sec) < 3 || count($sec) > 5 || strlen($d) !== 1 || strpos(substr('ABCDE', 0, count($sec)), $d) === false))
                    || ($tp === 'kisa' && !$kabul)) hatali('Hatalı soru: ' . ($i + 1));
                $temizSoru[] = ['tip' => $tp, 'metin' => metin($s['metin'] ?? '', 6000), 'kok' => $kok,
                                'sec' => $tp === 'sec' ? array_map(function ($x) { return metin($x, 1000); }, $sec) : [],
                                'dogru' => $tp === 'sec' ? $d : '', 'kabul' => $tp === 'kisa' ? $kabul : [], 'tam' => $tp === 'kisa' && !empty($s['tam']),
                                'olasi' => $tp === 'acik' ? $olasi : [], 'olcut' => $tp === 'acik' ? $olcut : [], 'kazanim' => yazi($s['kazanim'], 200), 'hatirlatma' => metin($s['hatirlatma'] ?? '', 800), 'cozum' => metin($s['cozum'] ?? '', 1500)];
            }
            // yanıt gelmiş testte soru sayısı değişemez: kayıtlı yanıtların anlamı bozulur
            $eskiTest = json_oku($k . '/test/' . $id . '.json', ['sorular' => []]);
            if (!is_array($eskiTest)) hatali('Önceki test okunamıyor; değiştirilmedi.', 500);
            if (glob($k . '/yanit/' . $id . '/*.json') && array_map('tip', $eskiTest['sorular']) !== array_map('tip', $temizSoru)) hatali('Yanıt gelmiş testin soru sayısı ve türleri değiştirilemez.');
            $temiz += ['baslik' => yazi($o['baslik'] ?? '', 120), 'bitis' => $bitis, 'soru' => count($temizSoru)];
            if ($temiz['baslik'] === '') hatali('Başlık boş olamaz.');
            $testEk = [];
            if (($o['bicim'] ?? '') === 'soru') {   // her sorunun görseli var
                $ss = count($temizSoru);
                $gyol = function ($i, $u) use ($k, $id) { return $k . '/testsayfa/' . $id . '-' . $i . $u; };
                for ($i = 1; $i <= $ss; $i++) if (!is_file($gyol($i, '.bekleyen'))) hatali($i . '. sorunun görseli yüklenmemiş.');
                $testEk = ['bicim' => 'soru', 'sayfa' => $ss];
                $temiz['sayfa'] = $ss;
            }
            $kim = (string)($o['kim'] ?? '');
            if ($kim !== '') { if (!isset(kadro()[$kim])) hatali('Kadroda böyle bir öğretmen yok.'); $temiz['kim'] = $kim; }
            $testVeri = ['kaynak' => yazi($o['kaynak'] ?? '', 200)] + $testEk + ['sorular' => $temizSoru];   // onaya gidiyorsa test/ klasörüne yazılmaz
        } else hatali('Bilinmeyen ödev türü.');
        // ödevden sorumlu öğrenciler: süre bitene kadar güncel grup listesi, bittikten sonra sabit
        $eskiO = $depo['odevler'][$id] ?? null;
        $eskiSon = $eskiO ? ($eskiO['tur'] === 'kitap' ? strtotime($eskiO['kontrol'] . ' 23:59') : strtotime($eskiO['bitis'])) : 0;
        if ($eskiO && $eskiSon < time()) $temiz['uyeler'] = $eskiO['uyeler'] ?? [];
        else {
            $p = portal_verisi();
            if (!is_array($p)) hatali('portal.json okunamıyor; ödev kaydedilmedi.', 500);
            $temiz['uyeler'] = [];
            foreach ($p['ogrenciler'] as $og) if (!empty($og['oid']) && in_array($og['grup'] ?? '', $temiz['grup'], true)) $temiz['uyeler'][] = $og['oid'];
            if (!$temiz['uyeler']) hatali('Sunucuda bu gruplarda öğrenci yok; ödev kaydedilmedi.');
        }
        if (isset($eskiO['kim'])) $temiz['kim'] = $eskiO['kim'];
        // Öğretmen onayına giden test (2026-12-06): odevler.json ve test/ klasörüne girmez; öğrenci, eksik ve yıldız hesapları görmez.
        // Öğretmen portalında onaylanınca (ogretmen-api onay_karar) yayına alınır.
        if (($g['onaya'] ?? false) === true) {
            if ($temiz['tur'] !== 'online') hatali('Onaya yalnız online test gönderilir.');
            if ($eskiO) hatali('Bu test zaten yayında; onaya gönderilemez.');
            if (empty($temiz['kim'])) hatali('Onaya gönderilen testte öğretmen (kim) yazılı olmalı.');
            if (!is_dir($k . '/onay') && !@mkdir($k . '/onay', 0700, true)) hatali('Yazılamadı.', 500);
            if (!empty($temiz['sayfa'])) {
                for ($i = 1; $i <= $temiz['sayfa']; $i++) if (!@rename($gyol($i, '.bekleyen'), $gyol($i, '.onay'))) hatali('Görseller yerine konamadı; tekrar gönderin.', 500);
                for ($i = $temiz['sayfa'] + 1; $i <= 60; $i++) @unlink($gyol($i, '.onay'));
            }
            $eskiOnay = json_oku($k . '/onay/' . $id . '.json', []);
            $gecmis = is_array($eskiOnay['gecmis'] ?? null) ? $eskiOnay['gecmis'] : [];
            if (!empty($eskiOnay['durum'])) $gecmis[] = ['durum' => $eskiOnay['durum'], 'not' => $eskiOnay['not'] ?? '', 'kim' => $eskiOnay['kararVeren'] ?? '', 'z' => $eskiOnay['kararZ'] ?? ($eskiOnay['z'] ?? '')];
            if (!json_yaz($k . '/onay/' . $id . '.json', ['odev' => $temiz, 'test' => $testVeri, 'durum' => 'bekliyor', 'not' => '', 'z' => date('c'), 'gecmis' => $gecmis])) hatali('Yazılamadı.', 500);
            cevap(['ok' => true, 'id' => $id, 'onay' => 'bekliyor', 'ogrenci' => count($temiz['uyeler'])]);
        }
        if ($temiz['tur'] === 'online' && !json_yaz($k . '/test/' . $id . '.json', $testVeri)) hatali('Yazılamadı.', 500);
        if (is_file($k . '/onay/' . $id . '.json')) { @unlink($k . '/onay/' . $id . '.json'); foreach (glob($k . '/testsayfa/' . $id . '-*.onay') ?: [] as $x) @unlink($x); }   // kurum doğrudan yayınladı
        if (!empty($temiz['sayfa'])) {
            for ($i = 1; $i <= $temiz['sayfa']; $i++) if (!@rename($gyol($i, '.bekleyen'), $gyol($i, '.jpg'))) hatali('Görseller yerine konamadı; tekrar gönderin.', 500);
            for ($i = $temiz['sayfa'] + 1; $i <= 60; $i++) { @unlink($gyol($i, '.jpg')); @unlink($gyol($i, '.bekleyen')); }
        }
        $depo['odevler'][$id] = $temiz;
        if (!json_yaz($k . '/odevler.json', $depo)) hatali('Yazılamadı.', 500);
        // cevap anahtarı düzeltildiyse gönderilmiş yanıtlar yeni anahtarla yeniden puanlanır
        $yenilenen = 0;
        if ($temizSoru) foreach (glob($k . '/yanit/' . $id . '/*.json') ?: [] as $yol) {
            $y = json_oku($yol, null);
            if (!is_array($y) || empty($y['gonderildi'])) continue;
            $yy = degerlendir(['sorular' => $temizSoru], $y);
            if ($yy == $y) continue;
            if (!json_yaz($yol, $yy)) hatali('Yanıtlar yeniden puanlanamadı; tekrar gönderin.', 500);
            $yenilenen++;
        }
        cevap(['ok' => true, 'id' => $id, 'toplam' => count($depo['odevler']), 'yenidenPuanlanan' => $yenilenen]);

    case 'program_dosya':                  // {id, n, veri: base64} ; program_yaz'dan ÖNCE gönderilir
        $id = kimlik($g); $n = (int)($g['n'] ?? 0);
        $ham = base64_decode((string)($g['veri'] ?? ''), true);
        if ($n < 1 || $n > 20 || $ham === false || strlen($ham) < 100) hatali('Dosya okunamadı.');
        $tp = strncmp($ham, "\xFF\xD8\xFF", 3) === 0 ? 'jpg' : (strncmp($ham, "\x89PNG\r\n\x1A\n", 8) === 0 ? 'png' : (strncmp($ham, '%PDF-', 5) === 0 ? 'pdf' : ''));
        if ($tp === '') hatali('Yalnız JPG, PNG ya da PDF yüklenebilir.');
        if (!is_dir($k . '/program') && !@mkdir($k . '/program', 0700, true)) hatali('Yazılamadı.', 500);
        $yol = $k . '/program/' . $id . '-' . $n . '.' . $tp;
        if (@file_put_contents($yol . '.yeni', $ham) !== strlen($ham) || !@rename($yol . '.yeni', $yol)) hatali('Yazılamadı.', 500);
        @chmod($yol, 0600);
        foreach (['jpg', 'png', 'pdf'] as $x) if ($x !== $tp) @unlink($k . '/program/' . $id . '-' . $n . '.' . $x);
        cevap(['ok' => true, 'tip' => $tp]);

    case 'program_yaz':                    // {id, program: {baslik, hafta (ilk gün; 7 gün sürer), verildi, grup[] | oidler[], sayfa: [tip], not}}
        $id = kimlik($g); $o = $g['program'] ?? null;
        if (!is_array($o) || !tarih_mi($o['hafta'] ?? null) || !tarih_mi($o['verildi'] ?? null)) hatali('Program bilgisi eksik ya da hatalı.');
        if (isset($depo['odevler'][$id]) && $depo['odevler'][$id]['tur'] !== 'program') hatali('Bu kimlikte başka türde bir ödev var.');
        $grupl = array_values(array_filter(array_map(function ($x) { return yazi($x, 60); }, is_array($o['grup'] ?? null) ? $o['grup'] : []), 'strlen'));
        $kisiler = is_array($o['oidler'] ?? null) ? array_values($o['oidler']) : [];
        if ((bool)$grupl === (bool)$kisiler) hatali('Program ya gruba ya da kişiye verilmeli.');
        $sayfa = is_array($o['sayfa'] ?? null) ? array_values($o['sayfa']) : [];
        if (!$sayfa || count($sayfa) > 20) hatali('Program dosyası yok.');
        foreach ($sayfa as $i => $tp) if (!in_array($tp, ['jpg', 'png', 'pdf'], true) || !is_file($k . '/program/' . $id . '-' . ($i + 1) . '.' . $tp)) hatali('Program dosyası eksik: ' . ($i + 1));
        $gunler = [];                      // isteğe bağlı gün gün iş listesi: {"2026-12-05": {isler: [{ders, konu, soru, ek}], yazili: [], yarin: [], kitap, cumle}}
        foreach (is_array($o['gunler'] ?? null) ? $o['gunler'] : [] as $gunT => $gn) {
            if (!tarih_mi((string)$gunT) || $gunT < $o['hafta'] || $gunT > hafta_sonu($o['hafta']) || !is_array($gn)) hatali('Gün program haftasının dışında: ' . yazi((string)$gunT, 12));
            $is = [];
            foreach (array_slice(is_array($gn['isler'] ?? null) ? array_values($gn['isler']) : [], 0, 20) as $x) {
                if (!is_array($x) || yazi($x['ders'] ?? '', 40) === '') hatali('Dersi olmayan satır: ' . $gunT);
                $soruS = $x['soru'] ?? 0;
                if (!is_int($soruS) || $soruS < 0 || $soruS > 500) hatali('Soru sayısı hatalı: ' . $gunT);
                $is[] = ['ders' => yazi($x['ders'], 40), 'konu' => yazi($x['konu'] ?? '', 120), 'soru' => $soruS, 'ek' => yazi($x['ek'] ?? '', 80)];
            }
            $adlar = function ($l) { return array_slice(array_values(array_filter(array_map(function ($x) { return yazi($x, 60); }, is_array($l) ? $l : []), 'strlen')), 0, 5); };
            $gunler[$gunT] = ['isler' => $is, 'yazili' => $adlar($gn['yazili'] ?? null), 'yarin' => $adlar($gn['yarin'] ?? null),
                              'kitap' => yazi($gn['kitap'] ?? '', 60), 'cumle' => yazi($gn['cumle'] ?? '', 200)];
        }
        $p = portal_verisi();
        if (!is_array($p)) hatali('portal.json okunamıyor; program kaydedilmedi.', 500);
        $eskiO = $depo['odevler'][$id] ?? null;
        $uyeler = [];
        if ($eskiO && hafta_sonu($eskiO['hafta']) < date('Y-m-d')) $uyeler = $eskiO['uyeler'] ?? [];
        else foreach ($p['ogrenciler'] as $og) if (!empty($og['oid']) && ($kisiler ? in_array($og['oid'], $kisiler, true) : in_array($og['grup'] ?? '', $grupl, true))) $uyeler[] = $og['oid'];
        if (!$uyeler || ($kisiler && !$eskiO && count($uyeler) !== count($kisiler))) hatali('Sunucuda bu öğrenci(ler) bulunamadı; program kaydedilmedi.');
        $depo['odevler'][$id] = ['tur' => 'program', 'grup' => $grupl, 'bireysel' => (bool)$kisiler, 'ders' => 'Rehberlik', 'baslik' => yazi($o['baslik'] ?? '', 120) ?: 'Haftalık çalışma programı',
                                 'not' => yazi($o['not'] ?? '', 400), 'verildi' => $o['verildi'], 'hafta' => $o['hafta'], 'sayfa' => $sayfa, 'uyeler' => $uyeler];
        if ($gunler ? !json_yaz($k . '/programgun/' . $id . '.json', $gunler) : (is_file($k . '/programgun/' . $id . '.json') && !@unlink($k . '/programgun/' . $id . '.json'))) hatali('Yazılamadı.', 500);
        if (!json_yaz($k . '/odevler.json', $depo)) hatali('Yazılamadı.', 500);
        for ($i = count($sayfa) + 1; $i <= 20; $i++) foreach (['jpg', 'png', 'pdf'] as $x) @unlink($k . '/program/' . $id . '-' . $i . '.' . $x);
        cevap(['ok' => true, 'ogrenci' => count($uyeler)]);

    case 'program_sonuc':                  // {id, sonuc: {oid: 0..100 | "gelmedi"}} ; öncekilerle birleşir
        $id = kimlik($g); $s = $g['sonuc'] ?? null;
        $o = $depo['odevler'][$id] ?? null;
        if (($o['tur'] ?? '') !== 'program') hatali('Böyle bir program yok.', 404);
        if (!is_array($s) || !$s) hatali('Sonuç boş.');
        foreach ($s as $oid => $d) {
            if (!in_array((string)$oid, $o['uyeler'], true) || !($d === 'gelmedi' || (is_int($d) && $d >= 0 && $d <= 100))) hatali('Sonuçlarda geçersiz satır var; hiçbiri işlenmedi.');
        }
        $yol = $k . '/program/' . $id . '.json';
        $eski = json_oku($yol, []);
        if (!is_array($eski)) hatali('Önceki sonuç okunamıyor; değiştirilmedi.', 500);
        // online test + soru havuzu yüzdesi tabandır: daha düşük girilen sonuç tabana yükseltilir (öğretmen portalındaki kuralla aynı)
        $pv = portal_verisi();
        if (!is_array($pv) || !is_array($pv['ogrenciler'] ?? null)) hatali('portal.json okunamıyor; sonuç işlenmedi.', 500);
        $gr = []; foreach ($pv['ogrenciler'] as $x) if (!empty($x['oid'])) $gr[$x['oid']] = $x['grup'] ?? '';
        $onb = []; $iz = []; $yuk = [];
        foreach ($s as $oid => $d) {
            $pd = program_durumu((string)$oid, $gr[$oid] ?? '', $o['hafta'] ?? '', $depo['odevler'], $onb);
            if ($pd && is_int($d) && $d < $pd['on']) { $yuk[$oid] = [$d, $pd['on']]; $s[$oid] = $d = $pd['on']; }
            $iz[] = ['z' => date('c'), 'kim' => '', 'oid' => (string)$oid, 'd' => $d, 'on' => $pd['on'] ?? 0, 'oto' => $pd['oto'] ?? 0];
        }
        $yeni = array_merge($eski, $s);
        if (!json_yaz($yol, $yeni)) hatali('Yazılamadı.', 500);
        program_iz_yaz($id, $iz);
        cevap(['ok' => true, 'islenen' => count($s), 'toplam' => count($yeni), 'yukseltilen' => (object)$yuk]);

    case 'odev_grup':                      // {id, ekle: [grup]} ; süresi dolmamış ödeve sınıf ekler, başka hiçbir şeye dokunmaz
        $id = kimlik($g);
        $o = $depo['odevler'][$id] ?? null;
        if (!$o || !in_array($o['tur'], ['online', 'kitap'], true)) hatali('Böyle bir ödev yok.', 404);
        if (strtotime($o['tur'] === 'kitap' ? $o['kontrol'] . ' 23:59' : $o['bitis']) < time()) hatali('Süresi dolan ödeve sınıf eklenemez.');
        $p = portal_verisi();
        if (!is_array($p)) hatali('portal.json okunamıyor; değiştirilmedi.', 500);
        $uye = $o['uyeler'] ?? []; $once = count($uye);
        foreach (is_array($g['ekle'] ?? null) ? $g['ekle'] : [] as $gr) {
            $yeni = [];
            foreach ($p['ogrenciler'] as $og) if (!empty($og['oid']) && ($og['grup'] ?? '') === $gr) $yeni[] = $og['oid'];
            if (!$yeni) hatali('Sunucuda bu grupta öğrenci yok: ' . yazi($gr, 60));
            $uye = array_merge($uye, $yeni);
            if (!in_array($gr, $o['grup'], true)) $o['grup'][] = $gr;
        }
        $o['uyeler'] = array_values(array_unique($uye));
        $depo['odevler'][$id] = $o;
        if (!json_yaz($k . '/odevler.json', $depo)) hatali('Yazılamadı.', 500);
        cevap(['ok' => true, 'grup' => $o['grup'], 'once' => $once, 'ogrenci' => count($o['uyeler'])]);

    case 'odev_sil':                       // sonucu / yanıtı olan ödev silinmez
        $id = kimlik($g);
        if (!isset($depo['odevler'][$id])) hatali('Böyle bir ödev yok.', 404);
        if (is_file($k . '/kitap/' . $id . '.json') || is_file($k . '/program/' . $id . '.json')) hatali('Bu ödevin kayıtlı sonucu var; silinmedi.', 409);
        $yn = glob($k . '/yanit/' . $id . '/*.json') ?: [];
        foreach ($yn as $y) { $v = json_oku($y, null); if (!is_array($v) || !empty($v['gonderildi'])) hatali('Bitirilmiş test silinmez.', 409); }
        if ($yn) {                         // yalnız yarım cevaplar: arşive taşınır
            if (!is_dir($k . '/silinen') && !@mkdir($k . '/silinen', 0700)) hatali('Silinemedi.', 500);
            if (!@rename($k . '/yanit/' . $id, $k . '/silinen/' . $id . '-' . date('YmdHis'))) hatali('Silinemedi.', 500);
        }
        unset($depo['odevler'][$id]);
        if (!json_yaz($k . '/odevler.json', $depo)) hatali('Yazılamadı.', 500);
        @unlink($k . '/test/' . $id . '.json');
        @unlink($k . '/programgun/' . $id . '.json');
        for ($i = 1; $i <= 60; $i++) foreach (['.jpg', '.bekleyen'] as $x) @unlink($k . '/testsayfa/' . $id . '-' . $i . $x);
        for ($i = 1; $i <= 20; $i++) foreach (['jpg', 'png', 'pdf'] as $x) @unlink($k . '/program/' . $id . '-' . $i . '.' . $x);
        cevap(['ok' => true, 'toplam' => count($depo['odevler'])]);

    case 'kontrol_yaz':                    // {id, sonuc: {oid: yapti|yarim|yapmadi|gelmedi}} ; öncekilerle birleşir
        $id = kimlik($g); $s = $g['sonuc'] ?? null;
        if (($depo['odevler'][$id]['tur'] ?? '') !== 'kitap') hatali('Böyle bir kitap ödevi yok.', 404);
        if (!is_array($s) || !$s) hatali('Sonuç boş.');
        foreach ($s as $oid => $d) {
            if (!preg_match('/^[a-f0-9]{24}$/', (string)$oid) || !in_array($d, ['yapti', 'yarim', 'yapmadi', 'gelmedi'], true)) {
                hatali('Sonuçlarda geçersiz satır var; hiçbiri işlenmedi.');
            }
        }
        $yol = $k . '/kitap/' . $id . '.json';
        $eski = json_oku($yol, []);
        if (!is_array($eski)) hatali('Önceki sonuç okunamıyor; değiştirilmedi.', 500);
        $yeni = array_merge($eski, $s);
        if (!json_yaz($yol, $yeni)) hatali('Yazılamadı.', 500);
        cevap(['ok' => true, 'islenen' => count($s), 'toplam' => count($yeni)]);

    case 'puan_yaz':                       // açık uçlu değerlendirme puanları: {id, puan: {oid: {soruNo: {p: 0|50|100, not}}}}
        $id = kimlik($g); $pu = $g['puan'] ?? null;
        $test = json_oku($k . '/test/' . $id . '.json', null);
        if (($depo['odevler'][$id]['tur'] ?? '') !== 'online' || !is_array($test)) hatali('Böyle bir test yok.', 404);
        if (!is_array($pu) || !$pu) hatali('Puan boş.');
        $yazilacak = []; $adet = 0;
        foreach ($pu as $oid => $l) {       // önce hepsini denetle, sonra yaz
            $yol = $k . '/yanit/' . $id . '/' . $oid . '.json';
            $y = preg_match('/^[a-f0-9]{24}$/', (string)$oid) ? json_oku($yol, null) : null;
            if (!is_array($y) || empty($y['gonderildi']) || !is_array($l)) hatali('Yanıtı olmayan öğrenci var; hiçbiri işlenmedi.');
            foreach ($l as $n => $x) {
                $s = $test['sorular'][(int)$n - 1] ?? null;
                if (!$s || tip($s) === 'sec' || !isset($y['cevap'][(string)$n]) || !in_array($x['p'] ?? null, [0, 50, 100], true)) hatali('Geçersiz puan satırı var; hiçbiri işlenmedi.');
                $y['puan'][(string)$n] = ['p' => $x['p'], 'not' => yazi($x['not'] ?? '', 300)];
                $adet++;
            }
            $yazilacak[$yol] = degerlendir($test, $y);
        }
        foreach ($yazilacak as $yol => $y) if (!json_yaz($yol, $y)) hatali('Yazılamadı; tekrar gönderin.', 500);
        cevap(['ok' => true, 'islenen' => $adet]);

    case 'finans_yaz':                     // {yil: "2026-2027", veri: {...}} ; portal-araclari/finans_yukle.py. T.C./adres gelmez. Önceki dosya -onceki olarak saklanır (2026-12-22)
        $yil = (string)($g['yil'] ?? '');
        $v = $g['veri'] ?? null;
        if (!preg_match('/^(\d{4})-(\d{4})$/', $yil, $ym) || (int)$ym[2] !== (int)$ym[1] + 1) hatali('Geçersiz eğitim yılı.');
        if (!is_array($v) || ($v['yil'] ?? '') !== $yil || !is_array($v['sozlesmeler'] ?? null) || !is_array($v['ogrenciler'] ?? null) || !is_array($v['tahsilatlar'] ?? null)) hatali('Finans verisi eksik.');
        if (preg_match('/(?<![0-9a-f])[1-9]\d{10}(?![0-9a-f])/', json_encode($v))) hatali('Veride T.C. kimlik numarası var; yazılmadı.');
        $hedef = finans_klasor() . '/' . $yil . '.json';
        if (is_file($hedef)) @copy($hedef, finans_klasor() . '/' . $yil . '-onceki.json');
        $v['yuklenme'] = date('c');
        if (!json_yaz($hedef, $v)) hatali('Yazılamadı (obir-finans).', 500);
        fin_aktif_yaz($yil);                           // portal kayıt şartı önbelleği (_portal-kayit.php)
        cevap(['ok' => true, 'sozlesme' => count($v['sozlesmeler']), 'tahsilat' => count($v['tahsilatlar']), 'zaman' => $v['yuklenme']]);

    case 'oid_anahtar_yaz':                // {anahtar: 64 hex} — portal-veri/kalici-anahtar.txt; yeni kayıtta öğrenci numarası (oid) sunucuda aynı üretilsin (kullanıcı onayı 2026-12-22)
        $an = (string)($g['anahtar'] ?? '');
        if (!preg_match('/^[a-f0-9]{64}$/', $an)) hatali('Geçersiz anahtar.');
        $y = finans_klasor() . '/oid-anahtar.txt';
        $eski = trim((string)@file_get_contents($y));
        if ($eski !== '' && $eski !== $an) hatali('Sunucudaki anahtar farklı; değiştirilmedi.', 409);
        if (!is_dir(finans_klasor()) && !@mkdir(finans_klasor(), 0700, true)) hatali('Klasör açılamadı.', 500);
        if ($eski === '' && @file_put_contents($y, $an) !== 64) hatali('Yazılamadı.', 500);
        @chmod($y, 0600);
        cevap(['ok' => true, 'yeni' => $eski === '']);

    case 'personel_yaz':                   // öğretmen portalı kadrosu: {kisiler: {pid: {ad, gorev, foto, roller[], aktif}}} ; şifreler ayrı dosyadadır, etkilenmez
        $temizK = [];
        foreach (is_array($g['kisiler'] ?? null) ? $g['kisiler'] : [] as $pid => $x) {
            if (!preg_match('/^[a-z0-9-]{3,40}$/', (string)$pid) || yazi($x['ad'] ?? '', 60) === '') hatali('Kadro satırı hatalı: ' . yazi((string)$pid, 40));
            $temizK[$pid] = ['ad' => yazi($x['ad'], 60), 'gorev' => yazi($x['gorev'] ?? '', 60), 'foto' => preg_match('#^assets/kadro/[a-z0-9-]+\.jpg$#', $x['foto'] ?? '') ? $x['foto'] : '',
                             'roller' => array_values(array_intersect(['ogretmen', 'rehberlik', 'yonetim', 'devamsizlik'], is_array($x['roller'] ?? null) ? $x['roller'] : [])), 'aktif' => !empty($x['aktif'])];
        }
        if (!$temizK) hatali('Kadro boş.');
        if (!json_yaz($k . '/personel.json', ['kisiler' => $temizK])) hatali('Yazılamadı.', 500);
        cevap(['ok' => true, 'kisi' => count($temizK)]);

    case 'davet_yaz':                      // {pid, ozet: sha256(kod)} ; kodun kendisi sunucuya gönderilmez
        $kl = json_oku($k . '/personel.json', ['kisiler' => []]);
        $pid = (string)($g['pid'] ?? '');
        if (!isset($kl['kisiler'][$pid]) || !preg_match('/^[a-f0-9]{64}$/', (string)($g['ozet'] ?? ''))) hatali('Geçersiz davet.');
        $dv = json_oku($k . '/personel-davet.json', []);
        if (!is_array($dv)) hatali('Davet dosyası okunamıyor.', 500);
        $dv[$pid] = ['ozet' => $g['ozet'], 'bitis' => time() + 7 * 86400];
        if (!json_yaz($k . '/personel-davet.json', $dv)) hatali('Yazılamadı.', 500);
        cevap(['ok' => true]);

    case 'ders_yaz':                       // {dersler: [{grup, sinif, g, saat, ders, pid}]}
        $dl = []; $gruplar = [];
        foreach (is_array($g['dersler'] ?? null) ? $g['dersler'] : [] as $x) {
            if (!is_int($x['g'] ?? null) || $x['g'] < 1 || $x['g'] > 7 || !preg_match('/^\d{2}:\d{2}$/', $x['saat'] ?? '') || yazi($x['grup'] ?? '', 60) === '' || yazi($x['ders'] ?? '', 60) === '') hatali('Ders satırı hatalı.');
            $dl[] = ['grup' => yazi($x['grup'], 60), 'g' => $x['g'], 'saat' => $x['saat'], 'ders' => yazi($x['ders'], 60), 'pid' => preg_match('/^[a-z0-9-]{0,40}$/', $x['pid'] ?? '') ? $x['pid'] : ''];
            $gruplar[yazi($x['grup'], 60)] = yazi($x['sinif'] ?? $x['grup'], 60);
        }
        if (!$dl) hatali('Ders programı boş.');
        $oz = [];
        foreach (is_array($g['ozel'] ?? null) ? $g['ozel'] : [] as $x) {
            if (!is_int($x['g'] ?? null) || $x['g'] < 1 || $x['g'] > 7 || !preg_match('/^\d{2}:\d{2}$/', $x['saat'] ?? '') || yazi($x['ad'] ?? '', 60) === '' || !preg_match('/^[a-z0-9-]{3,40}$/', $x['pid'] ?? '')) hatali('Özel ders satırı hatalı.');
            $oz[] = ['g' => $x['g'], 'saat' => $x['saat'], 'ad' => yazi($x['ad'], 60), 'pid' => $x['pid']];
        }
        if (!json_yaz($k . '/ders.json', ['dersler' => $dl, 'ozel' => $oz, 'gruplar' => $gruplar, 'zaman' => date('c')])) hatali('Yazılamadı.', 500);
        cevap(['ok' => true, 'ders' => count($dl), 'sinif' => count($gruplar)]);

    case 'grup_yaz':                       // {oidler: [], grup} ; şube değişikliği: yeni sınıfın süren ödevleri eklenir, eski sınıfın sonuçsuz süren ödevleri kalkar
        $p = portal_verisi(); $yg = yazi($g['grup'] ?? '', 60); $eskiG = []; $var = false;
        if (!is_array($p)) hatali('portal.json okunamıyor; değiştirilmedi.', 500);
        foreach ($p['ogrenciler'] as $og) { if (($og['grup'] ?? '') === $yg && $yg !== '') $var = true; if (!empty($og['oid'])) $eskiG[$og['oid']] = (string)($og['grup'] ?? ''); }
        $ayrildi = $yg === '' && !empty($g['ayrildi']);   // gruptan ayrılan: sınıfsız kalır, yoklama ve ödev listelerinden düşer; sonuçları durur
        if (!$var && !$ayrildi) hatali('Böyle bir sınıf yok.');
        $oidler = array_values(array_unique(array_filter(is_array($g['oidler'] ?? null) ? $g['oidler'] : [], 'is_string')));
        if (!$oidler) hatali('Öğrenci yok.');
        foreach ($oidler as $oid) if (!isset($eskiG[$oid])) hatali('Öğrenci bulunamadı; hiçbiri değiştirilmedi.', 404);
        $gd = json_oku($k . '/grup.json', []);
        if (!is_array($gd)) hatali('grup.json okunamıyor; değiştirilmedi.', 500);
        $ekle = $cikar = $kalan = 0;
        foreach ($oidler as $oid) {
            $gd[$oid] = $yg;
            if ($eskiG[$oid] === $yg) continue;
            foreach ($depo['odevler'] as $id => &$o) {
                if (empty($o['grup']) || !is_array($o['grup'])) continue;
                $acik = $o['tur'] === 'kitap' ? date('Y-m-d') <= ($o['kontrol'] ?? '') : ($o['tur'] === 'program' ? date('Y-m-d') <= hafta_sonu($o['hafta'] ?? '') : time() < (int)strtotime($o['bitis'] ?? '1970-01-01'));
                if (!$acik) continue;
                $icinde = in_array($oid, $o['uyeler'] ?? [], true);
                if (in_array($yg, $o['grup'], true)) { if (!$icinde) { $o['uyeler'][] = $oid; $ekle++; } continue; }
                if (!$icinde || !in_array($eskiG[$oid], $o['grup'], true)) continue;
                $sn = $o['tur'] === 'online' ? is_file($k . '/yanit/' . $id . '/' . $oid . '.json') : isset((json_oku($k . '/' . $o['tur'] . '/' . $id . '.json', []) ?: [])[$oid]);
                if ($sn) { $kalan++; continue; }
                $o['uyeler'] = array_values(array_diff($o['uyeler'], [$oid])); $cikar++;
            }
            unset($o);
        }
        if (!json_yaz($k . '/grup.json', $gd) || !json_yaz($k . '/odevler.json', $depo)) hatali('Yazılamadı.', 500);
        cevap(['ok' => true, 'ogrenci' => count($oidler), 'eklenen' => $ekle, 'cikan' => $cikar, 'kalan' => $kalan]);

    case 'etkinlik_yaz':                   // {id, icerik: {sinif, ders, unite, istasyonlar: [...]}} ; Etkinlikler sekmesi (2026-12-15). Öğretmen onayı yok (kullanıcı kararı)
        $id = (string)($g['id'] ?? '');
        if (!preg_match('/^[a-z0-9-]{3,40}$/', $id)) hatali('Geçersiz etkinlik kimliği.');
        $e = $g['icerik'] ?? null;
        if (!is_array($e) || !in_array((int)($e['sinif'] ?? 0), [3, 4, 5, 6, 7, 8], true) || yazi($e['ders'] ?? '', 60) === '' || yazi($e['unite'] ?? '', 120) === ''
            || !is_array($e['istasyonlar'] ?? null) || !$e['istasyonlar']) hatali('Etkinlik başlığı eksik (sınıf, ders, ünite, istasyonlar).');
        $temiz = ['sinif' => (int)$e['sinif'], 'ders' => yazi($e['ders'], 60), 'unite' => yazi($e['unite'], 120)] + (($e['grup'] ?? '') === 'proje' ? ['grup' => 'proje'] : []) + ['istasyonlar' => []];
        $sidler = [];
        foreach ($e['istasyonlar'] as $si => $st) {
            $sid = (string)($st['id'] ?? '');
            if (!preg_match('/^[a-z0-9-]{1,20}$/', $sid) || isset($sidler[$sid]) || yazi($st['ad'] ?? '', 80) === '' || !is_array($st['etkinlikler'] ?? null) || !$st['etkinlikler'])
                hatali('İstasyon hatalı: ' . ($si + 1));
            $sidler[$sid] = 1;
            $ts = ['id' => $sid, 'ad' => yazi($st['ad'], 80), 'ikon' => yazi($st['ikon'] ?? '', 8), 'etkinlikler' => []];
            if (preg_match('/^20\d\d-\d\d-\d\d$/', (string)($st['islenir'] ?? ''))) $ts['islenir'] = $st['islenir'];     // en geç işlenen konunun haftası (cuma)
            foreach ($st['etkinlikler'] as $ei => $x) {
                $yer = $sid . ' / ' . ($ei + 1) . '. etkinlik';
                $tur = $x['tur'] ?? '';
                if (!in_array($tur, ['dy', 'bosluk', 'kutu', 'eslestir', 'sirala'], true) || !is_array($x['m'] ?? null) || !$x['m'] || count($x['m']) > 40) hatali('Etkinlik hatalı: ' . $yer);
                $te = ['tur' => $tur, 'yonerge' => yazi($x['yonerge'] ?? '', 200), 'm' => []];
                if ($tur === 'bosluk') {
                    $hv = array_values(array_filter(array_map(function ($h) { return yazi($h, 60); }, is_array($x['havuz'] ?? null) ? $x['havuz'] : [])));
                    if (count($hv) < 2 || count($hv) > 12 || count(array_unique($hv)) !== count($hv)) hatali('Kelime havuzu hatalı: ' . $yer);
                    $te['havuz'] = $hv;
                }
                if ($tur === 'kutu') {
                    $ku = array_values(array_filter(array_map(function ($h) { return yazi($h, 40); }, is_array($x['kutular'] ?? null) ? $x['kutular'] : [])));
                    if (count($ku) < 2 || count($ku) > 4) hatali('Kutular hatalı: ' . $yer);
                    $te['kutular'] = $ku;
                }
                foreach ($x['m'] as $mi => $m) {
                    $mn = $yer . ', ' . ($mi + 1) . '. madde';
                    if ($tur === 'dy') {
                        if (yazi($m['t'] ?? '', 400) === '' || !is_bool($m['d'] ?? null)) hatali('Madde hatalı: ' . $mn);
                        $te['m'][] = ['t' => yazi($m['t'], 400), 'd' => $m['d'], 'a' => yazi($m['a'] ?? '', 300)];
                    } elseif ($tur === 'bosluk') {
                        $t = yazi($m['t'] ?? '', 400); $c = yazi($m['c'] ?? '', 60);
                        if (substr_count($t, '___') !== 1 || !in_array($c, $te['havuz'], true)) hatali('Madde hatalı (tek ___ ve havuzdaki cevap): ' . $mn);
                        $te['m'][] = ['t' => $t, 'c' => $c, 'a' => yazi($m['a'] ?? '', 300)];
                    } elseif ($tur === 'kutu') {
                        if (yazi($m['t'] ?? '', 200) === '' || !is_int($m['k'] ?? null) || $m['k'] < 0 || $m['k'] >= count($te['kutular'])) hatali('Madde hatalı: ' . $mn);
                        $te['m'][] = ['t' => yazi($m['t'], 200), 'k' => $m['k'], 'a' => yazi($m['a'] ?? '', 300)];
                    } elseif ($tur === 'eslestir') {
                        if (yazi($m['sol'] ?? '', 120) === '' || yazi($m['sag'] ?? '', 160) === '') hatali('Madde hatalı: ' . $mn);
                        $te['m'][] = ['sol' => yazi($m['sol'], 120), 'sag' => yazi($m['sag'], 160)];
                    } else {
                        $ad = array_values(array_filter(array_map(function ($h) { return yazi($h, 120); }, is_array($m['adimlar'] ?? null) ? $m['adimlar'] : [])));
                        if (count($ad) < 3 || count($ad) > 8 || count(array_unique($ad)) !== count($ad) || yazi($m['baslik'] ?? '', 120) === '') hatali('Madde hatalı: ' . $mn);
                        $te['m'][] = ['baslik' => yazi($m['baslik'], 120), 'adimlar' => $ad];
                    }
                }
                if ($tur === 'eslestir' && (count(array_unique(array_column($te['m'], 'sag'))) !== count($te['m']) || count($te['m']) > 8)) hatali('Eşleştirmede sağ taraf tekrar ediyor ya da 8 çiftten fazla: ' . $yer);
                $ts['etkinlikler'][] = $te;
            }
            $temiz['istasyonlar'][] = $ts;
        }
        if (!json_yaz($k . '/etkinlik/' . $id . '.json', $temiz)) hatali('Yazılamadı.', 500);
        $n = 0; foreach ($temiz['istasyonlar'] as $st) foreach ($st['etkinlikler'] as $x) $n += count($x['m']);
        cevap(['ok' => true, 'id' => $id, 'istasyon' => count($temiz['istasyonlar']), 'madde' => $n]);

    case 'etkinlik_sil':                   // {id} ; öğrencilerin kazandığı yıldızlar silinmez (etkinlik-yanit kalır)
        $id = (string)($g['id'] ?? '');
        if (!preg_match('/^[a-z0-9-]{3,40}$/', $id) || !is_file($k . '/etkinlik/' . $id . '.json')) hatali('Böyle bir etkinlik yok.', 404);
        if (!@unlink($k . '/etkinlik/' . $id . '.json')) hatali('Silinemedi.', 500);
        cevap(['ok' => true]);

    case 'yazili_yaz': case 'yazili_takvim': case 'yazili_durum': yazili_yonetim((string)$g['islem'], $g);      // _yazili.php

    case 'etkinlik_liste':
        $l = [];
        foreach (glob($k . '/etkinlik/*.json') ?: [] as $y) { $e = json_oku($y, null); if (is_array($e)) $l[] = ['id' => basename($y, '.json'), 'sinif' => $e['sinif'] ?? 0, 'ders' => $e['ders'] ?? '', 'unite' => $e['unite'] ?? '', 'istasyon' => count($e['istasyonlar'] ?? [])]; }
        cevap(['ok' => true, 'etkinlikler' => $l]);

    case 'veli_yaz':                       // {veliler: {oid: [{ad, tel: 905XXXXXXXXX}]}}
        $vl = [];
        foreach (is_array($g['veliler'] ?? null) ? $g['veliler'] : [] as $oid => $l) {
            if (!preg_match('/^[a-f0-9]{24}$/', (string)$oid) || !is_array($l)) hatali('Veli satırı hatalı.');
            foreach (array_slice($l, 0, 2) as $x) {
                if (!preg_match('/^905\d{9}$/', $x['tel'] ?? '')) hatali('Telefon hatalı; hiçbiri işlenmedi.');
                $vl[$oid][] = ['ad' => yazi($x['ad'] ?? '', 80), 'tel' => $x['tel']];
            }
        }
        if (!$vl) hatali('Veli listesi boş.');
        if (!json_yaz($k . '/veli.json', $vl)) hatali('Yazılamadı.', 500);
        cevap(['ok' => true, 'ogrenci' => count($vl)]);

    case 'hoca_tel_yaz':                   // {teller: {pid: 905XXXXXXXXX}} ; etütte "Öğretmene haber ver" için. Gönderilmeyen öğretmenin portaldan girilmiş numarası kalır
        $kd = dosya_json('personel.json')['kisiler'] ?? []; $tl = dosya_json('hoca-tel.json'); $n = 0;
        foreach (is_array($g['teller'] ?? null) ? $g['teller'] : [] as $pid => $t) {
            if (!isset($kd[$pid]) || !is_string($t) || !preg_match('/^905\d{9}$/', $t)) hatali('Öğretmen ya da telefon hatalı; hiçbiri işlenmedi.');
            $tl[$pid] = $t; $n++;
        }
        if (!$n) hatali('Telefon listesi boş.');
        if (!json_yaz($k . '/hoca-tel.json', $tl)) hatali('Yazılamadı.', 500);
        cevap(['ok' => true, 'ogretmen' => $n]);

    case 'havuz_resim':                    // {id: havuz, no, veri: base64 JPEG} ; soru resmi (2026-12-15). Özet döner; havuz_yaz'da soruya 'resim' olarak yazılır
        $id = kimlik($g); $no = (string)($g['no'] ?? '');
        $ham = base64_decode((string)($g['veri'] ?? ''), true);
        $b = $ham === false ? false : @getimagesizefromstring($ham);
        if (!preg_match('/^[A-Z]{1,3}\d{1,3}$/', $no) || !$b || $b[2] !== IMAGETYPE_JPEG || strlen($ham) > 400000 || $b[0] < 120 || $b[1] < 20 || $b[0] > 2000 || $b[1] > 3000) hatali('Soru resmi geçersiz: ' . yazi($no, 8));
        $oz = substr(hash('sha256', $ham), 0, 16); $yol = havuz_resim_yolu($id, $no, $oz);
        if (!is_dir(dirname($yol)) && !@mkdir(dirname($yol), 0700, true)) hatali('Yazılamadı.', 500);
        if (!is_file($yol) && @file_put_contents($yol, $ham) !== strlen($ham)) hatali('Yazılamadı.', 500);
        @chmod($yol, 0600);
        cevap(['ok' => true, 'resim' => $oz]);

    case 'havuz_yaz':                      // {id, havuz: {sinif, ders, ad, konular: [{ad, sorular: [...]}]}} ; öğretmen onayına düşer
        $id = kimlik($g); $h = $g['havuz'] ?? null;
        if (!is_array($h) || !is_int($h['sinif'] ?? null) || yazi($h['ders'] ?? '', 60) === '' || yazi($h['ad'] ?? '', 80) === '' || !is_array($h['konular'] ?? null) || !$h['konular']) hatali('Havuz bilgisi eksik.');
        $guvenli = function ($t) {         // yalnız basit biçim etiketleri
            $t = is_string($t) ? trim($t) : '';
            $kalan = preg_replace('~</?(p|b|u|i|ul|ol|li|table|tr|th|td|span|br)( class="(bas|tek|rom)")?>~', '', $t);
            if (strpbrk($kalan, '<>') !== false) hatali('Soruda izin verilmeyen etiket var.');
            return $t;
        };
        $konular = []; $nolar = [];
        foreach ($h['konular'] as $kn) {
            $sl = [];
            foreach (is_array($kn['sorular'] ?? null) ? $kn['sorular'] : [] as $s) {
                $no = (string)($s['no'] ?? ''); $sec = is_array($s['sec'] ?? null) ? array_values($s['sec']) : []; $d = (string)($s['dogru'] ?? '');
                if (!preg_match('/^[A-Z]{1,3}\d{1,3}$/', $no) || isset($nolar[$no])) hatali('Soru numarası hatalı: ' . $no);
                if (!in_array($s['tur'] ?? '', ['kazanim', 'baglam'], true) || count($sec) < 3 || count($sec) > 5 || strlen($d) !== 1 || strpos(substr('ABCDE', 0, count($sec)), $d) === false || trim((string)($s['kok'] ?? '')) === '' || trim((string)($s['cozum'] ?? '')) === '') hatali('Hatalı soru: ' . $no);
                $nolar[$no] = 1;
                $t = ['no' => $no, 'tur' => $s['tur'], 'kazanim' => yazi($s['kazanim'] ?? '', 200), 'metin' => $guvenli($s['metin'] ?? ''), 'kok' => $guvenli($s['kok']), 'sec' => array_map($guvenli, $sec), 'dogru' => $d, 'cozum' => $guvenli($s['cozum'])];
                if ((int)($s['puan'] ?? 1) === 2) $t['puan'] = 2;          // bağlam temelli X soru: ilk denemede doğrusu 2 doğru sayılır (2026-12-04)
                if (preg_match('/^20\d\d-\d\d-\d\d$/', (string)($s['islenir'] ?? ''))) $t['islenir'] = $s['islenir'];   // konunun okulda ilk işlendiği haftanın cuması (yıllık plan); yalnız varsa yazılır, onay özetleri değişmesin (2026-12-21)
                if (trim((string)($s['ipucu'] ?? '')) !== '') $t['ipucu'] = $guvenli($s['ipucu']);   // düzeltmede gösterilir; onay özetine girmez (2026-12-06)
                if (isset($s['gorsel'])) {         // SVG yalnız <img> içinde gösterilir (betik çalışamaz); yine de dış bağlantı / betik kabul edilmez
                    $sv = (string)$s['gorsel'];
                    if (strncmp($sv, '<svg ', 5) !== 0 || strlen($sv) > 40000 || preg_match('/<(script|foreignObject|image|use|style|a)\b|\bon\w+\s*=|href|url\(|<!/i', $sv)) hatali('Görsel kabul edilmedi: ' . $no);
                    $t['gorsel'] = $sv; $t['galt'] = yazi($s['galt'] ?? '', 500);
                }
                if (isset($s['resim'])) {          // önce havuz_resim ile yüklenmiş olmalı
                    $oz = (string)$s['resim'];
                    if (!preg_match('/^[a-f0-9]{16}$/', $oz) || !is_file(havuz_resim_yolu($id, $no, $oz))) hatali('Soru resmi yüklenmemiş: ' . $no);
                    $t['resim'] = $oz; $t['galt'] = yazi($s['galt'] ?? '', 500);
                }
                if (isset($s['grafik'])) {
                    $gr = $s['grafik']; $et = array_map(function ($x) { return yazi($x, 40); }, is_array($gr['etiket'] ?? null) ? $gr['etiket'] : []); $sr = [];
                    foreach (is_array($gr['seri'] ?? null) ? $gr['seri'] : [] as $x) { $vv = array_map('floatval', is_array($x['v'] ?? null) ? $x['v'] : []); if (count($vv) !== count($et)) hatali('Grafik hatalı: ' . $no); $sr[] = ['ad' => yazi($x['ad'] ?? '', 40), 'v' => $vv]; }
                    if (!$et || !$sr || count($sr) > 4) hatali('Grafik hatalı: ' . $no);
                    $t['grafik'] = ['etiket' => $et, 'seri' => $sr];
                }
                $sl[] = $t;
            }
            if (!$sl || yazi($kn['ad'] ?? '', 80) === '') hatali('Konu boş.');
            $konular[] = ['ad' => yazi($kn['ad'], 80), 'sorular' => $sl];
        }
        // seviye 'lgs': ayrı renkte "LGS Seviyesi" havuzu (zor, LGS tarzı sorular); yoksa olağan havuz
        $sev = in_array($h['seviye'] ?? '', ['lgs', 'proje'], true) ? ['seviye' => $h['seviye']] : [];     // 'proje': 4. sınıf "Proje ve Bursluluk" sekmesi (2026-12-20)
        if ((($h['seviye'] ?? '') === 'proje') !== (bool)preg_match('/^\d-proje-/', $id)) hatali('Proje havuzunun kimliği "<sınıf>-proje-" ile başlamalı.');
        if (!json_yaz($k . '/havuz/' . $id . '.json', ['sinif' => $h['sinif'], 'ders' => yazi($h['ders'], 60), 'ad' => yazi($h['ad'], 80)] + $sev + ['konular' => $konular, 'zaman' => date('c')])) hatali('Yazılamadı.', 500);
        // kurum_onay: kurum kararıyla öğretmen onayı beklenmeden öğrenciye açılır (her havuzda); öğretmen sonradan "düzeltilecek" diyebilir
        if (!empty($g['kurum_onay'])) {
            $on = json_oku($k . '/havuz/' . $id . '.onay.json', []); if (!is_array($on)) $on = [];
            foreach ($konular as $kn) foreach ($kn['sorular'] as $s) if (($on[$s['no']]['ozet'] ?? '') !== havuz_ozet($s)) $on[$s['no']] =      // hocanın geçerli onayı ya da düzeltme notu korunur
                 ['d' => 'onay', 'not' => '', 'kim' => 'kurum', 'z' => date('c'), 'ozet' => havuz_ozet($s)];
            if (!json_yaz($k . '/havuz/' . $id . '.onay.json', $on)) hatali('Onay yazılamadı.', 500);
        }
        cevap(['ok' => true, 'soru' => count($nolar)]);

    case 'eslesme_yaz':                    // {eslesme: {"8|Türkçe": {kazanım: konu | null}}} ; deneme analizi için (soru-havuzu/deneme-eslesme.json)
        $e = $g['eslesme'] ?? null;
        if (!is_array($e) || !$e) hatali('Eşleştirme boş.');
        $t = [];
        foreach ($e as $kk => $m) {
            if (!preg_match('/^[3-8]\|.{2,60}$/u', (string)$kk) || !is_array($m)) hatali('Eşleştirme hatalı: ' . yazi((string)$kk, 40));
            foreach ($m as $kz => $konu) $t[(string)$kk][yazi((string)$kz, 400)] = $konu === null ? null : yazi((string)$konu, 120);
        }
        if (!json_yaz($k . '/deneme-eslesme.json', $t)) hatali('Yazılamadı.', 500);
        cevap(['ok' => true, 'kazanim' => array_sum(array_map('count', $t))]);

    case 'havuz_kurum_onay':               // {id | id: "hepsi"} ; sunucudaki havuzu içeriğine dokunmadan öğrenciye açar (kurum kararı, 2026-12-03)
        $hedef = (string)($g['id'] ?? ''); $ids = $hedef === 'hepsi' ? havuz_idleri() : [$hedef];
        if ($hedef !== 'hepsi' && !in_array($hedef, havuz_idleri(), true)) hatali('Böyle bir havuz yok.', 404);
        $say = [];
        foreach ($ids as $id) {
            $h = json_oku($k . '/havuz/' . $id . '.json', []); if (!isset($h['konular'])) continue;
            $on = json_oku($k . '/havuz/' . $id . '.onay.json', []); if (!is_array($on)) $on = [];
            $n = 0;
            foreach ($h['konular'] as $kn) foreach ($kn['sorular'] as $s) if (($on[$s['no']]['ozet'] ?? '') !== havuz_ozet($s)) {     // hocanın geçerli onayı ya da düzeltme notu korunur
                $on[$s['no']] = ['d' => 'onay', 'not' => '', 'kim' => 'kurum', 'z' => date('c'), 'ozet' => havuz_ozet($s)]; $n++;
            }
            if ($n && !json_yaz($k . '/havuz/' . $id . '.onay.json', $on)) hatali('Onay yazılamadı: ' . $id, 500);
            $say[$id] = $n;
        }
        cevap(['ok' => true, 'acilan' => (object)$say]);

    case 'onay_durum':                     // öğretmen onayı bekleyen / düzeltme istenen / onaylanan testler
        $l = [];
        foreach (glob($k . '/onay/*.json') ?: [] as $y) {
            $v = json_oku($y, null); if (!is_array($v)) continue;
            $l[] = ['id' => basename($y, '.json'), 'baslik' => $v['odev']['baslik'] ?? '', 'grup' => $v['odev']['grup'] ?? [], 'kim' => $v['odev']['kim'] ?? '', 'soru' => count($v['test']['sorular'] ?? []),
                    'durum' => $v['durum'] ?? '', 'not' => $v['not'] ?? '', 'z' => $v['z'] ?? '', 'kararVeren' => $v['kararVeren'] ?? '', 'kararZ' => $v['kararZ'] ?? ''];
        }
        cevap(['ok' => true, 'onaylar' => $l]);

    case 'havuz_durum':
        $l = [];
        foreach (havuz_idleri() as $id) {
            $h = json_oku($k . '/havuz/' . $id . '.json', []); $on = json_oku($k . '/havuz/' . $id . '.onay.json', []);
            if (!isset($h['konular'])) continue;
            $l[$id] = ['ad' => $h['ad'], 'sorular' => array_map(function ($s) { return ['no' => $s['no'], 'd' => $s['d'], 'not' => $s['not'], 'kim' => $s['kim'], 'ozet' => $s['ozet']]; }, havuz_sorulari($h, is_array($on) ? $on : []))];
        }
        cevap(['ok' => true, 'havuzlar' => (object)$l]);

    // ---- düzeltme ipuçları: öğretmenin yüklediği testlerde ipucu alanı boş gelir; kurum tarafı soru soru yazar ----
    case 'test_liste':                     // {gun: son kaç günde verilen (varsayılan 14)}
        $sinir = date('Y-m-d', strtotime('-' . max(1, min(120, (int)($g['gun'] ?? 14))) . ' days'));
        $l = [];
        foreach ($depo['odevler'] as $id => $o) {
            if (($o['tur'] ?? '') !== 'online' || ($o['verildi'] ?? '') < $sinir) continue;
            $t = json_oku($k . '/test/' . $id . '.json', null);
            if (!is_array($t) || !is_array($t['sorular'] ?? null)) continue;
            $l[] = ['id' => $id, 'baslik' => $o['baslik'] ?? '', 'ders' => $o['ders'] ?? '', 'grup' => $o['grup'] ?? [], 'verildi' => $o['verildi'], 'bitis' => $o['bitis'] ?? '',
                    'kim' => $o['kim'] ?? '', 'bicim' => $t['bicim'] ?? '', 'sayfa' => (int)($t['sayfa'] ?? 0), 'soru' => count($t['sorular']),
                    'ipucu' => count(array_filter($t['sorular'], function ($s) { return trim((string)($s['hatirlatma'] ?? '')) !== ''; }))];
        }
        usort($l, function ($a, $b) { return strcmp($b['verildi'] . $b['id'], $a['verildi'] . $a['id']); });
        cevap(['ok' => true, 'testler' => $l]);

    case 'test_icerik':                    // {id} ; sorular (kazanım, anahtar, şıklar, ipucu) — görseller test_sayfa ile ayrı alınır
        $id = kimlik($g);
        $t = json_oku($k . '/test/' . $id . '.json', null);
        if (!is_array($t) || !isset($depo['odevler'][$id])) hatali('Böyle bir online test yok.', 404);
        $s = array_map(function ($x, $i) { return ['n' => $i + 1, 'tip' => tip($x), 'kok' => $x['kok'] ?? '', 'metin' => $x['metin'] ?? '', 'sec' => $x['sec'] ?? [], 'dogru' => $x['dogru'] ?? '',
                                                    'kazanim' => $x['kazanim'] ?? '', 'hatirlatma' => $x['hatirlatma'] ?? '', 'gorsel' => !empty($x['gorsel'])]; }, $t['sorular'], array_keys($t['sorular']));
        cevap(['ok' => true, 'id' => $id, 'odev' => $depo['odevler'][$id], 'bicim' => $t['bicim'] ?? '', 'sayfa' => (int)($t['sayfa'] ?? 0), 'kaynak' => $t['kaynak'] ?? '', 'sorular' => $s]);

    case 'test_sayfa':                     // {id, n} ; öğretmenin yüklediği sayfa / soru görseli (base64 JPEG)
        $id = kimlik($g); $n = (int)($g['n'] ?? 0);
        $y = $k . '/testsayfa/' . $id . '-' . $n . '.jpg';
        if ($n < 1 || $n > 60 || !is_file($y)) hatali('Görsel yok.', 404);
        cevap(['ok' => true, 'veri' => base64_encode((string)file_get_contents($y))]);

    case 'ipucu_yaz':                      // {id, ipucu: {"soruNo": "metin" | ""}} ; yalnız hatirlatma alanı değişir, öğrenciye hemen görünür
        $id = kimlik($g); $ip = $g['ipucu'] ?? null;
        $yol = $k . '/test/' . $id . '.json';
        $t = json_oku($yol, null);
        if (!is_array($t) || !is_array($t['sorular'] ?? null) || !isset($depo['odevler'][$id])) hatali('Böyle bir online test yok.', 404);
        if (!is_array($ip) || !$ip) hatali('İpucu yok.');
        $say = 0;
        foreach ($ip as $n => $m) {
            $i = (int)$n - 1;
            if ((string)(int)$n !== (string)$n || !isset($t['sorular'][$i])) hatali($n . '. soru yok.');
            $t['sorular'][$i]['hatirlatma'] = metin($m, 500); $say++;
        }
        if (!json_yaz($yol, $t)) hatali('Yazılamadı.', 500);
        cevap(['ok' => true, 'yazilan' => $say]);

    case 'anahtar_yaz':                    // {id, anahtar: {"soruNo": "A".."E"}} ; çoktan seçmeli anahtarı düzeltir, gönderilmiş yanıtlar yeniden puanlanır
        $id = kimlik($g); $an = $g['anahtar'] ?? null;
        $yol = $k . '/test/' . $id . '.json';
        $t = json_oku($yol, null);
        if (!is_array($t) || !is_array($t['sorular'] ?? null) || !isset($depo['odevler'][$id])) hatali('Böyle bir online test yok.', 404);
        if (!is_array($an) || !$an) hatali('Anahtar yok.');
        $deg = 0;
        foreach ($an as $n => $d) {
            $i = (int)$n - 1; $d = (string)$d; $s = $t['sorular'][$i] ?? null;
            if ((string)(int)$n !== (string)$n || !$s) hatali($n . '. soru yok.');
            if (tip($s) !== 'sec' || strlen($d) !== 1 || strpos(substr('ABCDE', 0, count($s['sec'] ?? [])), $d) === false) hatali($n . '. soru: geçersiz cevap.');
            $t['iz'][] = ['z' => date('c'), 'kim' => 'kurum', 'n' => (int)$n, 'eski' => $s['dogru'], 'yeni' => $d];
            if ($s['dogru'] !== $d) { $t['sorular'][$i]['dogru'] = $d; $t['sorular'][$i]['cozum'] = ''; $deg++; }
            $t['onayli'][(string)(int)$n] = $d;
        }
        if (!json_yaz($yol, $t)) hatali('Yazılamadı.', 500);
        $yen = 0;
        foreach (glob($k . '/yanit/' . $id . '/*.json') ?: [] as $yy) {
            $y = json_oku($yy, null);
            if (!is_array($y) || empty($y['gonderildi'])) continue;
            $z = degerlendir($t, $y);
            if ($z == $y) continue;
            if (!json_yaz($yy, $z)) hatali('Yanıtlar yeniden puanlanamadı; tekrar gönderin.', 500);
            $yen++;
        }
        cevap(['ok' => true, 'degisen' => $deg, 'yenidenPuanlanan' => $yen]);

    case 'yarisma_yaz':                    // {id, yarisma: {baslik, sinif, gruplar[], bas, prova, sorular[]}} ; canlı yarışma. Sorular sırası gelmeden hiçbir ekrana gitmez
        $id = kimlik($g); $h = $g['yarisma'] ?? null;
        if (!is_array($h) || yazi($h['baslik'] ?? '', 80) === '' || !is_int($h['sinif'] ?? null) || !is_array($h['gruplar'] ?? null) || !preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00$/', (string)($h['bas'] ?? '')) || !strtotime($h['bas']) || !is_array($h['sorular'] ?? null) || count($h['sorular']) > 40 || (!$h['sorular'] && (int)($h['soru'] ?? 0) < 1)) hatali('Yarışma bilgisi eksik.');    // sorusuz kayıt = yalnız duyuru (soru ve dk sayıları yazılır)
        $prova = !empty($h['prova']); $grl = [];
        foreach (portal_verisi()['ogrenciler'] ?? [] as $o) $grl[$o['grup'] ?? ''] = 1;
        foreach ($h['gruplar'] as $x) if (!is_string($x) || $x === '' || !isset($grl[$x])) hatali('Grup bulunamadı.');
        if (!$prova && !$h['gruplar']) hatali('Grup seçilmedi.');
        $guvenli = function ($t) {
            $t = is_string($t) ? trim($t) : '';
            if (strpbrk(preg_replace('~</?(p|b|u|i|ul|ol|li|table|tr|th|td|span|br)( class="(bas|tek|rom)")?>~', '', $t), '<>') !== false) hatali('Soruda izin verilmeyen etiket var.');
            return $t;
        };
        $sl = []; $m = ['sure' => [], 'ozel' => [], 'dogru' => [], 'sik' => [], 'ders' => []];
        foreach (array_values($h['sorular']) as $i => $s) {
            $sec = is_array($s['sec'] ?? null) ? array_values($s['sec']) : []; $d = (string)($s['dogru'] ?? ''); $sv = (string)($s['gorsel'] ?? ''); $n = $i + 1;
            if (count($sec) < 3 || count($sec) > 5 || strlen($d) !== 1 || strpos(substr('ABCDE', 0, count($sec)), $d) === false || trim((string)($s['kok'] ?? '')) === '' || trim((string)($s['cozum'] ?? '')) === '' || yazi($s['ders'] ?? '', 60) === '' || !is_int($s['sure'] ?? null) || $s['sure'] < 5 || $s['sure'] > 600) hatali('Hatalı soru: ' . $n);
            if ($sv !== '' && (strncmp($sv, '<svg ', 5) !== 0 || strlen($sv) > 40000 || preg_match('/<(script|foreignObject|image|use|style|a)\b|\bon\w+\s*=|href|url\(|<!/i', $sv))) hatali('Görsel kabul edilmedi: ' . $n);
            $sl[] = ['konu' => yazi($s['konu'] ?? '', 80), 'tur' => yazi($s['tur'] ?? '', 20), 'zorluk' => yazi($s['zorluk'] ?? '', 20), 'metin' => $guvenli($s['metin'] ?? ''), 'gorsel' => $sv, 'kok' => $guvenli($s['kok']), 'sec' => array_map($guvenli, $sec), 'cozum' => $guvenli($s['cozum'])];
            $m['sure'][] = $s['sure']; $m['ozel'][] = !empty($s['ozel']); $m['dogru'][] = $d; $m['sik'][] = count($sec); $m['ders'][] = yazi($s['ders'], 60);
        }
        $yk = yr_kilit(); $yl = yr_liste();
        if (!$yk || !is_array($yl)) hatali('Yarışma listesi okunamıyor.', 500);
        if (isset($yl[$id]) && yr_hazir($yl[$id]) && empty($yl[$id]['prova']) && empty($yl[$id]['iptal']) && yr_an($yl[$id]) >= -YR_KAPI * 1000) hatali('Başlamış ya da bitmiş yarışma değiştirilemez.', 409);
        foreach (['.durum.json', '.sonuc.json'] as $u) @unlink(yr_yol($id . $u));
        $yl[$id] = ['baslik' => yazi($h['baslik'], 80), 'sinif' => $h['sinif'], 'gruplar' => array_values($h['gruplar']), 'bas' => $h['bas'], 'prova' => $prova, 'tur' => (int)($yl[$id]['tur'] ?? 0) + 1, 'soru' => count($sl) ?: min(40, (int)$h['soru']), 'dk' => min(120, (int)($h['dk'] ?? 0))] + $m;
        if (!json_yaz(yr_yol($id . '.soru.json'), $sl) || !json_yaz(yr_yol('liste.json'), $yl)) hatali('Yazılamadı.', 500);
        kilit_ac($yk);
        cevap(['ok' => true, 'soru' => count($sl), 'dk' => (int)ceil(yr_sure($yl[$id]) / 60000)]);

    case 'eksik':
        cevap(['ok' => true] + eksik_odevler());

    case 'ozel_program':                    // çarşaf PDF'i için haftalık özel ders saatleri; telefon, T.C. ve para bilgisi gitmez, hiçbir şey yazılmaz
        require_once __DIR__ . '/_ozel-ders.php';
        $l = [];
        foreach (ozel_oku()['ogr'] as $o) if (empty($o['bitti'])) foreach ($o['planlar'] as $p) if (empty($p['bitti'])) foreach ($p['saatler'] as $s)
            if (empty($s['son'])) $l[] = ['g' => (int)$s['g'], 'saat' => $s['saat'], 'adet' => (int)$s['adet'], 'ad' => $o['ad'], 'ders' => $p['ders'], 'pid' => $p['hoca'], 'ilk' => $s['ilk']];
        cevap(['ok' => true, 'ozel' => $l]);

    case 'yedek':
        $dev = [];
        foreach (glob($k . '/devam/*.json') ?: [] as $y) $dev[basename($y, '.json')] = json_oku($y, null);
        $kitap = []; $test = []; $yanit = []; $prog = [];
        $oku = function ($y) {
            $v = json_oku($y, null);
            if (!is_array($v)) hatali('Okunamayan dosya: ' . basename(dirname($y)) . '/' . basename($y), 500);
            return $v;
        };
        foreach (glob($k . '/kitap/*.json') ?: [] as $y) $kitap[basename($y, '.json')] = (object)$oku($y);
        foreach (glob($k . '/program/*.json') ?: [] as $y) $prog[basename($y, '.json')] = (object)$oku($y);
        $pgun = [];                         // portalda hazırlanan programların günlük satırları
        foreach (glob($k . '/programgun/*.json') ?: [] as $y) $pgun[basename($y, '.json')] = (object)$oku($y);
        foreach (glob($k . '/test/*.json') ?: [] as $y) $test[basename($y, '.json')] = $oku($y);
        $yar = [];                          // yarışma: cevaplar ve sonuçlar (yıldızların kaynağı); sorular yedeğe girmez
        foreach (array_merge(glob($k . '/yarisma/*.durum.json') ?: [], glob($k . '/yarisma/*.sonuc.json') ?: [], glob($k . '/yarisma/liste.json') ?: []) as $y) $yar[basename($y, '.json')] = $oku($y);
        foreach (glob($k . '/yanit/*/*.json') ?: [] as $y) $yanit[basename(dirname($y))][basename($y, '.json')] = $oku($y);
        $yzl = [];                          // Yazılıya Hazırlanıyorum cevapları ve puanları (yıldızların kaynağı)
        foreach (glob($k . '/yazili-yanit/*.json') ?: [] as $y) $yzl[basename($y, '.json')] = $oku($y);
        $etk = [];                          // etkinlik cevapları (etkinlik yıldızlarının kaynağı)
        foreach (glob($k . '/etkinlik-yanit/*.json') ?: [] as $y) $etk[basename($y, '.json')] = $oku($y);
        $dnt = [];                          // haftalık ders notları (veli görselleri)
        foreach (glob($k . '/ders-notu/*.json') ?: [] as $y) $dnt[basename($y, '.json')] = $oku($y);
        $hvz = [];                          // soru havuzu cevapları, yalnız ilk deneme (havuz yıldızlarının ve program düşümünün kaynağı)
        foreach (glob($k . '/havuz-yanit/*.json') ?: [] as $y) $hvz[basename($y, '.json')] = $oku($y);
        cevap(['ok' => true, 'zaman' => date('c'), 'odevler' => (object)$depo['odevler'], 'kitap' => (object)$kitap,
               'program' => (object)$prog, 'programgun' => (object)$pgun, 'devam' => (object)$dev, 'test' => (object)$test, 'yanit' => (object)$yanit, 'yarisma' => (object)$yar, 'etkinlikYanit' => (object)$etk, 'yaziliYanit' => (object)$yzl, 'havuzYanit' => (object)$hvz, 'dersNotu' => (object)$dnt]);
}
hatali('Bilinmeyen işlem.');
