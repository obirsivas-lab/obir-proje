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
// 2026-12-27 karar: Müjgan Hanım Finans Özeti dışında her şeyi görür ve yapar (gecikmiş ödemeler, düzeltme/silme, ücret kalemleri, toplamlar).
const FINANS_ISLEM = [
    'durum' => 'giris', 'ogrenci_ara' => 'giris', 'ogrenci' => 'giris', 'kayit_liste' => 'giris', 'soz_liste' => 'giris', 'tahsilat_liste' => 'giris',
    'tahsilat_yaz' => 'giris', 'makbuz' => 'giris',
    'kayit_hazirlik' => 'giris', 'ucret_yaz' => 'giris', 'kayit_kontrol' => 'giris', 'kayit_yaz' => 'giris', 'sozlesme' => 'giris',
    'ozet' => 'tam',   // Finans Özeti (kurucu raporu) yalnız Fırat Bey
    'geciken' => 'giris', 'hatirlatma_yaz' => 'giris', 'tahsilat_iptal' => 'giris', 'tahsilat_duzelt' => 'giris', 'ogr_duzelt' => 'giris', 'soz_duzelt' => 'giris', 'soz_iptal' => 'giris', 'eslesme' => 'giris',
];
if (!isset(FINANS_ISLEM[$islem])) pdur('Geçersiz istek.', 400);
if (FINANS_ISLEM[$islem] === 'tam' && $yetki !== 'tam') pdur('Bu bölüme erişiminiz yok.', 403);

