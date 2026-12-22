<?php
// Öğrenci / veli tarafı: oturumdaki öğrencinin ödevleri. Başka öğrencinin bilgisi hiçbir zaman dönmez.
// Online testte doğru şıklar tarayıcıya test bitmeden gitmez; puanlama burada yapılır.
require __DIR__ . '/_odev-ortak.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') cevap(['ok' => false, 'mesaj' => 'Geçersiz istek.'], 405);
$ogr = oturum_ogrenci($_POST['oturum'] ?? '');
$yeniOturum = oturum_tazele($_POST['oturum'], $ogr);   // kayan oturum: portal paketi yüklense de, test uzun sürse de düşmez
$oid  = (string)($ogr['oid'] ?? '');
$grup = (string)($ogr['grup'] ?? '');
if (!preg_match('/^[a-f0-9]{24}$/', $oid)) cevap(['ok' => true, 'acik' => false]);

$k = odev_klasor();
$depo = json_oku($k . '/odevler.json', ['odevler' => []]);
if (!is_array($depo)) cevap(['ok' => false, 'mesaj' => 'Ödevler şu an okunamıyor. Lütfen biraz sonra tekrar deneyin.'], 503);
$odevler = $depo['odevler'] ?? [];

function tamam(array $v) { global $yeniOturum; cevap(['ok' => true] + $v + ($yeniOturum ? ['oturum' => $yeniOturum] : [])); }
function ret($m, $kod = 400) { cevap(['ok' => false, 'mesaj' => $m], $kod); }
// grubunda, bitti_mi, yanit_yolu, sorumlu: _odev-ortak.php (yönetim yıldız listesi de kullanır)

// Öğrenciye gösterilecek sonuç. Doğru cevap: yalnız süre dolunca, soru doğruysa ya da öğrenci düzelttiyse.
function sonuc_gorunumu($id, $o, $test, $y) {
    $acik = bitti_mi($o);
    $satir = [];
    foreach ($test['sorular'] as $i => $s) {
        $n = (string)($i + 1);
        $durum = soru_durumu($s, $y, $n);
        $dz = $y['duzeltme'][$n] ?? null;
        $duzeldi = $dz !== null && dogru_mu($s, $dz) === true;
        $r = ['tip' => tip($s), 'c' => $y['cevap'][$n] ?? null, 'durum' => $durum, 'kazanim' => $s['kazanim'], 'hatirlatma' => $s['hatirlatma'] ?? '',
              'duzeltme' => $dz, 'duzeldi' => $duzeldi, 'not' => $y['puan'][$n]['not'] ?? ''];
        if ($acik || $durum === 'dogru' || $duzeldi) {
            $r['dogru'] = tip($s) === 'sec' ? $s['dogru'] : (tip($s) === 'kisa' ? $s['kabul'][0] : null);
            $r['cozum'] = $s['cozum'] ?? '';
        }
        $satir[] = $r;
    }
    $v = ['cevaplarAcik' => $acik, 'bitis' => $o['bitis'], 'satir' => $satir];
    foreach (['dogru', 'yarim', 'yanlis', 'bos', 'bekliyor', 'yuzde', 'ilkYuzde', 'duzeltilen', 'gonderildi'] as $x) $v[$x] = $y[$x] ?? null;
    $v['duzHata'] = $y['duzHata'] ?? degerlendir($test, $y)['duzHata'];
    $v['yildiz'] = yildiz_test($id, $o['bitis'] ?? '', $o['baslik'] ?? '', $y, $test);
    return $v;
}
function soru_gorunumu($test) {
    return array_map(function ($s) { return ['tip' => tip($s), 'metin' => $s['metin'] ?? '', 'kok' => $s['kok'], 'sec' => $s['sec'] ?? []]; }, $test['sorular']);
}

// Haftalık ders programı ve öğrencinin kendi devamsızlık kayıtları
function ders_ve_devam($oid, $grup) {
    $d = json_oku(odev_klasor() . '/ders.json', []);
    $kd = json_oku(odev_klasor() . '/personel.json', []);
    $kd = is_array($kd) ? ($kd['kisiler'] ?? []) : [];
    $l = [];
    foreach (is_array($d) ? ($d['dersler'] ?? []) : [] as $x) {
        if ($grup === '' || $x['grup'] !== $grup) continue;
        $p = $kd[$x['pid']] ?? null;
        $l[] = ['g' => $x['g'], 'saat' => $x['saat'], 'ders' => $x['ders'], 'hoca' => $p['ad'] ?? '', 'foto' => $p['foto'] ?? ''];
    }
    $v = json_oku(odev_klasor() . '/devam-ogrenci/' . $oid . '.json', []);
    return ['dersler' => $l, 'devam' => (object)(is_array($v) ? $v : [])];
}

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

$islem = (string)($_POST['islem'] ?? 'liste');

