<?php
// Finans servisi (yonetim.html > Finans). Varsayılan RET: önce oturum, sonra kişi bazlı finans yetkisi, sonra işlem bazlı izin.
// Deneme döneminde (2026-12-22'den) K12net esastır: buradaki veri K12net'ten aktarılan kopyadır, yalnız okunur.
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
// giris: yalnız tek öğrencinin kaydı; öğrenciler arası toplam ya da toplu tutar listesi YOK.
const FINANS_ISLEM = [
    'durum' => 'giris', 'ogrenci_ara' => 'giris', 'ogrenci' => 'giris',
    'tahsilat_yaz' => 'giris', 'makbuz' => 'giris',
    'ozet' => 'tam', 'geciken' => 'tam', 'hatirlatma_yaz' => 'tam', 'tahsilat_iptal' => 'tam', 'eslesme' => 'tam',
];
if (!isset(FINANS_ISLEM[$islem])) pdur('Geçersiz istek.', 400);
if (FINANS_ISLEM[$islem] === 'tam' && $yetki !== 'tam') pdur('Bu bölüme erişiminiz yok.', 403);

// yüklü eğitim yılları, yeniden eskiye ("2026-2027" ...)
function fin_yillar() {
    $l = [];
    foreach (glob(finans_klasor() . '/*.json') ?: [] as $y) if (preg_match('/^(\d{4}-\d{4})\.json$/', basename($y), $m)) $l[] = $m[1];
    rsort($l);
    return $l;
}
function fin_veri($yil) {
    if (!in_array($yil, fin_yillar(), true)) pdur('Bu eğitim yılının verisi yok.', 404);
    $v = json_oku(finans_klasor() . '/' . $yil . '.json', null);
    if (!is_array($v) || !is_array($v['sozlesmeler'] ?? null)) pdur('Finans verisi şu an okunamıyor.', 503);
    return $v;
}
// Portalda alınan tahsilatlar (deneme dönemi: K12net'e de girilir). K12 aktarımı bu dosyayı ezmez: obir-finans/<yil>-giris.json
function fin_yazi($v, $n) { if (!is_string($v)) return ''; $v = trim(preg_replace('/[\x00-\x1F]+/', ' ', $v)); return preg_match('/^.{0,' . $n . '}/us', $v, $m) ? $m[0] : ''; }
const FIN_KASA = ['nakit', 'pos', 'iban-m', 'iban-b', 'iban-r'];
function fin_giris_yol($yil) { return finans_klasor() . '/' . $yil . '-giris.json'; }
function fin_giris_oku($yil) {
    $x = json_oku(fin_giris_yol($yil), ['sonNo' => 0, 'makbuzlar' => []]);
    if (!is_array($x)) pdur('Tahsilat kayıtları şu an okunamıyor.', 503);
    return $x;
}
// Portal makbuzlarını K12 aktarımıyla eşleştirir; K12'de karşılığı olmayanları taksitlere uygular.
// durum: k12 (aktarımda var) | bekliyor (aktarımdan sonra alınmış) | eksik (aktarım tarihinden önce alınmış ama K12'de yok)
function fin_uygula(array $v, array $giris) {
    $kul = []; $esl = [];
    $akt = substr((string)($v['olusturma'] ?? ''), 0, 10);
    $szI = [];
    foreach ($v['sozlesmeler'] as $i => $s) $szI[$s['id']] = $i;
    foreach ($giris['makbuzlar'] ?? [] as $m) {
        if (!empty($m['iptal'])) { $esl[$m['no']] = ['durum' => 'iptal']; continue; }
        $top = round(array_sum(array_column($m['satirlar'], 'tutar')), 2);
        $bul = (($m['eslesmeYok'] ?? '') === ($v['olusturma'] ?? '-')) ? null : fin_esles($v, $m['oid'], $top, $m['tarih'], $kul);
        if ($bul !== null) { $kul[$bul] = $m['no']; $esl[$m['no']] = ['durum' => 'k12', 'k12' => $v['tahsilatlar'][$bul]['makbuz'] ?? '']; continue; }
        $esl[$m['no']] = ['durum' => ($akt && $m['tarih'] < $akt) ? 'eksik' : 'bekliyor'];
        foreach ($m['dagilim'] as $d) {
            if (!isset($szI[$d['soz']])) continue;
            $s = &$v['sozlesmeler'][$szI[$d['soz']]];
            foreach ($s['taksitler'] as &$tk) if ((int)$tk['no'] === (int)$d['taksitNo']) { $tk['odenen'] = round($tk['odenen'] + $d['tutar'], 2); $tk['kalan'] = round($tk['kalan'] - $d['tutar'], 2); }
            unset($tk);
            $s['kalan'] = round($s['kalan'] - $d['tutar'], 2);
            unset($s);
        }
        $v['tahsilatlar'][] = ['satirlar' => $m['satirlar'], 'id' => 'p-' . $m['no'], 'makbuz' => $m['no'], 'soz' => $m['dagilim'][0]['soz'] ?? '', 'oid' => $m['oid'], 'tarih' => $m['tarih'], 'tutar' => $top,
            'kasa' => count($m['satirlar']) === 1 ? $m['satirlar'][0]['kasa'] : 'karma', 'aciklama' => $m['aciklama'] ?? '', 'alan' => $m['alan'] ?? '', 'portal' => true];
    }
    return [$v, $esl, $kul];
}
// aynı öğrenci, aynı tutar, ±3 gün içindeki, henüz eşleşmemiş K12 tahsilatı (tarihi en yakın olan)
function fin_esles(array $v, $oid, $top, $tarih, array $kul) {
    $bul = null; $en = PHP_INT_MAX;
    foreach ($v['tahsilatlar'] ?? [] as $j => $t) {
        if (!empty($t['portal']) || isset($kul[$j]) || ($t['oid'] ?? '') !== $oid || abs(round((float)$t['tutar'], 2) - $top) > 0.009) continue;
        $f = abs(strtotime($t['tarih']) - strtotime($tarih));
        if ($f <= 3 * 86400 && $f < $en) { $en = $f; $bul = $j; }
    }
    return $bul;
}
// ödenmemiş taksitlere vadesi en eski olandan başlayarak dağıtır (fazla ödeme sonraki taksite geçer)
function fin_dagit(array $s, $tutar) {
    $l = []; $kal = round($tutar, 2);
    $tk = $s['taksitler'] ?? [];
    usort($tk, fn($a, $b) => strcmp($a['vade'], $b['vade']) ?: $a['no'] <=> $b['no']);
    foreach ($tk as $t) {
        if ($kal <= 0.009) break;
        if ((float)$t['kalan'] <= 0.009) continue;
        $x = round(min($kal, (float)$t['kalan']), 2);
        $l[] = ['soz' => $s['id'], 'taksitNo' => (int)$t['no'], 'vade' => $t['vade'], 'tutar' => $x];
        $kal = round($kal - $x, 2);
    }
    return [$l, $kal];
}
$yillar = fin_yillar();
$yil = (string)($g['yil'] ?? ($yillar[0] ?? ''));
$bugun = date('Y-m-d');
$para = fn($x) => round((float)$x, 2);

