<?php
// Öğretmen portalı servisi (ogretmen.html). Şifreler yalnız özet olarak saklanır; veli telefonu yalnız devamsızlık yetkisine gider.
require __DIR__ . '/_personel-ortak.php';
require __DIR__ . '/_ozel-ders.php';
require __DIR__ . '/_ders-notu.php';
require __DIR__ . '/_ders-rapor.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') pdur('Geçersiz istek.', 405);
if (($_SERVER['HTTP_X_OBIR'] ?? '') !== '1' || stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) pdur('Geçersiz istek.', 400);   // başka siteden gönderilemesin
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > (isset($_COOKIE['obir_ogretmen']) ? 3500000 : 20000)) pdur('Dosya çok büyük.', 413);
$g = json_decode((string)file_get_contents('php://input'), true);
if (!is_array($g)) pdur('Geçersiz istek.');
$islem = (string)($g['islem'] ?? '');

function metni($v, $n) {
    if (!is_string($v)) return '';
    $v = trim((string)preg_replace('/[\x00-\x1F]+/', ' ', $v));
    return preg_match('/^.{0,' . $n . '}/us', $v, $m) ? $m[0] : '';
}

// ---------------- giriş ----------------
// Kadro listesi giriş yapmamış kimseye gönderilmez; öğretmen adını yazar ("zeynep", "Zeynep Hoca", "Zeynep Altunbaş").
function ad_duz($t) {
    $t = strtr(metni($t, 80), ['İ' => 'i', 'I' => 'i', 'ı' => 'i', 'Ç' => 'c', 'ç' => 'c', 'Ğ' => 'g', 'ğ' => 'g', 'Ö' => 'o', 'ö' => 'o', 'Ş' => 's', 'ş' => 's', 'Ü' => 'u', 'ü' => 'u', 'Â' => 'a', 'â' => 'a', 'î' => 'i']);
    $t = trim((string)preg_replace('/[^a-z]+/', ' ', strtolower($t)));
    return (string)preg_replace('/ (hoca|hocam|ogretmen)$/', '', $t);
}
// Ad tek bir kişiye uyuyorsa pid, yoksa kişiyle ilgisiz sabit bir anahtar (kilit sayacı aynı davransın, kimin kayıtlı olduğu anlaşılmasın)
function ad_pid($t) {
    $d = ad_duz($t);
    $l = [];
    if ($d !== '') foreach (kadro() as $pid => $k) {
        $tam = ad_duz($k['ad']);
        if (!empty($k['aktif']) && ($d === $tam || strpos($tam . ' ', $d . ' ') === 0)) $l[] = (string)$pid;
    }
    return count($l) === 1 ? $l[0] : '?' . substr(hash('sha256', $d), 0, 16);
}
if ($islem === 'giris' || $islem === 'kur') {
    $pid = ad_pid($g['ad'] ?? '');
    $k = kadro()[$pid] ?? null;
    // yanlış deneme kilidi: kişi+IP başına 5 / 15 dk, kişi başına 30 / saat
    $kilit = kilitle();
    if (!$kilit) pdur('Şu an giriş yapılamıyor.', 503);
    $ip = hash('sha256', 'ogretmen' . ($_SERVER['HTTP_CF_CONNECTING_IP'] ?? $_SERVER['REMOTE_ADDR'] ?? ''));
    $dn = json_oku(odev_klasor() . '/giris-deneme.json', []);
    if (!is_array($dn)) $dn = [];
    $dn = array_values(array_filter($dn, function ($x) { return $x['z'] > time() - 3600; }));
    $kisiIp = count(array_filter($dn, function ($x) use ($pid, $ip) { return $x['p'] === $pid && $x['i'] === $ip && $x['z'] > time() - 900; }));
    $kisi = count(array_filter($dn, function ($x) use ($pid) { return $x['p'] === $pid; }));
    $ipTop = count(array_filter($dn, function ($x) use ($ip) { return $x['i'] === $ip && $x['z'] > time() - 900; }));
    if ($kisiIp >= 5 || $kisi >= 30 || $ipTop >= 20) pdur('Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.', 429);
    $hata = function ($m) use (&$dn, $pid, $ip, $kilit) {
        if (count($dn) < 2000) $dn[] = ['p' => substr($pid, 0, 40), 'i' => $ip, 'z' => time()];
        dosya_yaz('giris-deneme.json', $dn);
        kilit_ac($kilit);
        usleep(400000);
        pdur($m, 403);
    };
    $sfl = dosya_json('personel-sifre.json');
    if ($islem === 'giris') {
        $sifre = (string)($g['sifre'] ?? '');
        $ozet = $sfl[$pid]['ozet'] ?? '$2y$10$usesomesillystringforsalttttttttttttttttttttttttttttt';
        $dogru = password_verify(substr($sifre, 0, 200), $ozet);
        if (!$k || empty($k['aktif']) || !isset($sfl[$pid]) || !$dogru) $hata('Ad ya da şifre yanlış.');
    } else {
        $kod = strtoupper((string)preg_replace('/[^A-Za-z0-9]/', '', (string)($g['kod'] ?? '')));
        $davet = dosya_json('personel-davet.json');
        $d = $davet[$pid] ?? null;
        if (!$k || empty($k['aktif']) || !is_array($d) || $d['bitis'] < time() || !hash_equals($d['ozet'], hash('sha256', $kod))) $hata('Ad ya da davet kodu yanlış, ya da kodun süresi dolmuş.');
        $sifre = (string)($g['sifre'] ?? '');
        if (strlen($sifre) < 8 || strlen($sifre) > 72) pdur('Şifre en az 8 karakter olmalı.', 422);
        $sfl[$pid] = ['ozet' => password_hash($sifre, PASSWORD_BCRYPT), 'surum' => bin2hex(random_bytes(8)), 'zaman' => date('c')];
        dosya_yaz('personel-sifre.json', $sfl);
        unset($davet[$pid]);
        dosya_yaz('personel-davet.json', $davet);
    }
    $dn = array_values(array_filter($dn, function ($x) use ($pid, $ip) { return !($x['p'] === $pid && $x['i'] === $ip); }));
    dosya_yaz('giris-deneme.json', $dn);
    oturum_ac($pid);
    cevap(['ok' => true]);
}
if ($islem === 'cikis') {
    $j = (string)($_COOKIE['obir_ogretmen'] ?? '');
    if (preg_match('/^[a-f0-9]{64}$/', $j)) @unlink(odev_klasor() . '/oturum/' . hash('sha256', $j) . '.json');
    cerez_yaz('', time() - 3600);
    cevap(['ok' => true]);
}

// ---------------- buradan sonrası giriş ister ----------------
$ben = personel();
$bugun = date('Y-m-d');

if ($islem === 'ben') {
    $dersler = array_values(array_filter(ders_programi()['dersler'] ?? [], function ($x) use ($ben) { return ($x['pid'] ?? '') === $ben['pid']; }));
    $y = [];
    foreach (yetkili_gruplar($ben) as $gr => $d) $y[] = ['grup' => (string)$gr, 'ad' => grup_adi($gr), 'dersler' => $d, 'sayi' => count(grup_listesi($gr))];
    usort($y, function ($a, $b) { return strnatcmp($a['ad'], $b['ad']); });
    $ozd = ozel_oku(); $ozel = ozel_program($ozd); $ozVar = [];
    foreach ($ozd['ogr'] as $o) if (empty($o['bitti'])) foreach ($o['planlar'] as $p) foreach ($p['saatler'] as $s) if (empty($s['son'])) $ozVar[] = [(int)$s['g'], $s['saat'], $p['hoca'], $o['ad']];
    foreach (ozel_eski($ozVar) as $x) $ozel[] = $x + ['ozel' => true];
    $kendi = [];
    foreach ($dersler as $x) $kendi[$x['grup']][$x['ders']] = true;
    foreach ($y as &$s) { $s['kendi'] = isset($kendi[$s['grup']]); $s['kendiDers'] = array_keys($kendi[$s['grup']] ?? []); }
    unset($s);
    usort($y, function ($a, $b) { return ($b['kendi'] <=> $a['kendi']) ?: strnatcmp($a['ad'], $b['ad']); });
    $dersler = array_merge($dersler, array_values(array_filter($ozel, function ($x) use ($ben) { return $x['pid'] === $ben['pid']; })));
    $tum = [];
    if (rol($ben, 'yonetim')) {
        $adlar = array_map(function ($k) { return $k['ad']; }, kadro());
        $tum = array_map(function ($x) use ($adlar) { return $x + ['hoca' => $adlar[$x['pid']] ?? '']; }, array_merge(ders_programi()['dersler'] ?? [], $ozel));
    }
    cevap(['ok' => true, 'bugun' => $bugun, 'kisi' => ['pid' => $ben['pid'], 'ad' => $ben['ad'], 'gorev' => $ben['gorev'] ?? '', 'foto' => $ben['foto'] ?? '', 'roller' => $ben['roller'] ?? []],
           'dersler' => $dersler, 'tumDersler' => $tum, 'siniflar' => $y, 'havuz' => count(havuz_gorunen($ben)), 'ozd' => rol($ben, 'yonetim') || ozel_hocasi($ozd, $ben['pid'])]);
}