// ---- deneme sonuçlarına göre havuz önerisi + öğretmen önlemleri (etüt vb.) ----
if ($islem === 'oneri') {
    $sinif = ogr_sinifi($ogr);
    $pv = portal_verisi();
    $es = json_oku($k . '/deneme-eslesme.json', []);
    $hy = json_oku(havuz_yanit_yolu($oid), []);
    if (!is_array($pv) || !is_array($es) || !is_array($hy)) ret('Öneriler şu an hazırlanamıyor.', 503);
    $eksik = deneme_analizi($ogr, $pv['sinavlar'] ?? [], $es);
    // sınıfın havuzlarında konu başına onaylı ve henüz çözülmemiş soru
    $hk = [];
    if ($sinif) foreach (havuz_idleri() as $hid) {
        [$h, $sl] = havuz_onayli($hid);
        if (!$h || (int)$h['sinif'] !== $sinif || in_array($h['seviye'] ?? '', ['lgs', 'proje'], true)) continue;     // öneri olağan havuzdan; LGS Seviyesi öğrencinin kendi seçimi
        foreach ($sl as $no => $s) {
            $kk = $h['ders'] . '|' . $s['konu'];
            if (!isset($hk[$kk])) $hk[$kk] = ['id' => $hid, 'toplam' => 0, 'yeni' => 0];
            $hk[$kk]['toplam']++;
            if (!isset($hy[$hid . ':' . $no])) $hk[$kk]['yeni']++;
        }
    }
    // öğretmenin bu öğrenci için aldığı önlemler (havuz önerisi ve yaklaşan etüt / tekrar)
    $onlem = json_oku($k . '/onlem.json', []);
    $hoca = []; $etut = [];
    $kadro = json_oku($k . '/personel.json', []); $kadro = is_array($kadro) ? ($kadro['kisiler'] ?? []) : [];
    foreach (is_array($onlem) ? $onlem : [] as $o) {
        if (!in_array($oid, $o['ogrenciler'] ?? [], true)) continue;
        $ad = $kadro[$o['kim']]['ad'] ?? '';
        if ($o['tur'] === 'havuz') $hoca[$o['ders'] . '|' . $o['konu']] = $ad;
        if (in_array($o['tur'], ['etut', 'tekrar'], true) && empty($o['etut']) && ($o['tarih'] ?? '') >= date('Y-m-d'))
            $etut[] = ['tur' => $o['tur'], 'tarih' => $o['tarih'], 'saat' => $o['saat'] ?? '', 'ders' => $o['ders'], 'konu' => $o['konu'] ?: ($o['kazanim'] ?? ''), 'hoca' => $ad, 'not' => $o['not'] ?? ''];
    }
    // planlanmış etütler (etut.json); kurum içi not ve isteyen öğrenciye gönderilmez
    $ep = json_oku($k . '/etut.json', []);
    foreach (is_array($ep) ? $ep : [] as $o) if ($o['durum'] === 'planli' && isset($o['ogr'][$oid]) && ($o['tarih'] > date('Y-m-d') || ($o['tarih'] === date('Y-m-d') && $o['bit'] > date('H:i'))))
        $etut[] = ['tur' => 'etut', 'tarih' => $o['tarih'], 'saat' => $o['bas'], 'bit' => $o['bit'], 'ders' => $o['ders'], 'konu' => $o['konu'], 'hoca' => $kadro[$o['hoca']]['ad'] ?? '', 'not' => ''];
    usort($etut, function ($a, $b) { return strcmp($a['tarih'] . $a['saat'], $b['tarih'] . $b['saat']); });
    $l = [];
    foreach ($eksik as $e) {
        if (!$e['konu']) continue;
        $kk = deneme_ders_havuz($e['ders']) . '|' . $e['konu'];
        $hv = $hk[$kk] ?? null;
        if (!$hv || !$hv['yeni']) continue;
        // denemeden sonra havuzda bu konudan en az 10 soru, %70+ doğru: gelişti, önerilmez
        $n = 0; $d = 0;
        foreach ($hy as $r) if (($r['dr'] ?? '') === deneme_ders_havuz($e['ders']) && ($r['kn'] ?? '') === $e['konu'] && substr((string)$r['z'], 0, 10) >= $e['son']['tarih']) { $n++; $d += (int)$r['d']; }
        if ($n >= 10 && $d / $n >= .7) continue;
        $l[] = ['ders' => $e['ders'], 'konu' => $e['konu'], 'havuz' => $hv['id'], 'yeni' => $hv['yeni'], 'basari' => $e['basari'], 'son' => $e['son'],
                'soru' => $e['soru'], 'dogru' => $e['dogru'], 'deneme' => $e['deneme'],      // öneri son 3 denemenin toplamına göre seçilir; kart da bu toplamı yazar
                'cozulen' => $n, 'hoca' => $hoca[$e['ders'] . '|' . $e['konu']] ?? ''];
    }
    usort($l, function ($a, $b) { return ($b['hoca'] !== '') <=> ($a['hoca'] !== ''); });     // öğretmenin önerdiği önce (usort kararlı: kalan sıra korunur)
    tamam(['oneriler' => array_slice($l, 0, 8), 'etutler' => array_slice($etut, 0, 5)]);
}