// yüklü eğitim yılları, yeniden eskiye ("2026-2027" ...)
function fin_yillar() {
    $l = [];
    foreach (glob(finans_klasor() . '/*.json') ?: [] as $y) if (preg_match('/^(\d{4}-\d{4})(-kayit)?\.json$/', basename($y), $m)) $l[$m[1]] = $m[1];
    $l = array_values($l);
    rsort($l);
    return $l;
}
function fin_veri($yil) {
    if (!in_array($yil, fin_yillar(), true) && !in_array($yil, [pk_egitim_yili(), pk_egitim_yili(strtotime('+1 year'))], true)) pdur('Bu eğitim yılının verisi yok.', 404);
    $yol = finans_klasor() . '/' . $yil . '.json';
    $v = is_file($yol) ? json_oku($yol, null) : ['yil' => $yil, 'olusturma' => '', 'kaynak' => 'panel', 'kasalar' => FIN_KASA_AD, 'ogrenciler' => [], 'sozlesmeler' => [], 'tahsilatlar' => [], 'iadeler' => []];
    if (!is_array($v) || !is_array($v['sozlesmeler'] ?? null)) pdur('Finans verisi şu an okunamıyor.', 503);
    return fin_kayit_birlestir($v, fin_kayit_oku($yil));
}
const FIN_KASA_AD = [['id' => 'nakit', 'ad' => 'Nakit Kasa'], ['id' => 'pos', 'ad' => 'POS / Kredi Kartı'], ['id' => 'iban-m', 'ad' => 'İBAN M'], ['id' => 'iban-b', 'ad' => 'İBAN B'], ['id' => 'iban-r', 'ad' => 'İBAN R']];
function fin_kayit_oku($yil) {
    $x = json_oku(fin_kayit_yol($yil), ['sonSoz' => 0, 'ogrenciler' => [], 'sozlesmeler' => []]);
    if (!is_array($x)) pdur('Kayıtlar şu an okunamıyor.', 503);
    return $x;
}
// Panelde açılan sözleşmeleri K12 aktarımına ekler. K12'ye de girilip aktarımda görünen (aynı öğrencinin, panel kaydından
// en çok 7 gün önce ya da sonra açılmış aktif sözleşmesi) panel sözleşmesi gizlenir: esas K12 kaydıdır.
function fin_kayit_birlestir(array $v, array $k) {
    foreach ($k['ogrenciler'] ?? [] as $oid => $o) if (!isset($v['ogrenciler'][$oid])) $v['ogrenciler'][$oid] = $o + ['panel' => true];
    foreach ($k['sozlesmeler'] ?? [] as $s) {
        $k12 = false;
        foreach ($v['sozlesmeler'] as $x) if (empty($x['panel']) && ($x['oid'] ?? '') === $s['oid'] && ($x['durum'] ?? '') === 'aktif' && $x['tarih'] >= date('Y-m-d', strtotime($s['tarih'] . ' -7 days'))) $k12 = true;
        if (!$k12) $v['sozlesmeler'][] = $s;
        else foreach ($v['sozlesmeler'] as $x) if (empty($x['panel']) && ($x['oid'] ?? '') === $s['oid'] && ($x['durum'] ?? '') === 'aktif' && $x['tarih'] >= date('Y-m-d', strtotime($s['tarih'] . ' -7 days'))) { $v['_esSoz'][$s['id']] = $x['id']; break; }
    }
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
        $dg = $m['dagilim'];
        foreach ($dg as $di => $d) if (!isset($szI[$d['soz']]) && isset($v['_esSoz'][$d['soz']], $szI[$v['_esSoz'][$d['soz']]])) {
            // panel sözleşmesi K12'deki eşiyle değişti: tutar K12 sözleşmesine vadesi en eski taksitten dağıtılır
            [$yeni] = fin_dagit($v['sozlesmeler'][$szI[$v['_esSoz'][$d['soz']]]], $d['tutar']);
            unset($dg[$di]);
            foreach ($yeni as $x) $dg[] = ['soz' => $x['soz'], 'taksitNo' => $x['taksitNo'], 'tutar' => $x['tutar']];
        }
        foreach ($dg as $d) {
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
// ödeme tarihi + saati: eğitim yılının başından (1 Haziran) bugüne; bugünse saat ileri olamaz
function fin_odeme_zamani($yil, $tarih, $saat) {
    $bas = substr((string)$yil, 0, 4) . '-06-01'; $bugun = date('Y-m-d');
    if (!tarih_mi($tarih) || $tarih > $bugun || $tarih < $bas) pdur('Ödeme tarihi ' . date('d.m.Y', strtotime($bas)) . ' ile bugün arasında olmalı.');
    if ($saat === '') return '';
    if (!preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $saat)) pdur('Saat geçersiz (SS:DD).');
    if ($tarih === $bugun && $saat > date('H:i')) pdur('Saat ileri bir zaman olamaz.');
    return $saat;
}
function fin_satirlar($g) {
    $sat = [];
    foreach (is_array($g['satirlar'] ?? null) ? $g['satirlar'] : [] as $x) {
        $k = (string)($x['kasa'] ?? ''); $t = round((float)($x['tutar'] ?? 0), 2);
        if (!in_array($k, FIN_KASA, true)) pdur('Ödeme şeklini seçin.');
        if ($t <= 0 || $t > 1000000) pdur('Tutar geçersiz.');
        $sat[] = ['kasa' => $k, 'tutar' => $t];
    }
    if (!$sat || count($sat) > 5) pdur('En az bir ödeme satırı girin.');
    return $sat;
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
function fin_buyuk($s) { return strtoupper(strtr($s, ['i' => 'İ', 'ı' => 'I', 'ş' => 'Ş', 'ğ' => 'Ğ', 'ü' => 'Ü', 'ö' => 'Ö', 'ç' => 'Ç'])); }
function fin_kucuk($s) { return strtolower(strtr($s, ['İ' => 'i', 'I' => 'ı', 'Ş' => 'ş', 'Ğ' => 'ğ', 'Ü' => 'ü', 'Ö' => 'ö', 'Ç' => 'ç'])); }
// ---- Ücret tarifesi (yıl + sınıf; kullanıcı kararı 2026-12-22) ----
// obir-finans/ucret-kalemleri.json {yil: {taslak, guncelleme, kalemler: [{id, ad, program, sinif('hepsi'|'04'..'08'), fiyat, kdv, aktif}]}}
// program: genel (8. sınıfta LGS) | kulup | odev | yaz | yaz-erken | diger. Yenilemede genel/kulup/odev üst sınıfın kalemiyle gelir; yaz gelmez.
const FIN_PROGRAM = ['genel' => 'Genel program', 'kulup' => 'Matematik kulübü', 'odev' => 'Ödev yardımı', 'yaz' => 'Yaz kursu', 'yaz-erken' => 'Yaz kursu erken kayıt', 'diger' => 'Diğer'];
function fin_program_tahmin($ad) {
    $a = fin_kucuk($ad);
    if (strpos($a, 'erken') !== false && strpos($a, 'yaz') !== false) return 'yaz-erken';
    if (strpos($a, 'yaz') !== false) return 'yaz';
    if (strpos($a, 'kulüb') !== false || strpos($a, 'kulup') !== false) return 'kulup';
    if (strpos($a, 'ödev') !== false) return 'odev';
    if (strpos($a, 'dönem') !== false || strpos($a, 'lgs') !== false || strpos($a, 'genel') !== false) return 'genel';
    return 'diger';
}
// K12'deki 6 kalemden (2026-12-22) sınıf bazlı başlangıç tarifesi; KDV her kalemde %10, yaz kursu dahil (kullanıcı 2026-12-22); gelecek yıllar "taslak" (fiyat güncellenmedi)
function fin_ucret_varsayilan($yil, $taslak) {
    $l = [];
    foreach (['05', '06', '07'] as $sv) $l[] = ['program' => 'genel', 'sinif' => $sv, 'ad' => (int)$sv . '. SINIF GENEL PROGRAM KURS BEDELİ', 'fiyat' => 85000, 'kdv' => 10];
    $l[] = ['program' => 'genel', 'sinif' => '08', 'ad' => '8. SINIF LGS HAZIRLIK KURS BEDELİ', 'fiyat' => 95000, 'kdv' => 10];
    foreach (['05', '06', '07'] as $sv) $l[] = ['program' => 'kulup', 'sinif' => $sv, 'ad' => (int)$sv . '. SINIF MATEMATİK KULÜBÜ KURS BEDELİ', 'fiyat' => 60000, 'kdv' => 10];
    $l[] = ['program' => 'odev', 'sinif' => 'hepsi', 'ad' => 'ÖDEV YARDIMI KURS BEDELİ', 'fiyat' => 95000, 'kdv' => 10];
    $l[] = ['program' => 'yaz', 'sinif' => 'hepsi', 'ad' => $yil . ' YAZ KURSU BEDELİ', 'fiyat' => 15000, 'kdv' => 10];
    $l[] = ['program' => 'yaz-erken', 'sinif' => 'hepsi', 'ad' => $yil . ' YAZ KURSU ERKEN KAYIT BEDELİ', 'fiyat' => 7500, 'kdv' => 10];
    foreach ($l as $i => &$k) { $k['id'] = 'k' . ($i + 1); $k['aktif'] = true; }
    return ['taslak' => $taslak, 'guncelleme' => '', 'kalemler' => $l];
}
function fin_tarife($yil) {
    $t = json_oku(finans_klasor() . '/ucret-kalemleri.json', []);
    if (is_array($t) && isset($t[$yil]['kalemler'])) return $t[$yil];
    return fin_ucret_varsayilan($yil, $yil !== pk_egitim_yili());
}

if ($islem === 'ucret_yaz') {
    if (!in_array($yil, array_unique(array_merge($yillar, [pk_egitim_yili(), pk_egitim_yili(strtotime('+1 year'))])), true)) pdur('Geçersiz yıl.');
    $l = []; $adlar = [];
    foreach (is_array($g['kalemler'] ?? null) ? $g['kalemler'] : [] as $i => $x) {
        $ad = fin_buyuk(fin_yazi($x['ad'] ?? '', 80)); $pr = (string)($x['program'] ?? ''); $sv = (string)($x['sinif'] ?? '');
        $f = round((float)($x['fiyat'] ?? -1), 2); $kd = (int)($x['kdv'] ?? -1);
        if ($ad === '' || !isset(FIN_PROGRAM[$pr]) || !preg_match('/^(hepsi|0[4-8])$/', $sv) || $f < 0 || $f > 1000000 || !in_array($kd, [0, 1, 10, 20], true)) pdur(($i + 1) . '. satır eksik ya da hatalı.');
        if (isset($adlar[$ad])) pdur('Aynı adlı iki kalem var: ' . $ad);
        $adlar[$ad] = 1;
        $id = preg_match('/^k\d{1,4}$/', (string)($x['id'] ?? '')) ? $x['id'] : '';
        $l[] = ['id' => $id, 'ad' => $ad, 'program' => $pr, 'sinif' => $sv, 'fiyat' => $f, 'kdv' => $kd, 'aktif' => !empty($x['aktif'])];
    }
    if (!$l || count($l) > 60) pdur('En az bir kalem olmalı.');
    $kl = kilitle();
    if (!$kl) pdur('Şu an kaydedilemiyor, tekrar deneyin.', 503);
    $yol = finans_klasor() . '/ucret-kalemleri.json';
    $t = json_oku($yol, []); if (!is_array($t)) $t = [];
    $son = 0;
    foreach ($t[$yil]['kalemler'] ?? fin_ucret_varsayilan($yil, true)['kalemler'] as $x) $son = max($son, (int)substr($x['id'], 1));
    foreach ($l as &$x) if ($x['id'] === '') $x['id'] = 'k' . (++$son);
    unset($x);
    if (is_file($yol)) @copy($yol, finans_klasor() . '/ucret-kalemleri-onceki.json');
    $t[$yil] = ['taslak' => false, 'guncelleme' => date('c'), 'yapan' => $ben['ad'] ?? $ben['pid'], 'kalemler' => $l];
    $ok = json_yaz($yol, $t);
    kilit_ac($kl);
    if (!$ok) pdur('Kaydedilemedi.', 500);
    cevap(['ok' => true, 'tarife' => $t[$yil]]);
}

if ($islem === 'kayit_hazirlik') {
    $nolar = [0];
    foreach (array_unique(array_merge($yillar, [pk_egitim_yili(), pk_egitim_yili(strtotime('+1 year'))])) as $y) {
        $vv = $y === $yil ? $v : (in_array($y, $yillar, true) ? fin_veri($y) : ['ogrenciler' => []]);
        foreach ($vv['ogrenciler'] as $o) $nolar[] = (int)($o['no'] ?? 0);
    }
    $kal = [];
    foreach ($v['sozlesmeler'] as $s2) foreach ($s2['kalemler'] ?? [] as $k) {
        $sv = $ogr[$s2['oid']]['sinif'] ?? '';
        $kal[$k['ad']]['fiyat'][(string)$k['liste']] = ($kal[$k['ad']]['fiyat'][(string)$k['liste']] ?? 0) + 1;
        $kal[$k['ad']]['sinif'][$sv] = true;
    }
    $kalL = [];
    foreach ($kal as $ad => $x) { arsort($x['fiyat']); $kalL[] = ['ad' => $ad, 'liste' => (float)array_key_first($x['fiyat']), 'siniflar' => array_keys($x['sinif'])]; }
    usort($kalL, fn($a, $b) => strcmp($a['ad'], $b['ad']));
    $okul = [];
    foreach ($ogr as $o) if (!empty($o['okul'])) $okul[$o['okul']] = ($okul[$o['okul']] ?? 0) + 1;
    arsort($okul);
    $gr = [];
    foreach (ders_programi()['gruplar'] ?? [] as $k => $a) $gr[] = ['grup' => $k, 'ad' => $a];
    cevap(['ok' => true, 'siradakiNo' => max($nolar) + 1, 'kalemler' => $kalL, 'tarife' => fin_tarife($yil), 'programlar' => FIN_PROGRAM, 'okullar' => array_slice(array_keys($okul), 0, 80), 'gruplar' => $gr,
        'kayitYillari' => [pk_egitim_yili(), pk_egitim_yili(strtotime('+1 year'))], 'anahtar' => (bool)preg_match('/^[a-f0-9]{64}$/', trim((string)@file_get_contents(finans_klasor() . '/oid-anahtar.txt')))] + $meta);
}

function fin_tc_gecerli($t) {
    if (!preg_match('/^[1-9]\d{10}$/', $t)) return false;
    $d = array_map('intval', str_split($t));
    $o = (($d[0] + $d[2] + $d[4] + $d[6] + $d[8]) * 7 - ($d[1] + $d[3] + $d[5] + $d[7])) % 10;
    return (($o % 10) + 10) % 10 === $d[9] && array_sum(array_slice($d, 0, 10)) % 10 === $d[10];
}
// T.C. ile öğrenciyi bulur (devam eden mi?). T.C. saklanmaz; yalnız oid'e çevrilir.
function fin_tc_bul($tc, $yil, array $v) {
    if (!fin_tc_gecerli($tc)) pdur('T.C. kimlik numarası geçerli değil.');
    $oid = fin_oid($tc);
    if ($oid === '') pdur('Öğrenci numarası anahtarı sunucuda yok; kayıt şu an yapılamaz.', 503);
    $bilgi = $v['ogrenciler'][$oid] ?? null; $bYil = $bilgi ? $yil : '';
    foreach (fin_yillar() as $y) if (!$bilgi && $y !== $yil) { $vv = fin_veri($y); $bilgi = $vv['ogrenciler'][$oid] ?? null; if ($bilgi) $bYil = $y; }
    if ($bilgi) $bilgi['_yil'] = $bYil;
    $portal = null;
    foreach ((portal_verisi()['ogrenciler'] ?? []) as $o) if (($o['oid'] ?? '') === $oid) $portal = $o;
    $buYil = false;
    foreach ($v['sozlesmeler'] as $s) if (($s['oid'] ?? '') === $oid && ($s['durum'] ?? '') === 'aktif') $buYil = true;
    return [$oid, $bilgi, $portal, $buYil];
}

if ($islem === 'kayit_kontrol') {
    [$oid, $b, $p, $buYil] = fin_tc_bul(preg_replace('/\D/', '', (string)($g['tc'] ?? '')), $yil, $v);
    $son = null;                                         // son sözleşmesi (yenilemede ücret ve ödeme biçimi önerisi)
    foreach (fin_yillar() as $y) foreach (($y === $yil ? $v : fin_veri($y))['sozlesmeler'] as $s) if (($s['oid'] ?? '') === $oid && (!$son || $s['tarih'] > $son['tarih'])) $son = $s;
    cevap(['ok' => true, 'mevcut' => (bool)($b || $p), 'buYil' => $buYil, 'bilgiYil' => $b['_yil'] ?? '', 'portalda' => (bool)$p,
        'sonSozlesme' => $son ? ['yil' => $son['yil'] ?? '', 'kalemler' => array_map(fn($k) => ['ad' => $k['ad'], 'liste' => $k['liste'], 'indTutar' => $k['indTutar'] ?? 0, 'indOran' => $k['indOran'] ?? (($k['liste'] ?? 0) > 0 ? round(($k['indTutar'] ?? 0) * 100 / $k['liste'], 2) : 0), 'program' => $k['program'] ?? fin_program_tahmin($k['ad'])], $son['kalemler'] ?? []), 'odemeBicimi' => $son['odemeBicimi'] ?? '', 'taksitSayisi' => $son['taksitSayisi'] ?? count($son['taksitler'] ?? [])] : null,
        'ogrenci' => $b ? ['ad' => $b['ad'] ?? '', 'no' => $b['no'] ?? '', 'sinif' => $b['sinif'] ?? '', 'okul' => $b['okul'] ?? '', 'veliler' => array_map(fn($x) => ['ad' => $x['ad'] ?? '', 'yakinlik' => $x['yakinlik'] ?? '', 'wa' => $x['wa'] ?? ''], $b['veliler'] ?? [])]
                  : ($p ? ['ad' => $p['ad'] ?? '', 'no' => '', 'sinif' => $p['sube'] ?? '', 'okul' => '', 'veliler' => []] : null),
        'portalGrup' => $p['grup'] ?? ''] + $meta);
}

if ($islem === 'kayit_yaz') {
    $istek = (string)($g['istek'] ?? '');
    if (!preg_match('/^[a-z0-9]{8,40}$/', $istek)) pdur('Geçersiz istek.');
    if (!in_array($yil, [pk_egitim_yili(), pk_egitim_yili(strtotime('+1 year'))], true)) pdur('Kayıt yalnız bu ya da gelecek eğitim yılına yapılır.');
    $tc = preg_replace('/\D/', '', (string)($g['tc'] ?? ''));
    $dg = (string)($g['dogum'] ?? '');
    $dgVar = preg_match('/^(\d{2})\.(\d{2})\.(\d{4})$/', $dg, $dm) && checkdate((int)$dm[2], (int)$dm[1], (int)$dm[3]) && (int)$dm[3] >= 2005 && (int)$dm[3] <= (int)date('Y') - 5;
    if ($dg !== '' && !$dgVar) pdur('Doğum tarihini GG.AA.YYYY biçiminde girin.');
    $ad = fin_yazi($g['ad'] ?? '', 40); $soyad = fin_yazi($g['soyad'] ?? '', 40);
    if ($ad === '' || $soyad === '') pdur('Öğrencinin adını ve soyadını yazın.');
    $sinif = (string)($g['sinif'] ?? '');
    if (!preg_match('/^0[4-8]$/', $sinif)) pdur('Sınıf seviyesini seçin.');
    $grupAd = ders_programi()['gruplar'] ?? [];
    $grup = (string)($g['grup'] ?? '');
    if (!isset($grupAd[$grup])) pdur('Şubeyi (grubu) seçin.');
    $vel = [];
    foreach (is_array($g['veliler'] ?? null) ? $g['veliler'] : [] as $x) {
        $va = fin_yazi($x['ad'] ?? '', 60); $tel = preg_replace('/\D/', '', (string)($x['tel'] ?? ''));
        if ($va === '') continue;
        if (preg_match('/^0?(5\d{9})$/', $tel, $tm)) $tel = '90' . $tm[1]; elseif (!preg_match('/^905\d{9}$/', $tel)) pdur('Veli cep telefonu 05xx xxx xx xx biçiminde olmalı.');
        $vel[] = ['ad' => $va, 'yakinlik' => fin_yazi($x['yakinlik'] ?? '', 20), 'wa' => $tel];
    }
    if (!$vel || count($vel) > 3) pdur('En az bir veli yazın.');
    $kal = []; $liste = 0; $ind = 0;
    foreach (is_array($g['kalemler'] ?? null) ? $g['kalemler'] : [] as $x) {
        $ka = fin_yazi($x['ad'] ?? '', 80); $l = round((float)($x['liste'] ?? 0), 2); $it = round((float)($x['indirim'] ?? 0), 2);
        if ($ka === '' || $l < 0 || $l > 1000000 || $it < 0 || $it > $l) pdur('Ücret kalemi hatalı.');
        $pr = isset(FIN_PROGRAM[$x['program'] ?? '']) ? $x['program'] : fin_program_tahmin($ka);
        $kd = in_array((int)($x['kdv'] ?? 10), [0, 1, 10, 20], true) ? (int)($x['kdv'] ?? 10) : 10;
        $kal[] = ['tur' => 'ucret', 'ad' => $ka, 'program' => $pr, 'kdv' => $kd, 'liste' => $l, 'indOran' => $l > 0 ? round($it * 100 / $l, 2) : 0, 'indTutar' => $it, 'net' => round($l - $it, 2)];
        $liste += $l; $ind += $it;
    }
    if (!$kal || count($kal) > 6) pdur('En az bir ücret kalemi girin.');
    $net = round($liste - $ind, 2);
    $ob = (string)($g['odemeBicimi'] ?? '');
    if (!in_array($ob, ['pesin', 'kk_tek', 'kk_taksit', 'kurum'], true)) pdur('Ödeme biçimini seçin.');
    $tk = []; $tTop = 0;
    foreach (is_array($g['taksitler'] ?? null) ? $g['taksitler'] : [] as $i => $x) {
        $vd = (string)($x['vade'] ?? ''); $tt = round((float)($x['tutar'] ?? 0), 2);
        if (!tarih_mi($vd) || $tt < 0) pdur('Taksit satırı hatalı.');
        $tk[] = ['no' => $i + 1, 'vade' => $vd, 'tutar' => $tt, 'kalem' => $kal[0]['ad'], 'odenen' => 0, 'kalan' => $tt];
        $tTop += $tt;
    }
    if ($net > 0 && (!$tk || abs(round($tTop, 2) - $net) > 0.009)) pdur('Taksitlerin toplamı ödenecek tutara (' . number_format($net, 2, ',', '.') . ' TL) eşit olmalı.');
    if ($ob !== 'kurum' && count($tk) > 1) pdur('Peşin ve kredi kartı ödemede tek ödeme satırı olur.');
    if (count($tk) > 12) pdur('En çok 12 taksit.');
    fin_tc_bul($tc, $yil, $v);                           // T.C. ve anahtar kilitten önce denetlenir
    $kl = kilitle();
    if (!$kl) pdur('Şu an kaydedilemiyor, tekrar deneyin.', 503);
    $k = fin_kayit_oku($yil);
    foreach ($k['sozlesmeler'] as $x) if (($x['istek'] ?? '') === $istek) { kilit_ac($kl); cevap(['ok' => true, 'soz' => $x['id'], 'tekrar' => true]); }
    $vNow = fin_veri($yil);
    [$oid, $b, $p, $buYil] = fin_tc_bul($tc, $yil, $vNow);
    if ($buYil) { kilit_ac($kl); pdur('Bu öğrencinin ' . $yil . ' için aktif sözleşmesi zaten var.'); }
    if (!$p && !$dgVar) { kilit_ac($kl); pdur('Öğrenci portalda yok: portal girişi için doğum tarihi gerekli.'); }
    $no = $b['no'] ?? null;
    if (!$no) {                                            // yeni öğrenci: en büyük numaranın bir fazlası (boşalan numara yeniden kullanılmaz)
        $nolar = [0];
        foreach (fin_yillar() as $y) foreach (fin_veri($y)['ogrenciler'] as $o) $nolar[] = (int)($o['no'] ?? 0);
        foreach ($k['ogrenciler'] as $o) $nolar[] = (int)($o['no'] ?? 0);
        $no = max($nolar) + 1;
    }
    $k['sonSoz'] = (int)($k['sonSoz'] ?? 0) + 1;
    $sid = 'S' . substr($yil, 2, 2) . substr($yil, 7, 2) . '-' . str_pad((string)$k['sonSoz'], 4, '0', STR_PAD_LEFT);
    $k['ogrenciler'][$oid] = ['no' => (int)$no, 'ad' => fin_buyuk($ad . ' ' . $soyad), 'sinif' => $sinif, 'sube' => $grupAd[$grup], 'grup' => $grup,
        'okul' => fin_yazi($g['okul'] ?? '', 80), 'cinsiyet' => in_array($g['cinsiyet'] ?? '', ['Kız', 'Erkek'], true) ? $g['cinsiyet'] : '', 'veliler' => $vel,
        'nereden' => fin_yazi($g['nereden'] ?? '', 60), 'kayitTarihi' => $bugun];
    $k['sozlesmeler'][] = ['id' => $sid, 'yil' => $yil, 'oid' => $oid, 'tarih' => $bugun, 'durum' => 'aktif', 'panel' => true, 'istek' => $istek,
        'odemeBicimi' => $ob, 'kalemler' => $kal, 'liste' => round($liste, 2), 'indirim' => round($ind, 2), 'net' => $net, 'iade' => 0, 'taksitler' => $tk, 'taksitSayisi' => count($tk),
        'kalan' => $net, 'indirimAciklama' => fin_yazi($g['indirimAciklama'] ?? '', 120), 'aciklama' => fin_yazi($g['aciklama'] ?? '', 300),
        'yapan' => $ben['ad'] ?? $ben['pid'], 'zaman' => date('c'), 'devam' => (bool)($b || $p)];
    if (is_file(fin_kayit_yol($yil))) @copy(fin_kayit_yol($yil), finans_klasor() . '/' . $yil . '-kayit-onceki.json');
    if (!json_yaz(fin_kayit_yol($yil), $k)) { kilit_ac($kl); pdur('Kaydedilemedi. Tekrar deneyin.', 500); }
    // portal: listede yoksa hemen açılır (giriş: T.C. + doğum tarihi; T.C. saklanmaz, yalnız özeti)
    $portalDurum = $p ? 'zaten' : ($yil === pk_egitim_yili() ? 'acildi' : 'eylul');
    $yy = json_oku(finans_klasor() . '/yeni-kayit.json', ['ogrenciler' => []]);
    if (is_array($yy)) {
        $tuz = fin_kayit_tuz_al();
        if ($tuz !== '' && $dgVar) {
            $anah = hash('sha256', $tuz . '|' . $tc . '|' . $dg);
            if (!$p || isset($yy['ogrenciler'][$anah])) $yy['ogrenciler'][$anah] = ['ad' => $k['ogrenciler'][$oid]['ad'], 'sube' => ltrim($sinif, '0'), 'oid' => $oid, 'grup' => $grup, 'sonuclar' => [], 'yeniKayit' => $bugun, 'yil' => $yil];
            if (!json_yaz(finans_klasor() . '/yeni-kayit.json', $yy)) $portalDurum = 'hata';
        } elseif (!$p) $portalDurum = 'hata';
    } else $portalDurum = 'hata';
    fin_aktif_yaz($yil);
    kilit_ac($kl);
    cevap(['ok' => true, 'soz' => $sid, 'no' => (int)$no, 'oid' => $oid, 'portal' => $portalDurum, 'devam' => (bool)($b || $p)]);
}

if ($islem === 'sozlesme') {
    $id = (string)($g['id'] ?? '');
    $s = null; $kk = fin_kayit_oku($yil);
    foreach (array_merge($kk['sozlesmeler'] ?? [], $v['sozlesmeler']) as $x) if (!$s && $x['id'] === $id) $s = $x;
    if (!$s) pdur('Sözleşme bulunamadı.', 404);
    $o = $kk['ogrenciler'][$s['oid']] ?? $ogr[$s['oid']] ?? [];
    cevap(['ok' => true, 'sozlesme' => array_diff_key($s, ['istek' => 1]), 'ogrenci' => ['ad' => $o['ad'] ?? '', 'no' => $o['no'] ?? '', 'sinif' => $o['sinif'] ?? '', 'sube' => $o['sube'] ?? '', 'okul' => $o['okul'] ?? '',
        'veliler' => array_map(fn($x) => ['ad' => $x['ad'] ?? '', 'yakinlik' => $x['yakinlik'] ?? '', 'wa' => $x['wa'] ?? ''], $o['veliler'] ?? [])]] + $meta);
}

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
        'satirlar' => array_map(fn($x) => ['kasa' => $kasaAd[$x['kasa']] ?? $x['kasa'], 'kasaId' => $x['kasa'], 'tutar' => $para($x['tutar'])], $m['satirlar']), 'alan' => $m['alan'] ?? '', 'iptal' => $m['iptal'] ?? null,
        'saat' => $m['saat'] ?? '', 'aciklama' => $m['aciklama'] ?? '', 'soz' => $m['dagilim'][0]['soz'] ?? '', 'duzeltme' => count($m['duzeltmeler'] ?? [])] + ($esl[$m['no']] ?? []);
    usort($pm, fn($a, $b) => strcmp($b['no'], $a['no']));
    $iade = array_values(array_map(fn($x) => ['tarih' => $x['tarih'] ?? '', 'tutar' => $para($x['tutar'] ?? 0), 'aciklama' => $x['aciklama'] ?? ''],
        array_filter($v['iadeler'] ?? [], fn($x) => in_array($x['soz'] ?? '', $ids, true))));
    $szCevap = array_map(fn($s) => [
        'id' => $s['id'], 'tarih' => $s['tarih'] ?? '', 'durum' => $s['durum'] ?? '', 'aciklama' => $s['aciklama'] ?? '', 'indirimAciklama' => $s['indirimAciklama'] ?? '', 'panel' => !empty($s['panel']), 'iptal' => $s['iptal'] ?? null,
        'kalemler' => array_map(fn($k) => ['ad' => $k['ad'] ?? '', 'liste' => $para($k['liste'] ?? 0), 'indirim' => $para($k['indTutar'] ?? 0), 'net' => $para($k['net'] ?? 0)], $s['kalemler'] ?? []),
        'liste' => $para($s['liste'] ?? 0), 'indirim' => $para($s['indirim'] ?? 0), 'net' => $para($s['net'] ?? 0), 'iade' => $para($s['iade'] ?? 0), 'kalan' => $para($s['kalan'] ?? 0),
        'taksitler' => array_map(fn($t) => ['no' => $t['no'] ?? 0, 'vade' => $t['vade'] ?? '', 'tutar' => $para($t['tutar'] ?? 0), 'odenen' => $para($t['odenen'] ?? 0), 'kalan' => $para($t['kalan'] ?? 0)], $s['taksitler'] ?? []),
        'geciken' => $para(array_sum(array_map(fn($t) => $t['kalan'] ?? 0, fin_geciken($s, $bugun)))),
    ], $sz);
    cevap(['ok' => true, 'oid' => $oid, 'ogrenci' => ['ad' => $o['ad'] ?? '', 'no' => $o['no'] ?? '', 'sinif' => $o['sinif'] ?? '', 'sube' => $o['sube'] ?? '', 'okul' => $o['okul'] ?? '', 'panel' => !empty($o['panel']), 'grup' => $o['grup'] ?? '',
        'veliler' => array_map(fn($x) => ['ad' => $x['ad'] ?? '', 'yakinlik' => $x['yakinlik'] ?? '', 'wa' => $x['wa'] ?? ''], $o['veliler'] ?? [])],
        'sozlesmeler' => $szCevap, 'tahsilatlar' => $th, 'iadeler' => $iade, 'portal' => $pm,
        'panelSoz' => array_values(array_map(fn($x) => ['id' => $x['id'], 'tarih' => $x['tarih']], array_filter(fin_kayit_oku($yil)['sozlesmeler'] ?? [], fn($x) => ($x['oid'] ?? '') === $oid))),
        'kasalar' => array_map(fn($k) => ['id' => $k, 'ad' => $kasaAd[$k] ?? $k], FIN_KASA)] + $meta);
}