// ---------------- çalışma programı oluşturucu (rehberlik / yönetim) ----------------
// Program, odev-yonetim program_yaz ile aynı biçimde kaydedilir (odevler.json tur=program + programgun/<id>.json); PDF sayfası yoktur (sayfa: []),
// öğrenci "Programı görüntüle"de program-sablon.js şablonunu görür. Her hafta ayrı kayıt; kaynak=portal, kim=hazırlayan.
function prg_gun_temizle($bas, $raw) {
    $gunler = [];
    foreach (is_array($raw) ? $raw : [] as $t => $gn) {
        $t = (string)$t;
        if (!tarih_mi($t) || $t < $bas || $t > hafta_sonu($bas) || !is_array($gn)) pdur('Gün program haftasının dışında: ' . metni($t, 12));
        $is = [];
        foreach (array_slice(is_array($gn['isler'] ?? null) ? array_values($gn['isler']) : [], 0, 20) as $x) {
            if (!is_array($x) || metni($x['ders'] ?? '', 40) === '') continue;
            $s = $x['soru'] ?? 0;
            $s = is_numeric($s) ? (int)$s : 0;
            if ($s < 0 || $s > 500) pdur('Soru sayısı hatalı: ' . $t);
            $is[] = ['ders' => metni($x['ders'], 40), 'konu' => metni($x['konu'] ?? '', 160), 'soru' => $s, 'ek' => ''];
        }
        $adl = function ($l) { return array_slice(array_values(array_filter(array_map(function ($x) { return metni($x, 60); }, is_array($l) ? $l : []), 'strlen')), 0, 5); };
        $gunler[$t] = ['isler' => $is, 'yazili' => $adl($gn['yazili'] ?? null), 'yarin' => $adl($gn['yarin'] ?? null), 'kitap' => metni($gn['kitap'] ?? '', 60), 'cumle' => metni($gn['cumle'] ?? '', 200)];
    }
    return $gunler;
}
if (in_array($islem, ['prg_liste', 'prg_ac', 'prg_ogrenci', 'prg_kaydet', 'prg_sil', 'prg_yazdir', 'prg_kontrol', 'prg_kontrol_yaz'], true)) {
    if (!rol($ben, 'rehberlik') && !rol($ben, 'yonetim')) pdur('Bu bölüm rehberlik içindir.', 403);
    $kd = odev_klasor();
    $ogrler = portal_ogrenciler();
    $gruplar = []; $ad = [];
    foreach ($ogrler as $o) if (!empty($o['oid'])) { $ad[$o['oid']] = $o['ad']; if (!empty($o['grup'])) $gruplar[$o['grup']] = ($gruplar[$o['grup']] ?? 0) + 1; }
    $adlar = array_map(function ($k) { return $k['ad']; }, kadro());
    $sekizMi = function ($oids) use ($ogrler) {          // programın bütün öğrencileri 8. sınıf mı
        $n = 0;
        foreach ($ogrler as $o) if (!empty($o['oid']) && in_array($o['oid'], $oids, true)) { if (grup_sinifi($o['grup'] ?? '') !== 8) return false; $n++; }
        return $n > 0;
    };

    if ($islem === 'prg_liste') {
        $l = [];
        foreach (dosya_json('odevler.json')['odevler'] ?? [] as $id => $o) {
            if (($o['tur'] ?? '') !== 'program') continue;
            $sn = json_oku($kd . '/program/' . $id . '.json', []);
            $l[] = ['id' => (string)$id, 'baslik' => $o['baslik'] ?? '', 'hafta' => $o['hafta'] ?? '', 'bireysel' => !empty($o['bireysel']),
                    'kime' => !empty($o['bireysel']) ? array_values(array_filter(array_map(function ($x) use ($ad) { return $ad[$x] ?? ''; }, $o['uyeler'] ?? []))) : array_map('grup_adi', $o['grup'] ?? []),
                    'grup' => $o['grup'] ?? [], 'ogrenci' => count(array_intersect($o['uyeler'] ?? [], array_keys($ad))), 'portal' => ($o['kaynak'] ?? '') === 'portal', 'kim' => $adlar[$o['kim'] ?? ''] ?? '',
                    'sonuc' => is_array($sn) && $sn, 'gun' => is_file($kd . '/programgun/' . $id . '.json')];
        }
        usort($l, function ($a, $b) { return strcmp($b['hafta'] . $b['id'], $a['hafta'] . $a['id']); });
        $gl = [];
        foreach ($gruplar as $gr => $n) $gl[] = ['grup' => (string)$gr, 'ad' => grup_adi($gr), 'sayi' => $n, 'sinif' => grup_sinifi($gr)];
        usort($gl, function ($a, $b) { return strnatcmp($a['ad'], $b['ad']); });
        cevap(['ok' => true, 'programlar' => array_slice($l, 0, 80), 'gruplar' => $gl, 'bugun' => date('Y-m-d')]);
    }
    // Program kontrolü: hafta hafta, öğrenci öğrenci. Öğrencinin O HAFTAKİ geçerli programı (kişiye özel olan sınıfınkinin yerine geçer).
    // Taban (on): online test + soru havuzu; sonuç bunun altına kaydedilemez. Kitap ödevi payı yalnız öneridir.
    if ($islem === 'prg_kontrol' || $islem === 'prg_kontrol_yaz') {
        $bugun = date('Y-m-d');
        $yaz = $islem === 'prg_kontrol_yaz';
        $kilit = $yaz ? kilitle() : true;
        if (!$kilit) pdur('Kaydedilemedi.', 503);
        $od = dosya_json('odevler.json')['odevler'] ?? [];
        $hl = [];
        foreach ($od as $o) if (($o['tur'] ?? '') === 'program' && tarih_mi($o['hafta'] ?? '') && $o['hafta'] <= $bugun) $hl[$o['hafta']] = 1;
        $hl = array_map('strval', array_keys($hl)); rsort($hl); $hl = array_slice($hl, 0, 10);
        $hf = (string)($g['hafta'] ?? '');
        $onb = [];
        $satir = function ($o) use ($od, &$hf, &$onb, $adlar) {
            $d = program_durumu($o['oid'], $o['grup'] ?? '', $hf, $od, $onb);
            if (!$d) return null;
            $iz = program_iz_son($d['id'], $o['oid'], $onb);
            unset($d['idler']);
            return ['oid' => $o['oid'], 'ad' => $o['ad'], 'grup' => $o['grup'] ?? '', 'grupAd' => !empty($o['grup']) ? grup_adi($o['grup']) : 'Sınıfsız',
                    'oneri' => program_oneri($d['d'], $iz, $d['on'], $d['oto']), 'kim' => $d['d'] !== null && $iz ? ($adlar[$iz['kim']] ?? '') : ''] + $d;
        };
        if ($yaz) {                                                    // {hafta, oid, d: 0..100 | "gelmedi" | null (geri al)}
            $d = $g['d'] ?? null; $ogr = null;
            foreach ($ogrler as $o) if (($o['oid'] ?? '') === ($g['oid'] ?? '-')) $ogr = $o;
            if (!$ogr || !in_array($hf, $hl, true) || !($d === null || $d === 'gelmedi' || (is_int($d) && $d >= 0 && $d <= 100))) pdur('Geçersiz istek.');
            $pd = program_durumu($ogr['oid'], $ogr['grup'] ?? '', $hf, $od, $onb);
            if (!$pd) pdur('Bu öğrencinin o hafta programı yok.', 404);
            $yuk = is_int($d) && $d < $pd['on'];
            if ($yuk) $d = $pd['on'];
            foreach ($d === null ? $pd['idler'] : [$pd['id']] as $id) {
                $s = dosya_json('program/' . $id . '.json');
                if ($d === null && !array_key_exists($ogr['oid'], $s)) continue;
                if ($d === null) unset($s[$ogr['oid']]); else $s[$ogr['oid']] = $d;
                if ($s) dosya_yaz('program/' . $id . '.json', $s); else @unlink($kd . '/program/' . $id . '.json');
                program_iz_yaz($id, [['z' => date('c'), 'kim' => $ben['pid'], 'oid' => $ogr['oid'], 'd' => $d, 'on' => $pd['on'], 'oto' => $pd['oto']]]);
            }
            $onb = [];
            cevap(['ok' => true, 'ogrenci' => $satir($ogr), 'yukseltildi' => $yuk]);
        }
        if (!in_array($hf, $hl, true)) {                               // varsayılan: kontrol zamanı gelmiş (en az 4 gündür süren ya da biten) en yeni hafta
            $hf = $hl[0] ?? '';
            foreach ($hl as $x) if ($x <= date('Y-m-d', strtotime('-4 days'))) { $hf = $x; break; }
        }
        $l = [];
        if ($hf !== '') foreach ($ogrler as $o) if (!empty($o['oid']) && ($x = $satir($o))) $l[] = $x;
        $sr = []; foreach ($gruplar as $gr => $_) foreach (array_keys(grup_listesi((string)$gr)) as $i => $oid) $sr[$oid] = $i;
        usort($l, function ($a, $b) use ($sr) { return strnatcmp($a['grupAd'], $b['grupAd']) ?: (($sr[$a['oid']] ?? 0) <=> ($sr[$b['oid']] ?? 0)); });
        cevap(['ok' => true, 'hafta' => $hf, 'haftalar' => array_map(function ($x) { return ['t' => $x, 'son' => hafta_sonu($x)]; }, $hl), 'ogrenciler' => $l, 'bugun' => $bugun]);
    }
    if ($islem === 'prg_ogrenci') {
        $gr = metni($g['grup'] ?? '', 60);
        if (!isset($gruplar[$gr])) pdur('Sınıf bulunamadı.');
        $l = []; foreach (grup_listesi($gr) as $oid => $a) $l[] = ['oid' => (string)$oid, 'ad' => $a];
        cevap(['ok' => true, 'ogrenciler' => $l]);
    }
    $prgBul = function ($id) {
        $o = preg_match('/^[a-z0-9-]{4,40}$/', (string)$id) ? (dosya_json('odevler.json')['odevler'][$id] ?? null) : null;
        if (!$o || ($o['tur'] ?? '') !== 'program') pdur('Program bulunamadı.', 404);
        return $o;
    };
    if ($islem === 'prg_ac' || $islem === 'prg_yazdir') {          // {id} : düzenleme / kopyalama / yazdırma için
        $id = (string)($g['id'] ?? ''); $o = $prgBul($id);
        $gn = json_oku($kd . '/programgun/' . $id . '.json', []);
        if (is_array($gn) && $sekizMi($o['uyeler'] ?? [])) $gn = program_inkilap($gn);
        $og = [];
        foreach ($o['uyeler'] ?? [] as $oid) if (isset($ad[$oid])) {
            $gr = ''; foreach ($ogrler as $x) if (($x['oid'] ?? '') === $oid) $gr = $x['grup'] ?? '';
            $og[] = ['oid' => $oid, 'ad' => $ad[$oid], 'grupAd' => $gr ? grup_adi($gr) : ''];
        }
        usort($og, function ($a, $b) { return strcmp($a['grupAd'] . $a['ad'], $b['grupAd'] . $b['ad']); });
        cevap(['ok' => true, 'id' => $id, 'program' => ['baslik' => $o['baslik'] ?? '', 'hafta' => $o['hafta'], 'grup' => $o['grup'] ?? [], 'bireysel' => !empty($o['bireysel']), 'not' => $o['not'] ?? '',
               'sinifAd' => $o['sinifAd'] ?? '', 'haftaNo' => $o['haftaNo'] ?? 1, 'haftaTop' => $o['haftaTop'] ?? 1, 'portal' => ($o['kaynak'] ?? '') === 'portal', 'hoca' => $adlar[$o['kim'] ?? ''] ?? ''],
               'gunler' => (object)(is_array($gn) ? $gn : []), 'ogrenciler' => $og]);
    }
    if ($islem === 'prg_kaydet') {
        // {grup[] | oidler[], sinifAd, not, haftalar: [{id?, bas, gunler: {t: gün}}]} ; her hafta bir kayıt
        $grup = array_values(array_unique(array_filter(is_array($g['grup'] ?? null) ? $g['grup'] : [], function ($x) use ($gruplar) { return is_string($x) && isset($gruplar[$x]); })));
        $oidler = array_values(array_unique(array_filter(is_array($g['oidler'] ?? null) ? $g['oidler'] : [], function ($x) use ($ad) { return is_string($x) && isset($ad[$x]); })));
        if ((bool)$grup === (bool)$oidler) pdur('Sınıf ya da öğrenci seçin.');
        $hl = is_array($g['haftalar'] ?? null) ? array_values($g['haftalar']) : [];
        if (!$hl || count($hl) > 2) pdur('Program 1 ya da 2 hafta olmalı.');
        $kilit = kilitle();
        if (!$kilit) pdur('Kaydedilemedi.', 503);
        $depo = dosya_json('odevler.json');
        $ids = [];
        foreach ($hl as $n => $h) {
            $bas = (string)($h['bas'] ?? '');
            if (!tarih_mi($bas) || $bas < date('Y-m-d', strtotime('-7 days')) || $bas > date('Y-m-d', strtotime('+90 days'))) pdur('Başlangıç tarihini kontrol edin.');
            $gunler = prg_gun_temizle($bas, $h['gunler'] ?? []);
            if (!array_filter($gunler, function ($x) { return $x['isler'] || $x['kitap']; })) pdur(($n + 1) . '. haftada hiç görev yok.');
            $id = (string)($h['id'] ?? '');
            if ($id !== '') {                                          // düzenleme: yalnız portalda hazırlanmış ve sonucu girilmemiş program
                $e = $depo['odevler'][$id] ?? null;
                if (!$e || ($e['tur'] ?? '') !== 'program' || ($e['kaynak'] ?? '') !== 'portal') pdur('Bu program düzenlenemez.', 403);
                $sn = json_oku($kd . '/program/' . $id . '.json', []);
                if (is_array($sn) && $sn) pdur('Kontrol sonucu girilmiş program değiştirilemez.', 409);
            } else $id = 'prg-' . str_replace('-', '', substr($bas, 2)) . '-' . bin2hex(random_bytes(3));
            $uyeler = [];
            foreach ($ogrler as $og) if (!empty($og['oid']) && ($oidler ? in_array($og['oid'], $oidler, true) : in_array($og['grup'] ?? '', $grup, true))) $uyeler[] = $og['oid'];
            if (!$uyeler) pdur('Seçilen sınıfta öğrenci bulunamadı.');
            if ($sekizMi($uyeler)) $gunler = program_inkilap($gunler);
            $depo['odevler'][$id] = ['tur' => 'program', 'grup' => $grup, 'bireysel' => (bool)$oidler, 'ders' => 'Rehberlik',
                                     'baslik' => metni($g['sinifAd'] ?? '', 40) . ' çalışma programı' . (count($hl) > 1 ? ' (' . ($n + 1) . '. hafta / ' . count($hl) . ')' : ''),
                                     'not' => metni($g['not'] ?? '', 400), 'verildi' => min($bas, date('Y-m-d')), 'hafta' => $bas, 'sayfa' => [], 'uyeler' => $uyeler,
                                     'kaynak' => 'portal', 'kim' => $ben['pid'], 'sinifAd' => metni($g['sinifAd'] ?? '', 40), 'haftaNo' => $n + 1, 'haftaTop' => count($hl), 'z' => date('c')];
            if (!json_yaz($kd . '/programgun/' . $id . '.json', $gunler)) pdur('Kaydedilemedi.', 500);
            $ids[] = $id;
        }
        dosya_yaz('odevler.json', $depo);
        cevap(['ok' => true, 'idler' => $ids, 'ogrenci' => count($uyeler)]);
    }
    if ($islem === 'prg_sil') {
        $id = (string)($g['id'] ?? ''); $o = $prgBul($id);
        if (($o['kaynak'] ?? '') !== 'portal') pdur('PDF ile yüklenen program buradan silinemez; kuruma bildirin.', 403);
        if ($o['kim'] !== $ben['pid'] && !rol($ben, 'yonetim')) pdur('Yalnız hazırlayan ya da yönetim silebilir.', 403);
        $sn = json_oku($kd . '/program/' . $id . '.json', []);
        if (is_array($sn) && $sn) pdur('Kontrol sonucu girilmiş program silinemez.', 409);
        $kilit = kilitle();
        if (!$kilit) pdur('Silinemedi.', 503);
        $depo = dosya_json('odevler.json');
        unset($depo['odevler'][$id]);
        dosya_yaz('odevler.json', $depo);
        @unlink($kd . '/programgun/' . $id . '.json');
        cevap(['ok' => true]);
    }
}

// ---------------- deneme analizi: eksik konu bildirimleri ve önlemler ----------------
// Ders öğretmeni yalnız kendi sınıflarındaki kendi derslerini, rehberlik ve yönetim hepsini görür.
// Kart: aynı konuda en az 3 öğrenci eksik ya da bir öğrencide ciddi düşüş (en az 3 soruda %25 ve altı). Önlem kartın son denemesine bağlanır;
// sonraki denemede aynı öğrencilerin o konudaki sonucu "önce → sonra" olarak gösterilir.
// Kurumda dersi ve öğretmeni olmayan dersler öğretmen bildirimine girmez (kullanıcı 2026-12-02: Din Kültürü verilmiyor;
// havuza Din soruları eklenince öğrenci önerileri eşleştirme tablosu üzerinden kendiliğinden çalışır)
const ANALIZ_DISI = ['Din Kültürü'];
function ders_kok($d) {
    $d = strtr((string)preg_replace('/^T\.C\.\s*/u', '', (string)$d), ['İ' => 'i', 'I' => 'ı', 'Ç' => 'ç', 'Ğ' => 'ğ', 'Ö' => 'ö', 'Ş' => 'ş', 'Ü' => 'ü']);
    return strtolower(explode(' ', trim($d))[0]);
}
function analiz_kartlari($ben) {
    $tum = rol($ben, 'rehberlik') || rol($ben, 'yonetim');
    $yg = yetkili_gruplar($ben);
    $pv = portal_verisi();
    $sinavlar = is_array($pv) ? ($pv['sinavlar'] ?? []) : [];
    $es = dosya_json('deneme-eslesme.json');
    $K = [];
    foreach (portal_ogrenciler() as $o) {
        $gr = (string)($o['grup'] ?? '');
        if ($gr === '' || empty($o['oid']) || empty($o['sonuclar']) || (!$tum && !isset($yg[$gr]))) continue;
        $izin = $tum ? null : array_map('ders_kok', $yg[$gr]);
        foreach (deneme_analizi($o, $sinavlar, $es, true) as $e) {
            if (in_array($e['ders'], ANALIZ_DISI, true)) continue;
            if ($izin !== null && !in_array(ders_kok($e['ders']), $izin, true)) continue;
            $kk = $gr . '|' . $e['ders'] . '|' . ($e['konu'] ?? '#' . $e['kazanim']);
            if (!isset($K[$kk])) $K[$kk] = ['kart' => $kk, 'grup' => $gr, 'grupAd' => grup_adi($gr), 'ders' => $e['ders'], 'konu' => $e['konu'], 'kazanim' => $e['kazanim'], 'eksik' => [], 'son' => []];
            $K[$kk]['son'][$o['oid']] = $e['son'];
            if ($e['eksik']) $K[$kk]['eksik'][] = ['oid' => $o['oid'], 'ad' => $o['ad'], 'basari' => $e['basari'], 'soru' => $e['son']['soru'], 'dogru' => $e['son']['dogru']];
        }
    }
    $onlem = dosya_json('onlem.json');
    $adlar = array_map(function ($k) { return $k['ad']; }, kadro());
    $l = [];
    foreach ($K as $kk => $c) {
        $sinav = null;                                   // kartın son denemesi: öğrencilerin en yeni sınavı
        foreach ($c['son'] as $s) if (!$sinav || $s['tarih'] > $sinav['tarih']) $sinav = $s;
        $on = null; $onceki = null;
        foreach ($onlem as $a => $o) {
            if (($o['kart'] ?? '') !== $kk) continue;
            $x = ['anahtar' => $a, 'tur' => $o['tur'], 'turAd' => ONLEM_TUR[$o['tur']] ?? $o['tur'], 'tarih' => $o['tarih'] ?? '', 'saat' => $o['saat'] ?? '', 'not' => $o['not'] ?? '',
                  'kim' => $adlar[$o['kim']] ?? '', 'benim' => $o['kim'] === $ben['pid'], 'sayi' => count($o['ogrenciler'] ?? []), 'once' => $o['once'] ?? null, 'z' => $o['z'] ?? ''];
            if (($o['sinav'] ?? '') === $sinav['s']) { $on = $x; continue; }
            // önceki önlem: o öğrencilerin daha yeni denemedeki sonucu
            $t = 0; $d = 0;
            foreach ($o['ogrenciler'] ?? [] as $oid) { $s = $c['son'][$oid] ?? null; if ($s && $s['s'] !== $o['sinav'] && $s['tarih'] > ($o['sinavTarih'] ?? '')) { $t += $s['soru']; $d += $s['dogru']; } }
            $x['sonra'] = $t ? (int)round($d * 100 / $t) : null;
            if (!$onceki || $x['z'] > $onceki['z']) $onceki = $x;
        }
        $n = count($c['eksik']);
        $ciddi = array_filter($c['eksik'], function ($x) { return $x['basari'] <= 25 && $x['soru'] >= 3; });
        if ($n < 3 && !$ciddi && !$on && !($onceki && $onceki['sonra'] !== null)) continue;
        usort($c['eksik'], function ($a, $b) { return $a['basari'] <=> $b['basari']; });
        $l[] = ['kart' => $kk, 'grup' => $c['grup'], 'grupAd' => $c['grupAd'], 'ders' => $c['ders'], 'konu' => $c['konu'] ?: $c['kazanim'], 'havuzlu' => (bool)$c['konu'],
                'sinav' => $sinav['ad'], 'sinavTarih' => $sinav['tarih'], 'ogrenciler' => $c['eksik'], 'ortak' => $n >= 3,
                'ort' => $n ? (int)round(array_sum(array_column($c['eksik'], 'basari')) / $n) : null, 'onlem' => $on, 'onceki' => $onceki];
    }
    usort($l, function ($a, $b) { return ((bool)$a['onlem'] <=> (bool)$b['onlem']) ?: (count($b['ogrenciler']) <=> count($a['ogrenciler'])) ?: ($a['ort'] <=> $b['ort']); });
    return [$l, $K];
}
if ($islem === 'analiz') {
    [$l] = analiz_kartlari($ben);
    cevap(['ok' => true, 'kartlar' => array_slice($l, 0, 80), 'turler' => ONLEM_TUR, 'bekleyen' => count(array_filter($l, function ($x) { return !$x['onlem'] && $x['ogrenciler']; }))]);
}
if ($islem === 'onlem_yaz') {                     // {kart, tur, tarih?, saat?, not, ogrenciler[oid]}
    $kilit = kilitle();
    if (!$kilit) pdur('Kaydedilemedi.', 503);
    [$l, $K] = analiz_kartlari($ben);
    $kk = (string)($g['kart'] ?? '');
    $kart = null; foreach ($l as $x) if ($x['kart'] === $kk) $kart = $x;
    if (!$kart) pdur('Bu bildirim artık yok ya da size ait değil; sayfayı yenileyin.', 404);
    $tur = (string)($g['tur'] ?? '');
    if (!isset(ONLEM_TUR[$tur])) pdur('Önlem türünü seçin.');
    $tarih = (string)($g['tarih'] ?? '');
    if (in_array($tur, ['etut', 'tekrar'], true) && (!tarih_mi($tarih) || $tarih < date('Y-m-d', strtotime('-7 days')))) pdur('Tarihi seçin.');
    $saat = preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', (string)($g['saat'] ?? '')) ? $g['saat'] : '';
    $gecerli = array_column($kart['ogrenciler'], 'oid');
    $ogr = array_values(array_intersect(is_array($g['ogrenciler'] ?? null) ? $g['ogrenciler'] : [], array_keys($K[$kk]['son'])));
    if (!$ogr) $ogr = $gecerli;
    $once = []; foreach ($kart['ogrenciler'] as $x) if (in_array($x['oid'], $ogr, true)) $once[] = $x['soru'] ? $x['dogru'] * 100 / $x['soru'] : 0;
    $sinavS = ''; foreach ($K[$kk]['son'] as $s) if ($s['ad'] === $kart['sinav']) $sinavS = $s['s'];
    $onlem = dosya_json('onlem.json');
    $a = $kk . '|' . $sinavS;                         // kart + son deneme başına bir önlem (yeniden kaydetmek düzeltir)
    $eskiEtut = $onlem[$a]['etut'] ?? null;
    $onlem[$a] = ['kart' => $kk, 'grup' => $kart['grup'], 'ders' => $kart['ders'], 'konu' => $kart['havuzlu'] ? $kart['konu'] : null, 'kazanim' => $kart['havuzlu'] ? '' : $kart['konu'],
                  'tur' => $tur, 'tarih' => tarih_mi($tarih) ? $tarih : '', 'saat' => $saat, 'not' => metni($g['not'] ?? '', 300), 'kim' => $ben['pid'], 'z' => date('c'),
                  'ogrenciler' => $ogr, 'sinav' => $sinavS, 'sinavTarih' => $kart['sinavTarih'], 'once' => $once ? (int)round(array_sum($once) / count($once)) : null] + ($eskiEtut ? ['etut' => $eskiEtut] : []);
    if ($tur === 'etut' || $eskiEtut) etut_onlemden($a, $onlem);
    dosya_yaz('onlem.json', $onlem);
    cevap(['ok' => true]);
}
if ($islem === 'onlem_sil') {
    $kilit = kilitle();
    if (!$kilit) pdur('Kaydedilemedi.', 503);
    $onlem = dosya_json('onlem.json');
    $a = (string)($g['anahtar'] ?? '');
    if (!isset($onlem[$a])) pdur('Bulunamadı.', 404);
    if ($onlem[$a]['kim'] !== $ben['pid'] && !rol($ben, 'yonetim')) pdur('Yalnız önlemi alan öğretmen ya da yönetim silebilir.', 403);
    if (!empty($onlem[$a]['etut'])) etut_onlemden($a, $onlem, true);
    unset($onlem[$a]);
    dosya_yaz('onlem.json', $onlem);
    cevap(['ok' => true]);
}