// ---- soru havuzu (öğrenci) ----  Doğru cevap ve çözüm, test bitip kontrol edilmeden tarayıcıya gitmez.
// Akış (2026-12-06): öğrenci testin bütün sorularını işaretler → "Testi bitir" (havuz_bitir) hepsini birlikte kontrol eder;
// yanlış ya da boş sorularda ipucuyla bir düzeltme hakkı (havuz_duzelt; yıldız getirmez). Günde en çok 150 soru (HAVUZ_GUN_SINIR):
// sınır havuz_set'te denetlenir, başlanan test yarıda kesilmez.
if (in_array($islem, ['havuz', 'havuz_set', 'havuz_bitir', 'havuz_duzelt'], true)) {
    $sinif = ogr_sinifi($ogr);
    $hyol = havuz_yanit_yolu($oid);
    $hy = json_oku($hyol, []);
    if (!is_array($hy)) ret('Kayıtların şu an okunamıyor. Lütfen biraz sonra tekrar deneyin.', 503);
    $kartlar = $sinif ? havuz_kartlari($sinif) : [];
    $ogrenci_soru = function ($r) {
        $s = $r['s'];
        $v = ['id' => $r['h'], 'no' => $r['no'], 'tur' => $s['tur'], 'konu' => $s['konu'], 'kazanim' => $s['kazanim'] ?? '', 'metin' => $s['metin'] ?? '', 'kok' => $s['kok'], 'sec' => $s['sec']];
        foreach (['gorsel', 'galt', 'grafik', 'puan'] as $x) if (isset($s[$x])) $v[$x] = $s[$x];
        if (islenmedi_mi($s)) $v['islenir'] = $s['islenir'];
        if (isset($s['resim'])) $v['resim'] = havuz_resim_veri($r['h'], $s);     // base64 JPEG (2026-12-15)
        return $v;
    };
    $kayit = function ($r) use (&$hy) { return $hy[$r['h'] . ':' . $r['no']] ?? null; };

    if ($islem === 'havuz') {
        $l = [];
        foreach ($kartlar as $c) {
            $lgs = $c['seviye'] === 'lgs'; $kon = [];
            foreach ($c['konular'] as $kn) {
                $k = ['ad' => $kn['ad'], 'toplam' => 0, 'cozulen' => 0, 'dogru' => 0, 'yanlis' => 0, 'erken' => 0, 'testler' => []];
                foreach (havuz_testleri($kn['refs'], $lgs) as $i => $t) {
                    $tt = ['n' => $i + 1, 'soru' => count($t), 'cozulen' => 0, 'dogru' => 0, 'erken' => 0];
                    foreach ($t as $r) if (islenmedi_mi($r['s']) && !$kayit($r)) { $tt['erken']++; $k['erken']++; }
                    foreach ($t as $r) { $y = $kayit($r); if ($y) { $tt['cozulen']++; $k['cozulen']++; if (empty($y['d'])) $k['yanlis']++; else { $tt['dogru']++; $k['dogru']++; } } }
                    $k['toplam'] += count($t); $k['testler'][] = $tt;
                }
                $kon[] = $k;
            }
            $top = function ($a) use ($kon) { return array_sum(array_column($kon, $a)); };
            $l[] = ['id' => $c['id'], 'ad' => $c['ad'], 'ders' => $c['ders'], 'seviye' => $c['seviye'], 'konular' => $kon, 'toplam' => $top('toplam'), 'cozulen' => $top('cozulen'), 'dogru' => $top('dogru'), 'yanlis' => $top('yanlis')];
        }
        usort($l, function ($a, $b) { return strcmp($a['ders'], $b['ders']) ?: strcmp($a['seviye'], $b['seviye']); });     // LGS Seviyesi kartı kendi dersinin hemen altında
        tamam(['sinif' => $sinif, 'dersler' => $l, 'sayac' => havuz_sayac($hy), 'gun' => havuz_gun($oid)]);
    }

    if ($islem === 'havuz_set') {          // mod: test (konu + test no) | yeni (karışık, hiç çözülmemiş) | yanlis (ilk denemede yanlış; tekrar sayılmaz)
        $gun = havuz_gun($oid);
        if ($gun['doldu']) tamam(['limit' => true, 'gun' => $gun, 'sorular' => []]);
        $id = (string)($_POST['id'] ?? ''); $c = null;
        foreach ($kartlar as $x) if ($x['id'] === $id) $c = $x;
        $konu = (string)($_POST['konu'] ?? '');
        // deneme önerisi olağan havuz id'siyle gelir: o havuzun konusunu taşıyan olağan kart (Türkçe paragraf konusu Paragraf kartında)
        if (!$c) foreach ($kartlar as $x) if (!$x['seviye']) foreach ($x['konular'] as $kn) if (($konu === '' || $kn['ad'] === $konu) && $kn['refs'][0]['h'] === $id) { $c = $x; break 2; }
        if (!$c) ret('Bu soru havuzu bulunamadı.', 404);
        $mod = in_array($_POST['mod'] ?? '', ['test', 'yanlis'], true) ? $_POST['mod'] : 'yeni';
        $lgs = $c['seviye'] === 'lgs'; $tekrar = false; $aday = [];
        if ($mod === 'test') {
            $tn = (int)($_POST['test'] ?? 0); $t = null;
            foreach ($c['konular'] as $kn) if ($kn['ad'] === $konu) $t = havuz_testleri($kn['refs'], $lgs)[$tn - 1] ?? null;
            if (!$t) ret('Bu test bulunamadı. Sayfayı yenileyip tekrar dene.', 404);
            $aday = array_values(array_filter($t, function ($r) use ($kayit) { return $kayit($r) === null; }));
            if (!$aday) { $aday = $t; $tekrar = true; }          // hepsi çözülmüş: tekrar (sayaca girmez)
        } else {
            foreach ($c['konular'] as $kn) {
                if ($konu !== '' && $kn['ad'] !== $konu) continue;
                foreach ($kn['refs'] as $r) { $y = $kayit($r); if ($mod === 'yeni' ? $y === null : ($y !== null && empty($y['d']))) $aday[] = $r; }
            }
            // karışık test: konusu henüz işlenmemiş olabilecek sorular ancak ötekiler bitince gelir (ilk deneme hakkı boşa gitmesin)
            if ($mod === 'yeni') { $hazir = array_values(array_filter($aday, function ($r) { return !islenmedi_mi($r['s']); })); if ($hazir) $aday = $hazir; }
            shuffle($aday); $aday = array_slice($aday, 0, 10);
        }
        tamam(['mod' => $mod, 'tekrar' => $tekrar, 'gun' => $gun, 'sorular' => array_map($ogrenci_soru, $aday)]);
    }

    // öğrencinin sınıfındaki onaylı soru mu
    $bul = function ($hid, $no) use ($kartlar) {
        foreach ($kartlar as $c) foreach ($c['konular'] as $kn) foreach ($kn['refs'] as $r) if ($r['h'] === $hid && $r['no'] === $no) return $r;
        return null;
    };

    if ($islem === 'havuz_bitir') {        // cevaplar: [{id, no, c}] ; boş bırakılan soru kaydedilmez (yeni kalır)
        $cl = json_decode((string)($_POST['cevaplar'] ?? ''), true);
        if (!is_array($cl) || !$cl || count($cl) > 20) ret('Cevaplar okunamadı.');
        $l = [];
        foreach ($cl as $x) {
            $r = is_array($x) ? $bul((string)($x['id'] ?? ''), (string)($x['no'] ?? '')) : null;
            if (!$r) ret('Bu testteki bir soru artık havuzda değil. Testi kapatıp yeniden aç.', 404);
            $c = (string)($x['c'] ?? '');
            if ($c !== '' && (strlen($c) !== 1 || strpos(substr('ABCDE', 0, count($r['s']['sec'])), $c) === false)) ret('Geçersiz cevap.');
            $l[] = [$r, $c];
        }
        $kilit = kilitle();
        if (!$kilit) ret('Şu an kaydedilemiyor. Lütfen tekrar deneyin.', 503);
        $hy = json_oku($hyol, []);
        if (!is_array($hy)) { kilit_ac($kilit); ret('Kaydedilemedi.', 500); }
        $sonuc = []; $cozulen = 0; $z = date('c');
        foreach ($l as [$r, $c]) {
            $s = $r['s']; $an = $r['h'] . ':' . $r['no'];
            if ($c === '') { $sonuc[] = ['id' => $r['h'], 'no' => $r['no'], 'c' => '', 'bos' => true, 'dogruMu' => false, 'ipucu' => havuz_ipucu($s)]; continue; }
            $cozulen++;
            $d = $c === $s['dogru']; $ilk = !isset($hy[$an]);       // aynı anda iki cihazdan: ilki geçerli
            if ($ilk) $hy[$an] = ['c' => $c, 'd' => $d ? 1 : 0, 'z' => $z, 'dr' => $r['d'], 'kn' => $s['konu']] + (($s['puan'] ?? 1) === 2 ? ['p' => 2] : []);   // ders/konu: çalışma programından düşmek için
            $v = ['id' => $r['h'], 'no' => $r['no'], 'c' => $c, 'dogruMu' => $d, 'ilk' => $ilk, 'sayildi' => $ilk && $d, 'puan' => $s['puan'] ?? 1];
            $sonuc[] = $v + ($d ? ['dogru' => $s['dogru'], 'cozum' => $s['cozum']] : ['ipucu' => havuz_ipucu($s)]);
        }
        if (!json_yaz($hyol, $hy)) { kilit_ac($kilit); ret('Kaydedilemedi. Lütfen tekrar deneyin.', 500); }
        $gun = havuz_gun($oid); $gun['n'] += $cozulen; $gun['doldu'] = $gun['n'] >= HAVUZ_GUN_SINIR;
        json_yaz(havuz_gun_yolu($oid), ['t' => date('Y-m-d'), 'n' => $gun['n']]);
        kilit_ac($kilit);
        tamam(['sonuc' => $sonuc, 'sayac' => havuz_sayac($hy), 'yildiz' => havuz_yildizlari($hy), 'gun' => $gun]);
    }

    // havuz_duzelt: yanlış ya da boş sorunun ipucundan sonraki tek düzeltmesi; yıldız sayacına girmez, ardından doğru cevap ve çözüm açılır
    $r = $bul((string)($_POST['id'] ?? ''), (string)($_POST['no'] ?? ''));
    if (!$r) ret('Bu soru artık havuzda değil.', 404);
    $c = (string)($_POST['c'] ?? '');
    if (strlen($c) !== 1 || strpos(substr('ABCDE', 0, count($r['s']['sec'])), $c) === false) ret('Geçersiz cevap.');
    tamam(['dogruMu' => $c === $r['s']['dogru'], 'dogru' => $r['s']['dogru'], 'cozum' => $r['s']['cozum']]);
}