if ($islem === 'tahsilat_yaz') {
    // {yil, oid, soz, tarih, satirlar:[{kasa, tutar}], aciklama, istek}
    $oid = (string)($g['oid'] ?? ''); $sozId = (string)($g['soz'] ?? ''); $tarih = (string)($g['tarih'] ?? '');
    $istek = (string)($g['istek'] ?? '');
    if (!preg_match('/^[a-z0-9]{8,40}$/', $istek)) pdur('Geçersiz istek.');
    $saat = fin_odeme_zamani($yil, $tarih, (string)($g['saat'] ?? ''));
    $sat = fin_satirlar($g);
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
    $giris['makbuzlar'][] = ['no' => $no, 'istek' => $istek, 'tarih' => $tarih, 'saat' => $saat, 'zaman' => date('c'), 'oid' => $oid, 'satirlar' => $sat, 'dagilim' => $dag,
        'aciklama' => fin_yazi($g['aciklama'] ?? '', 200), 'alan' => $ben['ad'] ?? $ben['pid'], 'alanPid' => $ben['pid']]
        + ($ben2 !== null ? ['eslesmeYok' => $v0['olusturma'] ?? ''] : []);
    if (is_file(fin_giris_yol($yil))) @copy(fin_giris_yol($yil), finans_klasor() . '/' . $yil . '-giris-onceki.json');
    $ok = json_yaz(fin_giris_yol($yil), $giris);
    kilit_ac($kl);
    if (!$ok) pdur('Kaydedilemedi. Tekrar deneyin.', 500);
    cevap(['ok' => true, 'no' => $no]);
}

