<?php
// Canlı yarışma servisi. Yarışmacı öğrenci (oturum anahtarıyla) ya da öğretmendir (çerezle; öğrenci yarışmasında misafir, provada yarışmacı).
// Soru metni yalnız sırası gelince, doğru cevap ve çözüm yalnız süre bitince gönderilir. Diğer yarışmacıların kimliği gönderilmez (yalnız ad + oda sıra numarası).
require __DIR__ . '/_personel-ortak.php';
require_once __DIR__ . '/_yarisma.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') pdur('Geçersiz istek.', 405);
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 20000) pdur('Geçersiz istek.', 413);
$islem = (string)($_POST['islem'] ?? ''); $yeni = null; $nabiz = null;
if (isset($_POST['oturum'])) {
    $ogr = oturum_ogrenci($_POST['oturum']);
    $yeni = oturum_tazele($_POST['oturum'], $ogr);
    $hoca = false; $kim = (string)($ogr['oid'] ?? ''); $grup = (string)($ogr['grup'] ?? ''); $yonet = false;
    if (!preg_match('/^[a-f0-9]{24}$/', $kim)) pdur('Yarışma bulunamadı.', 404);
} else {
    if (($_SERVER['HTTP_X_OBIR'] ?? '') !== '1') pdur('Geçersiz istek.', 400);
    $ben = personel();
    $hoca = true; $kim = 'p-' . $ben['pid']; $grup = ''; $yonet = rol($ben, 'yonetim');
}
function ytamam(array $v) { global $yeni, $nabiz; if ($nabiz !== null) yr_nabiz_at($nabiz); cevap(['ok' => true] + $v + ($yeni ? ['oturum' => $yeni] : [])); }

$L = yr_liste();
if (!is_array($L)) pdur('Yarışma şu an açılamıyor.', 503);
$gorur = function ($y) use ($hoca, $grup) { return empty($y['iptal']) && ($hoca || (empty($y['prova']) && $grup !== '' && in_array($grup, $y['gruplar'], true))); };
$bilgi = function ($id, $y) {
    $t = yr_an($y); $e = yr_evre($y, $t);
    return ['id' => (string)$id, 'baslik' => $y['baslik'], 'sinif' => $y['sinif'], 'prova' => !empty($y['prova']), 'soru' => count($y['sure']) ?: (int)($y['soru'] ?? 0), 'dk' => (int)ceil(yr_sure($y) / 60000) ?: (int)($y['dk'] ?? 0), 'hazir' => yr_hazir($y),
            'bas' => substr($y['bas'], 0, 16), 'kalan' => -$t, 'kapi' => YR_KAPI, 'durdu' => !empty($y['durdu']), 'evre' => $e[0], 'no' => $e[1]];
};

// ---- sekme: sıradaki ya da süren yarışma ----  Öğrenci bütün sınıfların ilanını görür (kullanıcı kararı 2026-12-13), odaya yalnız kendi sınıfınınkinden girer ($gorur)
if ($islem === 'ozet') {
    $l = []; $ilan = [];
    foreach ($L as $id => $y) {
        if ($gorur($y) && yr_an($y) < yr_sure($y) + (yr_hazir($y) ? YR_SON * 1000 : 0)) $l[] = $bilgi($id, $y);
        elseif (!$hoca && empty($y['iptal']) && empty($y['prova']) && yr_an($y) < yr_sure($y)) $ilan[] = ['sinif' => $y['sinif'], 'bas' => substr($y['bas'], 0, 16), 'kalan' => -yr_an($y), 'soru' => count($y['sure']) ?: (int)($y['soru'] ?? 0)];
    }
    usort($l, function ($a, $b) { return $a['kalan'] <=> $b['kalan']; });
    if ($hoca) ytamam(['yarisma' => $l]);
    foreach (array_slice($l, 1) as $y) $ilan[] = ['sinif' => $y['sinif'], 'bas' => $y['bas'], 'kalan' => $y['kalan'], 'soru' => $y['soru'], 'benim' => true];
    usort($ilan, function ($a, $b) { return $a['kalan'] <=> $b['kalan']; });
    ytamam(['yarisma' => $l[0] ?? null, 'ilanlar' => $ilan]);
}