if ($islem === 'durum') {
    $son = null;
    if ($yillar) { $v = json_oku(finans_klasor() . '/' . $yillar[0] . '.json', null); if (is_array($v)) $son = ['olusturma' => $v['olusturma'] ?? '', 'yuklenme' => $v['yuklenme'] ?? '', 'kaynak' => $v['kaynak'] ?? '']; }
    cevap(['ok' => true, 'yetki' => $yetki, 'hazir' => (bool)$yillar, 'yillar' => $yillar, 'veri' => $son]);
}
if (!$yillar) pdur('Finans verisi henüz yüklenmedi.', 503);
$v = fin_veri($yil);
$giris = fin_giris_oku($yil);
[$v, $esl, $k12Esl] = fin_uygula($v, $giris);
$ogr = $v['ogrenciler'] ?? [];
$kasaAd = ['karma' => 'Karma (birden çok)'];
foreach ($v['kasalar'] ?? [] as $k) $kasaAd[$k['id']] = $k['ad'];
$ogrAd = fn($oid) => $ogr[$oid]['ad'] ?? '?';
$meta = ['yil' => $yil, 'yillar' => $yillar, 'olusturma' => $v['olusturma'] ?? '', 'yuklenme' => $v['yuklenme'] ?? '', 'bugun' => $bugun];