if ($islem === 'tahsilat_duzelt') {
    // {yil, no, tarih, saat, satirlar, aciklama}: yanlış girilen portal makbuzunu düzeltir; eski hali duzeltmeler[] içinde kalır
    $no = (string)($g['no'] ?? ''); $tarih = (string)($g['tarih'] ?? '');
    $saat = fin_odeme_zamani($yil, $tarih, (string)($g['saat'] ?? ''));
    $sat = fin_satirlar($g);
    $top = round(array_sum(array_column($sat, 'tutar')), 2);
    $kl = kilitle();
    if (!$kl) pdur('Şu an kaydedilemiyor, tekrar deneyin.', 503);
    $giris = fin_giris_oku($yil); $i = null;
    foreach ($giris['makbuzlar'] as $j => $m) if ($m['no'] === $no) $i = $j;
    if ($i === null || !empty($giris['makbuzlar'][$i]['iptal'])) { kilit_ac($kl); pdur('Makbuz bulunamadı ya da iptal edilmiş.', 404); }
    $m = $giris['makbuzlar'][$i];
    // bu makbuz hiç yokmuş gibi taksitleri hesapla, sonra yeni tutarı yeniden dağıt
    $baska = $giris; array_splice($baska['makbuzlar'], $i, 1);
    $v0 = fin_veri($yil);
    [$v2] = fin_uygula($v0, $baska);
    $sozId = $m['dagilim'][0]['soz'] ?? '';
    if ($sozId !== '' && isset($v2['_esSoz'][$sozId])) $sozId = $v2['_esSoz'][$sozId];
    $s = null;
    foreach ($v2['sozlesmeler'] as $x) if ($x['id'] === $sozId && ($x['oid'] ?? '') === $m['oid']) $s = $x;
    if (!$s) { kilit_ac($kl); pdur('Makbuzun sözleşmesi bulunamadı.', 404); }
    [$dag, $artan] = fin_dagit($s, $top);
    if ($artan > 0.009) { kilit_ac($kl); pdur('Tutar sözleşmenin kalan borcunu (' . number_format((float)$s['kalan'], 2, ',', '.') . ' TL) aşıyor.'); }
    $aciklama = fin_yazi($g['aciklama'] ?? '', 200);
    $once = ['tarih' => $m['tarih'], 'saat' => $m['saat'] ?? '', 'satirlar' => $m['satirlar'], 'aciklama' => $m['aciklama'] ?? ''];
    $nrm = fn($x) => json_encode([$x['tarih'], $x['saat'], array_map(fn($r) => [$r['kasa'], round((float)$r['tutar'], 2)], $x['satirlar']), $x['aciklama']]);
    if ($nrm($once) === $nrm(['tarih' => $tarih, 'saat' => $saat, 'satirlar' => $sat, 'aciklama' => $aciklama])) { kilit_ac($kl); pdur('Değişiklik yok.'); }
    $m['duzeltmeler'][] = ['zaman' => date('c'), 'kim' => $ben['ad'] ?? $ben['pid'], 'onceki' => $once];
    $m['tarih'] = $tarih; $m['saat'] = $saat; $m['satirlar'] = $sat; $m['dagilim'] = $dag; $m['aciklama'] = $aciklama;
    $giris['makbuzlar'][$i] = $m;
    if (is_file(fin_giris_yol($yil))) @copy(fin_giris_yol($yil), finans_klasor() . '/' . $yil . '-giris-onceki.json');
    $ok = json_yaz(fin_giris_yol($yil), $giris);
    kilit_ac($kl);
    if (!$ok) pdur('Kaydedilemedi. Tekrar deneyin.', 500);
    cevap(['ok' => true]);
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
    cevap(['ok' => true, 'makbuz' => ['no' => $m['no'], 'tarih' => $m['tarih'], 'saat' => $m['saat'] ?? '', 'zaman' => $m['zaman'], 'duzeltme' => $m['duzeltmeler'] ?? [], 'aciklama' => $m['aciklama'] ?? '', 'alan' => $m['alan'] ?? '', 'iptal' => $m['iptal'] ?? null,
            'satirlar' => array_map(fn($x) => ['kasa' => $kasaAd[$x['kasa']] ?? $x['kasa'], 'tutar' => $para($x['tutar'])], $m['satirlar']),
            'dagilim' => array_map(fn($d) => ['taksitNo' => $d['taksitNo'], 'vade' => $d['vade'], 'tutar' => $para($d['tutar']), 'taksit' => $para($tkA[(int)$d['taksitNo']]['tutar'] ?? 0), 'kalem' => $tkA[(int)$d['taksitNo']]['kalem'] ?? ''], $m['dagilim'])] + ($esl[$m['no']] ?? []),
        'ogrenci' => ['ad' => $o['ad'] ?? '', 'no' => $o['no'] ?? '', 'sinif' => $o['sinif'] ?? '', 'sube' => $o['sube'] ?? '', 'veli' => ($o['veliler'][0]['ad'] ?? ''), 'yakinlik' => ($o['veliler'][0]['yakinlik'] ?? '')],
        'sozlesme' => $s ? ['tarih' => $s['tarih'], 'net' => $para($s['net']), 'kalan' => $para($s['kalan']), 'iade' => $para($s['iade'] ?? 0),
            'kalanTaksit' => array_values(array_map(fn($t) => ['no' => $t['no'], 'vade' => $t['vade'], 'kalan' => $para($t['kalan'])], array_filter($s['taksitler'], fn($t) => $t['kalan'] > 0.009)))] : null,
        'odemeler' => $odemeler] + $meta);
}