// ---- yönetim ----
if (strncmp($islem, 'yon_', 4) === 0) {
    if (!$yonet) pdur('Bu bölüm için yetkiniz yok.', 403);
    $id = (string)($_POST['id'] ?? '');
    if ($islem === 'yon_liste') {
        $l = [];
        foreach ($L as $i => $y) $l[] = $bilgi($i, $y) + ['iptal' => !empty($y['iptal']), 'gruplar' => array_map('grup_adi', $y['gruplar'])];
        usort($l, function ($a, $b) { return strcmp($b['bas'], $a['bas']); });
        ytamam(['yarismalar' => $l]);
    }
    if (!isset($L[$id])) pdur('Yarışma bulunamadı.', 404);
    if ($islem === 'yon_rapor') {
        $y = $L[$id]; $d = yr_durum($id);
        if (!is_array($d)) pdur('Cevaplar okunamadı.', 503);
        $e = yr_evre($y, yr_an($y)); $s = yr_sonuc_hesapla($y, $d); $sor = [];
        $sl = json_oku(yr_yol($id . '.soru.json'), []);
        foreach ($y['sure'] as $i => $_) {
            $x = ['ders' => $y['ders'][$i], 'konu' => $sl[$i]['konu'] ?? '', 'zorluk' => $sl[$i]['zorluk'] ?? '', 'ozel' => $y['ozel'][$i], 'anahtar' => $y['dogru'][$i], 'sik' => [], 'toplam' => 0];
            foreach ($d['k'] ?? [] as $k) if ($k['tip'] === 'y' && ($k['gs'] ?? 0) > 0) { $c = $k['c'][$i][0] ?? '-'; $x['sik'][$c] = ($x['sik'][$c] ?? 0) + 1; $x['toplam']++; }
            $sor[] = $x;
        }
        $tam = [];
        if (empty($y['prova'])) foreach (portal_ogrenciler() as $o) if (!empty($o['oid'])) $tam[$o['oid']] = $o['ad'];
        foreach (kadro() as $p => $k) $tam['p-' . $p] = $k['ad'];
        $ks = []; $gelmeyen = [];
        foreach ($s['kisi'] as $k => $x) $ks[] = ['ad' => $tam[$k] ?? $x['ad'], 'd' => $x['d'], 'gs' => $x['gs'], 'y' => array_sum(array_column($x['kalem'], 1))];
        if (empty($y['prova'])) foreach ($y['gruplar'] as $g) foreach (grup_listesi($g) as $o => $a) if (!isset($s['kisi'][$o])) $gelmeyen[] = $a;
        ytamam(['bitti' => $e[0] === 'son', 'toplam' => $s['toplam'], 'hedef' => $s['hedef'], 'tuttu' => $s['tuttu'], 'kisiler' => $ks, 'sorular' => $sor, 'gelmeyen' => $gelmeyen]);
    }
    $kl = yr_kilit();
    if (!$kl) pdur('Kaydedilemedi. Lütfen tekrar deneyin.', 500);
    $L = yr_liste();
    if (!is_array($L) || !isset($L[$id])) pdur('Yarışma bulunamadı.', 404);
    $y = $L[$id]; $basladi = yr_hazir($y) && yr_an($y) >= 0; $bitti = yr_hazir($y) && yr_bitti($y) && empty($y['prova']); $sifirla = false;
    if ($islem === 'yon_saat') {                  // ertele / öne al. Başlamış yarışma yeniden planlanırsa cevaplar silinir.
        $b = (string)($_POST['bas'] ?? ''); $z = strtotime($b);
        if (!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/', $b) || !$z || $z < time() || $z > time() + 120 * 86400) pdur('İleri bir gün ve saat seçin.', 422);
        if ($bitti && empty($y['iptal'])) pdur('Biten yarışmanın saati değiştirilemez; yıldızlar dağıtıldı.', 409);
        if ($basladi && ($_POST['onay'] ?? '') !== '1') pdur('Yarışma başlamış. Yeniden planlanırsa verilen cevaplar silinir.', 409, ['onay' => true]);
        $y['bas'] = $b . ':00'; $sifirla = true;
    } elseif ($islem === 'yon_hemen') {           // yalnız prova: 1 dakika sonra başlar
        if (empty($y['prova'])) pdur('Yalnız prova hemen başlatılabilir.', 409);
        $y['bas'] = date('Y-m-d\TH:i:s', time() + 60); $sifirla = true;
    } elseif ($islem === 'yon_durdur') {
        if (!$basladi || yr_bitti($y)) pdur('Yalnız süren yarışma durdurulabilir.', 409);
        if (empty($y['durdu'])) $y['durdu'] = yr_simdi();
    } elseif ($islem === 'yon_devam') {
        if (!empty($y['durdu'])) { $y['kayma'] = (int)($y['kayma'] ?? 0) + yr_simdi() - (int)$y['durdu']; unset($y['durdu']); yr_nabiz_at($id, true); }
    } elseif ($islem === 'yon_iptal') {
        if ($bitti) pdur('Biten yarışma iptal edilemez; yıldızlar dağıtıldı.', 409);
        $y['iptal'] = true;
    } else pdur('Bilinmeyen işlem.');
    if ($sifirla) {
        unset($y['durdu'], $y['kayma'], $y['iptal'], $y['kesinti']);
        $y['tur'] = (int)($y['tur'] ?? 0) + 1;    // açık ekranlar yarışmanın baştan kurulduğunu bundan anlar
        foreach (['.durum.json', '.sonuc.json', '.nabiz'] as $u) @unlink(yr_yol($id . $u));
    }
    $L[$id] = $y;
    $ok = json_yaz(yr_yol('liste.json'), $L);
    kilit_ac($kl);
    if (!$ok) pdur('Kaydedilemedi. Lütfen tekrar deneyin.', 500);
    ytamam(['yarisma' => $bilgi($id, $y)]);
}

// ---- oda ----
$id = (string)($_POST['id'] ?? ''); $y = $L[$id] ?? null;
if (!$y || !$gorur($y)) pdur('Bu yarışma artık açık değil.', 404, ['kapandi' => true]);
$y = yr_koru($id);                                     // site kesilip geldiyse yarışma saati kesildiği yere alınır
if (!$y) pdur('Yarışma şu an okunamıyor.', 503);
$nabiz = $id;
$yarisir = !$hoca || !empty($y['prova']);                // misafir öğretmen izler ve tepki verir, sıralamaya girmez
$t = yr_an($y); [$evre, $no, $ebas, $eson] = yr_evre($y, $t);
if ($evre === 'kapali') ytamam(['evre' => 'kapali', 'kalan' => $eson - $t]);
if ($t > yr_sure($y) + YR_SON * 1000) pdur('Bu yarışma bitti.', 404, ['kapandi' => true]);
$d = yr_durum($id);
if (!is_array($d)) pdur('Yarışma şu an okunamıyor.', 503);

// odaya giriş ve "bu soruyu gördü" kaydı: kişi başına, soru başına bir yazma
$gor = in_array($evre, ['soru', 'kontrol', 'sonuc'], true) ? $no : -1;
if ($evre !== 'son' && (!isset($d['k'][$kim]) || $gor > $d['k'][$kim]['gn'])) {
    $adlar = [];
    if (!isset($d['k'][$kim])) {
        if ($hoca) { foreach (kadro() as $p => $x) if (!empty($x['aktif'])) $adlar['p-' . $p] = $x['ad']; }
        else { foreach (portal_ogrenciler() as $o) if (in_array($o['grup'] ?? '', $y['gruplar'], true) && !empty($o['oid'])) $adlar[$o['oid']] = $o['ad']; }
        $adlar = yr_adlar($adlar);
    }
    $d = yr_degistir($id, function (&$d) use ($kim, $gor, $hoca, $yarisir, $adlar) {
        if (!isset($d['k'][$kim])) $d['k'][$kim] = ['no' => count($d['k'] ?? []), 'ad' => ($adlar[$kim] ?? '?') . ($hoca ? ' Hoca' : ''), 'tip' => $yarisir ? 'y' : 'h', 'gs' => 0, 'gn' => -1, 'c' => []];
        if ($gor > $d['k'][$kim]['gn']) { $d['k'][$kim]['gn'] = $gor; $d['k'][$kim]['gs']++; }
    });
    if (!is_array($d)) pdur('Kaydedilemedi. Lütfen tekrar deneyin.', 503);
}

if ($islem === 'cevap') {
    $s = (string)($_POST['sik'] ?? ''); $n = (int)($_POST['no'] ?? -1);
    if (!$yarisir) pdur('Öğretmenler soruları yalnız izler.', 403);
    $acik = $evre === 'soru' || ($evre === 'kontrol' && $t - $ebas <= YR_GEC);
    if (!$acik || $n !== $no || !preg_match('/^[A-E]$/', $s) || ord($s) - 65 >= $y['sik'][$no]) ytamam(['alindi' => false]);
    $z = $evre === 'soru' ? $t - $ebas : $y['sure'][$no] * 1000;
    $r = yr_degistir($id, function (&$d) use ($kim, $no, $s, $z) {
        if (($d['k'][$kim]['c'][$no][0] ?? '') === $s) return false;
        $d['k'][$kim]['c'][$no] = [$s, $z];
    });
    if (!is_array($r)) pdur('Kaydedilemedi.', 503);
    ytamam(['alindi' => true, 'no' => $no, 'sik' => $s]);
}
if ($islem === 'tepki') {
    $tp = (string)($_POST['t'] ?? ''); $kime = $_POST['kime'] ?? null;
    if (!in_array($evre, ['bekle', 'sonuc', 'son'], true) || !in_array($tp, YR_TEPKI, true)) ytamam(['alindi' => false]);
    yr_degistir($id, function (&$d) use ($kim, $tp, $kime) {
        $z = yr_simdi();
        if (!isset($d['k'][$kim]) || $z - ($d['tz'][$kim] ?? 0) < 1200) return false;
        $h = $d['k'][$kim]['no'];
        if ($kime !== null) {                     // arkadaşa yalnız alkış gider
            $h = (int)$kime; $tp = 'alkis';
            if ($h < 0 || $h >= count($d['k'])) return false;
        }
        $d['tz'][$kim] = $z; $d['tp'][$h] = [$tp, $z];
    });
    ytamam(['alindi' => true]);
}
if ($islem !== 'durum') pdur('Bilinmeyen işlem.');

$acilan = $evre === 'bekle' ? -1 : ($evre === 'sonuc' ? $no : $no - 1);
$K = yr_puan($y, $d, $acilan); $oyn = []; $hocalar = []; $tps = []; $simdi = yr_simdi();
foreach ($K as $p) {
    $c = $gor >= 0 ? ($d['k'][$p['key']]['c'][$no][0] ?? null) : null;
    $o = ['i' => $p['no'], 'ad' => $p['ad'], 'd' => $p['d'], 'y' => $p['alt'] + intdiv($p['d'], YR_HERKAC)];
    if ($c !== null) $o['s'] = 1;                                   // işaretledi (hangi şık olduğu gönderilmez)
    if ($evre === 'sonuc') $o['r'] = $c === $y['dogru'][$no] ? 1 : 0;
    $oyn[] = $o;
}
foreach ($d['k'] ?? [] as $x) if ($x['tip'] === 'h') $hocalar[] = ['i' => $x['no'], 'ad' => $x['ad']];
foreach ($d['tp'] ?? [] as $i => $x) if ($simdi - $x[1] < 12000) $tps[] = [(int)$i, $x[0], $x[1]];
$v = ['evre' => $evre, 'no' => $no, 'kalan' => $eson - $t, 'boy' => $eson - $ebas, 'durdu' => !empty($y['durdu']), 'tur' => (int)($y['tur'] ?? 0), 'adet' => count($y['sure']),
      'baslik' => $y['baslik'], 'prova' => !empty($y['prova']), 'ben' => $d['k'][$kim]['no'] ?? -1, 'misafir' => !$yarisir, 'oyuncular' => $oyn, 'hocalar' => $hocalar, 'tepki' => $tps,
      'toplam' => array_sum(array_column($K, 'd')), 'hedef' => yr_hedef($y, $K)];
if ($gor >= 0) {
    $v['cevabim'] = $d['k'][$kim]['c'][$no][0] ?? null;
    $metin = ($_POST['var'] ?? '') !== (string)$no; $coz = $evre === 'sonuc' && ($_POST['coz'] ?? '') !== (string)$no;
    if ($metin || $coz) {
        $s = json_oku(yr_yol($id . '.soru.json'), [])[$no] ?? null;
        if (!$s) pdur('Soru okunamadı.', 503);
        if ($metin) $v['soru'] = ['ders' => $y['ders'][$no], 'ozel' => $y['ozel'][$no], 'metin' => $s['metin'], 'gorsel' => $s['gorsel'], 'kok' => $s['kok'], 'sec' => $s['sec']];
        if ($coz) $v['cozum'] = $s['cozum'];
    }
    if ($evre === 'sonuc') $v['dogru'] = $y['dogru'][$no];
}
if ($evre === 'son') {
    $s = yr_sonuc($id, $y);
    if (!$s) pdur('Sonuçlar hazırlanıyor.', 503);
    $v['kazanc'] = $s['kisi'][$kim] ?? null; $v['tuttu'] = $s['tuttu'];
}
ytamam($v);
