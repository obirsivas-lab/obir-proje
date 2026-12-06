<?php
// Öğretmen portalı ortak: kadro, ders programı, oturum, devamsızlık. Doğrudan açılmaz.
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) { http_response_code(404); exit; }
require_once __DIR__ . '/_odev-ortak.php';

const OTURUM_SN = 7 * 86400;
const GUN_AD = ['', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const AY_AD = ['', 'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

function pdur($m, $kod = 400, $ek = []) { cevap(['ok' => false, 'mesaj' => $m] + $ek, $kod); }
function dosya_json($ad, $yoksa = []) {
    $v = json_oku(odev_klasor() . '/' . $ad, $yoksa);
    if (!is_array($v)) pdur('Kayıtlar şu an okunamıyor. Lütfen biraz sonra tekrar deneyin.', 503);
    return $v;
}
function dosya_yaz($ad, array $v) {
    if (!json_yaz(odev_klasor() . '/' . $ad, $v)) pdur('Kaydedilemedi. Lütfen tekrar deneyin.', 500);
}
function kadro() { return dosya_json('personel.json')['kisiler'] ?? []; }
function ders_programi() { return dosya_json('ders.json', ['dersler' => [], 'gruplar' => []]); }
function grup_adi($g) { static $a = null; if ($a === null) $a = ders_programi()['gruplar'] ?? []; return $a[$g] ?? $g; }
function portal_ogrenciler() {
    $p = portal_verisi();
    if (!is_array($p) || !isset($p['ogrenciler'])) pdur('Öğrenci listesi şu an okunamıyor.', 503);
    return $p['ogrenciler'];
}
// grup => [oid => ad]  (adlar sıralı)
function grup_listesi($grup) {
    $l = [];
    foreach (portal_ogrenciler() as $o) if (($o['grup'] ?? '') === $grup && !empty($o['oid'])) $l[$o['oid']] = $o['ad'];
    $duz = function ($t) { return strtr($t, ['Ç' => 'Cz', 'Ğ' => 'Gz', 'İ' => 'Iz', 'Ö' => 'Oz', 'Ş' => 'Sz', 'Ü' => 'Uz', 'ç' => 'cz', 'ğ' => 'gz', 'ı' => 'hz', 'ö' => 'oz', 'ş' => 'sz', 'ü' => 'uz']); };
    uasort($l, function ($a, $b) use ($duz) { return strcasecmp($duz($a), $duz($b)); });
    return $l;
}
function tr_tarih($t) { $z = strtotime($t . ' 12:00'); return (int)date('j', $z) . ' ' . AY_AD[(int)date('n', $z)] . ' ' . GUN_AD[(int)date('N', $z)]; }

// ---------------- oturum ----------------
function guvenli_cerez() {
    $h = preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? '');
    return !in_array($h, ['localhost', '127.0.0.1'], true);
}
function cerez_yaz($deger, $bitis) {
    setcookie('obir_ogretmen', $deger, ['expires' => $bitis, 'path' => '/', 'secure' => guvenli_cerez(), 'httponly' => true, 'samesite' => 'Strict']);
}
function oturum_ac($pid) {
    $jeton = bin2hex(random_bytes(32));
    $d = odev_klasor() . '/oturum';
    foreach (glob($d . '/*.json') ?: [] as $y) { $v = json_oku($y, []); if (is_array($v) && (int)($v['bitis'] ?? 0) < time()) @unlink($y); }
    $sf = dosya_json('personel-sifre.json');
    dosya_yaz('oturum/' . hash('sha256', $jeton) . '.json', ['pid' => $pid, 'bitis' => time() + OTURUM_SN, 'surum' => $sf[$pid]['surum'] ?? '']);
    cerez_yaz($jeton, time() + OTURUM_SN);
}
// Giriş yapmış kişiyi döndürür ya da 401 ile durur. Şifre değişince / hesap kapanınca eski oturumlar geçersizdir.
function personel() {
    $j = (string)($_COOKIE['obir_ogretmen'] ?? '');
    $yok = function () { pdur('Lütfen giriş yapın.', 401, ['giris' => true]); };
    if (!preg_match('/^[a-f0-9]{64}$/', $j)) $yok();
    $ad = 'oturum/' . hash('sha256', $j) . '.json';
    $o = json_oku(odev_klasor() . '/' . $ad, null);
    if (!is_array($o) || (int)$o['bitis'] < time()) $yok();
    $k = kadro()[$o['pid']] ?? null;
    $sf = dosya_json('personel-sifre.json')[$o['pid']] ?? null;
    if (!$k || empty($k['aktif']) || !$sf || ($sf['surum'] ?? '') !== $o['surum']) $yok();
    if ($o['bitis'] - time() < OTURUM_SN - 86400) { $o['bitis'] = time() + OTURUM_SN; dosya_yaz($ad, $o); cerez_yaz($j, $o['bitis']); }
    return ['pid' => $o['pid']] + $k;
}
function rol($k, $r) { return in_array($r, $k['roller'] ?? [], true); }

// ---------------- yetki ----------------
// Öğretmenin girdiği gruplar ve dersler: grup => [ders, ...]. Yönetim hepsini görür.
function yetkili_gruplar($k) {
    $g = [];
    foreach (ders_programi()['dersler'] ?? [] as $x) {
        if (rol($k, 'yonetim') || ($x['pid'] ?? '') === $k['pid']) $g[$x['grup']][$x['ders']] = true;
    }
    return array_map('array_keys', $g);
}
function odev_yetkisi($k, $o) {
    if (rol($k, 'yonetim')) return true;
    if (($o['kim'] ?? '') === $k['pid']) return true;
    $y = yetkili_gruplar($k);
    foreach ($o['grup'] ?? [] as $g) if (!in_array($o['ders'] ?? '', $y[$g] ?? [], true)) return false;
    return !empty($o['grup']);
}

// ---------------- soru havuzu ----------------
// havuz_idleri, havuz_ozet, grup_sinifi, havuz_dersi: _odev-ortak.php (öğrenci tarafı da kullanır)
// dersin o sınıf seviyesindeki öğretmeni onaylar (birden çok öğretmen giriyorsa hepsi); yönetim yalnız görür
function havuz_yetki($k, $h) {
    $n = (int)$h['sinif']; $d = havuz_dersi($h['ders'], $n);
    foreach (ders_programi()['dersler'] ?? [] as $x) if (($x['pid'] ?? '') === $k['pid'] && grup_sinifi($x['grup']) === $n && havuz_dersi($x['ders'], $n) === $d) return 'onay';
    return rol($k, 'yonetim') ? 'gor' : null;
}
function havuz_sorulari($h, $onay) {
    $l = [];
    foreach ($h['konular'] as $k) foreach ($k['sorular'] as $s) {
        $oz = havuz_ozet($s); $o = $onay[$s['no']] ?? null;
        if ($o && $o['ozet'] !== $oz) $o = null;
        $l[] = $s + ['konu' => $k['ad'], 'ozet' => $oz, 'd' => $o['d'] ?? null, 'not' => $o['not'] ?? '', 'kim' => $o ? ($o['kim'] === 'kurum' ? 'Kurum' : (kadro()[$o['kim']]['ad'] ?? '')) : ''];
    }
    return $l;
}

// ---------------- devamsızlık ----------------
const DEVAM_GERI = 2;     // bugün + önceki 2 gün
function devam_gunu($t) {
    $t = (string)$t;
    if (!tarih_mi($t) || $t > date('Y-m-d') || $t < date('Y-m-d', strtotime('-' . DEVAM_GERI . ' days'))) pdur('Yalnız bugün ve önceki ' . DEVAM_GERI . ' gün için işlem yapılabilir.', 403);
    return $t;
}
function gun_gruplari($t) {
    $n = (int)date('N', strtotime($t . ' 12:00'));
    $g = [];
    foreach (ders_programi()['dersler'] ?? [] as $x) if ((int)$x['g'] === $n) $g[$x['grup']] = min($g[$x['grup']] ?? '99', $x['saat']);
    asort($g);
    return array_keys($g);
}
function devam_mesaji($ad, $t, $d) {
    $son = $d === 'gec' ? 'günü derse geç katılmıştır.' : 'günü derslere katılmamıştır.';
    return 'Sayın Velimiz, öğrencimiz ' . $ad . ', ' . tr_tarih($t) . ' ' . $son . ' Bilginize sunarız. Obir Kurs Merkezi';
}
// Öğrencinin kendi portalı için tek dosyalık kopya
function devam_ogrenciye($oid, $t, $d) {
    $v = dosya_json('devam-ogrenci/' . $oid . '.json');
    if ($d === null) unset($v[$t]); else $v[$t] = $d;
    ksort($v);
    dosya_yaz('devam-ogrenci/' . $oid . '.json', $v);
}

// ---------------- haftalık yükleme takibi ----------------
// kitap-yok.json: {"kayitlar": {"<pazartesi>|<grup>|<ders>[|test]": {tur (kitap|test; yoksa kitap), hafta, grup, ders, neden, kim, zaman}}}
function kitap_yok_kayitlari() { return dosya_json('kitap-yok.json', ['kayitlar' => []])['kayitlar'] ?? []; }
function eksik_odevler() {
    $pzt = date('Y-m-d', strtotime('monday this week'));
    $paz = date('Y-m-d', strtotime($pzt . ' +6 days'));
    $sinir = strtotime($pzt . ' 12:00');
    $muaf = ['Mantık', 'Mantık ve Rehberlik', 'Okuduğunu Anlama ve Mantık'];
    $bek = [];
    foreach (ders_programi()['dersler'] ?? [] as $x) if (($x['pid'] ?? '') !== '' && !in_array($x['ders'], $muaf, true)) $bek[$x['pid']][$x['grup'] . '|' . $x['ders']] = ['grup' => $x['grup'], 'ders' => $x['ders'], 'kitap' => null, 'test' => null];
    foreach (dosya_json('odevler.json', ['odevler' => []])['odevler'] as $o) {
        $tur = $o['tur'] === 'kitap' ? 'kitap' : ($o['tur'] === 'online' ? 'test' : null);
        if (!$tur) continue;
        $son = $tur === 'kitap' ? $o['kontrol'] : substr($o['bitis'], 0, 10);
        if ($son < $pzt || $son > $paz) continue;
        $d = (isset($o['zaman']) && strtotime($o['zaman']) > $sinir) ? 'gec' : 'tamam';
        foreach ($bek as $pid => &$l) foreach ($l as &$s) if ($s['ders'] === $o['ders'] && in_array($s['grup'], $o['grup'], true) && $s[$tur] !== 'tamam') $s[$tur] = $d;
        unset($l, $s);
    }
    // Öğretmenin "bu hafta kitap ödevi / online test yok" bildirimi: o tür eksik sayılmaz (verilmiş ödev varsa o geçerli kalır)
    foreach (kitap_yok_kayitlari() as $y) {
        if ($y['hafta'] !== $pzt) continue;
        $t = ($y['tur'] ?? 'kitap') === 'test' ? 'test' : 'kitap';
        foreach ($bek as $pid => &$l) foreach ($l as &$s) if ($s['grup'] === $y['grup'] && $s['ders'] === $y['ders'] && $s[$t] === null) { $s[$t] = 'yok'; $s[$t . 'Neden'] = $y['neden'] ?? ''; }
        unset($l, $s);
    }
    $sonuc = []; $toplam = 0;
    foreach ($bek as $pid => $l) {
        $eks = 0;
        $sat = [];
        foreach ($l as $s) { $eks += ($s['kitap'] === null) + ($s['test'] === null); $sat[] = ['sinif' => grup_adi($s['grup'])] + $s; }
        usort($sat, function ($a, $b) { return strnatcmp($a['sinif'], $b['sinif']); });
        $toplam += $eks;
        $kk = kadro()[$pid] ?? ['ad' => $pid];
        $sonuc[] = ['pid' => (string)$pid, 'ad' => $kk['ad'], 'foto' => $kk['foto'] ?? '', 'eksik' => $eks, 'satir' => $sat];
    }
    usort($sonuc, function ($a, $b) { return $b['eksik'] <=> $a['eksik']; });
    return ['hafta' => $pzt, 'haftaAd' => tr_tarih($pzt) . ' – ' . tr_tarih($paz), 'gecti' => time() >= $sinir, 'toplam' => $toplam, 'ogretmenler' => $sonuc];
}