// sayfalı liste yardımcıları (Kurum Kayıt / Kayıt Sözleşmeleri / Tahsilat sekmeleri)
function fin_sayfa(array $l, $sy, $n) { $top = count($l); $syS = max(1, (int)ceil($top / $n)); $sy = min(max(1, (int)$sy), $syS); return [array_slice($l, ($sy - 1) * $n, $n), $top, $sy, $syS]; }
$tamMi = $yetki !== '';   // liste toplamları finans yetkisi olan herkese (2026-12-27)

if ($islem === 'kayit_liste') {
    // {yil, q, sinif, sayfa}: yılın bütün öğrenci kayıtları (K12 + portal)
    $q = fin_kucuk(trim((string)($g['q'] ?? ''))); $sf = (string)($g['sinif'] ?? '');
    $sz = [];
    foreach ($v['sozlesmeler'] as $x) { $o = $x['oid'] ?? ''; $sz[$o][] = $x; }
    $l = [];
    foreach ($ogr as $oid => $o) {
        if ($sf !== '' && (string)($o['sinif'] ?? '') !== $sf) continue;
        $vel = implode(', ', array_map(fn($x) => $x['ad'] ?? '', $o['veliler'] ?? []));
        if ($q !== '' && strpos(fin_kucuk(($o['ad'] ?? '') . ' ' . ($o['no'] ?? '') . ' ' . $vel . ' ' . ($o['okul'] ?? '')), $q) === false) continue;
        $ss = $sz[$oid] ?? [];
        $l[] = ['oid' => $oid, 'no' => $o['no'] ?? '', 'ad' => $o['ad'] ?? '', 'sinif' => $o['sinif'] ?? '', 'sube' => $o['sube'] ?? '', 'okul' => $o['okul'] ?? '', 'veli' => $vel, 'panel' => !empty($o['panel']),
            'soz' => count($ss), 'aktif' => count(array_filter($ss, fn($x) => ($x['durum'] ?? '') === 'aktif')), 'kalan' => $para(array_sum(array_map(fn($x) => ($x['durum'] ?? '') === 'iptal' ? 0 : ($x['kalan'] ?? 0), $ss)))];
    }
    usort($l, fn($a, $b) => (int)$b['no'] <=> (int)$a['no']);
    [$par, $top, $sy, $syS] = fin_sayfa($l, $g['sayfa'] ?? 1, 20);
    $siniflar = array_values(array_unique(array_filter(array_map(fn($o) => (string)($o['sinif'] ?? ''), $ogr))));
    sort($siniflar);
    cevap(['ok' => true, 'liste' => $par, 'toplam' => $top, 'sayfa' => $sy, 'sayfaSayisi' => $syS, 'siniflar' => $siniflar] + $meta);
}