// ---------------- etütler ----------------
// obir-odev/etut.json {id: {durum: bekliyor|planli, ogr: {oid: {d?: geldi|gelmedi, haber?: {kim,z}, tekrar?: id}}, ders, konu, sebep (yalnız kurum içi),
//   isteyen: ogretmen|ogrenci|veli|rehberlik|idare, talepler: [oid] (grup etüdünde talep eden öğrenciler),
//   hocaHaber: {kim,z} (öğretmene haber verildi), hoca (pid|''), tarih, bas, bit, istek: {tarih, saat} (öğretmenin önerdiği gün), kim (isteyen/planlayan), z, onlem? (Deneme Analizi önlemi)}}
// Günü ve saati yalnız yönetim verir (öğretmen isteği beklemeden de planlar); ders öğretmeni istek bırakır, kendi etüdünün yoklamasını alır.
const DERS_DK = 40, ETUT_EN_AZ = 20;                       // ders süresi; gösterilen en kısa boşluk (dakika)
const ETUT_ACIK = ['hafta' => ['15:30', '20:00'], 'sonu' => ['09:00', '18:30']];      // boşluk aranan saatler; ders daha erken/geçse genişler
// Etüdü isteyen: kurum içinde görünür; veli mesajının başlangıcını belirler
const ETUT_ISTEYEN = ['ogretmen' => 'Öğretmen', 'ogrenci' => 'Öğrenci', 'veli' => 'Veli', 'rehberlik' => 'Rehber öğretmen', 'idare' => 'İdare'];
const ETUT_GIRIS = ['ogretmen' => 'öğretmenimizin talebi üzerine ', 'ogrenci' => 'öğrencimizin talebi üzerine ', 'veli' => 'talebiniz üzerine ', 'rehberlik' => 'rehber öğretmenimizin önerisi üzerine ', 'idare' => 'kurum idaremizin planlamasıyla '];
function saat_dk($s) { return (int)substr($s, 0, 2) * 60 + (int)substr($s, 3, 2); }
function dk_saat($n) { return sprintf('%02d:%02d', intdiv($n, 60), $n % 60); }
function saat_gecerli($s) { return is_string($s) && preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $s) ? $s : ''; }
// [bas, bit] aralığından dolu aralıkları çıkarır
function bosluklar($bas, $bit, array $dolu, $enAz = ETUT_EN_AZ) {
    usort($dolu, function ($a, $b) { return $a[0] <=> $b[0]; });
    $l = []; $t = $bas;
    foreach ($dolu as $d) { if ($d[0] - $t >= $enAz) $l[] = [$t, min($d[0], $bit)]; $t = max($t, $d[1]); }
    if ($bit - $t >= $enAz) $l[] = [$t, $bit];
    return $l;
}
// O günün dolu saatleri: öğretmenin dersleri + özel dersleri + etütleri ya da öğrencinin sınıf dersleri + etütleri. [[bas, bit, ad], …]
function etut_dolu($t, $pid, $oid, $grup, array $etut, $haric) {
    $g = (int)date('N', strtotime($t)); $dp = ders_programi(); $l = [];
    foreach ($dp['dersler'] ?? [] as $x) if ($x['g'] === $g && ($pid !== null ? ($x['pid'] ?? '') === $pid : ($grup !== '' && $x['grup'] === $grup)))
        $l[] = [saat_dk($x['saat']), saat_dk($x['saat']) + DERS_DK, $pid !== null ? grup_adi($x['grup']) : $x['ders']];
    static $ozd = null; if ($ozd === null) $ozd = ozel_oku();
    $gun = ozel_gunu($ozd, $t);
    if ($pid !== null) foreach (ozel_eski(array_map(function ($x) use ($g) { return [$g, dk_saat($x[0]), $x[5], $x[2]]; }, $gun)) as $x) if ((int)$x['g'] === $g && $x['pid'] === $pid) $l[] = [saat_dk($x['saat']), saat_dk($x['saat']) + OZEL_DK, 'Özel ders'];
    foreach ($gun as $x) if ($pid !== null ? $x[5] === $pid : ($x[6] !== '' && $x[6] === (string)$oid)) $l[] = [$x[0], $x[1], 'Özel ders'];
    $dersVar = (bool)$l;
    foreach ($etut as $id => $e) if ((string)$id !== $haric && $e['durum'] === 'planli' && $e['tarih'] === $t && ($pid !== null ? $e['hoca'] === $pid : isset($e['ogr'][$oid])))
        $l[] = [saat_dk($e['bas']), saat_dk($e['bit']), 'Etüt'];
    usort($l, function ($a, $b) { return $a[0] <=> $b[0]; });
    return [$l, $dersVar];
}
function etut_ogrenciler() { $l = []; foreach (portal_ogrenciler() as $o) if (!empty($o['oid'])) $l[$o['oid']] = ['ad' => $o['ad'], 'grup' => (string)($o['grup'] ?? '')]; return $l; }
// Grup etüdünde talep yalnız bir öğrenciden / veliden geldiyse ötekilerin velisine talepsiz mesaj gider (e.talepler)
function etut_mesaji($oid, $ad, $e, $hoca) {
    $i = $e['isteyen'] ?? '';
    $giris = in_array($i, ['ogrenci', 'veli'], true) && count($e['ogr']) > 1 && !in_array((string)$oid, $e['talepler'] ?? [], true) ? '' : (ETUT_GIRIS[$i] ?? '');
    return 'Sayın Velimiz, ' . $giris . ($giris !== '' && $i === 'ogrenci' ? '' : 'öğrencimiz ') . $ad . ' için ' . $e['ders'] . ' etüdü planlanmıştır.' . "\n" . tr_tarih($e['tarih']) . ', saat ' . str_replace(':', '.', $e['bas'] . ' – ' . $e['bit'])
         . ($e['konu'] !== '' ? "\nKonu: " . $e['konu'] : '') . ($hoca !== '' ? "\nÖğretmen: " . $hoca : '') . "\nBilginize sunarız. Obir Kurs Merkezi";
}
// Öğretmene giden mesaj: etüt başına bir tane, bütün öğrenciler sınıflarıyla. Kurum içi not yazılmaz (öğretmen portalda görür).
function etut_hoca_mesaji($e, $hoca, array $ogrler) {
    $l = [];
    foreach ($e['ogr'] as $oid => $x) if (isset($ogrler[$oid])) $l[] = $ogrler[$oid]['ad'] . ($ogrler[$oid]['grup'] !== '' ? ' (' . grup_adi($ogrler[$oid]['grup']) . ')' : '');
    return 'Sayın ' . $hoca . ', sizin için ' . $e['ders'] . ' etüdü planlanmıştır.' . "\n" . tr_tarih($e['tarih']) . ', saat ' . str_replace(':', '.', $e['bas'] . ' – ' . $e['bit'])
         . ($e['konu'] !== '' ? "\nKonu: " . $e['konu'] : '') . "\n" . (count($l) > 1 ? 'Öğrenciler: ' : 'Öğrenci: ') . implode(', ', $l) . "\nBilginize sunarız. Obir Kurs Merkezi";
}
// Öğretmen telefonu: obir-odev/hoca-tel.json {pid: 905…}. personel.json'a yazılmaz, çünkü kadro yüklenince o dosya baştan yazılır. Yalnız yönetim görür.
function cep_no($s) {
    $n = preg_replace('/^(00)?(90)?0?(?=5\d{9}$)/', '', preg_replace('/\D/', '', (string)$s));
    return preg_match('/^5\d{9}$/', $n) ? '90' . $n : '';
}
// Deneme Analizi'nde alınan "etüt" önlemi etüt listesine istek olarak düşer. Planlanmış etüde dokunulmaz.
function etut_onlemden($anahtar, array &$onlem, $sil = false) {
    $et = dosya_json('etut.json'); $o = $onlem[$anahtar]; $id = $o['etut'] ?? '';
    $var = $id !== '' && isset($et[$id]);
    if ($var && $et[$id]['durum'] === 'planli') { if ($sil) { unset($et[$id]['onlem']); dosya_yaz('etut.json', $et); } return; }
    if ($sil || $o['tur'] !== 'etut') { if ($var) { unset($et[$id]); dosya_yaz('etut.json', $et); } unset($onlem[$anahtar]['etut']); return; }
    if (!$var) $id = 'et-' . bin2hex(random_bytes(5));
    $et[$id] = ['durum' => 'bekliyor', 'ogr' => array_fill_keys($o['ogrenciler'], []), 'ders' => $o['ders'], 'konu' => $o['konu'] ?: ($o['kazanim'] ?? ''), 'sebep' => trim('Deneme analizi. ' . ($o['not'] ?? '')),
                'hoca' => etut_hocasi($o['kim'], $o['ders']) ? $o['kim'] : '', 'tarih' => '', 'bas' => '', 'bit' => '', 'istek' => ['tarih' => $o['tarih'], 'saat' => $o['saat']], 'kim' => $o['kim'], 'z' => date('c'), 'onlem' => $anahtar, 'isteyen' => 'ogretmen'];
    dosya_yaz('etut.json', $et);
    $onlem[$anahtar]['etut'] = $id;
}
function etut_hocasi($pid, $ders) { foreach (ders_programi()['dersler'] ?? [] as $x) if (($x['pid'] ?? '') === $pid && ders_kok($x['ders']) === ders_kok($ders)) return true; return false; }

// ---------------- özel dersler (_ozel-ders.php) ----------------
if (strncmp($islem, 'ozd_', 4) === 0) ozel_islem($islem, $g, $ben);