if ($islem === 'tanit') {                 // yıldız tanıtımı gösterildi; bitti=1: öğrenci zaten tanıyor, bir daha çıkmasın
    $kilit = kilitle();
    if (!$kilit) ret('Şu an kaydedilemiyor.', 503);
    $n = !empty($_POST['bitti']) ? TANIT_SINIR : min(TANIT_SINIR, tanit_sayisi($oid, false) + 1);
    $tm = json_yaz(tanit_yolu($oid), ['n' => $n]);
    kilit_ac($kilit);
    if (!$tm) ret('Kaydedilemedi.', 500);
    tamam(['tanit' => $n]);
}

if ($islem === 'liste') {
    $bugun = date('Y-m-d');
    $kitap = []; $online = []; $program = [];
    $calisma = []; $calismaBas = date('Y-m-d', strtotime('-21 days'));    // son 3 haftada çözülen sorular (gün, ders, konu, sayı)
    foreach ($odevler as $id => $o) {
        $id = (string)$id;
        if (!preg_match('/^[a-z0-9-]{4,40}$/', $id) || !acildi_mi($o)) continue;   // ileri tarihli ödev günü gelince, Pazartesi testi ve kitap ödevi Pazar 20.00'de görünür
        $ortak = ['id' => $id, 'ders' => $o['ders'] ?? '', 'not' => $o['not'] ?? '', 'verildi' => $o['verildi'] ?? ''];
        if (($o['tur'] ?? '') === 'kitap') {
            $kontrol = json_oku($k . '/kitap/' . $id . '.json', []);
            $durum = is_array($kontrol) ? ($kontrol[$oid] ?? null) : null;
            if ($durum === null && !sorumlu($o, $oid, $grup, ($o['kontrol'] ?? '') < $bugun)) continue;
            $kitap[] = $ortak + ['kitap' => $o['kitap'] ?? '', 'bolum' => $o['bolum'] ?? '', 'kontrol' => $o['kontrol'] ?? '', 'durum' => $durum, 'gecmis' => gecmis_mi($o)];
            // öğretmen "Yaptı / Yarım" işaretleyince çalışma programından düşülür (verildiği gün – kontrol günü arasına dağıtılır)
            if (($durum === 'yapti' || $durum === 'yarim') && ($o['kontrol'] ?? '') >= $calismaBas && tarih_mi($o['verildi'] ?? '')) {
                $n = kitap_soru_tahmini(($o['bolum'] ?? '') . ' ' . ($o['not'] ?? ''));
                $calisma[] = ['kaynak' => 'kitap', 'bas' => $o['verildi'], 'bit' => $o['kontrol'], 'ders' => $o['ders'] ?? '', 'konu' => ($o['bolum'] ?? '') . ' ' . ($o['kitap'] ?? ''),
                              'n' => $durum === 'yarim' ? (int)ceil($n / 2) : $n, 'ad' => $o['kitap'] ?? ''];
            }
        } elseif (($o['tur'] ?? '') === 'online') {
            $y = json_oku(yanit_yolu($id, $oid), []);
            if (!is_array($y)) $y = [];
            if (empty($y['gonderildi']) && !sorumlu($o, $oid, $grup, bitti_mi($o))) continue;
            $r = $ortak + ['baslik' => $o['baslik'] ?? '', 'soru' => (int)($o['soru'] ?? 0), 'bitis' => $o['bitis'] ?? '', 'gecmis' => gecmis_mi($o)];
            if (!empty($y['gonderildi'])) $r += ['durum' => 'yapildi', 'dogru' => $y['dogru'], 'yarim' => $y['yarim'], 'yanlis' => $y['yanlis'], 'bos' => $y['bos'],
                                                 'bekliyorPuan' => $y['bekliyor'], 'yuzde' => $y['yuzde'], 'duzeltilen' => (int)($y['duzeltilen'] ?? 0)];
            elseif (bitti_mi($o)) $r += ['durum' => 'suresi'];
            else $r += ['durum' => 'bekliyor', 'isaretli' => count($y['taslak'] ?? [])];
            $online[] = $r;
            if (!empty($y['gonderildi']) && substr($y['gonderildi'], 0, 10) >= $calismaBas) {     // çalışma programından düşülür: cevaplanan (boş olmayan) sorular
                $n = (int)$y['dogru'] + (int)$y['yarim'] + (int)$y['yanlis'] + (int)$y['bekliyor'];
                if ($n) $calisma[] = ['t' => substr($y['gonderildi'], 0, 10), 'ders' => $r['ders'], 'konu' => $r['baslik'], 'n' => $n, 'kaynak' => 'test'];
            }
        } elseif (($o['tur'] ?? '') === 'program') {
            $sonuc = json_oku($k . '/program/' . $id . '.json', []);
            $y = is_array($sonuc) ? ($sonuc[$oid] ?? null) : null;
            if ($y === null && !program_sahibi($o, $oid, $grup)) continue;
            $gunler = hafta_sonu($o['hafta'] ?? '') >= $bugun || empty($o['sayfa']) ? json_oku($k . '/programgun/' . $id . '.json', []) : [];
            if (is_array($gunler) && ogr_sinifi($ogr) === 8) $gunler = program_inkilap($gunler);
            if (!isset($kadroAd)) { $kp = json_oku($k . '/personel.json', []); $kadroAd = array_map(function ($x) { return $x['ad'] ?? ''; }, is_array($kp) ? ($kp['kisiler'] ?? []) : []); }
            $program[] = $ortak + ['gunler' => is_array($gunler) ? (object)$gunler : (object)[], 'baslik' => $o['baslik'] ?? '', 'hafta' => $o['hafta'] ?? '', 'sayfa' => $o['sayfa'] ?? [],
                                   'bireysel' => !empty($o['bireysel']), 'sonuc' => $y,
                                   // portalda hazırlanan programın şablonu için (PDF'i yok)
                                   'hoca' => $kadroAd[$o['kim'] ?? ''] ?? '', 'sinifAd' => $o['sinifAd'] ?? '', 'haftaNo' => $o['haftaNo'] ?? 1, 'haftaTop' => $o['haftaTop'] ?? 1];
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
    // Biten haftada rehberlik sonucu girilmemişse portalın otomatik oranı (test + havuz + yapılan kitap ödevi) gösterilir; kaydedilmez,
    // hoca yüzde girince onunki geçerli olur. Aynı haftada birden çok program varsa oran yalnız geçerli olana yazılır (kullanıcı kararı, 2026-12-21).
    $sonuclu = []; $otoHafta = []; $onb = [];
    foreach ($program as $x) if ($x['sonuc'] !== null) $sonuclu[$x['hafta']] = 1;
    foreach ($program as $x) if (!isset($sonuclu[$x['hafta']]) && $x['hafta'] !== '' && hafta_sonu($x['hafta']) < $bugun) $otoHafta[$x['hafta']] = 1;
    foreach (array_slice(array_map('strval', array_keys($otoHafta)), 0, 20) as $h) {
        $pd = program_durumu($oid, $grup, $h, $odevler, $onb);
        if (!$pd || !$pd['hedef']) continue;
        foreach ($program as &$x) if ($x['id'] === $pd['id']) $x['oto'] = $pd['oto'];
        unset($x);
    }
    usort($kitap, function ($a, $b) { return strcmp($b['kontrol'] . $b['id'], $a['kontrol'] . $a['id']); });
    usort($online, function ($a, $b) { return strcmp($b['bitis'] . $b['id'], $a['bitis'] . $a['id']); });
    $hy = json_oku(havuz_yanit_yolu($oid), []);
    // soru havuzunda cevaplanan sorular gün + ders + konu olarak (eski kayıtta ders/konu yoksa havuzdan bir kez okunur)
    $calisma = array_merge($calisma, havuz_calismasi(is_array($hy) ? $hy : [], $calismaBas));
    $yildiz = ogrenci_yildizlari($oid, $grup, $odevler);     // _odev-ortak.php: yönetimin yıldız listesiyle aynı hesap
    $taniyor = (is_array($hy) && $hy) || in_array('yapildi', array_column($online, 'durum'), true);
    // kim: bu cihazda hangi yıldızların kutlandığını öğrenci başına ayırmak için (kimliği açığa vermez)
    tamam(['acik' => $grup !== '' || $kitap || $online || $program || (ogr_sinifi($ogr) && ozel_ders_ogrencisi($ogr)), 'bugun' => $bugun, 'kitap' => $kitap, 'online' => $online, 'program' => $program, 'havuzSinif' => ogr_sinifi($ogr), 'calisma' => $calisma,
           'etkinlikVar' => (bool)array_filter(etkinlik_hepsi(), function ($e) use ($ogr) { return ogr_sinifi($ogr) && (int)($e['sinif'] ?? 0) === ogr_sinifi($ogr) && ($e['grup'] ?? '') === ''; }),
           'projeVar' => proje_var(ogr_sinifi($ogr)),
           'yaziliVar' => (bool)yazili_sinif(ogr_sinifi($ogr)),
           'yildiz' => ['kim' => substr(hash('sha256', 'obir-yildiz|' . $oid), 0, 12), 'tanit' => tanit_sayisi($oid, $taniyor), 'kalemler' => $yildiz]] + ders_ve_devam($oid, $grup));
}

if (preg_match('/^yazili(_|$)/', $islem)) yazili_islem($islem, $ogr, $oid, ogr_sinifi($ogr));      // Yazılıya Hazırlanıyorum (_yazili.php)

// ---- Etkinlikler (2026-12-15) ----  Cevaplar tarayıcıya gitmez; her cevap tek tek burada denetlenip kaydedilir.
// etkinlik: sınıfın üniteleri ve öğrencinin ilerlemesi · etkinlik_ist: istasyonu açar (yeni oyun) · etkinlik_kontrol: tek cevap · etkinlik_bitir: yıldız
if (in_array($islem, ['etkinlik', 'etkinlik_ist', 'etkinlik_kontrol', 'etkinlik_bitir'], true)) {
    $sinif = ogr_sinifi($ogr);
    $E = array_filter(etkinlik_hepsi(), function ($e) use ($sinif) { return $sinif && (int)($e['sinif'] ?? 0) === $sinif; });
    $yol = etkinlik_yanit_yolu($oid);
    $Y = json_oku($yol, []);
    if (!is_array($Y)) ret('Kayıtların şu an okunamıyor. Lütfen biraz sonra tekrar deneyin.', 503);
    $durum = function ($eid, $s) use (&$Y) {
        $r = $Y[$eid . ':' . $s['id']] ?? [];
        $m = (array)($r['m'] ?? []);
        return ['id' => $s['id'], 'ad' => $s['ad'], 'ikon' => $s['ikon'] ?? '', 'toplam' => etkinlik_sayi($s), 'cozulen' => count($m), 'ilkDogru' => count(array_filter($m)), 'yildiz' => !empty($r['y'])] + (islenmedi_mi($s) ? ['islenir' => $s['islenir']] : []);
    };
    if ($islem === 'etkinlik') {
        $l = [];
        $gr = ($_POST['grup'] ?? '') === 'proje' ? 'proje' : '';      // Proje ve Bursluluk içeriği yalnız kendi sekmesinde
        foreach ($E as $eid => $e) {
            if (($e['grup'] ?? '') !== $gr) continue;
            $ist = array_map(function ($s) use ($durum, $eid) { return $durum($eid, $s); }, $e['istasyonlar']);
            $l[] = ['id' => $eid, 'ders' => $e['ders'], 'unite' => $e['unite'], 'sinif' => (int)$e['sinif'], 'istasyonlar' => $ist,
                    'yildiz' => count(array_filter(array_column($ist, 'yildiz'))), 'yildizMax' => count($ist)];
        }
        usort($l, function ($a, $b) { return strcmp($a['ders'], $b['ders']) ?: strnatcmp($a['unite'], $b['unite']); });
        tamam(['uniteler' => $l, 'esik' => ETKINLIK_ESIK]);
    }
    $eid = (string)($_POST['u'] ?? ''); $sid = (string)($_POST['s'] ?? '');
    $e = $E[$eid] ?? null; $s = $e ? etkinlik_istasyon($e, $sid) : null;
    if (!$s) ret('Bu etkinlik bulunamadı.', 404);
    $an = $eid . ':' . $sid;
    $kilit = kilitle();
    if (!$kilit) ret('Şu an kaydedilemiyor. Lütfen biraz sonra tekrar deneyin.', 503);
    $Y = json_oku($yol, []);                // kilit altında yeniden oku
    if (!is_array($Y)) ret('Kayıtların şu an okunamıyor.', 503);
    $r = $Y[$an] ?? ['m' => [], 'r' => []];
    [$gorunum, $cevap] = etkinlik_gorunum($s);
    if ($islem === 'etkinlik_ist') {
        $r['r'] = []; $Y[$an] = $r;          // yeni oyun: bu oyunun ilk cevapları baştan sayılır
        if (!json_yaz($yol, $Y)) ret('Şu an kaydedilemiyor. Lütfen biraz sonra tekrar deneyin.', 500);
        tamam(['istasyon' => $gorunum]);
    }
    if ($islem === 'etkinlik_kontrol') {
        $k = (string)($_POST['k'] ?? '');
        if (!isset($cevap[$k])) ret('Bu etkinlik değişmiş. İstasyonu kapatıp yeniden aç.', 409);
        $c = json_decode((string)($_POST['c'] ?? ''), true);
        $d = etkinlik_denetle($cevap[$k], $c);
        if (!is_array($cevap[$k]['c']) || !$d['dogru'] || !empty($d['son'])) {     // sıralamada ara doğrular kaydedilmez
            $z = $d['dogru'] ? 1 : 0;
            if (!array_key_exists($k, (array)($r['m'] ?? []))) $r['m'][$k] = $z;
            if (!array_key_exists($k, (array)($r['r'] ?? []))) $r['r'][$k] = $z;
            $Y[$an] = $r;
            if (!json_yaz($yol, $Y)) ret('Kaydedilemedi. Lütfen tekrar deneyin.', 500);
        }
        unset($d['son']);
        tamam($d);
    }
    if ($islem === 'etkinlik_bitir') {
        $top = etkinlik_sayi($s); $oyun = (array)($r['r'] ?? []); $ilk = count(array_filter($oyun));
        $hak = count($oyun) >= $top && $ilk * 100 >= ETKINLIK_ESIK * $top;
        $yeni = $hak && empty($r['y']);
        if ($yeni) { $r['y'] = date('Y-m-d'); $Y[$an] = $r; if (!json_yaz($yol, $Y)) ret('Kaydedilemedi. Lütfen tekrar deneyin.', 500); }
        tamam(['toplam' => $top, 'ilkDogru' => $ilk, 'yildiz' => $hak || !empty($r['y']), 'yeniYildiz' => $yeni]);
    }
}

// ---- bundan sonrası tek bir online testle ilgili ----
$id = (string)($_POST['id'] ?? '');
$o = preg_match('/^[a-z0-9-]{4,40}$/', $id) ? ($odevler[$id] ?? null) : null;
if (!$o || ($o['tur'] ?? '') !== 'online' || !acildi_mi($o)) ret('Ödev bulunamadı.', 404);
$test = json_oku($k . '/test/' . $id . '.json', null);
if (!is_array($test) || empty($test['sorular'])) ret('Test şu an açılamıyor. Lütfen biraz sonra tekrar deneyin.', 503);
$n = count($test['sorular']);

function cevap_temiz($s, $h) {
    if (!is_string($h)) return null;
    if (tip($s) === 'sec') return strlen($h) === 1 && strpos(substr('ABCDE', 0, count($s['sec'])), $h) !== false ? $h : null;
    $h = trim((string)preg_replace('/[\x00-\x09\x0B-\x1F]+/', ' ', $h));
    $uzun = tip($s) === 'kisa' ? 100 : 1500;
    return preg_match('/^.{0,' . $uzun . '}/us', $h, $m) ? $m[0] : null;
}
function cevaplari_al($test) {
    $c = json_decode((string)($_POST['cevaplar'] ?? ''), true);
    if (!is_array($c)) ret('Cevaplar okunamadı.');
    $t = [];
    foreach ($c as $i => $h) {
        $s = preg_match('/^\d{1,3}$/', (string)$i) ? ($test['sorular'][(int)$i - 1] ?? null) : null;
        $h = $s ? cevap_temiz($s, $h) : null;
        if ($h === null) ret('Cevaplar okunamadı.');
        if ($h !== '') $t[(string)(int)$i] = $h;
    }
    return $t;
}

$kilit = kilitle();
if (!$kilit) ret('Şu an kaydedilemiyor. Lütfen biraz sonra tekrar deneyin.', 503);
$yol = yanit_yolu($id, $oid);
$y = json_oku($yol, []);
if (!is_array($y)) ret('Kaydınız okunamadı. Lütfen kurumumuza bildirin.', 500);
$yapildi = !empty($y['gonderildi']);
if (!$yapildi && !sorumlu($o, $oid, $grup, bitti_mi($o))) ret('Ödev bulunamadı.', 404);
$bilgi = ['id' => $id, 'baslik' => $o['baslik'], 'ders' => $o['ders'], 'kaynak' => $test['kaynak'] ?? '', 'bitis' => $o['bitis'], 'sayfa' => in_array($test['bicim'] ?? '', ['sayfa', 'soru'], true) ? (int)$test['sayfa'] : 0, 'bicim' => $test['bicim'] ?? ''];

if ($islem === 'ac') {
    if ($yapildi) tamam(['test' => $bilgi, 'sorular' => soru_gorunumu($test), 'sonuc' => sonuc_gorunumu($id, $o, $test, $y)]);
    if (bitti_mi($o)) ret('Bu testin süresi doldu.', 403);
    if (empty($y['basladi'])) { $y['basladi'] = date('c'); $y['taslak'] = []; if (!json_yaz($yol, $y)) ret('Şu an kaydedilemiyor. Lütfen biraz sonra tekrar deneyin.', 500); }
    tamam(['test' => $bilgi, 'sorular' => soru_gorunumu($test), 'taslak' => (object)($y['taslak'] ?? [])]);
}
if ($islem === 'taslak') {
    if ($yapildi) ret('Bu test zaten gönderilmiş.', 409);
    if (bitti_mi($o)) ret('Bu testin süresi doldu.', 403);
    $y['taslak'] = cevaplari_al($test);
    $y['basladi'] = $y['basladi'] ?? date('c');
    if (!json_yaz($yol, $y)) ret('Kaydedilemedi.', 500);
    tamam(['kayitli' => count($y['taslak'])]);
}
if ($islem === 'bitir') {
    if ($yapildi) tamam(['sonuc' => sonuc_gorunumu($id, $o, $test, $y)]);   // çift dokunma: ilk gönderim geçerli
    if (bitti_mi($o)) ret('Bu testin süresi doldu.', 403);
    $c = cevaplari_al($test);
    if (!$c) ret('En az bir soruyu cevaplayın.');
    $y = degerlendir($test, ['basladi' => $y['basladi'] ?? date('c'), 'gonderildi' => date('c'), 'cevap' => $c, 'duzeltme' => [], 'puan' => []]);
    if (!json_yaz($yol, $y)) ret('Gönderilemedi. Lütfen tekrar deneyin.', 500);
    tamam(['sonuc' => sonuc_gorunumu($id, $o, $test, $y)]);
}
if ($islem === 'duzelt') {                 // yanlış ya da boş soruya bir düzeltme hakkı (düzeltilen soru yarım puan getirir)
    if (!$yapildi) ret('Önce testi bitirin.', 409);
    if (bitti_mi($o)) ret('Testin süresi doldu; doğru cevaplar artık açık.', 403);
    $s = (string)(int)($_POST['soru'] ?? 0);
    $soru = $test['sorular'][(int)$s - 1] ?? null;
    if (!$soru || tip($soru) === 'acik') ret('Bu soruda düzeltme yapılamaz.');
    $h = cevap_temiz($soru, (string)($_POST['cevap'] ?? ''));
    if ($h === null || $h === '') ret('Geçersiz cevap.');
    if (soru_durumu($soru, $y, $s) === 'dogru') ret('Bu soru zaten doğru.', 409);
    if (isset($y['duzeltme'][$s])) ret('Bu sorudaki düzeltme hakkınızı kullandınız.', 409);
    if (kisa_duz($y['cevap'][$s] ?? '') === kisa_duz($h)) ret('İlk cevabınızdan farklı bir cevap verin.');
    // beklenen söz geçiyor ama fazlası var: hak harcanmasın
    if (tip($soru) === 'kisa' && kisa_sonuc($soru, $h) === 'yakin') ret('Yalnızca istenen cevabı yaz; başka bir şey ekleme. Düzeltme hakkın duruyor.');
    if (soru_durumu($soru, $y, $s) === 'bekliyor') ret('Bu cevabın değerlendiriliyor.', 409);
    $y['duzeltme'][$s] = $h;
    $y = degerlendir($test, $y);
    if (!json_yaz($yol, $y)) ret('Kaydedilemedi.', 500);
    tamam(['sonuc' => sonuc_gorunumu($id, $o, $test, $y)]);
}
ret('Geçersiz istek.');