if ($islem === 'soz_liste') {
    // {yil, q, durum, sayfa}: yılın bütün sözleşmeleri
    $q = fin_kucuk(trim((string)($g['q'] ?? ''))); $dr = (string)($g['durum'] ?? '');
    $l = [];
    foreach ($v['sozlesmeler'] as $x) {
        if ($dr !== '' && ($x['durum'] ?? '') !== $dr) continue;
        $o = $ogr[$x['oid'] ?? ''] ?? [];
        $kal = implode(', ', array_map(fn($k) => $k['ad'] ?? '', $x['kalemler'] ?? []));
        if ($q !== '' && strpos(fin_kucuk(($o['ad'] ?? '') . ' ' . ($o['no'] ?? '') . ' ' . $x['id'] . ' ' . $kal), $q) === false) continue;
        $l[] = ['id' => $x['id'], 'tarih' => $x['tarih'] ?? '', 'oid' => $x['oid'] ?? '', 'ad' => $o['ad'] ?? '', 'no' => $o['no'] ?? '', 'sinif' => $o['sinif'] ?? '', 'kalemler' => $kal,
            'net' => $para($x['net'] ?? 0), 'kalan' => $para($x['kalan'] ?? 0), 'durum' => $x['durum'] ?? '', 'panel' => !empty($x['panel']), 'taksit' => count($x['taksitler'] ?? []),
            'geciken' => $para(array_sum(array_map(fn($t) => $t['kalan'] ?? 0, fin_geciken($x, $bugun))))];
    }
    usort($l, fn($a, $b) => strcmp($b['tarih'], $a['tarih']) ?: strcmp($b['id'], $a['id']));
    [$par, $top, $sy, $syS] = fin_sayfa($l, $g['sayfa'] ?? 1, 20);
    cevap(['ok' => true, 'liste' => $par, 'toplam' => $top, 'sayfa' => $sy, 'sayfaSayisi' => $syS] + $meta);
}