if (strncmp($islem, 'etut_', 5) === 0) {
    $yon = rol($ben, 'yonetim'); $veliGor = rol($ben, 'devamsizlik');          // veli telefonunu yalnız devamsızlık yetkisi görür
    $yg = yetkili_gruplar($ben);
    if (!$yon && !rol($ben, 'rehberlik') && !$yg) pdur('Bu bölüm için yetkiniz yok.', 403);
    $ogrler = etut_ogrenciler();
    $kadro = kadro();
    $hocaAd = function ($p) use ($kadro) { return $kadro[$p]['ad'] ?? ''; };
    $yazar = !in_array($islem, ['etut_liste', 'etut_bosluk', 'etut_veli', 'etut_hoca'], true);
    $kilit = $yazar ? kilitle() : true;
    if (!$kilit) pdur('Kaydedilemedi.', 503);
    $et = dosya_json('etut.json');
    $gor = function ($e) use ($yon, $ben) { return $yon || $e['hoca'] === $ben['pid'] || $e['kim'] === $ben['pid']; };
    $bul = function () use ($g, &$et, $gor) { $id = (string)($g['id'] ?? ''); if (!isset($et[$id]) || !$gor($et[$id])) pdur('Etüt bulunamadı; sayfayı yenileyin.', 404); return $id; };

    if ($islem === 'etut_liste') {
        // eski "etüt" önlemleri (gün ve saati belli, öğrencinin zaten gördüğü) bir kez listeye alınır
        $onlem = dosya_json('onlem.json');
        $eski = function ($o) use ($bugun) { return $o['tur'] === 'etut' && empty($o['etut']) && ($o['tarih'] ?? '') >= $bugun && saat_gecerli($o['saat'] ?? ''); };
        if (array_filter($onlem, $eski) && ($kilit = kilitle())) {
            $onlem = dosya_json('onlem.json'); $et = dosya_json('etut.json');
            foreach ($onlem as $a => &$o) if ($eski($o)) {
                $o['etut'] = $id = 'et-' . bin2hex(random_bytes(5));
                $et[$id] = ['durum' => 'planli', 'ogr' => array_fill_keys($o['ogrenciler'], []), 'ders' => $o['ders'], 'konu' => $o['konu'] ?: ($o['kazanim'] ?? ''), 'sebep' => trim('Deneme analizi. ' . ($o['not'] ?? '')), 'hoca' => $o['kim'],
                            'tarih' => $o['tarih'], 'bas' => $o['saat'], 'bit' => dk_saat(min(1439, saat_dk($o['saat']) + DERS_DK)), 'istek' => null, 'kim' => $o['kim'], 'z' => date('c'), 'onlem' => $a, 'isteyen' => 'ogretmen'];
            }
            unset($o);
            dosya_yaz('etut.json', $et); dosya_yaz('onlem.json', $onlem);
            kilit_ac($kilit);
            $et = dosya_json('etut.json');
        }
        $alt = date('Y-m-d', strtotime('-60 days')); $l = [];
        foreach ($et as $id => $e) {
            if (!$gor($e) || ($e['durum'] === 'planli' && $e['tarih'] < $alt)) continue;
            $og = [];
            foreach ($e['ogr'] as $oid => $x) if (isset($ogrler[$oid])) $og[] = ['oid' => (string)$oid, 'ad' => $ogrler[$oid]['ad'], 'grupAd' => $ogrler[$oid]['grup'] !== '' ? grup_adi($ogrler[$oid]['grup']) : '', 'd' => $x['d'] ?? null, 'haber' => isset($x['haber']), 'tekrar' => isset($x['tekrar'])];
            $l[] = ['id' => (string)$id, 'ogr' => $og, 'hocaAd' => $hocaAd($e['hoca']), 'kimAd' => $hocaAd($e['kim']), 'benim' => $e['hoca'] === $ben['pid'], 'istegim' => $e['kim'] === $ben['pid'], 'onlem' => isset($e['onlem']), 'hocaHaber' => isset($e['hocaHaber'])]
                 + array_intersect_key($e, array_flip(['isteyen', 'talepler', 'durum', 'ders', 'konu', 'sebep', 'hoca', 'tarih', 'bas', 'bit', 'istek']));
        }
        usort($l, function ($a, $b) { return strcmp($a['tarih'] . $a['bas'], $b['tarih'] . $b['bas']); });
        $og = [];
        foreach ($ogrler as $oid => $o) if ($yon || rol($ben, 'rehberlik') || isset($yg[$o['grup']])) $og[] = ['oid' => (string)$oid, 'ad' => $o['ad'], 'grup' => $o['grup'], 'grupAd' => $o['grup'] !== '' ? grup_adi($o['grup']) : 'Sınıfsız'];
        usort($og, function ($a, $b) { return strnatcmp($a['grupAd'], $b['grupAd']) ?: strcasecmp($a['ad'], $b['ad']); });
        $hl = []; $dl = [];
        foreach (ders_programi()['dersler'] ?? [] as $x) if (!empty($kadro[$x['pid']]['aktif']) && ($yon || $x['pid'] === $ben['pid'])) {
            $dl[$x['ders']] = 1;
            if (!isset($hl[$x['pid']])) $hl[$x['pid']] = ['pid' => $x['pid'], 'ad' => $kadro[$x['pid']]['ad'], 'dersler' => [], 'gruplar' => []];
            $hl[$x['pid']]['dersler'][$x['ders']] = 1; $hl[$x['pid']]['gruplar'][$x['grup'] . '|' . $x['ders']] = 1;
        }
        if (rol($ben, 'rehberlik')) foreach (ders_programi()['dersler'] ?? [] as $x) $dl[$x['ders']] = 1;
        foreach ($hl as &$h) { $h['dersler'] = array_keys($h['dersler']); $h['gruplar'] = array_keys($h['gruplar']); }
        unset($h);
        cevap(['ok' => true, 'bugun' => $bugun, 'planlar' => $yon, 'veli' => $veliGor, 'etutler' => $l, 'ogrenciler' => $og, 'hocalar' => array_values($hl), 'dersler' => array_keys($dl), 'isteyenler' => ETUT_ISTEYEN]);
    }
    if ($islem === 'etut_bosluk') {                                 // {hoca, hafta (Pazartesi), ogrenciler[], haric?} : öğretmenin 7 günü, boşlukları ve öğrencilerle ortak boşluklar
        if (!$yon) pdur('Planlamayı yönetim yapar.', 403);
        $h = (string)($g['hoca'] ?? ''); $bas = (string)($g['hafta'] ?? '');
        if (empty($kadro[$h]) || !tarih_mi($bas)) pdur('Geçersiz istek.');
        $bas = pazartesi($bas); $haric = (string)($g['haric'] ?? '');
        $og = array_filter(is_array($g['ogrenciler'] ?? null) ? array_slice($g['ogrenciler'], 0, 40) : [], function ($x) use ($ogrler) { return is_string($x) && isset($ogrler[$x]); });
        $yaz = function ($l) { return array_map(function ($x) { return ['bas' => dk_saat($x[0]), 'bit' => dk_saat($x[1])] + (isset($x[2]) ? ['ad' => $x[2]] : []); }, $l); };
        $gunler = [];
        for ($i = 0; $i < 7; $i++) {
            $t = date('Y-m-d', strtotime("$bas +$i days"));
            [$hd, $hv] = etut_dolu($t, $h, null, '', $et, $haric);
            $od = []; $ov = (bool)$og; $tek = [];
            foreach ($og as $oid) {
                [$d, $v] = etut_dolu($t, null, $oid, $ogrler[$oid]['grup'], $et, $haric);
                $ov = $ov && $v;
                foreach ($d as $x) { $od[] = $x; $k = $x[0] . '|' . $x[1]; $tek[$k] = $tek[$k] ?? [$x[0], $x[1], $ogrler[$oid]['grup'] !== '' && $x[2] !== 'Etüt' ? grup_adi($ogrler[$oid]['grup']) : $ogrler[$oid]['ad']]; }
            }
            [$a, $b] = array_map('saat_dk', ETUT_ACIK[$i > 4 ? 'sonu' : 'hafta']);
            foreach ($hd as $x) { $a = min($a, $x[0]); $b = max($b, $x[1]); }
            if ($t === $bugun) $a = max($a, (int)ceil(((int)date('G') * 60 + (int)date('i')) / 10) * 10);
            ksort($tek, SORT_NATURAL);
            $gunler[] = ['t' => $t, 'gecti' => $t < $bugun, 'dolu' => $yaz($hd), 'hocaVar' => $hv, 'ogrVar' => $ov, 'ogrDolu' => $yaz(array_values($tek)),
                         'bos' => $t < $bugun ? [] : $yaz(bosluklar($a, $b, $hd)), 'ortak' => $t < $bugun ? [] : $yaz(bosluklar($a, $b, array_merge($hd, $od)))];
        }
        cevap(['ok' => true, 'hafta' => $bas, 'gunler' => $gunler]);
    }
    if ($islem === 'etut_yaz') {                                    // {id?, ogrenciler[], ders, konu, isteyen, talepler[], sebep, hoca, tarih?, bas?, bit?, onay?} ; günü verilmeyen kayıt bekleyenlere girer
        $id = (string)($g['id'] ?? ''); $e = null;
        if ($id !== '') { $id = $bul(); $e = $et[$id]; if (!$yon && ($e['durum'] !== 'bekliyor' || $e['kim'] !== $ben['pid'])) pdur('Planlanmış etüdü yalnız yönetim değiştirir.', 403); }
        $og = array_values(array_unique(array_filter(is_array($g['ogrenciler'] ?? null) ? $g['ogrenciler'] : [], function ($x) use ($ogrler, $yon, $yg, $ben) {
            return is_string($x) && isset($ogrler[$x]) && ($yon || rol($ben, 'rehberlik') || isset($yg[$ogrler[$x]['grup']])); })));
        if (!$og || count($og) > 40) pdur('Öğrenci seçin.');
        $ders = metni($g['ders'] ?? '', 40); $konu = metni($g['konu'] ?? '', 160);
        if ($ders === '') pdur('Ders seçin.');
        $ist = (string)($g['isteyen'] ?? '');
        if (!isset(ETUT_ISTEYEN[$ist])) pdur('Etüdü kimin istediğini seçin.');
        $tl = in_array($ist, ['ogrenci', 'veli'], true) && count($og) > 1 ? array_values(array_intersect($og, is_array($g['talepler'] ?? null) ? array_filter($g['talepler'], 'is_string') : [])) : [];
        if (count($og) > 1 && in_array($ist, ['ogrenci', 'veli'], true) && !$tl) pdur('Talebin hangi öğrenciden geldiğini seçin.');
        $h = (string)($g['hoca'] ?? '');
        if ($h !== '' && empty($kadro[$h]['aktif'])) pdur('Öğretmen bulunamadı.');
        if (!$yon) $h = $yg && etut_hocasi($ben['pid'], $ders) ? $ben['pid'] : '';
        $t = (string)($g['tarih'] ?? ''); $bas = saat_gecerli($g['bas'] ?? ''); $bit = saat_gecerli($g['bit'] ?? '');
        $yeni = ['durum' => 'bekliyor', 'ogr' => [], 'ders' => $ders, 'konu' => $konu, 'isteyen' => $ist, 'talepler' => $tl, 'sebep' => metni($g['sebep'] ?? '', 300), 'hoca' => $h, 'tarih' => '', 'bas' => '', 'bit' => '',
                 'istek' => $yon ? ($e['istek'] ?? null) : (tarih_mi($t) ? ['tarih' => $t, 'saat' => $bas] : null), 'kim' => $e['kim'] ?? $ben['pid'], 'z' => date('c')] + (isset($e['onlem']) ? ['onlem' => $e['onlem']] : []);
        if ($yon && $t !== '') {
            if (!tarih_mi($t) || $t < date('Y-m-d', strtotime('-60 days')) || $t > date('Y-m-d', strtotime('+120 days'))) pdur('Günü kontrol edin.');
            if ($h === '') pdur('Öğretmen seçin.');
            if ($bas === '' || $bit === '' || saat_dk($bit) - saat_dk($bas) < 10) pdur('Başlangıç ve bitiş saatini kontrol edin.');
            $yeni = array_merge($yeni, ['durum' => 'planli', 'tarih' => $t, 'bas' => $bas, 'bit' => $bit]);
            $a = saat_dk($bas); $b = saat_dk($bit); $ck = [];
            $bak = function ($kim, $dolu) use ($a, $b, &$ck) { foreach ($dolu as $x) if ($x[0] < $b && $x[1] > $a) $ck[] = $kim . ': ' . $x[2] . ' ' . str_replace(':', '.', dk_saat($x[0]) . '–' . dk_saat($x[1])); };
            $bak($hocaAd($h), etut_dolu($t, $h, null, '', $et, $id)[0]);
            foreach ($og as $oid) $bak($ogrler[$oid]['ad'], etut_dolu($t, null, $oid, $ogrler[$oid]['grup'], $et, $id)[0]);
            if ($ck && empty($g['onay'])) cevap(['ok' => true, 'cakisma' => array_slice($ck, 0, 8)]);
        }
        $ayni = $e && $e['tarih'] === $yeni['tarih'] && $e['bas'] === $yeni['bas'] && $e['bit'] === $yeni['bit'] && $e['hoca'] === $yeni['hoca'];      // gün/saat/öğretmen değiştiyse yoklama ve "veliye haber" baştan
        foreach ($og as $oid) $yeni['ogr'][$oid] = $ayni && !empty($e['ogr'][$oid]) ? $e['ogr'][$oid] : [];
        // öğretmene giden mesajda yazan bir şey (öğrenci, ders, konu dahil) değiştiyse "öğretmene haber" de baştan
        $k1 = array_map('strval', array_keys($e['ogr'] ?? [])); $k2 = $og; sort($k1); sort($k2);
        if ($ayni && isset($e['hocaHaber']) && $e['ders'] === $ders && $e['konu'] === $konu && $k1 === $k2) $yeni['hocaHaber'] = $e['hocaHaber'];
        if ($id === '') $id = 'et-' . bin2hex(random_bytes(5));
        $et[$id] = $yeni;
        dosya_yaz('etut.json', $et);
        cevap(['ok' => true, 'id' => $id, 'durum' => $yeni['durum']]);
    }
    if ($islem === 'etut_sil') {
        $id = $bul(); $e = $et[$id];
        if (!$yon && ($e['durum'] !== 'bekliyor' || $e['kim'] !== $ben['pid'])) pdur('Planlanmış etüdü yalnız yönetim silebilir.', 403);
        unset($et[$id]);
        dosya_yaz('etut.json', $et);
        cevap(['ok' => true]);
    }
    $id = $bul(); $oid = (string)($g['oid'] ?? '');
    if ($et[$id]['durum'] !== 'planli') pdur('Etüt henüz planlanmadı.', 409);
    if ($islem === 'etut_veli') {                                   // telefon yalnız haber verilecek etüt açılınca gönderilir
        if (!$veliGor) pdur('Bu bölüm için yetkiniz yok.', 403);
        $veli = dosya_json('veli.json'); $l = [];
        foreach ($et[$id]['ogr'] as $o => $x) if (isset($ogrler[$o])) $l[] = ['oid' => (string)$o, 'ad' => $ogrler[$o]['ad'], 'haber' => isset($x['haber']) ? $hocaAd($x['haber']['kim']) : '',
            'veli' => array_map(function ($v) use ($ogrler, $o, $et, $id, $hocaAd) { return ['ad' => $v['ad'], 'wa' => 'https://wa.me/' . $v['tel'] . '?text=' . rawurlencode(etut_mesaji($o, $ogrler[$o]['ad'], $et[$id], $hocaAd($et[$id]['hoca'])))]; }, $veli[$o] ?? [])];
        cevap(['ok' => true, 'ogrenciler' => $l, 'mesaj' => $l ? etut_mesaji($l[0]['oid'], $l[0]['ad'], $et[$id], $hocaAd($et[$id]['hoca'])) : '']);
    }
    if (in_array($islem, ['etut_hoca', 'etut_hoca_tel', 'etut_hoca_haber'], true)) {      // planlanan etüdü öğretmene haber verme; yalnız yönetim
        if (!$yon) pdur('Bu bölüm için yetkiniz yok.', 403);
        $h = $et[$id]['hoca'];
        if (empty($kadro[$h])) pdur('Öğretmen bulunamadı.', 404);
        $tl = dosya_json('hoca-tel.json');
        if ($islem === 'etut_hoca_tel') {                           // {id, tel} ; boş gelirse numara silinir
            $ham = metni($g['tel'] ?? '', 30); $no = cep_no($ham);
            if ($ham !== '' && $no === '') pdur('Cep telefonunu 05xx xxx xx xx biçiminde yazın.');
            if ($no === '') unset($tl[$h]); else $tl[$h] = $no;
            dosya_yaz('hoca-tel.json', $tl);
        } elseif ($islem === 'etut_hoca_haber') {                   // {id, geri?}
            if (!empty($g['geri'])) unset($et[$id]['hocaHaber']); else $et[$id]['hocaHaber'] = ['kim' => $ben['pid'], 'z' => date('c')];
            dosya_yaz('etut.json', $et);
        }
        $m = etut_hoca_mesaji($et[$id], $hocaAd($h), $ogrler); $no = $tl[$h] ?? '';
        // numara yoksa WhatsApp mesajı açar, kişiyi gönderen seçer
        cevap(['ok' => true, 'ad' => $hocaAd($h), 'tel' => $no !== '' ? '0' . substr($no, 2) : '', 'wa' => 'https://wa.me/' . $no . '?text=' . rawurlencode($m), 'mesaj' => $m,
               'haber' => isset($et[$id]['hocaHaber']) ? $hocaAd($et[$id]['hocaHaber']['kim']) : '']);
    }
    if (!isset($et[$id]['ogr'][$oid])) pdur('Öğrenci bu etütte değil.', 404);
    if ($islem === 'etut_yoklama') {                                // {id, oid, d: geldi|gelmedi|null} ; etüdü yapan öğretmen ya da yönetim
        if (!$yon && $et[$id]['hoca'] !== $ben['pid']) pdur('Yoklamayı etüdü yapan öğretmen alır.', 403);
        $d = $g['d'] ?? null;
        if (!in_array($d, ['geldi', 'gelmedi', null], true)) pdur('Geçersiz istek.');
        if ($et[$id]['tarih'] > $bugun) pdur('Yoklama etüt günü alınır.', 409);
        if ($d === null) unset($et[$id]['ogr'][$oid]['d']); else $et[$id]['ogr'][$oid]['d'] = $d;
        if (!$et[$id]['ogr'][$oid]) $et[$id]['ogr'][$oid] = [];
    } elseif ($islem === 'etut_haber') {
        if (!$veliGor) pdur('Bu bölüm için yetkiniz yok.', 403);
        if (!empty($g['geri'])) unset($et[$id]['ogr'][$oid]['haber']); else $et[$id]['ogr'][$oid]['haber'] = ['kim' => $ben['pid'], 'z' => date('c')];
        if (!$et[$id]['ogr'][$oid]) $et[$id]['ogr'][$oid] = [];
    } elseif ($islem === 'etut_tekrar') {                           // gelmeyen öğrenci yeniden bekleyenlere
        $x = $et[$id]['ogr'][$oid];
        if (($x['d'] ?? '') !== 'gelmedi') pdur('Yalnız gelmeyen öğrenci yeniden bekleyenlere alınır.', 409);
        if (!isset($x['tekrar'])) {
            $y = 'et-' . bin2hex(random_bytes(5));
            $et[$y] = ['durum' => 'bekliyor', 'ogr' => [$oid => []], 'ders' => $et[$id]['ders'], 'konu' => $et[$id]['konu'], 'isteyen' => $et[$id]['isteyen'] ?? 'ogretmen', 'talepler' => [$oid], 'sebep' => tr_tarih($et[$id]['tarih']) . ' etüdüne gelmedi', 'hoca' => $et[$id]['hoca'],
                       'tarih' => '', 'bas' => '', 'bit' => '', 'istek' => null, 'kim' => $ben['pid'], 'z' => date('c')];
            $et[$id]['ogr'][$oid]['tekrar'] = $y;
        }
    } else pdur('Geçersiz istek.');
    dosya_yaz('etut.json', $et);
    cevap(['ok' => true]);
}

// ---------------- haftalık ders notları (veli görseli) ----------------
if (strpos($islem, 'dn_') === 0) dn_islem($islem, $g, $ben);
if (strpos($islem, 'dr_') === 0) dr_islem($islem, $g, $ben);

// ---------------- soru havuzu ----------------
function havuz_gorunen($ben) {
    $l = [];
    foreach (havuz_idleri() as $id) {
        $h = dosya_json('havuz/' . $id . '.json');
        $y = isset($h['konular']) ? havuz_yetki($ben, $h) : null;
        if (!$y) continue;
        $ss = havuz_sorulari($h, dosya_json('havuz/' . $id . '.onay.json'));
        $d = array_count_values(array_map(function ($s) { return $s['d'] ?? 'bekliyor'; }, $ss));
        $l[] = ['id' => $id, 'ad' => $h['ad'], 'sinif' => (int)($h['sinif'] ?? 0), 'ders' => (string)($h['ders'] ?? ''), 'yetki' => $y, 'soru' => count($ss), 'bekliyor' => $d['bekliyor'] ?? 0, 'onay' => $d['onay'] ?? 0, 'duzelt' => $d['duzelt'] ?? 0];
    }
    return $l;
}
if ($islem === 'havuz_liste') cevap(['ok' => true, 'havuzlar' => havuz_gorunen($ben)]);
if ($islem === 'havuz_ac' || $islem === 'havuz_onay') {
    $id = (string)($g['id'] ?? '');
    if (!in_array($id, havuz_idleri(), true)) pdur('Böyle bir havuz yok.', 404);
    $kilit = $islem === 'havuz_onay' ? kilitle() : true;
    if (!$kilit) pdur('Kaydedilemedi.', 503);
    $h = dosya_json('havuz/' . $id . '.json');
    $y = havuz_yetki($ben, $h);
    if (!$y) pdur('Bu havuzu göremezsiniz.', 403);
    $onay = dosya_json('havuz/' . $id . '.onay.json');
    $ss = havuz_sorulari($h, $onay);
    if ($islem === 'havuz_ac') cevap(['ok' => true, 'id' => $id, 'ad' => $h['ad'], 'yetki' => $y,
        'sorular' => array_map(function ($s) use ($id) { if (isset($s['resim'])) $s['resim'] = havuz_resim_veri($id, $s); return $s; }, $ss)]);
    if ($y !== 'onay') pdur('Soruları yalnız dersin öğretmeni onaylar.', 403);
    $d = $g['d'] ?? null; $not = metni($g['not'] ?? '', 500);
    if (!in_array($d, ['onay', 'duzelt', null], true)) pdur('Geçersiz istek.');
    if ($d === 'duzelt' && $not === '') pdur('Neyin düzeltileceğini yazın.', 422);
    $ozetler = is_array($g['sorular'] ?? null) ? $g['sorular'] : [];      // {no: ozet}: öğretmenin gördüğü hâl
    $var = array_column($ss, 'ozet', 'no');
    if (!$ozetler) pdur('Geçersiz istek.');
    foreach ($ozetler as $no => $oz) if (!isset($var[$no])) pdur('Soru bulunamadı.', 404); elseif ($var[$no] !== $oz) pdur('Soru bu arada güncellendi. Sayfayı yenileyip tekrar bakın.', 409);
    foreach ($ozetler as $no => $oz) {
        if ($d === null) unset($onay[$no]);
        else $onay[$no] = ['d' => $d, 'not' => $d === 'duzelt' ? $not : '', 'kim' => $ben['pid'], 'z' => date('c'), 'ozet' => $oz];
    }
    dosya_yaz('havuz/' . $id . '.onay.json', $onay);
    cevap(['ok' => true, 'sayi' => count($ozetler)]);
}