// sözleşmenin vadesi geçmiş, ödenmemiş taksitleri
function fin_geciken(array $s, $bugun) {
    $l = [];
    if (($s['durum'] ?? '') !== 'aktif') return $l;
    foreach ($s['taksitler'] ?? [] as $t) if (($t['vade'] ?? '9') < $bugun && (float)($t['kalan'] ?? 0) > 0.009) $l[] = $t;
    return $l;
}

// Türkçe küçük harf (mbstring gerekmez): İ→i, I→ı
function fin_kucuk($s) { return strtolower(strtr($s, ['İ' => 'i', 'I' => 'ı', 'Ş' => 'ş', 'Ğ' => 'ğ', 'Ü' => 'ü', 'Ö' => 'ö', 'Ç' => 'ç'])); }
if ($islem === 'ogrenci_ara') {
    $q = fin_kucuk(trim((string)($g['q'] ?? '')));
    if (!preg_match('/^.{2,}$/u', $q) && !ctype_digit($q)) cevap(['ok' => true, 'liste' => []] + $meta);
    $l = [];
    foreach ($ogr as $oid => $o) {
        $ad = fin_kucuk((string)($o['ad'] ?? ''));
        if (ctype_digit($q) ? (string)($o['no'] ?? '') === $q : str_contains($ad, $q)) $l[] = ['oid' => $oid, 'ad' => $o['ad'] ?? '', 'no' => $o['no'] ?? '', 'sinif' => $o['sinif'] ?? '', 'sube' => $o['sube'] ?? ''];
        if (count($l) >= 20) break;
    }
    usort($l, fn($a, $b) => strcmp($a['ad'], $b['ad']));
    cevap(['ok' => true, 'liste' => $l] + $meta);
}

