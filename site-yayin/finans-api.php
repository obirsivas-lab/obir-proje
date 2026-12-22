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
    'ozet' => 'tam', 'geciken' => 'tam', 'hatirlatma_yaz' => 'tam',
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
$ogr = $v['ogrenciler'] ?? [];
$kasaAd = [];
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
    foreach ($th as &$t) $t = ['tarih' => $t['tarih'] ?? '', 'tutar' => $para($t['tutar'] ?? 0), 'kasa' => $kasaAd[$t['kasa'] ?? ''] ?? ($t['kasa'] ?? ''), 'makbuz' => $t['makbuz'] ?? '', 'aciklama' => $t['aciklama'] ?? ''];
    unset($t);
    $iade = array_values(array_map(fn($x) => ['tarih' => $x['tarih'] ?? '', 'tutar' => $para($x['tutar'] ?? 0), 'aciklama' => $x['aciklama'] ?? ''],
        array_filter($v['iadeler'] ?? [], fn($x) => in_array($x['soz'] ?? '', $ids, true))));
    $szCevap = array_map(fn($s) => [
        'id' => $s['id'], 'tarih' => $s['tarih'] ?? '', 'durum' => $s['durum'] ?? '', 'aciklama' => $s['aciklama'] ?? '', 'indirimAciklama' => $s['indirimAciklama'] ?? '',
        'kalemler' => array_map(fn($k) => ['ad' => $k['ad'] ?? '', 'liste' => $para($k['liste'] ?? 0), 'indirim' => $para($k['indTutar'] ?? 0), 'net' => $para($k['net'] ?? 0)], $s['kalemler'] ?? []),
        'liste' => $para($s['liste'] ?? 0), 'indirim' => $para($s['indirim'] ?? 0), 'net' => $para($s['net'] ?? 0), 'iade' => $para($s['iade'] ?? 0), 'kalan' => $para($s['kalan'] ?? 0),
        'taksitler' => array_map(fn($t) => ['no' => $t['no'] ?? 0, 'vade' => $t['vade'] ?? '', 'tutar' => $para($t['tutar'] ?? 0), 'odenen' => $para($t['odenen'] ?? 0), 'kalan' => $para($t['kalan'] ?? 0)], $s['taksitler'] ?? []),
        'geciken' => $para(array_sum(array_map(fn($t) => $t['kalan'] ?? 0, fin_geciken($s, $bugun)))),
    ], $sz);
    cevap(['ok' => true, 'ogrenci' => ['ad' => $o['ad'] ?? '', 'no' => $o['no'] ?? '', 'sinif' => $o['sinif'] ?? '', 'sube' => $o['sube'] ?? '', 'okul' => $o['okul'] ?? '',
        'veliler' => array_map(fn($x) => ['ad' => $x['ad'] ?? '', 'yakinlik' => $x['yakinlik'] ?? '', 'wa' => $x['wa'] ?? ''], $o['veliler'] ?? [])],
        'sozlesmeler' => $szCevap, 'tahsilatlar' => $th, 'iadeler' => $iade] + $meta);
}

if ($islem === 'ozet') {
    $ay = substr($bugun, 0, 7);
    $T = ['sozlesme' => 0, 'pasif' => 0, 'liste' => 0, 'indirim' => 0, 'ciro' => 0, 'iade' => 0, 'tahsilat' => 0, 'kalan' => 0, 'geciken' => 0, 'gecikenOgr' => 0, 'buAy' => 0];
    $sev = []; $bek = []; $kasa = []; $aylik = [];
    $tahSoz = [];
    foreach ($v['tahsilatlar'] ?? [] as $t) {
        $T['tahsilat'] += $t['tutar'] ?? 0;
        $tahSoz[$t['soz'] ?? ''] = ($tahSoz[$t['soz'] ?? ''] ?? 0) + ($t['tutar'] ?? 0);
        $kasa[$t['kasa'] ?? 'belirsiz'] = ($kasa[$t['kasa'] ?? 'belirsiz'] ?? 0) + ($t['tutar'] ?? 0);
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
    cevap(['ok' => true, 'toplam' => array_map($para, $T), 'seviye' => $seviye, 'beklenen' => array_map(fn($a, $x) => ['ay' => $a, 'tutar' => $para($x)], array_keys($bek), $bek),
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
