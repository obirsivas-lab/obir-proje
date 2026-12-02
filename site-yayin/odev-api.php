<?php
// Öğrenci / veli tarafı: oturumdaki öğrencinin ödevleri. Başka öğrencinin bilgisi hiçbir zaman dönmez.
// Online testte doğru şıklar tarayıcıya test bitmeden gitmez; puanlama burada yapılır.
require __DIR__ . '/_odev-ortak.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') cevap(['ok' => false, 'mesaj' => 'Geçersiz istek.'], 405);
$ogr = oturum_ogrenci($_POST['oturum'] ?? '');
$yeniOturum = oturum_tazele($_POST['oturum']);     // öğrenci testteyken oturum süresi dolmasın
$oid  = (string)($ogr['oid'] ?? '');
$grup = (string)($ogr['grup'] ?? '');
if (!preg_match('/^[a-f0-9]{24}$/', $oid)) cevap(['ok' => true, 'acik' => false]);

$k = odev_klasor();
$depo = json_oku($k . '/odevler.json', ['odevler' => []]);
if (!is_array($depo)) cevap(['ok' => false, 'mesaj' => 'Ödevler şu an okunamıyor. Lütfen biraz sonra tekrar deneyin.'], 503);
$odevler = $depo['odevler'] ?? [];

function tamam(array $v) { global $yeniOturum; cevap(['ok' => true] + $v + ($yeniOturum ? ['oturum' => $yeniOturum] : [])); }
function ret($m, $kod = 400) { cevap(['ok' => false, 'mesaj' => $m], $kod); }
function grubunda($o, $grup) { return $grup !== '' && in_array($grup, $o['grup'] ?? [], true); }
function bitti_mi($o) { return time() >= (int)strtotime($o['bitis'] ?? '1970-01-01'); }
function yanit_yolu($id, $oid) { return odev_klasor() . '/yanit/' . $id . '/' . $oid . '.json'; }

// Ödev öğrencinin mi? Süre bittiyse yalnız ödev verildiğinde listede olanlar sayılır (sonradan kayıt olan eski ödevlerden sorumlu değil).
function sorumlu($o, $oid, $grup, $gecti) {
    return in_array($oid, $o['uyeler'] ?? [], true) || (!$gecti && grubunda($o, $grup));
}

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

$islem = (string)($_POST['islem'] ?? 'liste');