if ($islem === 'ogrenci') {
    $oid = (string)($g['oid'] ?? '');
    if (!isset($ogr[$oid])) pdur('Öğrenci bulunamadı.', 404);
    $o = $ogr[$oid];
    $sz = array_values(array_filter($v['sozlesmeler'], fn($s) => ($s['oid'] ?? '') === $oid));
    $ids = array_column($sz, 'id');
    $th = array_values(array_filter($v['tahsilatlar'] ?? [], fn($t) => ($t['oid'] ?? '') === $oid || in_array($t['soz'] ?? '', $ids, true)));
    usort($th, fn($a, $b) => strcmp($b['tarih'] ?? '', $a['tarih'] ?? ''));
    $k12Ters = array_flip(array_map('strval', array_keys($k12Esl)));
    foreach ($th as $j => &$t) $t = ['tarih' => $t['tarih'] ?? '', 'tutar' => $para($t['tutar'] ?? 0), 'kasa' => $kasaAd[$t['kasa'] ?? ''] ?? ($t['kasa'] ?? ''), 'makbuz' => $t['makbuz'] ?? '', 'aciklama' => $t['aciklama'] ?? '', 'portal' => !empty($t['portal'])];
    unset($t);
    // bu öğrencinin portal makbuzları (K12'de karşılığı bulunanlar dahil, iptaller dahil)
    $pm = [];
    foreach ($giris['makbuzlar'] as $m) if ($m['oid'] === $oid) $pm[] = ['no' => $m['no'], 'tarih' => $m['tarih'], 'tutar' => $para(array_sum(array_column($m['satirlar'], 'tutar'))),
        'satirlar' => array_map(fn($x) => ['kasa' => $kasaAd[$x['kasa']] ?? $x['kasa'], 'tutar' => $para($x['tutar'])], $m['satirlar']), 'alan' => $m['alan'] ?? '', 'iptal' => $m['iptal'] ?? null] + ($esl[$m['no']] ?? []);
    usort($pm, fn($a, $b) => strcmp($b['no'], $a['no']));
    $iade = array_values(array_map(fn($x) => ['tarih' => $x['tarih'] ?? '', 'tutar' => $para($x['tutar'] ?? 0), 'aciklama' => $x['aciklama'] ?? ''],
        array_filter($v['iadeler'] ?? [], fn($x) => in_array($x['soz'] ?? '', $ids, true))));
    $szCevap = array_map(fn($s) => [
        'id' => $s['id'], 'tarih' => $s['tarih'] ?? '', 'durum' => $s['durum'] ?? '', 'aciklama' => $s['aciklama'] ?? '', 'indirimAciklama' => $s['indirimAciklama'] ?? '',
        'kalemler' => array_map(fn($k) => ['ad' => $k['ad'] ?? '', 'liste' => $para($k['liste'] ?? 0), 'indirim' => $para($k['indTutar'] ?? 0), 'net' => $para($k['net'] ?? 0)], $s['kalemler'] ?? []),
        'liste' => $para($s['liste'] ?? 0), 'indirim' => $para($s['indirim'] ?? 0), 'net' => $para($s['net'] ?? 0), 'iade' => $para($s['iade'] ?? 0), 'kalan' => $para($s['kalan'] ?? 0),
        'taksitler' => array_map(fn($t) => ['no' => $t['no'] ?? 0, 'vade' => $t['vade'] ?? '', 'tutar' => $para($t['tutar'] ?? 0), 'odenen' => $para($t['odenen'] ?? 0), 'kalan' => $para($t['kalan'] ?? 0)], $s['taksitler'] ?? []),
        'geciken' => $para(array_sum(array_map(fn($t) => $t['kalan'] ?? 0, fin_geciken($s, $bugun)))),
    ], $sz);
    cevap(['ok' => true, 'oid' => $oid, 'ogrenci' => ['ad' => $o['ad'] ?? '', 'no' => $o['no'] ?? '', 'sinif' => $o['sinif'] ?? '', 'sube' => $o['sube'] ?? '', 'okul' => $o['okul'] ?? '',
        'veliler' => array_map(fn($x) => ['ad' => $x['ad'] ?? '', 'yakinlik' => $x['yakinlik'] ?? '', 'wa' => $x['wa'] ?? ''], $o['veliler'] ?? [])],
        'sozlesmeler' => $szCevap, 'tahsilatlar' => $th, 'iadeler' => $iade, 'portal' => $pm,
        'kasalar' => array_map(fn($k) => ['id' => $k, 'ad' => $kasaAd[$k] ?? $k], FIN_KASA)] + $meta);
}