if ($islem === 'ogr_duzelt') {
    // yalnız portalda açılan öğrenci kaydı; K12'den gelenler K12'de düzeltilir
    $oid = (string)($g['oid'] ?? '');
    $ad = fin_buyuk(fin_yazi($g['ad'] ?? '', 80)); $sinif = (string)($g['sinif'] ?? ''); $grup = (string)($g['grup'] ?? '');
    if (!preg_match('/^\S+(\s+\S+)+$/u', $ad)) pdur('Ad ve soyadı yazın.');
    if (!preg_match('/^0[4-8]$/', $sinif)) pdur('Sınıf seviyesi geçersiz.');
    $grupAd = ders_programi()['gruplar'] ?? [];
    if ($grup !== '' && !isset($grupAd[$grup])) pdur('Şube bulunamadı.');
    $vel = [];
    foreach (is_array($g['veliler'] ?? null) ? $g['veliler'] : [] as $x) {
        $va = fin_buyuk(fin_yazi($x['ad'] ?? '', 80)); $tel = preg_replace('/\D+/', '', (string)($x['wa'] ?? ''));
        if ($va === '') continue;
        if ($tel !== '') { $tel = preg_replace('/^(90|0)/', '', $tel); if (!preg_match('/^5\d{9}$/', $tel)) pdur('Veli telefonu geçersiz: ' . $va); $tel = '90' . $tel; }
        $vel[] = ['ad' => $va, 'yakinlik' => fin_yazi($x['yakinlik'] ?? '', 30), 'wa' => $tel];
    }
    if (!$vel || count($vel) > 3) pdur('En az bir, en çok üç veli girin.');
    $kl = kilitle();
    if (!$kl) pdur('Şu an kaydedilemiyor, tekrar deneyin.', 503);
    $k = fin_kayit_oku($yil);
    if (!isset($k['ogrenciler'][$oid])) { kilit_ac($kl); pdur('Bu öğrenci K12net\'ten geliyor; bilgisini K12net\'te düzeltin.', 409); }
    $o = $k['ogrenciler'][$oid];
    $o['duzeltmeler'][] = ['zaman' => date('c'), 'kim' => $ben['ad'] ?? $ben['pid'], 'onceki' => array_intersect_key($o, array_flip(['ad', 'sinif', 'sube', 'grup', 'okul', 'veliler']))];
    $o['ad'] = $ad; $o['sinif'] = $sinif; $o['okul'] = fin_yazi($g['okul'] ?? '', 80); $o['veliler'] = $vel;
    if ($grup !== '') { $o['grup'] = $grup; $o['sube'] = $grupAd[$grup]; }
    $k['ogrenciler'][$oid] = $o;
    @copy(fin_kayit_yol($yil), finans_klasor() . '/' . $yil . '-kayit-onceki.json');
    $ok = json_yaz(fin_kayit_yol($yil), $k);
    // portala açılmış yeni kayıt varsa adı ve şubesi de güncellenir
    $yy = json_oku(finans_klasor() . '/yeni-kayit.json', null);
    if ($ok && is_array($yy)) {
        $dg = false;
        foreach ($yy['ogrenciler'] ?? [] as $an => $x) if (($x['oid'] ?? '') === $oid) { $yy['ogrenciler'][$an]['ad'] = $ad; $yy['ogrenciler'][$an]['sube'] = ltrim($sinif, '0'); if ($grup !== '') $yy['ogrenciler'][$an]['grup'] = $grup; $dg = true; }
        if ($dg) json_yaz(finans_klasor() . '/yeni-kayit.json', $yy);
    }
    kilit_ac($kl);
    if (!$ok) pdur('Kaydedilemedi.', 500);
    cevap(['ok' => true]);
}

