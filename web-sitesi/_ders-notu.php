<?php
// Haftalık ders notları (2026-12-28): öğretmen her sınıfta o hafta ne işlediğini yazar; sınıfın bütün dersleri girilince
// ders-notu.js tek görsel çizer, yönetim (Müjgan Hanım) veli grubuna gönderir. Doğrudan açılmaz; ogretmen-api.php çağırır.
// obir-odev/ders-notu/<pazartesi>.json: {notlar: {"grup|ders|pid": {m (metin) | yok: true, kim, z}}, gitti: {grup: {kim, z}}}
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) { http_response_code(404); exit; }

const DN_GERI = 2;            // bu hafta + önceki 2 hafta
const DN_BOY = 400;           // bir ders notunun en çok karakter sayısı

function dn_pzt($n = 0) { return date('Y-m-d', strtotime(date('Y-m-d', strtotime('monday this week')) . ' ' . ($n * 7) . ' days')); }
function dn_haftalar() { $l = []; for ($i = 0; $i <= DN_GERI; $i++) { $p = dn_pzt(-$i); $l[] = ['t' => $p, 'son' => hafta_sonu($p)]; } return $l; }
// Hafta sonunun notu Pazartesi ve Salı da girilir: o iki gün varsayılan, biten haftadır
function dn_varsayilan() { return (int)date('N') <= 2 ? dn_pzt(-1) : dn_pzt(); }
function dn_hafta($t) {
    if ($t === null || $t === '') return dn_varsayilan();
    if (!in_array($t, array_column(dn_haftalar(), 't'), true)) pdur('Bu haftanın notları artık değiştirilemez.', 403);
    return $t;
}
// Programdaki her sınıf + ders + öğretmen bir satırdır (aynı dersi iki öğretmen veriyorsa iki satır)
function dn_beklenen() {
    $b = [];
    foreach (ders_programi()['dersler'] ?? [] as $x) if (($x['pid'] ?? '') !== '') $b[$x['grup'] . '|' . $x['ders'] . '|' . $x['pid']] = [$x['grup'], $x['ders'], $x['pid']];
    return $b;
}
function dn_siniflar($hafta, $ben) {
    $v = dosya_json('ders-notu/' . $hafta . '.json'); $notlar = $v['notlar'] ?? [];
    $b = dn_beklenen();
    foreach ($notlar as $k => $_) if (!isset($b[$k]) && count($p = explode('|', $k)) === 3) $b[$k] = $p;      // program sonradan değiştiyse yazılmış not kaybolmaz
    $yon = rol($ben, 'yonetim'); $kd = kadro(); $s = [];
    $benimG = [];
    foreach ($b as $x) if ($x[2] === $ben['pid']) $benimG[$x[0]] = true;
    foreach ($b as $k => $x) {
        if (!$yon && !isset($benimG[$x[0]])) continue;
        $n = $notlar[$k] ?? null;
        $s[$x[0]][] = ['ders' => $x[1], 'pid' => $x[2], 'hoca' => $kd[$x[2]]['ad'] ?? $x[2], 'benim' => $x[2] === $ben['pid'], 'metin' => $n['m'] ?? '', 'yok' => !empty($n['yok']), 'z' => $n['z'] ?? ''];
    }
    $l = [];
    foreach ($s as $gr => $d) {
        $son = max(array_map(function ($x) { return $x['z'] === '' ? 0 : (int)strtotime($x['z']); }, $d));
        $gt = $v['gitti'][$gr] ?? null;
        $l[] = ['grup' => (string)$gr, 'ad' => grup_adi($gr), 'dersler' => $d, 'kalan' => count(array_filter($d, function ($x) { return $x['metin'] === '' && !$x['yok']; })),
                'dolu' => count(array_filter($d, function ($x) { return $x['metin'] !== ''; })),
                'gitti' => $gt ? ['kim' => $kd[$gt['kim']]['ad'] ?? '', 'z' => $gt['z'], 'degisti' => $son > (int)strtotime($gt['z'])] : null];
    }
    usort($l, function ($a, $b) { return strnatcmp($a['ad'], $b['ad']); });
    return $l;
}
function dn_islem($islem, $g, $ben) {
    $hafta = dn_hafta($g['hafta'] ?? null);
    if ($islem === 'dn_liste') cevap(['ok' => true, 'hafta' => $hafta, 'haftalar' => dn_haftalar(), 'boy' => DN_BOY, 'siniflar' => dn_siniflar($hafta, $ben)]);

    $yon = rol($ben, 'yonetim'); $b = dn_beklenen();
    if ($islem === 'dn_yaz') {               // {hafta, grup[], ders, pid?, metin} | {…, yok: true} ; metin boş ve yok değilse not silinir
        $pid = (string)($g['pid'] ?? $ben['pid']); $ders = metni($g['ders'] ?? '', 60);
        if ($pid !== $ben['pid'] && !$yon) pdur('Yalnız kendi dersinizin notunu yazabilirsiniz.', 403);
        $gruplar = array_values(array_unique(array_filter(is_array($g['grup'] ?? null) ? $g['grup'] : [], 'is_string')));
        if (!$gruplar) pdur('Sınıf seçin.');
        foreach ($gruplar as $gr) if (!isset($b["$gr|$ders|$pid"])) pdur('Bu ders programda görünmüyor.', 403);
        $metin = metni($g['metin'] ?? '', DN_BOY + 1); $yok = !empty($g['yok']);
        if (!$yok && strlen($metin) > strlen(metni($metin, DN_BOY))) pdur('Not en çok ' . DN_BOY . ' karakter olabilir.', 422);
    } elseif ($islem === 'dn_gitti') {       // {hafta, grup, geri?}
        if (!$yon) pdur('Veli grubuna gönderimi yönetim işaretler.', 403);
        $gr = (string)($g['grup'] ?? '');
        if (!in_array($gr, array_column($b, 0), true)) pdur('Sınıf bulunamadı.', 404);
    } else pdur('Geçersiz istek.');

    $kilit = kilitle();
    if (!$kilit) pdur('Kaydedilemedi. Lütfen tekrar deneyin.', 503);
    $yol = 'ders-notu/' . $hafta . '.json';
    $v = dosya_json($yol) + ['notlar' => [], 'gitti' => []];
    if ($islem === 'dn_yaz') foreach ($gruplar as $gr) {
        $k = "$gr|$ders|$pid";
        if ($yok) $v['notlar'][$k] = ['yok' => true, 'kim' => $ben['pid'], 'z' => date('c')];
        elseif ($metin === '') unset($v['notlar'][$k]);
        else $v['notlar'][$k] = ['m' => $metin, 'kim' => $ben['pid'], 'z' => date('c')];
    } elseif (!empty($g['geri'])) unset($v['gitti'][$gr]);
    else $v['gitti'][$gr] = ['kim' => $ben['pid'], 'z' => date('c')];
    dosya_yaz($yol, $v);
    kilit_ac($kilit);
    cevap(['ok' => true, 'siniflar' => dn_siniflar($hafta, $ben)]);
}