if ($islem === 'tahsilat_yaz') {
    // {yil, oid, soz, tarih, satirlar:[{kasa, tutar}], aciklama, istek}
    $oid = (string)($g['oid'] ?? ''); $sozId = (string)($g['soz'] ?? ''); $tarih = (string)($g['tarih'] ?? '');
    $istek = (string)($g['istek'] ?? '');
    if (!preg_match('/^[a-z0-9]{8,40}$/', $istek)) pdur('Geçersiz istek.');
    if (!tarih_mi($tarih) || $tarih > $bugun || $tarih < date('Y-m-d', strtotime('-60 days'))) pdur('Ödeme tarihi bugün ya da son 60 gün içinde olmalı.');
    $sat = [];
    foreach (is_array($g['satirlar'] ?? null) ? $g['satirlar'] : [] as $x) {
        $k = (string)($x['kasa'] ?? ''); $t = round((float)($x['tutar'] ?? 0), 2);
        if (!in_array($k, FIN_KASA, true)) pdur('Ödeme şeklini seçin.');
        if ($t <= 0 || $t > 1000000) pdur('Tutar geçersiz.');
        $sat[] = ['kasa' => $k, 'tutar' => $t];
    }
    if (!$sat || count($sat) > 5) pdur('En az bir ödeme satırı girin.');
    $top = round(array_sum(array_column($sat, 'tutar')), 2);
    $kl = kilitle();
    if (!$kl) pdur('Şu an kaydedilemiyor, tekrar deneyin.', 503);
    $giris = fin_giris_oku($yil);
    foreach ($giris['makbuzlar'] as $m) if (($m['istek'] ?? '') === $istek) { kilit_ac($kl); cevap(['ok' => true, 'no' => $m['no'], 'tekrar' => true]); }
    $v0 = fin_veri($yil);
    [$v2, , $kul2] = fin_uygula($v0, $giris);
    $s = null;
    foreach ($v2['sozlesmeler'] as $x) if ($x['id'] === $sozId && ($x['oid'] ?? '') === $oid) $s = $x;
    if (!$s) { kilit_ac($kl); pdur('Sözleşme bulunamadı.', 404); }
    if (($s['durum'] ?? '') !== 'aktif') { kilit_ac($kl); pdur('Sözleşme aktif değil.'); }
    $ben2 = fin_esles($v2, $oid, $top, $tarih, $kul2);
    if ($ben2 !== null && empty($g['ayniDegil'])) {
        $t = $v2['tahsilatlar'][$ben2]; kilit_ac($kl);
        pdur('K12 aktarımında bu öğrencinin ' . date('d.m.Y', strtotime($t['tarih'])) . ' tarihli aynı tutarda ödemesi var (makbuz ' . ($t['makbuz'] ?? '') . ').', 409, ['soru' => 'ayni']);
    }
    [$dag, $artan] = fin_dagit($s, $top);
    if ($artan > 0.009) { kilit_ac($kl); pdur('Tutar sözleşmenin kalan borcunu (' . number_format((float)$s['kalan'], 2, ',', '.') . ' TL) aşıyor.'); }
    $giris['sonNo'] = (int)($giris['sonNo'] ?? 0) + 1;
    $no = 'P' . substr($yil, 2, 2) . substr($yil, 7, 2) . '-' . str_pad((string)$giris['sonNo'], 4, '0', STR_PAD_LEFT);
    $giris['makbuzlar'][] = ['no' => $no, 'istek' => $istek, 'tarih' => $tarih, 'zaman' => date('c'), 'oid' => $oid, 'satirlar' => $sat, 'dagilim' => $dag,
        'aciklama' => fin_yazi($g['aciklama'] ?? '', 200), 'alan' => $ben['ad'] ?? $ben['pid'], 'alanPid' => $ben['pid']]
        + ($ben2 !== null ? ['eslesmeYok' => $v0['olusturma'] ?? ''] : []);
    if (is_file(fin_giris_yol($yil))) @copy(fin_giris_yol($yil), finans_klasor() . '/' . $yil . '-giris-onceki.json');
    $ok = json_yaz(fin_giris_yol($yil), $giris);
    kilit_ac($kl);
    if (!$ok) pdur('Kaydedilemedi. Tekrar deneyin.', 500);
    cevap(['ok' => true, 'no' => $no]);
}

if ($islem === 'tahsilat_iptal') {
    $no = (string)($g['no'] ?? ''); $neden = fin_yazi($g['neden'] ?? '', 200);
    if ($neden === '') pdur('İptal nedenini yazın.');
    $kl = kilitle();
    if (!$kl) pdur('Şu an kaydedilemiyor, tekrar deneyin.', 503);
    $giris = fin_giris_oku($yil); $bulundu = false;
    foreach ($giris['makbuzlar'] as &$m) if ($m['no'] === $no && empty($m['iptal'])) { $m['iptal'] = ['zaman' => date('c'), 'kim' => $ben['ad'] ?? $ben['pid'], 'neden' => $neden]; $bulundu = true; }
    unset($m);
    $ok = $bulundu && json_yaz(fin_giris_yol($yil), $giris);
    kilit_ac($kl);
    if (!$bulundu) pdur('Makbuz bulunamadı ya da zaten iptal.', 404);
    if (!$ok) pdur('Kaydedilemedi.', 500);
    cevap(['ok' => true]);
}