// ---------------- kitap ödevi ----------------
// Kitap ödevinde kontrol edilecek öğrenciler. Ödev verilirken donan listeden (uyeler) şu farklarla çıkar:
// · Kurstan ayrılıp öğrenci listesinden çıkan sayılmaz (ekranda görünmez, işaretlenemez; sayılırsa "kontrol bekliyor" hiç bitmez).
// · Sınıfı değişen ve henüz işaretlenmemiş öğrenci, aynı ödev yeni sınıfına da verildiyse orada kontrol edilir; verilmediyse eski listede kalır.
function ayni_kitap($a, $b) {
    $d = function ($t) { return preg_replace('/\s+/', ' ', trim((string)$t)); };
    return $a['tur'] === 'kitap' && $b['tur'] === 'kitap' && $a['ders'] === $b['ders'] && $d($a['kitap']) === $d($b['kitap']) && $d($a['bolum']) === $d($b['bolum'])
        && abs(strtotime($a['kontrol']) - strtotime($b['kontrol'])) < 7 * 86400;
}
function kitap_isaret($id) { static $c = []; if (!isset($c[$id])) { $s = json_oku(odev_klasor() . '/kitap/' . $id . '.json', []); $c[$id] = is_array($s) ? $s : []; } return $c[$id]; }
function kitap_uyeleri($id, $o) {
    static $gr = null, $hepsi = [];
    if ($gr === null) {
        $gr = [];
        foreach (portal_ogrenciler() as $x) if (!empty($x['oid'])) $gr[$x['oid']] = (string)($x['grup'] ?? '');
        $hepsi = array_filter(dosya_json('odevler.json', ['odevler' => []])['odevler'], function ($x) { return $x['tur'] === 'kitap'; });
    }
    $id = (string)$id; $es = null; $l = [];
    $esler = function () use (&$es, $hepsi, $id, $o) { return $es ?? $es = array_filter($hepsi, function ($x, $i) use ($id, $o) { return (string)$i !== $id && ayni_kitap($x, $o); }, ARRAY_FILTER_USE_BOTH); };
    foreach ($o['uyeler'] ?? [] as $oid) {
        if (!isset($gr[$oid])) continue;
        if ($gr[$oid] !== '' && !in_array($gr[$oid], $o['grup'], true) && !isset(kitap_isaret($id)[$oid])) foreach ($esler() as $x) if (in_array($gr[$oid], $x['grup'], true)) continue 2;
        $l[] = (string)$oid;
    }
    foreach ($esler() as $i => $x) if (!array_intersect($x['grup'], $o['grup'])) foreach ($x['uyeler'] ?? [] as $oid)
        if (in_array($gr[$oid] ?? '', $o['grup'], true) && !in_array((string)$oid, $l, true) && !isset(kitap_isaret((string)$i)[$oid])) $l[] = (string)$oid;
    return $l;
}
function kitap_gorunum($id, $o, $k) {
    $s = json_oku(odev_klasor() . '/kitap/' . $id . '.json', []);
    if (!is_array($s)) $s = [];
    static $adlar = null;      // kartta "yapmayanlar" adları (yapmadı / yarım)
    if ($adlar === null) { $adlar = []; foreach (portal_ogrenciler() as $x) if (!empty($x['oid'])) $adlar[$x['oid']] = $x['ad']; }
    $o['uyeler'] = kitap_uyeleri($id, $o);
    $n = count($o['uyeler']);
    $say = array_count_values(array_intersect_key($s, array_flip($o['uyeler'])));
    $ad = ['yapmadi' => [], 'yarim' => []];
    foreach ($o['uyeler'] ?? [] as $oid) if (isset($ad[$s[$oid] ?? '']) && isset($adlar[$oid])) $ad[$s[$oid]][] = $adlar[$oid];
    $og = [];      // özet tablo: [ad, durum, oid]; durum null = henüz işaretlenmedi
    foreach ($o['uyeler'] ?? [] as $oid) if (isset($adlar[$oid])) $og[] = [$adlar[$oid], $s[$oid] ?? null, (string)$oid];
    return ['id' => (string)$id, 'grup' => $o['grup'], 'adlar' => $ad, 'ogr' => $og, 'grupAd' => implode(', ', array_map('grup_adi', $o['grup'])), 'ders' => $o['ders'], 'kitap' => $o['kitap'], 'bolum' => $o['bolum'], 'not' => $o['not'] ?? '',
            'verildi' => $o['verildi'], 'kontrol' => $o['kontrol'], 'gecmis' => gecmis_mi($o), 'ogrenci' => $n, 'isaretli' => array_sum($say), 'say' => (object)$say,
            'kim' => kadro()[$o['kim'] ?? '']['ad'] ?? '', 'benim' => ($o['kim'] ?? '') === $k['pid']];
}
function kitap_bul($g, $ben) {
    $id = (string)($g['id'] ?? '');
    $depo = dosya_json('odevler.json', ['odevler' => []]);
    $o = preg_match('/^[a-z0-9-]{4,40}$/', $id) ? ($depo['odevler'][$id] ?? null) : null;
    if (!$o || $o['tur'] !== 'kitap' || !odev_yetkisi($ben, $o)) pdur('Ödev bulunamadı.', 404);
    return [$id, $o, $depo];
}
// "Bu hafta kitap ödevi / online test yok" bildirimleri (bu hafta ve sonrası, yetkili olunan sınıf-dersler)
function yok_listesi($ben) {
    $pzt = date('Y-m-d', strtotime('monday this week')); $yg = yetkili_gruplar($ben); $yok = [];
    foreach (kitap_yok_kayitlari() as $an => $y) {
        if ($y['hafta'] < $pzt || !in_array($y['ders'], $yg[$y['grup']] ?? [], true)) continue;
        $yok[] = ['anahtar' => (string)$an, 'tur' => ($y['tur'] ?? 'kitap') === 'test' ? 'test' : 'kitap', 'hafta' => $y['hafta'], 'haftaAd' => tr_tarih($y['hafta']) . ' – ' . tr_tarih(date('Y-m-d', strtotime($y['hafta'] . ' +6 days'))),
                  'grup' => $y['grup'], 'grupAd' => grup_adi($y['grup']), 'ders' => $y['ders'], 'neden' => $y['neden'] ?? '', 'kim' => kadro()[$y['kim'] ?? '']['ad'] ?? '', 'benim' => ($y['kim'] ?? '') === $ben['pid']];
    }
    usort($yok, function ($a, $b) { return strnatcmp($a['hafta'] . $a['grupAd'] . $a['ders'], $b['hafta'] . $b['grupAd'] . $b['ders']); });
    return ['yok' => $yok, 'haftalar' => [['t' => $pzt, 'ad' => 'Bu hafta (' . tr_tarih($pzt) . ')'], ['t' => date('Y-m-d', strtotime($pzt . ' +7 days')), 'ad' => 'Gelecek hafta (' . tr_tarih(date('Y-m-d', strtotime($pzt . ' +7 days'))) . ')']]];
}
if ($islem === 'kitap_liste') {
    $l = []; $kitaplar = [];
    foreach (dosya_json('odevler.json', ['odevler' => []])['odevler'] as $id => $o) {
        if ($o['tur'] !== 'kitap') continue;
        if (!odev_yetkisi($ben, $o)) continue;
        $kitaplar[$o['kitap']] = true;
        if ($o['kontrol'] >= date('Y-m-d', strtotime('-60 days'))) $l[] = kitap_gorunum($id, $o, $ben);
    }
    usort($l, function ($a, $b) { return strcmp($b['kontrol'] . $b['id'], $a['kontrol'] . $a['id']); });
    cevap(['ok' => true, 'bugun' => $bugun, 'odevler' => $l, 'kitaplar' => array_keys($kitaplar)] + yok_listesi($ben));
}
if ($islem === 'yok_liste') cevap(['ok' => true] + yok_listesi($ben));
// "Bu hafta kitap ödevi / online test yok" bildirimi (tur: kitap|test): yönetimin Eksik Ödevler listesinde o sınıf-ders için o tür eksik sayılmaz.
if ($islem === 'kitap_yok_ver') {
    $y = yetkili_gruplar($ben);
    $gr = array_values(array_unique(array_filter(is_array($g['grup'] ?? null) ? $g['grup'] : [], 'is_string')));
    $ders = metni($g['ders'] ?? '', 60); $neden = metni($g['neden'] ?? '', 200); $hafta = (string)($g['hafta'] ?? ''); $tur = ($g['tur'] ?? '') === 'test' ? 'test' : 'kitap';
    $pzt = date('Y-m-d', strtotime('monday this week'));
    if (!in_array($hafta, [$pzt, date('Y-m-d', strtotime($pzt . ' +7 days'))], true)) pdur('Bu hafta ya da gelecek hafta seçilebilir.', 422);
    if (!$gr) pdur('Sınıf seçin.', 422);
    foreach ($gr as $x) if (!in_array($ders, $y[$x] ?? [], true)) pdur(grup_adi($x) . ' sınıfının bu dersine giremiyorsunuz.', 403);
    $kilit = kilitle();
    if (!$kilit) pdur('Kaydedilemedi.', 503);
    $depo = dosya_json('kitap-yok.json', ['kayitlar' => []]);
    foreach ($depo['kayitlar'] as $an => $k) if ($k['hafta'] < date('Y-m-d', strtotime($pzt . ' -56 days'))) unset($depo['kayitlar'][$an]);   // 8 haftadan eski kayıtlar atılır
    foreach ($gr as $x) $depo['kayitlar'][$hafta . '|' . $x . '|' . $ders . ($tur === 'test' ? '|test' : '')] = ['tur' => $tur, 'hafta' => $hafta, 'grup' => $x, 'ders' => $ders, 'neden' => $neden, 'kim' => $ben['pid'], 'zaman' => date('c')];
    dosya_yaz('kitap-yok.json', $depo);
    cevap(['ok' => true, 'adet' => count($gr)]);
}
if ($islem === 'kitap_yok_sil') {
    $kilit = kilitle();
    if (!$kilit) pdur('Kaydedilemedi.', 503);
    $depo = dosya_json('kitap-yok.json', ['kayitlar' => []]);
    $an = (string)($g['anahtar'] ?? ''); $k = $depo['kayitlar'][$an] ?? null;
    if (!$k || !in_array($k['ders'], yetkili_gruplar($ben)[$k['grup']] ?? [], true)) pdur('Kayıt bulunamadı.', 404);
    if (($k['kim'] ?? '') !== $ben['pid'] && !rol($ben, 'yonetim')) pdur('Bu bildirimi yalnız yapan öğretmen ya da yönetim geri alabilir.', 403);
    unset($depo['kayitlar'][$an]);
    dosya_yaz('kitap-yok.json', $depo);
    cevap(['ok' => true]);
}
if ($islem === 'kitap_ver') {
    $y = yetkili_gruplar($ben);
    $gr = array_values(array_unique(array_filter(is_array($g['grup'] ?? null) ? $g['grup'] : [], 'is_string')));
    $ders = metni($g['ders'] ?? '', 60); $kitap = metni($g['kitap'] ?? '', 120); $bolum = metni($g['bolum'] ?? '', 200);
    if (!$gr) pdur('Sınıf seçin.', 422);
    foreach ($gr as $x) if (!in_array($ders, $y[$x] ?? [], true)) pdur(grup_adi($x) . ' sınıfının bu dersine giremiyorsunuz.', 403);
    if ($kitap === '' || $bolum === '') pdur('Kitap ve test aralığını yazın.', 422);
    $kt = $g['kontrol'] ?? '';
    if (!tarih_mi($kt) || $kt < $bugun || $kt > date('Y-m-d', strtotime('+60 days'))) pdur('Kontrol günü bugün ya da sonrası olmalı.', 422);
    $kilit = kilitle();
    if (!$kilit) pdur('Kaydedilemedi.', 503);
    $depo = dosya_json('odevler.json', ['odevler' => []]);
    $yeni = [];
    foreach ($gr as $x) {                  // her sınıfa ayrı ödev: kontrol sınıf sınıf yapılır
        $uye = array_keys(grup_listesi($x));
        if (!$uye) pdur(grup_adi($x) . ' sınıfında öğrenci yok.', 422);
        foreach ($depo['odevler'] as $o) if ($o['tur'] === 'kitap' && $o['grup'] === [$x] && $o['ders'] === $ders && $o['kitap'] === $kitap && $o['bolum'] === $bolum && $o['kontrol'] === $kt) pdur('Bu ödev ' . grup_adi($x) . ' için zaten verilmiş.', 409);
        $id = 'k' . date('ymd') . '-' . bin2hex(random_bytes(4));
        $depo['odevler'][$id] = ['tur' => 'kitap', 'grup' => [$x], 'ders' => $ders, 'not' => metni($g['not'] ?? '', 400), 'verildi' => $bugun, 'kitap' => $kitap, 'bolum' => $bolum,
                                 'kontrol' => $kt, 'uyeler' => $uye, 'kim' => $ben['pid'], 'zaman' => date('c')];
        $yeni[] = $id;
    }
    dosya_yaz('odevler.json', $depo);
    cevap(['ok' => true, 'adet' => count($yeni)]);
}
if ($islem === 'kitap_sil') {
    $kilit = kilitle();
    if (!$kilit) pdur('Kaydedilemedi.', 503);
    [$id, $o, $depo] = kitap_bul($g, $ben);
    if (($o['kim'] ?? '') !== $ben['pid'] && !rol($ben, 'yonetim')) pdur('Bu ödevi yalnız veren öğretmen ya da yönetim silebilir.', 403);
    if (is_file(odev_klasor() . '/kitap/' . $id . '.json')) pdur('Kontrolü başlamış ödev silinemez.', 409);
    unset($depo['odevler'][$id]);
    dosya_yaz('odevler.json', $depo);
    cevap(['ok' => true]);
}
if ($islem === 'kontrol_ac' || $islem === 'kontrol_yaz') {
    $kilit = $islem === 'kontrol_yaz' ? kilitle() : true;
    if (!$kilit) pdur('Kaydedilemedi.', 503);
    [$id, $o, $depo] = kitap_bul($g, $ben);
    $yol = 'kitap/' . $id . '.json';
    $s = dosya_json($yol);
    if ($islem === 'kontrol_yaz') {
        if (!rol($ben, 'yonetim') && $bugun > date('Y-m-d', strtotime($o['kontrol'] . ' +14 days'))) pdur('Kontrol süresi geçti; değişiklik için yönetime bildirin.', 403);
        $deg = is_array($g['sonuc'] ?? null) ? $g['sonuc'] : [];
        if (!$deg || count($deg) > 60) pdur('Geçersiz istek.');
        $uy = kitap_uyeleri($id, $o); $tasi = [];      // $tasi: sınıfı değişip bu listeye yeni giren; ödevi eski sınıfından buraya alınır
        foreach ($deg as $oid => $d) {
            if (!in_array((string)$oid, $o['uyeler'], true) && in_array((string)$oid, $uy, true)) $tasi[] = (string)$oid;
            elseif (!in_array((string)$oid, $o['uyeler'], true)) pdur('Geçersiz istek.');
            if (!in_array($d, ['yapti', 'yarim', 'yapmadi', 'gelmedi', null], true)) pdur('Geçersiz istek.');
            if ($d === null) unset($s[$oid]); else $s[$oid] = $d;
        }
        if ($tasi) {
            foreach ($depo['odevler'] as $i => &$x) if ((string)$i !== $id && $x['tur'] === 'kitap' && ayni_kitap($x, $o) && !array_intersect($x['grup'], $o['grup'])) $x['uyeler'] = array_values(array_diff($x['uyeler'] ?? [], $tasi));
            unset($x);
            $depo['odevler'][$id]['uyeler'] = array_values(array_merge($o['uyeler'], $tasi));
            dosya_yaz('odevler.json', $depo);
        }
        if ($s) dosya_yaz($yol, $s); else @unlink(odev_klasor() . '/' . $yol);
        $iz = dosya_json('kitap-iz/' . $id . '.json');
        $iz[] = ['z' => date('c'), 'kim' => $ben['pid'], 'deg' => $deg];
        dosya_yaz('kitap-iz/' . $id . '.json', array_slice($iz, -400));
        cevap(['ok' => true, 'isaretli' => count($s)]);
    }
    $adlar = $sinifi = [];
    foreach (portal_ogrenciler() as $x) if (!empty($x['oid'])) { $adlar[$x['oid']] = $x['ad']; if (!empty($x['grup']) && !in_array($x['grup'], $o['grup'], true)) $sinifi[$x['oid']] = grup_adi($x['grup']); }
    $uy = kitap_uyeleri($id, $o);
    $sira = array_keys(grup_listesi($o['grup'][0] ?? ''));
    $oids = array_values(array_unique(array_merge(array_intersect($sira, $uy), $uy)));
    $devam = dosya_json('devam/' . $o['kontrol'] . '.json', ['kayit' => []])['kayit'] ?? [];
    $l = [];
    foreach ($oids as $oid) if (isset($adlar[$oid])) $l[] = ['oid' => $oid, 'ad' => $adlar[$oid], 'd' => $s[$oid] ?? null, 'yok' => ($devam[$oid]['d'] ?? '') === 'gelmedi', 'simdi' => $sinifi[$oid] ?? ''];
    cevap(['ok' => true, 'odev' => kitap_gorunum($id, $o, $ben), 'ogrenciler' => $l]);
}