if ($islem === 'liste') {
    $bugun = date('Y-m-d');
    $kitap = []; $online = []; $program = []; $yildiz = []; $haftaDurum = [];
    foreach ($odevler as $id => $o) {
        $id = (string)$id;
        if (!preg_match('/^[a-z0-9-]{4,40}$/', $id) || ($o['verildi'] ?? '') > $bugun) continue;   // ileri tarihli ödev günü gelince görünür
        $ortak = ['id' => $id, 'ders' => $o['ders'] ?? '', 'not' => $o['not'] ?? '', 'verildi' => $o['verildi'] ?? ''];
        if (($o['tur'] ?? '') === 'kitap') {
            $kontrol = json_oku($k . '/kitap/' . $id . '.json', []);
            $durum = is_array($kontrol) ? ($kontrol[$oid] ?? null) : null;
            if ($durum === null && !sorumlu($o, $oid, $grup, ($o['kontrol'] ?? '') < $bugun)) continue;
            $kitap[] = $ortak + ['kitap' => $o['kitap'] ?? '', 'bolum' => $o['bolum'] ?? '', 'kontrol' => $o['kontrol'] ?? '', 'durum' => $durum];
            $yildiz = array_merge($yildiz, yildiz_kitap($id, $o['kontrol'] ?? '', $o['kitap'] ?? '', $durum));
            if ($durum !== 'gelmedi' && tarih_mi($o['kontrol'] ?? '')) $haftaDurum[pazartesi($o['kontrol'])][] = $durum === null ? null : ($durum === 'yapti' ? 1 : 0);
        } elseif (($o['tur'] ?? '') === 'online') {
            $y = json_oku(yanit_yolu($id, $oid), []);
            if (!is_array($y)) $y = [];
            if (empty($y['gonderildi']) && !sorumlu($o, $oid, $grup, bitti_mi($o))) continue;
            $r = $ortak + ['baslik' => $o['baslik'] ?? '', 'soru' => (int)($o['soru'] ?? 0), 'bitis' => $o['bitis'] ?? ''];
            if (!empty($y['gonderildi'])) $r += ['durum' => 'yapildi', 'dogru' => $y['dogru'], 'yarim' => $y['yarim'], 'yanlis' => $y['yanlis'], 'bos' => $y['bos'],
                                                 'bekliyorPuan' => $y['bekliyor'], 'yuzde' => $y['yuzde'], 'duzeltilen' => (int)($y['duzeltilen'] ?? 0)];
            elseif (bitti_mi($o)) $r += ['durum' => 'suresi'];
            else $r += ['durum' => 'bekliyor', 'isaretli' => count($y['taslak'] ?? [])];
            $online[] = $r;
            if (!empty($y['gonderildi'])) {
                // eski kayıtta düzeltme hatası sayısı yoksa test bir kez okunur
                $tst = !isset($y['duzHata']) && (int)($y['duzeltilen'] ?? 0) > 0 ? json_oku($k . '/test/' . $id . '.json', null) : null;
                $yildiz = array_merge($yildiz, yildiz_test($id, $r['bitis'], $r['baslik'], $y, $tst));
            }
            if (preg_match('/^\d{4}-\d{2}-\d{2}/', $r['bitis'])) $haftaDurum[pazartesi($r['bitis'])][] = ['yapildi' => 1, 'suresi' => 0, 'bekliyor' => null][$r['durum']];
        } elseif (($o['tur'] ?? '') === 'program') {
            $sonuc = json_oku($k . '/program/' . $id . '.json', []);
            $y = is_array($sonuc) ? ($sonuc[$oid] ?? null) : null;
            if ($y === null && !program_sahibi($o, $oid, $grup)) continue;
            $gunler = hafta_sonu($o['hafta'] ?? '') >= $bugun ? json_oku($k . '/programgun/' . $id . '.json', []) : [];
            $program[] = $ortak + ['gunler' => is_array($gunler) ? (object)$gunler : (object)[], 'baslik' => $o['baslik'] ?? '', 'hafta' => $o['hafta'] ?? '', 'sayfa' => $o['sayfa'] ?? [],
                                   'bireysel' => !empty($o['bireysel']), 'sonuc' => $y];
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
    usort($kitap, function ($a, $b) { return strcmp($b['kontrol'] . $b['id'], $a['kontrol'] . $a['id']); });
    usort($online, function ($a, $b) { return strcmp($b['bitis'] . $b['id'], $a['bitis'] . $a['id']); });
    foreach ($program as $x) $yildiz = array_merge($yildiz, yildiz_program($x['id'], $x['hafta'], $x['baslik'], $x['sonuc']));
    $yildiz = array_merge($yildiz, yildiz_hafta($haftaDurum, $bugun));
    // kim: bu cihazda hangi yıldızların kutlandığını öğrenci başına ayırmak için (kimliği açığa vermez)
    tamam(['acik' => $grup !== '' || $kitap || $online || $program, 'bugun' => $bugun, 'kitap' => $kitap, 'online' => $online, 'program' => $program,
           'yildiz' => ['kim' => substr(hash('sha256', 'obir-yildiz|' . $oid), 0, 12), 'kalemler' => $yildiz]] + ders_ve_devam($oid, $grup));
}

// ---- bundan sonrası tek bir online testle ilgili ----
$id = (string)($_POST['id'] ?? '');
$o = preg_match('/^[a-z0-9-]{4,40}$/', $id) ? ($odevler[$id] ?? null) : null;
if (!$o || ($o['tur'] ?? '') !== 'online' || ($o['verildi'] ?? '') > date('Y-m-d')) ret('Ödev bulunamadı.', 404);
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