if ($islem === 'makbuz') {
    $no = (string)($g['no'] ?? '');
    $m = null;
    foreach ($giris['makbuzlar'] as $x) if ($x['no'] === $no) $m = $x;
    if (!$m) pdur('Makbuz bulunamadı.', 404);
    $o = $ogr[$m['oid']] ?? [];
    $sozId = $m['dagilim'][0]['soz'] ?? '';
    $s = null;
    foreach ($v['sozlesmeler'] as $x) if ($x['id'] === $sozId) $s = $x;
    $tkA = []; foreach ($s['taksitler'] ?? [] as $t) $tkA[(int)$t['no']] = $t;
    $odemeler = [];
    foreach ($v['tahsilatlar'] as $t) if (($t['soz'] ?? '') === $sozId || (!empty($t['portal']) && $t['oid'] === $m['oid'])) $odemeler[] = ['tarih' => $t['tarih'], 'tutar' => $para($t['tutar']), 'makbuz' => $t['makbuz'] ?? ''];
    usort($odemeler, fn($a, $b) => strcmp($a['tarih'], $b['tarih']));
    cevap(['ok' => true, 'makbuz' => ['no' => $m['no'], 'tarih' => $m['tarih'], 'zaman' => $m['zaman'], 'aciklama' => $m['aciklama'] ?? '', 'alan' => $m['alan'] ?? '', 'iptal' => $m['iptal'] ?? null,
            'satirlar' => array_map(fn($x) => ['kasa' => $kasaAd[$x['kasa']] ?? $x['kasa'], 'tutar' => $para($x['tutar'])], $m['satirlar']),
            'dagilim' => array_map(fn($d) => ['taksitNo' => $d['taksitNo'], 'vade' => $d['vade'], 'tutar' => $para($d['tutar']), 'taksit' => $para($tkA[(int)$d['taksitNo']]['tutar'] ?? 0), 'kalem' => $tkA[(int)$d['taksitNo']]['kalem'] ?? ''], $m['dagilim'])] + ($esl[$m['no']] ?? []),
        'ogrenci' => ['ad' => $o['ad'] ?? '', 'no' => $o['no'] ?? '', 'sinif' => $o['sinif'] ?? '', 'sube' => $o['sube'] ?? '', 'veli' => ($o['veliler'][0]['ad'] ?? ''), 'yakinlik' => ($o['veliler'][0]['yakinlik'] ?? '')],
        'sozlesme' => $s ? ['tarih' => $s['tarih'], 'net' => $para($s['net']), 'kalan' => $para($s['kalan']), 'iade' => $para($s['iade'] ?? 0),
            'kalanTaksit' => array_values(array_map(fn($t) => ['no' => $t['no'], 'vade' => $t['vade'], 'kalan' => $para($t['kalan'])], array_filter($s['taksitler'], fn($t) => $t['kalan'] > 0.009)))] : null,
        'odemeler' => $odemeler] + $meta);
}

if ($islem === 'eslesme') {
    // portal makbuzları ile K12 aktarımının karşılaştırması; ilk portal makbuzundan sonraki K12 tahsilatları portalda var mı?
    $ilk = null; $pl = [];
    foreach ($giris['makbuzlar'] as $m) {
        $z = substr((string)($m['zaman'] ?? $m['tarih']), 0, 10);
        $ilk = $ilk === null || $z < $ilk ? $z : $ilk;
        $pl[] = ['no' => $m['no'], 'tarih' => $m['tarih'], 'ad' => $ogrAd($m['oid']), 'tutar' => $para(array_sum(array_column($m['satirlar'], 'tutar')))] + ($esl[$m['no']] ?? []);
    }
    $yok = [];
    if ($ilk) foreach ($v['tahsilatlar'] as $j => $t) if (empty($t['portal']) && $t['tarih'] >= $ilk && !isset($k12Esl[$j])) $yok[] = ['tarih' => $t['tarih'], 'ad' => $ogrAd($t['oid'] ?? ''), 'tutar' => $para($t['tutar']), 'makbuz' => $t['makbuz'] ?? ''];
    cevap(['ok' => true, 'portal' => $pl, 'portaldaYok' => $yok, 'ilk' => $ilk] + $meta);
}