if ($islem === 'soz_duzelt' || $islem === 'soz_iptal') {
    // yalnız portalda açılan sözleşme: tarih, notlar, ödeme planı (toplam = net) ya da iptal
    $id = (string)($g['id'] ?? '');
    $kl = kilitle();
    if (!$kl) pdur('Şu an kaydedilemiyor, tekrar deneyin.', 503);
    $k = fin_kayit_oku($yil); $i = null;
    foreach ($k['sozlesmeler'] as $j => $x) if ($x['id'] === $id) $i = $j;
    if ($i === null) { kilit_ac($kl); pdur('Bu sözleşme K12net\'ten geliyor ya da bulunamadı; düzeltmesi K12net\'te yapılır.', 409); }
    $s0 = $k['sozlesmeler'][$i];
    if (($s0['durum'] ?? '') === 'iptal') { kilit_ac($kl); pdur('Sözleşme iptal edilmiş.'); }
    $giris = fin_giris_oku($yil);
    $mk = [];   // bu sözleşmeye düşen geçerli portal makbuzları
    foreach ($giris['makbuzlar'] as $j => $m) if (empty($m['iptal']) && in_array($id, array_column($m['dagilim'] ?? [], 'soz'), true)) $mk[] = $j;
    $once = array_intersect_key($s0, array_flip(['tarih', 'aciklama', 'indirimAciklama', 'taksitler', 'durum']));
    if ($islem === 'soz_iptal') {
        $neden = fin_yazi($g['neden'] ?? '', 200);
        if ($neden === '') { kilit_ac($kl); pdur('İptal nedenini yazın.'); }
        if ($mk) { kilit_ac($kl); pdur('Bu sözleşmeye alınmış ' . count($mk) . ' tahsilat var; önce o makbuzları silin.'); }
        $s0['durum'] = 'iptal'; $s0['iptal'] = ['zaman' => date('c'), 'kim' => $ben['ad'] ?? $ben['pid'], 'neden' => $neden];
    } else {
        $tarih = (string)($g['tarih'] ?? '');
        if (!tarih_mi($tarih) || $tarih > $bugun || $tarih < substr($yil, 0, 4) . '-01-01') { kilit_ac($kl); pdur('Sözleşme tarihi geçersiz.'); }
        $tk = [];
        foreach (is_array($g['taksitler'] ?? null) ? $g['taksitler'] : [] as $n => $x) {
            $vd = (string)($x['vade'] ?? ''); $tt = round((float)($x['tutar'] ?? 0), 2);
            if (!tarih_mi($vd) || $tt <= 0) { kilit_ac($kl); pdur(($n + 1) . '. ödemenin tarihi ya da tutarı geçersiz.'); }
            $tk[] = ['no' => $n + 1, 'vade' => $vd, 'tutar' => $tt, 'odenen' => 0, 'kalan' => $tt, 'kalem' => $s0['taksitler'][$n]['kalem'] ?? ''];
        }
        if (!$tk || count($tk) > 12) { kilit_ac($kl); pdur('Ödeme planında 1-12 satır olmalı.'); }
        if (abs(array_sum(array_column($tk, 'tutar')) - (float)$s0['net']) > 0.009) { kilit_ac($kl); pdur('Ödeme planının toplamı sözleşme tutarına (' . number_format((float)$s0['net'], 2, ',', '.') . ' TL) eşit olmalı.'); }
        $s0['tarih'] = $tarih; $s0['taksitler'] = $tk; $s0['taksitSayisi'] = count($tk);
        $s0['aciklama'] = fin_yazi($g['aciklama'] ?? '', 300); $s0['indirimAciklama'] = fin_yazi($g['indirimAciklama'] ?? '', 120);
        // alınmış portal tahsilatları yeni plana tarih sırasıyla yeniden dağıtılır
        usort($mk, fn($a, $b) => strcmp($giris['makbuzlar'][$a]['tarih'] . $giris['makbuzlar'][$a]['no'], $giris['makbuzlar'][$b]['tarih'] . $giris['makbuzlar'][$b]['no']));
        $sd = $s0;
        foreach ($mk as $j) {
            $m = $giris['makbuzlar'][$j];
            $bu = round(array_sum(array_map(fn($d) => $d['soz'] === $id ? $d['tutar'] : 0, $m['dagilim'])), 2);
            [$dag, $art] = fin_dagit($sd, $bu);
            if ($art > 0.009) { kilit_ac($kl); pdur('Alınmış tahsilatlar yeni plana sığmıyor.'); }
            foreach ($dag as $d) foreach ($sd['taksitler'] as &$t) if ($t['no'] === $d['taksitNo']) { $t['kalan'] = round($t['kalan'] - $d['tutar'], 2); } unset($t);
            $giris['makbuzlar'][$j]['dagilim'] = array_merge(array_values(array_filter($m['dagilim'], fn($d) => $d['soz'] !== $id)), $dag);
        }
    }
    if ($islem === 'soz_duzelt' && json_encode($once) === json_encode(array_intersect_key($s0, $once))) { kilit_ac($kl); pdur('Değişiklik yok.'); }
    $s0['duzeltmeler'][] = ['zaman' => date('c'), 'kim' => $ben['ad'] ?? $ben['pid'], 'islem' => $islem === 'soz_iptal' ? 'iptal' : 'duzelt', 'onceki' => $once];
    $k['sozlesmeler'][$i] = $s0;
    @copy(fin_kayit_yol($yil), finans_klasor() . '/' . $yil . '-kayit-onceki.json');
    $ok = json_yaz(fin_kayit_yol($yil), $k);
    if ($ok && $islem === 'soz_duzelt' && $mk) { @copy(fin_giris_yol($yil), finans_klasor() . '/' . $yil . '-giris-onceki.json'); $ok = json_yaz(fin_giris_yol($yil), $giris); }
    if ($ok) fin_aktif_yaz($yil);
    kilit_ac($kl);
    if (!$ok) pdur('Kaydedilemedi.', 500);
    cevap(['ok' => true]);
}

if ($islem === 'tahsilat_liste') {
    // {yil, q, kaynak: hepsi|portal|k12, sayfa}: bütün tahsilatlar, en yeni başta, 10'ar 10'ar
    $q = fin_kucuk(trim((string)($g['q'] ?? ''))); $kay = (string)($g['kaynak'] ?? 'hepsi');
    $l = [];
    $uy = fn($o, $no) => $q === '' || strpos(fin_kucuk(($o['ad'] ?? '') . ' ' . ($o['no'] ?? '') . ' ' . $no), $q) !== false;
    if ($kay !== 'k12') foreach ($giris['makbuzlar'] as $m) {
        $o = $ogr[$m['oid']] ?? [];
        if (!$uy($o, $m['no'])) continue;
        $l[] = ['no' => $m['no'], 'tarih' => $m['tarih'], 'saat' => $m['saat'] ?? '', 'sira' => $m['tarih'] . ' ' . ($m['saat'] ?? '') . ' ' . ($m['zaman'] ?? ''), 'oid' => $m['oid'], 'ad' => $o['ad'] ?? '', 'ogrNo' => $o['no'] ?? '',
            'tutar' => $para(array_sum(array_column($m['satirlar'], 'tutar'))), 'kasa' => implode(' + ', array_map(fn($x) => $kasaAd[$x['kasa']] ?? $x['kasa'], $m['satirlar'])),
            'alan' => $m['alan'] ?? '', 'iptal' => !empty($m['iptal']), 'duzeltme' => count($m['duzeltmeler'] ?? []), 'portal' => true, 'soz' => $m['dagilim'][0]['soz'] ?? ''] + ($esl[$m['no']] ?? []);
    }
    if ($kay !== 'portal') foreach ($v['tahsilatlar'] as $t) {
        if (!empty($t['portal'])) continue;
        $o = $ogr[$t['oid'] ?? ''] ?? [];
        if (!$uy($o, (string)($t['makbuz'] ?? ''))) continue;
        $l[] = ['no' => (string)($t['makbuz'] ?? ''), 'tarih' => $t['tarih'] ?? '', 'saat' => '', 'sira' => ($t['tarih'] ?? '') . ' ', 'oid' => $t['oid'] ?? '', 'ad' => $o['ad'] ?? '', 'ogrNo' => $o['no'] ?? '',
            'tutar' => $para($t['tutar'] ?? 0), 'kasa' => $kasaAd[$t['kasa'] ?? ''] ?? ($t['kasa'] ?? ''), 'alan' => '', 'iptal' => false, 'duzeltme' => 0, 'portal' => false, 'soz' => $t['soz'] ?? '', 'aciklama' => $t['aciklama'] ?? ''];
    }
    usort($l, fn($a, $b) => strcmp($b['sira'], $a['sira']) ?: strcmp($b['no'], $a['no']));
    $tt = $para(array_sum(array_map(fn($x) => $x['iptal'] ? 0 : $x['tutar'], $l)));
    [$par, $top, $sy, $syS] = fin_sayfa($l, $g['sayfa'] ?? 1, 10);
    cevap(['ok' => true, 'liste' => $par, 'toplam' => $top, 'sayfa' => $sy, 'sayfaSayisi' => $syS] + ($tamMi ? ['toplamTutar' => $tt] : []) + $meta);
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
        if (($s['durum'] ?? '') === 'iptal') continue;      // portalda iptal edilen sözleşme hiç sayılmaz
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