// ---------------- online test ----------------
// Öğretmen sayfa görsellerini (PDF tarayıcıda görsele çevrilir) ve cevap anahtarını yükler; öğrenci sayfaya bakıp şık işaretler.
function anahtar_temiz($v, $n, $sik) {
    if (!is_array($v) || count($v) !== $n) return null;
    $h = substr('ABCDE', 0, $sik); $t = [];
    foreach (array_values($v) as $x) { if (!is_string($x) || strlen($x) !== 1 || strpos($h, $x) === false) return null; $t[] = $x; }
    return $t;
}
function test_bul($g, $ben) {
    $id = (string)($g['id'] ?? '');
    $depo = dosya_json('odevler.json', ['odevler' => []]);
    $o = preg_match('/^[a-z0-9-]{4,40}$/', $id) ? ($depo['odevler'][$id] ?? null) : null;
    if (!$o || $o['tur'] !== 'online' || !odev_yetkisi($ben, $o)) pdur('Test bulunamadı.', 404);
    $t = dosya_json('test/' . $id . '.json');
    if (empty($t['sorular'])) pdur('Test okunamadı.', 503);
    return [$id, $o, $depo, $t];
}
function test_yanitlari($id) {
    $l = [];
    foreach (glob(odev_klasor() . '/yanit/' . $id . '/*.json') ?: [] as $y) { $v = json_oku($y, null); if (is_array($v)) $l[basename($y, '.json')] = $v; }
    return $l;
}
// 4. katman: en az 5 gönderim varsa, başarılı yarının %60'ı ve tüm sınıfın çoğunluğu aynı YANLIŞ şıkta birleşiyorsa soru şüphelidir
function supheli_sorular($t, $yanitlar) {
    $g = array_values(array_filter($yanitlar, function ($y) { return !empty($y['gonderildi']); }));
    if (count($g) < 5) return [];
    usort($g, function ($a, $b) { return ($b['dogru'] ?? 0) <=> ($a['dogru'] ?? 0); });
    $ust = array_slice($g, 0, max(3, (int)ceil(count($g) / 2)));
    $sonuc = [];
    foreach ($t['sorular'] as $i => $s) {
        if (tip($s) !== 'sec') continue;
        $n = (string)($i + 1);
        $say = function ($l) use ($n) { $d = []; foreach ($l as $y) { $c = $y['cevap'][$n] ?? null; if ($c !== null) $d[$c] = ($d[$c] ?? 0) + 1; } arsort($d); return $d; };
        $u = $say($ust); $h = $say($g);
        $en = array_key_first($u);
        if ($en === null || $en === $s['dogru'] || $u[$en] < 0.6 * count($ust) || array_key_first($h) !== $en || $h[$en] < 0.5 * count($g)) continue;
        if (($t['onayli'][$n] ?? '') === $s['dogru']) continue;      // öğretmen "anahtar doğru" demiş
        $sonuc[$n] = ['anahtar' => $s['dogru'], 'ogrenci' => $en, 'oran' => (int)round($h[$en] * 100 / count($g))];
    }
    return $sonuc;
}
// ---------------- öğretmen onayı bekleyen testler (2026-12-06) ----------------
// Kurum (odev.py test --onaya) testi obir-odev/onay/<id>.json'a koyar; odevler.json'da yoktur, öğrenci görmez.
// Testin öğretmeni (kim) ya da yönetim onaylayınca yayına alınır; "düzeltme iste" notu kuruma döner (odev.py onaylar).
function onay_bul($g, $ben) {
    $id = (string)($g['id'] ?? '');
    $v = preg_match('/^[a-z0-9-]{4,40}$/', $id) ? json_oku(odev_klasor() . '/onay/' . $id . '.json', null) : null;
    if (!is_array($v) || !in_array($v['durum'] ?? '', ['bekliyor', 'duzelt'], true)) pdur('Onay bekleyen böyle bir test yok.', 404);
    if (($v['odev']['kim'] ?? '') !== $ben['pid'] && !rol($ben, 'yonetim')) pdur('Bu testi yalnız testin öğretmeni onaylar.', 403);
    return [$id, $v];
}
if ($islem === 'onay_liste') {
    $l = [];
    foreach (glob(odev_klasor() . '/onay/*.json') ?: [] as $y) {
        $v = json_oku($y, null);
        if (!is_array($v) || !in_array($v['durum'] ?? '', ['bekliyor', 'duzelt'], true)) continue;
        $o = $v['odev'] ?? [];
        if (($o['kim'] ?? '') !== $ben['pid'] && !rol($ben, 'yonetim')) continue;
        $l[] = ['id' => basename($y, '.json'), 'baslik' => $o['baslik'] ?? '', 'ders' => $o['ders'] ?? '', 'grupAd' => implode(', ', array_map('grup_adi', $o['grup'] ?? [])),
                'soru' => count($v['test']['sorular'] ?? []), 'verildi' => $o['verildi'] ?? '', 'bitis' => $o['bitis'] ?? '', 'durum' => $v['durum'], 'not' => $v['not'] ?? '',
                'kim' => kadro()[$o['kim'] ?? '']['ad'] ?? '', 'benim' => ($o['kim'] ?? '') === $ben['pid']];
    }
    cevap(['ok' => true, 'testler' => $l]);
}
if ($islem === 'onay_ac' || $islem === 'onay_resim') {
    [$id, $v] = onay_bul($g, $ben);
    $o = $v['odev']; $t = $v['test'];
    if ($islem === 'onay_resim') {
        $n = $g['n'] ?? 0;
        if (!is_int($n) || $n < 1 || $n > (int)($o['sayfa'] ?? 0)) pdur('Görsel bulunamadı.', 404);
        $ham = @file_get_contents(odev_klasor() . '/testsayfa/' . $id . '-' . $n . '.onay');
        if ($ham === false) pdur('Görsel bulunamadı.', 404);
        cevap(['ok' => true, 'veri' => base64_encode($ham)]);
    }
    $l = [];
    foreach ($t['sorular'] as $s) $l[] = ['tip' => tip($s), 'metin' => $s['metin'] ?? '', 'kok' => $s['kok'] ?? '', 'sec' => $s['sec'] ?? [], 'dogru' => $s['dogru'] ?? '', 'kabul' => $s['kabul'] ?? [], 'olasi' => $s['olasi'] ?? [],
                                          'kazanim' => $s['kazanim'] ?? '', 'cozum' => $s['cozum'] ?? '', 'ipucu' => $s['hatirlatma'] ?? ''];
    cevap(['ok' => true, 'baslik' => $o['baslik'], 'ders' => $o['ders'], 'grupAd' => implode(', ', array_map('grup_adi', $o['grup'])), 'verildi' => $o['verildi'], 'bitis' => $o['bitis'],
           'kim' => kadro()[$o['kim'] ?? '']['ad'] ?? '', 'durum' => $v['durum'], 'not' => $v['not'] ?? '', 'bicim' => $t['bicim'] ?? '', 'sayfa' => (int)($o['sayfa'] ?? 0), 'kaynak' => $t['kaynak'] ?? '', 'sorular' => $l]);
}
if ($islem === 'onay_karar') {                  // {id, karar: 'onay' | 'duzelt', not}
    $kilit = kilitle();
    if (!$kilit) pdur('Kaydedilemedi.', 503);
    [$id, $v] = onay_bul($g, $ben);
    $karar = (string)($g['karar'] ?? ''); $not = metni($g['not'] ?? '', 1500);
    $k = odev_klasor();
    if ($karar === 'duzelt') {
        if ($not === '') pdur('Neyin düzeltilmesini istediğinizi yazın.');
        dosya_yaz('onay/' . $id . '.json', ['durum' => 'duzelt', 'not' => $not, 'kararVeren' => $ben['pid'], 'kararZ' => date('c')] + $v);
        cevap(['ok' => true, 'durum' => 'duzelt']);
    }
    if ($karar !== 'onay') pdur('Geçersiz istek.');
    $depo = dosya_json('odevler.json', ['odevler' => []]);
    if (isset($depo['odevler'][$id])) pdur('Bu test zaten yayında.', 409);
    $o = $v['odev'];
    $o['verildi'] = max((string)$o['verildi'], $bugun);
    if (strtotime($o['bitis']) <= time()) pdur('Testin son günü geçmiş; kurumdan yeni tarih isteyin.', 409);
    $o['uyeler'] = [];
    foreach (portal_ogrenciler() as $og) if (!empty($og['oid']) && in_array($og['grup'] ?? '', $o['grup'], true)) $o['uyeler'][] = $og['oid'];
    if (!$o['uyeler']) pdur('Bu sınıflarda öğrenci bulunamadı; kuruma bildirin.', 409);
    $o['onaylayan'] = $ben['pid']; $o['onayZ'] = date('c');
    $gy = function ($i, $u) use ($k, $id) { return $k . '/testsayfa/' . $id . '-' . $i . $u; };
    for ($i = 1; $i <= (int)($o['sayfa'] ?? 0); $i++) if (!is_file($gy($i, '.onay')) && !is_file($gy($i, '.jpg'))) pdur($i . '. sorunun görseli eksik; kuruma bildirin.', 500);
    for ($i = 1; $i <= (int)($o['sayfa'] ?? 0); $i++) if (is_file($gy($i, '.onay')) && !@rename($gy($i, '.onay'), $gy($i, '.jpg'))) pdur('Görseller yerine konamadı; tekrar deneyin.', 500);
    dosya_yaz('test/' . $id . '.json', $v['test']);
    $depo['odevler'][$id] = $o;
    dosya_yaz('odevler.json', $depo);
    dosya_yaz('onay/' . $id . '.json', ['durum' => 'onaylandi', 'kararVeren' => $ben['pid'], 'kararZ' => date('c')] + $v);
    cevap(['ok' => true, 'durum' => 'onaylandi', 'ogrenci' => count($o['uyeler']), 'verildi' => $o['verildi']]);
}
if ($islem === 'test_liste') {
    $l = []; $adlar = []; $kad = kadro();          // kadro bir kez okunur (eskiden her test için personel.json yeniden okunuyordu)
    foreach (portal_ogrenciler() as $x) if (!empty($x['oid'])) $adlar[$x['oid']] = [$x['ad'], $x['grup'] ?? ''];
    foreach (dosya_json('odevler.json', ['odevler' => []])['odevler'] as $id => $o) {
        if ($o['tur'] !== 'online' || !odev_yetkisi($ben, $o) || substr($o['bitis'], 0, 10) < date('Y-m-d', strtotime('-60 days'))) continue;
        $t = dosya_json('test/' . $id . '.json', ['sorular' => []]);
        $yn = test_yanitlari($id);
        $bt = array_filter($yn, function ($y) { return !empty($y['gonderildi']); });
        $yz = array_filter(array_map(function ($y) { return $y['yuzde'] ?? null; }, $bt), 'is_int');
        $og = [];      // öğrenci durumları: kartta "yapmayanlar", özet tabloda ✓/✗ (b: bitti, y: yarım, n: hiç başlamadı)
        foreach ($o['uyeler'] ?? [] as $oid) if (isset($adlar[$oid])) $og[] = [$adlar[$oid][0], $adlar[$oid][1], !isset($yn[$oid]) ? 'n' : (empty($yn[$oid]['gonderildi']) ? 'y' : 'b')];
        $l[] = ['id' => (string)$id, 'grup' => $o['grup'], 'ogr' => $og, 'grupAd' => implode(', ', array_map('grup_adi', $o['grup'])), 'ders' => $o['ders'], 'baslik' => $o['baslik'], 'soru' => $o['soru'], 'bitis' => $o['bitis'],
                'ogrenci' => count($og), 'bitiren' => count(array_intersect_key($bt, $adlar)), 'ortalama' => $yz ? (int)round(array_sum($yz) / count($yz)) : null, 'supheli' => count(supheli_sorular($t, $yn)),
                'kim' => $kad[$o['kim'] ?? '']['ad'] ?? '', 'benim' => ($o['kim'] ?? '') === $ben['pid'], 'bitti' => time() >= strtotime($o['bitis'])];
    }
    usort($l, function ($a, $b) { return strcmp($b['bitis'] . $b['id'], $a['bitis'] . $a['id']); });
    cevap(['ok' => true, 'bugun' => $bugun, 'testler' => $l]);
}
const TEST_YUKLE = false;                  // 2026-12-01: testler haftalık toplanıp kurumdan yükleniyor
if (!TEST_YUKLE && in_array($islem, ['test_taslak', 'test_sayfa', 'test_yayinla'], true)) pdur('Testler artık kurumdan yükleniyor. PDF ve cevap anahtarını Fırat Hoca’ya gönderin.', 403);
if ($islem === 'test_taslak') {
    if (!yetkili_gruplar($ben)) pdur('Dersine girdiğiniz sınıf yok.', 403);
    $kilit = kilitle();
    if (!$kilit) pdur('Kaydedilemedi.', 503);
    $benimT = 0;
    foreach (glob(odev_klasor() . '/taslak/*.json') ?: [] as $y) {      // yayınlanmamış eski yüklemeler temizlenir
        $v = json_oku($y, []); $ti = basename($y, '.json');
        if ((int)($v['z'] ?? 0) < time() - 86400) { foreach (glob(odev_klasor() . '/testsayfa/' . $ti . '-*.jpg') ?: [] as $s) @unlink($s); @unlink($y); }
        elseif (($v['kim'] ?? '') === $ben['pid']) $benimT++;
    }
    if ($benimT >= 20) pdur('Çok fazla yarım yükleme var. Daha sonra tekrar deneyin.', 429);
    $id = 't' . date('ymd') . '-' . bin2hex(random_bytes(6));
    dosya_yaz('taslak/' . $id . '.json', ['kim' => $ben['pid'], 'z' => time()]);
    cevap(['ok' => true, 'id' => $id]);
}
function taslak_bul($g, $ben) {
    $id = (string)($g['id'] ?? '');
    $t = preg_match('/^t\d{6}-[a-f0-9]{12}$/', $id) ? json_oku(odev_klasor() . '/taslak/' . $id . '.json', null) : null;
    if (!is_array($t) || $t['kim'] !== $ben['pid']) pdur('Yükleme bulunamadı; baştan başlayın.', 404);
    return $id;
}
if ($islem === 'test_sayfa') {
    $id = taslak_bul($g, $ben);
    $n = $g['n'] ?? 0;
    $ham = base64_decode((string)($g['veri'] ?? ''), true);
    if (!is_int($n) || $n < 1 || $n > 60 || $ham === false || strlen($ham) < 500 || strlen($ham) > 2500000) pdur('Sayfa okunamadı.', 422);
    $b = @getimagesizefromstring($ham);
    if (strncmp($ham, "\xFF\xD8\xFF", 3) !== 0 || !$b || $b[2] !== IMAGETYPE_JPEG || $b[0] < 120 || $b[1] < 20 || $b[0] > 5000 || $b[1] > 8000) pdur('Sayfa görseli geçersiz.', 422);
    $d = odev_klasor() . '/testsayfa';
    if (!is_dir($d) && !@mkdir($d, 0700, true)) pdur('Kaydedilemedi.', 500);
    $yol = $d . '/' . $id . '-' . $n . '.jpg';
    if (@file_put_contents($yol . '.yeni', $ham) !== strlen($ham) || !@rename($yol . '.yeni', $yol)) pdur('Kaydedilemedi.', 500);
    @chmod($yol, 0600);
    cevap(['ok' => true]);
}
if ($islem === 'test_yayinla') {
    $kilit = kilitle();
    if (!$kilit) pdur('Kaydedilemedi.', 503);
    $id = taslak_bul($g, $ben);
    $y = yetkili_gruplar($ben);
    $gr = array_values(array_unique(array_filter(is_array($g['grup'] ?? null) ? $g['grup'] : [], 'is_string')));
    $ders = metni($g['ders'] ?? '', 60); $bas = metni($g['baslik'] ?? '', 120); $bitis = (string)($g['bitis'] ?? '');
    $n = $g['soru'] ?? 0; $sik = $g['sik'] ?? 4; $sayfa = $g['sayfa'] ?? 0; $bicim = ($g['bicim'] ?? '') === 'soru' ? 'soru' : 'sayfa';
    if (!$gr) pdur('Sınıf seçin.', 422);
    foreach ($gr as $x) if (!in_array($ders, $y[$x] ?? [], true)) pdur(grup_adi($x) . ' sınıfının bu dersine giremiyorsunuz.', 403);
    if ($bas === '') pdur('Testin konusunu yazın.', 422);
    if (!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/', $bitis) || !tarih_mi(substr($bitis, 0, 10)) || strtotime($bitis) < time() + 3600 || strtotime($bitis) > time() + 60 * 86400) pdur('Son gün en az 1 saat sonrası olmalı.', 422);
    if (!is_int($n) || $n < 1 || $n > 60 || !in_array($sik, [3, 4, 5], true)) pdur('Soru sayısı hatalı.', 422);
    if ($bicim === 'soru') $sayfa = $n;
    if (!is_int($sayfa) || $sayfa < 1 || $sayfa > ($bicim === 'soru' ? 60 : 20)) pdur('Test yükleyin.', 422);
    for ($i = 1; $i <= $sayfa; $i++) if (!is_file(odev_klasor() . '/testsayfa/' . $id . '-' . $i . '.jpg')) pdur($i . ($bicim === 'soru' ? '. soru' : '. sayfa') . ' yüklenmemiş.', 422);
    $a1 = anahtar_temiz($g['anahtar'] ?? null, $n, $sik); $a2 = anahtar_temiz($g['anahtar2'] ?? null, $n, $sik);      // 1. katman
    if (!$a1) pdur('Cevap anahtarında boş ya da geçersiz şık var.', 422);
    if (!$a2) pdur('Cevap anahtarının ikinci kontrolü eksik.', 422);                                                    // 2. katman
    $fark = [];
    foreach ($a1 as $i => $x) if ($x !== $a2[$i]) $fark[] = $i + 1;
    if ($fark) pdur('İki anahtar farklı: ' . implode(', ', $fark) . '. soru', 422, ['fark' => $fark]);
    $kz = is_array($g['kazanim'] ?? null) ? array_values($g['kazanim']) : [];
    // şıkları yazıya çevrilebilen sorularda öğrenci şıkları düğme olarak görür; ötekilerde görselin altında harfler çıkar
    $sc = [];
    foreach (is_array($g['secenek'] ?? null) ? array_values($g['secenek']) : [] as $i => $l) {
        $l = is_array($l) ? array_map(function ($x) { return metni($x, 400); }, array_values($l)) : [];
        $sc[$i] = count($l) === $sik && !in_array('', $l, true) ? $l : null;
    }
    $sorular = [];
    foreach ($a1 as $i => $x) $sorular[] = ['tip' => 'sec', 'metin' => '', 'kok' => ($i + 1) . '. soru', 'sec' => ($bicim === 'soru' ? ($sc[$i] ?? null) : null) ?? str_split(substr('ABCDE', 0, $sik)), 'dogru' => $x, 'kabul' => [], 'olasi' => [], 'olcut' => [],
                                             'kazanim' => metni($kz[$i] ?? '', 200) ?: $bas, 'hatirlatma' => '', 'cozum' => ''];
    $uye = [];
    foreach ($gr as $x) $uye = array_merge($uye, array_keys(grup_listesi($x)));
    if (!$uye) pdur('Seçilen sınıflarda öğrenci yok.', 422);
    $depo = dosya_json('odevler.json', ['odevler' => []]);
    dosya_yaz('test/' . $id . '.json', ['kaynak' => metni($g['kaynak'] ?? '', 200), 'bicim' => $bicim, 'sayfa' => $sayfa, 'sorular' => $sorular]);
    $depo['odevler'][$id] = ['tur' => 'online', 'grup' => $gr, 'ders' => $ders, 'not' => metni($g['not'] ?? '', 400), 'verildi' => $bugun, 'baslik' => $bas, 'bitis' => $bitis, 'soru' => $n,
                             'sayfa' => $sayfa, 'uyeler' => array_values(array_unique($uye)), 'kim' => $ben['pid'], 'zaman' => date('c')];
    dosya_yaz('odevler.json', $depo);
    @unlink(odev_klasor() . '/taslak/' . $id . '.json');
    for ($i = $sayfa + 1; $i <= 60; $i++) @unlink(odev_klasor() . '/testsayfa/' . $id . '-' . $i . '.jpg');
    cevap(['ok' => true, 'id' => $id, 'ogrenci' => count($uye)]);
}
if ($islem === 'test_rapor') {
    [$id, $o, , $t] = test_bul($g, $ben);
    $yn = test_yanitlari($id);
    $adlar = [];
    foreach (portal_ogrenciler() as $x) if (!empty($x['oid'])) $adlar[$x['oid']] = [$x['ad'], $x['grup'] ?? ''];
    $l = [];
    foreach ($o['uyeler'] ?? [] as $oid) {
        if (!isset($adlar[$oid])) continue;
        $x = $yn[$oid] ?? null;
        $l[] = ['ad' => $adlar[$oid][0], 'sinif' => grup_adi($adlar[$oid][1]), 'durum' => !$x ? 'yok' : (empty($x['gonderildi']) ? 'yarim' : 'bitti'), 'dogru' => $x['dogru'] ?? null, 'yanlis' => $x['yanlis'] ?? null,
                'bos' => $x['bos'] ?? null, 'yuzde' => $x['yuzde'] ?? null, 'duzeltilen' => $x['duzeltilen'] ?? 0];
    }
    $bt = array_filter($yn, function ($x) { return !empty($x['gonderildi']); });
    $sorular = [];
    foreach ($t['sorular'] as $i => $s) {
        $d = []; $dg = 0;
        foreach ($bt as $x) { $c = $x['cevap'][(string)($i + 1)] ?? null; $dr = soru_durumu($s, $x, (string)($i + 1)); if ($dr === 'dogru') $dg++; if (tip($s) === 'sec') $d[$c ?? 'boş'] = ($d[$c ?? 'boş'] ?? 0) + 1; }
        ksort($d);
        $sorular[] = ['n' => $i + 1, 'tip' => tip($s), 'anahtar' => $s['dogru'] ?? '', 'dogru' => $dg, 'dagilim' => (object)$d, 'kazanim' => $s['kazanim'], 'sik' => count($s['sec'] ?? [])];
    }
    cevap(['ok' => true, 'id' => $id, 'baslik' => $o['baslik'], 'ders' => $o['ders'], 'grupAd' => implode(', ', array_map('grup_adi', $o['grup'])), 'bitis' => $o['bitis'], 'bitiren' => count($bt),
           'ogrenciler' => $l, 'sorular' => $sorular, 'supheli' => (object)supheli_sorular($t, $yn)]);
}
// yönetim: yayındaki testin öğrencinin gördüğü hâli (cevap anahtarıyla). Görseller tek tek istenir.
if ($islem === 'test_incele' || $islem === 'test_resim') {
    if (!rol($ben, 'yonetim')) pdur('Testleri yalnız yönetim inceleyebilir.', 403);
    [$id, $o, , $t] = test_bul($g, $ben);
    if ($islem === 'test_resim') {
        $n = $g['n'] ?? 0;
        if (!is_int($n) || $n < 1 || $n > (int)($o['sayfa'] ?? 0)) pdur('Görsel bulunamadı.', 404);
        $yol = odev_klasor() . '/testsayfa/' . $id . '-' . $n . '.jpg';
        $ham = is_file($yol) ? @file_get_contents($yol) : false;
        if ($ham === false) pdur('Görsel bulunamadı.', 404);
        cevap(['ok' => true, 'veri' => base64_encode($ham)]);
    }
    $l = [];
    foreach ($t['sorular'] as $s) $l[] = ['tip' => tip($s), 'metin' => $s['metin'] ?? '', 'kok' => $s['kok'] ?? '', 'sec' => $s['sec'] ?? [], 'dogru' => $s['dogru'] ?? '', 'kabul' => $s['kabul'] ?? [], 'olasi' => $s['olasi'] ?? [],
                                          'kazanim' => $s['kazanim'] ?? '', 'cozum' => $s['cozum'] ?? ''];
    cevap(['ok' => true, 'baslik' => $o['baslik'], 'ders' => $o['ders'], 'grupAd' => implode(', ', array_map('grup_adi', $o['grup'])), 'verildi' => $o['verildi'], 'bitis' => $o['bitis'], 'kim' => kadro()[$o['kim'] ?? '']['ad'] ?? '',
           'bicim' => $t['bicim'] ?? '', 'sayfa' => (int)($o['sayfa'] ?? 0), 'kaynak' => $t['kaynak'] ?? '', 'sorular' => $l]);
}
if ($islem === 'test_anahtar') {           // cevabı düzelt (herkes yeniden puanlanır) ya da "anahtar doğru" diye onayla
    $kilit = kilitle();
    if (!$kilit) pdur('Kaydedilemedi.', 503);
    [$id, $o, , $t] = test_bul($g, $ben);
    $n = $g['n'] ?? 0; $yeni = (string)($g['dogru'] ?? '');
    $s = is_int($n) ? ($t['sorular'][$n - 1] ?? null) : null;
    if (!$s || tip($s) !== 'sec' || strlen($yeni) !== 1 || strpos(substr('ABCDE', 0, count($s['sec'])), $yeni) === false) pdur('Geçersiz istek.');
    $t['iz'][] = ['z' => date('c'), 'kim' => $ben['pid'], 'n' => $n, 'eski' => $s['dogru'], 'yeni' => $yeni];
    if ($yeni !== $s['dogru']) { $t['sorular'][$n - 1]['dogru'] = $yeni; $t['sorular'][$n - 1]['cozum'] = ''; }
    $t['onayli'][(string)$n] = $yeni;
    dosya_yaz('test/' . $id . '.json', $t);
    $yen = 0;
    foreach (test_yanitlari($id) as $oid => $x) {
        if (empty($x['gonderildi'])) continue;
        $z = degerlendir($t, $x);
        if ($z != $x) { dosya_yaz('yanit/' . $id . '/' . $oid . '.json', $z); $yen++; }
    }
    cevap(['ok' => true, 'yenidenPuanlanan' => $yen]);
}
if ($islem === 'test_sil') {
    $kilit = kilitle();
    if (!$kilit) pdur('Kaydedilemedi.', 503);
    [$id, $o, $depo] = test_bul($g, $ben);
    if (($o['kim'] ?? '') !== $ben['pid'] && !rol($ben, 'yonetim')) pdur('Bu testi yalnız yükleyen öğretmen ya da yönetim silebilir.', 403);
    $yn = test_yanitlari($id);
    foreach ($yn as $x) if (!empty($x['gonderildi'])) pdur('Öğrencilerin bitirdiği test silinemez.', 409);
    if ($yn) {                               // yalnız yarım cevaplar varsa arşive taşınır, kaybolmaz
        if (!is_dir(odev_klasor() . '/silinen') && !@mkdir(odev_klasor() . '/silinen', 0700)) pdur('Silinemedi.', 500);
        if (!@rename(odev_klasor() . '/yanit/' . $id, odev_klasor() . '/silinen/' . $id . '-' . date('YmdHis'))) pdur('Silinemedi.', 500);
    }
    unset($depo['odevler'][$id]);
    dosya_yaz('odevler.json', $depo);
    @unlink(odev_klasor() . '/test/' . $id . '.json');
    for ($i = 1; $i <= 60; $i++) @unlink(odev_klasor() . '/testsayfa/' . $id . '-' . $i . '.jpg');
    cevap(['ok' => true]);
}

// ---------------- haftalık yükleme takibi (yönetim) ----------------
// Son günü / kontrolü bu haftaya (Pzt–Paz) denk gelen ödevler o haftanındır. Pazartesi 12.00'den sonra yüklenen "geç" sayılır.
if ($islem === 'eksik') {
    if (!rol($ben, 'yonetim')) pdur('Bu bölüm için yetkiniz yok.', 403);
    cevap(['ok' => true] + eksik_odevler());
}

// ---------------- soru havuzu hareketleri (yönetim, rehberlik) ----------------
// Öğrencinin havuz cevapları (yalnız ilk deneme) havuz-yanit/<oid>.json'dan okunur; yalnız havuzu açık sınıflar listelenir.
if ($islem === 'havuz_hareket') {
    if (!rol($ben, 'yonetim') && !rol($ben, 'rehberlik')) pdur('Bu bölüm için yetkiniz yok.', 403);
    $bugun = date('Y-m-d'); $h7 = date('Y-m-d', strtotime('-6 days'));
    $acik = [];                                    // sınıf => havuzdaki onaylı soru sayısı
    foreach (havuz_idleri() as $id) { [$h, $l] = havuz_onayli($id); if ($h && $l) $acik[(int)$h['sinif']] = ($acik[(int)$h['sinif']] ?? 0) + count($l); }
    $HK = [];                                      // eski kayıtlarda ders/konu yok: havuz dosyasından bulunur
    $hk = function ($anahtar) use (&$HK) {
        [$id, $no] = array_pad(explode(':', $anahtar, 2), 2, '');
        if (!isset($HK[$id])) {
            $h = json_oku(odev_klasor() . '/havuz/' . basename($id) . '.json', []); $HK[$id] = ['ders' => $h['ders'] ?? '?', 'k' => []];
            foreach ($h['konular'] ?? [] as $k) foreach ($k['sorular'] ?? [] as $q) $HK[$id]['k'][(string)$q['no']] = $k['ad'];
        }
        return [$HK[$id]['ders'], $HK[$id]['k'][$no] ?? '?'];
    };
    $G = [];
    foreach (portal_ogrenciler() as $o) {
        $gr = (string)($o['grup'] ?? '');
        if ($gr === '' || empty($o['oid'])) continue;
        $sn = grup_sinifi($gr);
        if (!isset($acik[$sn])) continue;
        $hy = json_oku(havuz_yanit_yolu($o['oid']), []);
        if (!is_array($hy)) $hy = [];
        $x = ['ad' => $o['ad'], 'cozulen' => 0, 'dogru' => 0, 'hafta' => 0, 'bugun' => 0, 'son' => '', 'dersler' => []];
        foreach ($hy as $an => $r) {
            $t = substr((string)($r['z'] ?? ''), 0, 10); $d = !empty($r['d']) ? 1 : 0;
            $x['cozulen']++; $x['dogru'] += $d;
            if ($t >= $h7) $x['hafta']++;
            if ($t === $bugun) $x['bugun']++;
            if ($t > $x['son']) $x['son'] = $t;
            if (empty($r['dr']) || empty($r['kn'])) [$r['dr'], $r['kn']] = $hk((string)$an);
            $dr = (string)$r['dr']; $kn = (string)$r['kn'];
            $k = &$x['dersler'][$dr][$kn]; $k = $k ?? [0, 0, '']; $k[0]++; $k[1] += $d; if ($t > $k[2]) $k[2] = $t; unset($k);
        }
        $x['yildiz'] = count(havuz_yildizlari($hy));
        $dl = [];
        foreach ($x['dersler'] as $dr => $ks) {
            $kl = []; foreach ($ks as $kn => $k) $kl[] = ['konu' => $kn, 'cozulen' => $k[0], 'dogru' => $k[1], 'son' => $k[2]];
            usort($kl, function ($a, $b) { return strcmp($b['son'], $a['son']); });
            $dl[] = ['ders' => $dr, 'cozulen' => array_sum(array_column($kl, 'cozulen')), 'dogru' => array_sum(array_column($kl, 'dogru')), 'konular' => $kl];
        }
        usort($dl, function ($a, $b) { return $b['cozulen'] <=> $a['cozulen']; });
        $x['dersler'] = $dl;
        if (!isset($G[$gr])) $G[$gr] = ['grup' => $gr, 'ad' => grup_adi($gr), 'sinif' => $sn, 'havuzSoru' => $acik[$sn], 'ogrenciler' => []];
        $G[$gr]['ogrenciler'][] = $x;
    }
    foreach ($G as &$g) {
        usort($g['ogrenciler'], function ($a, $b) { return ($b['hafta'] <=> $a['hafta']) ?: ($b['cozulen'] <=> $a['cozulen']); });
        $g['cozulen'] = array_sum(array_column($g['ogrenciler'], 'cozulen'));
        $g['hafta'] = array_sum(array_column($g['ogrenciler'], 'hafta'));
        $g['hic'] = count(array_filter($g['ogrenciler'], function ($o) { return !$o['cozulen']; }));
    }
    unset($g);
    $G = array_values($G);
    usort($G, function ($a, $b) { return strnatcmp($a['ad'], $b['ad']); });
    cevap(['ok' => true, 'bugun' => $bugun, 'siniflar' => $G]);
}

// ---------------- Proje ve Bursluluk takibi (yönetim, 2026-12-22) ----------------
// 4. sınıf proje havuzları (<sınıf>-proje-…) + grup 'proje' etkinlikleri: içerik (cevaplı) ve öğrenci öğrenci kim ne çözdü.
// Havuzda yalnız ilk deneme sayılır (havuz-yanit); etkinlikte 'm' = istasyonun ilk oyunundaki ilk cevaplar, 'y' = yıldız günü.
// etkinlik_takip (2026-12-22): aynı döküm, bütün sınıfların bütün etkinlikleri (havuz yok)
if ($islem === 'proje_takip' || $islem === 'etkinlik_takip') {
    $hepsi = $islem === 'etkinlik_takip';
    if (!rol($ben, 'yonetim')) pdur('Bu bölüm için yetkiniz yok.', 403);
    $H = []; $sn = [];
    foreach ($hepsi ? [] : havuz_idleri() as $id) {
        if (!preg_match('/^(\d)-proje-/', $id, $m)) continue;
        [$h, $l] = havuz_onayli($id); if (!$h) continue;
        $H[$id] = ['id' => $id, 'ad' => $h['ad'], 'ders' => (string)($h['ders'] ?? ''), 'sinif' => (int)$m[1], 'soru' => count($l)]; $sn[(int)$m[1]] = 1;
    }
    $E = [];
    foreach (etkinlik_hepsi() as $eid => $e) {
        if (!$hepsi && ($e['grup'] ?? '') !== 'proje') continue;
        $sn[(int)$e['sinif']] = 1;
        $E[$eid] = ['id' => $eid, 'sinif' => (int)$e['sinif'], 'ders' => $e['ders'], 'unite' => $e['unite'], 'proje' => ($e['grup'] ?? '') === 'proje', 'istasyonlar' => array_map(function ($s) {
            return ['id' => $s['id'], 'ad' => $s['ad'], 'ikon' => $s['ikon'] ?? '', 'islenir' => $s['islenir'] ?? '', 'madde' => etkinlik_sayi($s), 'etkinlikler' => $s['etkinlikler'], 'yapan' => 0, 'yildiz' => 0];
        }, $e['istasyonlar'])];
    }
    $O = [];
    foreach (portal_ogrenciler() as $o) {
        $gr = (string)($o['grup'] ?? '');
        $os = ogr_sinifi($o);
        if (empty($o['oid']) || !isset($sn[$os])) continue;
        $x = ['ad' => $o['ad'], 'grup' => $gr === '' ? 'Grupsuz (' . $os . '. sınıf)' : grup_adi($gr), 'sinif' => $os, 'cozulen' => 0, 'dogru' => 0, 'puan' => 0, 'son' => '', 'dersler' => [], 'istasyon' => 0, 'yildiz' => 0, 'etk' => []];
        $hy = $hepsi ? [] : json_oku(havuz_yanit_yolu($o['oid']), []);
        foreach (is_array($hy) ? $hy : [] as $an => $r) {
            $hid = explode(':', (string)$an, 2)[0]; if (!isset($H[$hid])) continue;
            $d = !empty($r['d']) ? 1 : 0; $t = substr((string)($r['z'] ?? ''), 0, 10);
            $x['cozulen']++; $x['dogru'] += $d; $x['puan'] += $d * havuz_puan($r); if ($t > $x['son']) $x['son'] = $t;
            $k = &$x['dersler'][$H[$hid]['ders']]; $k = $k ?? [0, 0]; $k[0]++; $k[1] += $d; unset($k);
        }
        $ey = json_oku(etkinlik_yanit_yolu($o['oid']), []);
        foreach (is_array($ey) ? $ey : [] as $an => $r) {
            [$eid, $sid] = explode(':', (string)$an) + ['', ''];
            if (!isset($E[$eid]) || empty($r['m'])) continue;
            foreach ($E[$eid]['istasyonlar'] as &$s) if ($s['id'] === $sid) {
                $s['yapan']++; if (!empty($r['y'])) $s['yildiz']++;
                $x['istasyon']++; if (!empty($r['y'])) $x['yildiz']++;
                $x['etk'][] = ['ad' => $s['ad'], 'ders' => $E[$eid]['ders'], 'n' => count($r['m']), 'dogru' => array_sum(array_map('intval', $r['m'])), 'madde' => $s['madde'], 'y' => $r['y'] ?? ''];
            }
            unset($s);
        }
        // grubu olmayan: özel ders öğrencisi ya da burada cevabı bulunan listelenir; yalnız denemeye katılan dışarıdan öğrenci listelenmez (2026-12-26)
        if ($gr === '' && !$x['cozulen'] && !$x['istasyon'] && !ozel_ders_ogrencisi($o)) continue;
        $dl = []; foreach ($x['dersler'] as $dr => $k) $dl[] = ['ders' => $dr, 'cozulen' => $k[0], 'dogru' => $k[1]];
        $x['dersler'] = $dl;
        $O[] = $x;
    }
    usort($O, function ($a, $b) { return ($b['cozulen'] + $b['istasyon'] * 5) <=> ($a['cozulen'] + $a['istasyon'] * 5) ?: strcmp($a['ad'], $b['ad']); });
    cevap(['ok' => true, 'bugun' => date('Y-m-d'), 'havuzlar' => array_values($H), 'etkinlikler' => array_values($E), 'ogrenciler' => $O]);
}

// ---------------- Yazılıya Hazırlanıyorum takibi (yönetim, 2026-12-22) ----------------
// Özet: çalışmalar (açan, yazan, bitiren, ortalama) ve öğrenci öğrenci kim girdi, hangi aşamada, kaç puan. id ile: içerik + öğrencilerin cevapları (_yazili.php yazili_takip)
if ($islem === 'yazili_takip') {
    if (!rol($ben, 'yonetim')) pdur('Bu bölüm için yetkiniz yok.', 403);
    if (!function_exists('yazili_takip')) pdur('Yazılı çalışmaları bu sitede yok.', 404);
    $L = [];
    foreach (portal_ogrenciler() as $o) {
        $gr = (string)($o['grup'] ?? '');
        if ($gr !== '' && !empty($o['oid'])) $L[] = ['oid' => $o['oid'], 'ad' => $o['ad'], 'grup' => grup_adi($gr), 'sinif' => grup_sinifi($gr)];
    }
    $id = (string)($g['id'] ?? '');
    if ($id !== '' && !preg_match('/^[5-8]-[a-z0-9-]{2,30}-\d{1,2}$/', $id)) pdur('Geçersiz çalışma.');
    $v = yazili_takip($L, $id);
    if ($v === null) pdur('Bu çalışma bulunamadı.', 404);
    cevap(['ok' => true, 'bugun' => date('Y-m-d')] + $v);
}

// ---------------- Obir Yıldız listesi (yönetim) ----------------
// Her öğrencinin toplam yıldızı, öğrencinin kendi ekranındaki hesapla aynı (ogrenci_yildizlari). Seviye tarayıcıda hesaplanır.
if ($islem === 'yildiz_liste') {
    if (!rol($ben, 'yonetim')) pdur('Bu bölüm için yetkiniz yok.', 403);
    $depo = json_oku(odev_klasor() . '/odevler.json', ['odevler' => []]);
    if (!is_array($depo)) pdur('Ödevler şu an okunamıyor. Lütfen biraz sonra tekrar deneyin.', 503);
    $odevler = $depo['odevler'] ?? [];
    $onb = []; $l = [];
    foreach (portal_ogrenciler() as $o) {
        $gr = (string)($o['grup'] ?? '');
        if ($gr === '' || empty($o['oid']) || !preg_match('/^[a-f0-9]{24}$/', $o['oid'])) continue;
        $kl = ogrenci_yildizlari($o['oid'], $gr, $odevler, $onb);
        $l[] = ['ad' => $o['ad'], 'grup' => $gr, 'sinif' => grup_sinifi($gr),
                'toplam' => array_sum(array_column($kl, 'y'))];
    }
    $gruplar = [];
    foreach (array_unique(array_column($l, 'grup')) as $gr) $gruplar[] = ['grup' => $gr, 'ad' => grup_adi($gr)];
    usort($gruplar, function ($a, $b) { return strnatcmp($a['ad'], $b['ad']); });
    cevap(['ok' => true, 'bugun' => date('Y-m-d'), 'gruplar' => $gruplar, 'ogrenciler' => $l]);
}

// ---------------- bursluluk sınavı kapı kontrolü (yönetim) ----------------
// Öğrenciler obir-veri/burs-belgeler.json'dan (burs_belge.py üretir; anahtar = belgedeki kare koddaki k=).
// Girişler obir-odev/burs-giris.json'a yazılır (portal paketi yüklenince silinmez). Telefon/veli bilgisi yoktur.
if (strncmp($islem, 'burs_', 5) === 0) {
    if (!rol($ben, 'yonetim')) pdur('Bu bölüm için yetkiniz yok.', 403);
    $bl = json_oku(odev_kok() . '/obir-veri/burs-belgeler.json', null);
    if (!is_array($bl)) pdur('Bursluluk listesi sunucuda yok. burs-belgeler.json obir-veri klasörüne yüklenmeli.', 503);
    $noya = [];
    foreach ($bl as $k => $b) $noya[(string)$b['no']] = (string)$k;
    $gy = odev_klasor() . '/burs-giris.json';
    // iz: belge.php'nin yazdığı belge takibi (anahtar => a1/a/an = açılış, t1/t/tn = "Takvime ekle"ye basış)
    $liste = function ($gr, $iz = []) use ($bl) {
        $l = [];
        foreach ($bl as $k => $b) {
            $x = $gr[$b['no']] ?? null;
            $i = is_array($iz[$k] ?? null) ? $iz[$k] : [];
            $l[] = ['no' => $b['no'], 'ad' => $b['ad'], 'sinif' => (int)$b['sinif'], 'saat' => $b['saat'],
                    'giris' => $x ? $x['z'] : null, 'kim' => $x ? $x['kim'] : '', 'farkli' => $x ? ($x['oturum'] !== $b['saat']) : false,
                    'acti' => $i['a1'] ?? null, 'acma' => (int)($i['an'] ?? 0), 'takvim' => $i['t1'] ?? null];
        }
        usort($l, function ($a, $b) { return strcmp($a['saat'], $b['saat']) ?: strcmp($a['ad'], $b['ad']); });
        return $l;
    };
    if ($islem === 'burs_durum') {
        $gr = json_oku($gy, []);
        if (!is_array($gr)) pdur('Giriş kayıtları şu an okunamıyor.', 503);
        $iz = json_oku(odev_klasor() . '/belge-iz.json', []);
        cevap(['ok' => true, 'saat' => date('H:i'), 'ogrenciler' => $liste($gr, is_array($iz) ? $iz : []), 'iz_okunamadi' => !is_array($iz)]);
    }
    if ($islem === 'burs_okut' || $islem === 'burs_geri') {
        // kod: kare koddan okunan link, 10 harflik anahtar ya da başvuru no (BS27-XXXXX)
        $kod = metni($g['kod'] ?? '', 300);
        $oturum = metni($g['oturum'] ?? '', 5);
        $k = preg_match('/[?&]k=([A-Za-z0-9]{10})\b/', $kod, $m) ? $m[1] : (preg_match('/^[A-Za-z0-9]{10}$/', $kod) ? $kod : ($noya[strtoupper($kod)] ?? ''));
        $b = $bl[$k] ?? null;
        if (!$b) cevap(['ok' => true, 'durum' => 'yok']);
        $kilit = kilitle();
        if (!$kilit) pdur('Şu an kaydedilemiyor, tekrar deneyin.', 503);
        $gr = json_oku($gy, []);
        if (!is_array($gr)) { kilit_ac($kilit); pdur('Giriş kayıtları şu an okunamıyor.', 503); }
        $ogr = ['no' => $b['no'], 'ad' => $b['ad'], 'sinif' => (int)$b['sinif'], 'saat' => $b['saat']];
        if ($islem === 'burs_geri') {
            unset($gr[$b['no']]);
            dosya_yaz('burs-giris.json', $gr);
            kilit_ac($kilit);
            cevap(['ok' => true, 'durum' => 'geri', 'ogrenci' => $ogr]);
        }
        if (isset($gr[$b['no']])) { kilit_ac($kilit); cevap(['ok' => true, 'durum' => 'tekrar', 'ogrenci' => $ogr, 'giris' => $gr[$b['no']]]); }
        if ($oturum !== '' && $oturum !== $b['saat'] && empty($g['zorla'])) { kilit_ac($kilit); cevap(['ok' => true, 'durum' => 'oturum', 'ogrenci' => $ogr]); }
        $gr[$b['no']] = ['z' => date('H:i'), 't' => date('c'), 'kim' => $ben['ad'], 'oturum' => $oturum !== '' ? $oturum : $b['saat']];
        dosya_yaz('burs-giris.json', $gr);
        kilit_ac($kilit);
        cevap(['ok' => true, 'durum' => 'tamam', 'ogrenci' => $ogr]);
    }
    pdur('Geçersiz istek.');
}

// ---------------- devamsızlık ----------------
if (strncmp($islem, 'devam_', 6) === 0) {
    if (!rol($ben, 'devamsizlik')) pdur('Bu bölüm için yetkiniz yok.', 403);
    if ($islem === 'devam_ozet') {
        $gunler = [];
        for ($i = 0; $i <= DEVAM_GERI; $i++) {
            $t = date('Y-m-d', strtotime("-$i days"));
            $v = dosya_json('devam/' . $t . '.json', ['kayit' => [], 'bitti' => []]);
            $l = [];
            foreach (gun_gruplari($t) as $gr) {
                $oids = array_keys(grup_listesi($gr));
                if (!$oids) continue;
                $ks = array_intersect_key($v['kayit'] ?? [], array_flip($oids));
                $b = $v['bitti'][$gr] ?? null;
                $l[] = ['grup' => (string)$gr, 'ad' => grup_adi($gr), 'sayi' => count($oids), 'gelmedi' => count(array_filter($ks, function ($x) { return $x['d'] === 'gelmedi'; })),
                        'gec' => count(array_filter($ks, function ($x) { return $x['d'] === 'gec'; })),
                        'mesajsiz' => count(array_filter($ks, function ($x) { return $x['d'] !== 'izinli' && empty($x['mesaj']); })),
                        'bitti' => $b ? (kadro()[$b['kim']]['ad'] ?? '') . ' ' . substr($b['z'], 11, 5) : null];
            }
            $gunler[] = ['t' => $t, 'ad' => tr_tarih($t), 'siniflar' => $l];
        }
        cevap(['ok' => true, 'gunler' => $gunler]);
    }
    $t = devam_gunu($g['gun'] ?? '');
    $gr = (string)($g['grup'] ?? '');
    if (!in_array($gr, gun_gruplari($t), true)) pdur('Bu sınıfın o gün dersi yok.', 404);
    $liste = grup_listesi($gr);
    $yol = 'devam/' . $t . '.json';
    if ($islem === 'devam_ac') {
        $v = dosya_json($yol, ['kayit' => [], 'bitti' => []]);
        $veli = dosya_json('veli.json');
        $l = [];
        foreach ($liste as $oid => $ad) {
            $x = $v['kayit'][$oid] ?? null;
            $r = ['oid' => $oid, 'ad' => $ad, 'd' => $x['d'] ?? null, 'kim' => $x ? (kadro()[$x['kim']]['ad'] ?? '') . ' ' . substr($x['z'], 11, 5) : '',
                  'mesaj' => empty($x['mesaj']) ? null : (kadro()[$x['mesaj']['kim']]['ad'] ?? '') . ' ' . substr($x['mesaj']['z'], 11, 5), 'veli' => []];
            // telefon ve hazır mesaj yalnız gelmeyen / geç kalan için gönderilir
            if ($x && $x['d'] !== 'izinli') foreach ($veli[$oid] ?? [] as $vv) {
                $r['veli'][] = ['ad' => $vv['ad'], 'wa' => 'https://wa.me/' . $vv['tel'] . '?text=' . rawurlencode(devam_mesaji($ad, $t, $x['d']))];
            }
            $l[] = $r;
        }
        $b = $v['bitti'][$gr] ?? null;
        cevap(['ok' => true, 'gun' => $t, 'gunAd' => tr_tarih($t), 'grupAd' => grup_adi($gr), 'ogrenciler' => $l, 'bitti' => $b ? (kadro()[$b['kim']]['ad'] ?? '') . ' ' . substr($b['z'], 11, 5) : null]);
    }
    $kilit = kilitle();
    if (!$kilit) pdur('Kaydedilemedi.', 503);
    $v = dosya_json($yol, ['kayit' => [], 'bitti' => []]);
    $oid = (string)($g['oid'] ?? '');
    if ($islem !== 'devam_bitir' && !isset($liste[$oid])) pdur('Öğrenci bu sınıfta değil.', 404);
    if ($islem === 'devam_yaz') {
        $d = $g['d'] ?? null;
        if (!in_array($d, ['gelmedi', 'gec', 'izinli', null], true)) pdur('Geçersiz istek.');
        $eski = $v['kayit'][$oid] ?? null;
        if ($d === null) unset($v['kayit'][$oid]);
        elseif (!$eski || $eski['d'] !== $d) {
            $v['kayit'][$oid] = ['d' => $d, 'kim' => $ben['pid'], 'z' => date('c')];
            if ($eski && !empty($eski['mesaj']) && $d !== 'izinli') $v['kayit'][$oid]['eskiMesaj'] = $eski['mesaj'];
        }
        $v['iz'][] = ['z' => date('c'), 'kim' => $ben['pid'], 'oid' => $oid, 'd' => $d];
        dosya_yaz($yol, $v);
        devam_ogrenciye($oid, $t, $d);
        cevap(['ok' => true]);
    }
    if ($islem === 'devam_mesaj') {        // "gönderdim" işareti
        if (!isset($v['kayit'][$oid]) || $v['kayit'][$oid]['d'] === 'izinli') pdur('Bu öğrenci için mesaj kaydı tutulamaz.', 409);
        if (!empty($g['geri'])) unset($v['kayit'][$oid]['mesaj']);
        else $v['kayit'][$oid]['mesaj'] = ['kim' => $ben['pid'], 'z' => date('c')];
        dosya_yaz($yol, $v);
        cevap(['ok' => true]);
    }
    if ($islem === 'devam_bitir') {
        if (!empty($g['geri'])) unset($v['bitti'][$gr]);
        else $v['bitti'][$gr] = ['kim' => $ben['pid'], 'z' => date('c')];
        dosya_yaz($yol, $v);
        cevap(['ok' => true]);
    }
}
pdur('Geçersiz istek.');