if ($islem === 'ozet') {
    $ay = substr($bugun, 0, 7);
    $T = ['sozlesme' => 0, 'pasif' => 0, 'liste' => 0, 'indirim' => 0, 'ciro' => 0, 'iade' => 0, 'tahsilat' => 0, 'kalan' => 0, 'geciken' => 0, 'gecikenOgr' => 0, 'buAy' => 0];
    $sev = []; $bek = []; $kasa = []; $aylik = [];
    $tahSoz = [];
    foreach ($v['tahsilatlar'] ?? [] as $t) {
        $T['tahsilat'] += $t['tutar'] ?? 0;
        $tahSoz[$t['soz'] ?? ''] = ($tahSoz[$t['soz'] ?? ''] ?? 0) + ($t['tutar'] ?? 0);
        foreach (!empty($t['satirlar']) ? $t['satirlar'] : [['kasa' => $t['kasa'] ?? 'belirsiz', 'tutar' => $t['tutar'] ?? 0]] as $x) $kasa[$x['kasa']] = ($kasa[$x['kasa']] ?? 0) + $x['tutar'];
        $a = substr($t['tarih'] ?? '', 0, 7); $aylik[$a] = ($aylik[$a] ?? 0) + ($t['tutar'] ?? 0);
    }
    foreach ($v['iadeler'] ?? [] as $x) $T['iade'] += $x['tutar'] ?? 0;
    foreach ($v['sozlesmeler'] as $s) {
        $T['ciro'] += $s['net'] ?? 0; $T['liste'] += $s['liste'] ?? 0; $T['indirim'] += $s['indirim'] ?? 0; $T['kalan'] += $s['kalan'] ?? 0;
        if (($s['durum'] ?? '') !== 'aktif') { $T['pasif']++; continue; }
        $T['sozlesme']++;
        $sv = $ogr[$s['oid'] ?? '']['sinif'] ?? '?';
        $r = &$sev[$sv];
        $r ??= ['kayit' => 0, 'ucretsiz' => 0, 'ciro' => 0, 'tahsilat' => 0, 'kalan' => 0, 'geciken' => 0];
        $r['kayit']++; if ((float)($s['net'] ?? 0) < 0.01) $r['ucretsiz']++;
        $r['ciro'] += $s['net'] ?? 0; $r['tahsilat'] += $tahSoz[$s['id']] ?? 0; $r['kalan'] += $s['kalan'] ?? 0;
        $gk = fin_geciken($s, $bugun);
        if ($gk) { $T['gecikenOgr']++; foreach ($gk as $t) { $T['geciken'] += $t['kalan']; $r['geciken'] += $t['kalan']; } }
        unset($r);
        foreach ($s['taksitler'] ?? [] as $t) {
            if ((float)($t['kalan'] ?? 0) <= 0.009 || ($t['vade'] ?? '') < $bugun) continue;
            $a = substr($t['vade'], 0, 7); $bek[$a] = ($bek[$a] ?? 0) + $t['kalan'];
        }
    }
    $T['buAy'] = $aylik[$ay] ?? 0;
    ksort($sev); ksort($bek); ksort($aylik);
    $seviye = [];
    foreach ($sev as $k => $r) { $u = $r['kayit'] - $r['ucretsiz']; $seviye[] = ['sinif' => $k, 'ucretli' => $u, 'ort' => $u ? $para($r['ciro'] / $u) : 0] + array_map($para, $r); }
    $kasaL = [];
    foreach ($kasa as $k => $x) $kasaL[] = ['ad' => $kasaAd[$k] ?? $k, 'tutar' => $para($x)];
    usort($kasaL, fn($a, $b) => $b['tutar'] <=> $a['tutar']);
    $son = $v['tahsilatlar'] ?? [];
    usort($son, fn($a, $b) => strcmp($b['tarih'] ?? '', $a['tarih'] ?? '') ?: (($b['makbuz'] ?? 0) <=> ($a['makbuz'] ?? 0)));
    $son = array_map(fn($t) => ['tarih' => $t['tarih'] ?? '', 'ad' => $ogrAd($t['oid'] ?? ''), 'tutar' => $para($t['tutar'] ?? 0), 'kasa' => $kasaAd[$t['kasa'] ?? ''] ?? ''], array_slice($son, 0, 12));
    $pB = array_filter($v['tahsilatlar'], fn($t) => !empty($t['portal']));
    cevap(['ok' => true, 'portalBekleyen' => ['adet' => count($pB), 'tutar' => $para(array_sum(array_column($pB, 'tutar')))], 'toplam' => array_map($para, $T), 'seviye' => $seviye, 'beklenen' => array_map(fn($a, $x) => ['ay' => $a, 'tutar' => $para($x)], array_keys($bek), $bek),
        'kasalar' => $kasaL, 'aylik' => array_map(fn($a, $x) => ['ay' => $a, 'tutar' => $para($x)], array_keys($aylik), $aylik), 'son' => $son] + $meta);
}

// gecikme hatırlatmaları: kim, ne zaman (WhatsApp mesajı elle gönderilir; burada yalnız iz tutulur)
$hatYol = finans_klasor() . '/hatirlatma.json';

if ($islem === 'hatirlatma_yaz') {
    $soz = (string)($g['soz'] ?? '');
    if (!in_array($soz, array_column($v['sozlesmeler'], 'id'), true)) pdur('Sözleşme bulunamadı.', 404);
    $h = json_oku($hatYol, []);
    if (!is_array($h)) pdur('Hatırlatma kaydı okunamıyor.', 503);
    $h[$soz] = array_slice(array_merge([['zaman' => date('c'), 'kim' => $ben['ad'] ?? $ben['pid']]], $h[$soz] ?? []), 0, 20);
    if (!json_yaz($hatYol, $h)) pdur('Kaydedilemedi.', 500);
    cevap(['ok' => true, 'son' => $h[$soz][0]]);
}

if ($islem === 'geciken') {
    $h = json_oku($hatYol, []);
    if (!is_array($h)) $h = [];
    $l = [];
    foreach ($v['sozlesmeler'] as $s) {
        $gk = fin_geciken($s, $bugun);
        if (!$gk) continue;
        $o = $ogr[$s['oid'] ?? ''] ?? [];
        $tut = array_sum(array_column($gk, 'kalan'));
        $enEski = min(array_column($gk, 'vade'));
        $l[] = ['soz' => $s['id'], 'ad' => $o['ad'] ?? '?', 'no' => $o['no'] ?? '', 'sinif' => $o['sinif'] ?? '', 'sube' => $o['sube'] ?? '',
            'tutar' => $para($tut), 'adet' => count($gk), 'enEski' => $enEski, 'gun' => (int)((strtotime($bugun) - strtotime($enEski)) / 86400),
            'taksitler' => array_map(fn($t) => ['no' => $t['no'] ?? 0, 'vade' => $t['vade'] ?? '', 'kalan' => $para($t['kalan'])], $gk),
            'kalan' => $para($s['kalan'] ?? 0),
            'veliler' => array_values(array_filter(array_map(fn($x) => ['ad' => $x['ad'] ?? '', 'yakinlik' => $x['yakinlik'] ?? '', 'wa' => preg_match('/^90\d{10}$/', $x['wa'] ?? '') ? $x['wa'] : ''], $o['veliler'] ?? []), fn($x) => $x['ad'] !== '')),
            'hatirlatma' => $h[$s['id']][0] ?? null];
    }
    usort($l, fn($a, $b) => strcmp($a['enEski'], $b['enEski']) ?: $b['tutar'] <=> $a['tutar']);
    cevap(['ok' => true, 'liste' => $l, 'toplam' => $para(array_sum(array_column($l, 'tutar')))] + $meta);
}
