<?php
// Aylık ders işleyiş raporu (2026-12-28): haftalık ders notlarındaki konular MEB planıyla karşılaştırılır; öğretmen ay sonunda
// kontrol edip onaylar, yönetim sınıf ve öğretmen raporunu yazdırır. Doğrudan açılmaz; ogretmen-api.php çağırır.
// obir-odev/ders-notu/ay-<yyyy-aa>.json: {neden: {"grup|ders|pid": metin}, onay: {pid: {z, d: {"grup|ders": [durum, hafta]}}}}
// Hafta, Perşembesinin bulunduğu aya aittir. Kulüplerde de karşılaştırılır; aynı dersi iki öğretmen veriyorsa karşılaştırılmaz.
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) { http_response_code(404); exit; }

const DR_ILK = '2027-01';     // ilk rapor ayı (Aralık 2026 kâğıtta)
const DR_NEDEN = 160;

function dr_plan() { static $p = null; if ($p === null) $p = require __DIR__ . '/_ders-plani.php'; return is_array($p) ? $p : []; }
// Seviye sınıfın adından okunur: 5_3_MAT kodlu grup "3 Kulüp"tür
function dr_seviye($grup) { return preg_match('/^\s*([1-8])/', grup_adi($grup), $m) ? $m[1] : ''; }
function dr_plan_anahtar($grup, $ders) { $a = dr_seviye($grup) . '|' . $ders; return isset(dr_plan()[$a]['konular']) ? $a : ''; }
function dr_planlar($satirlar) { $p = []; foreach ($satirlar as $x) if ($x['plan'] !== '') $p[$x['plan']] = dr_plan()[$x['plan']]['konular']; return $p; }

function dr_ayi($pzt) { return date('Y-m', strtotime($pzt . ' +3 days')); }
function dr_haftalar($ay) {
    $l = [];
    for ($p = date('Y-m-d', strtotime('monday this week', strtotime($ay . '-01'))); $p < $ay . '-32'; $p = date('Y-m-d', strtotime($p . ' +7 days'))) if (dr_ayi($p) === $ay) $l[] = $p;
    return $l;
}
function dr_aylar() {
    $l = []; $son = dr_ayi(dn_pzt());
    for ($a = DR_ILK; $a <= $son; $a = date('Y-m', strtotime($a . '-01 +1 month'))) $l[] = $a;
    return array_reverse($l);
}
function dr_dosya($ay) { return dosya_json('ders-notu/ay-' . $ay . '.json') + ['neden' => [], 'onay' => []]; }
function dr_kilitli($pzt, $pid) { static $o = []; $ay = dr_ayi($pzt); if ($ay < DR_ILK) return false; if (!isset($o[$ay])) $o[$ay] = dr_dosya($ay)['onay']; return isset($o[$ay][$pid]); }

function dr_konusu($n) { return array_intersect_key($n, ['k' => 1, 'ks' => 1, 'tek' => 1, 'yzl' => 1, 'kz' => 1]); }
function dr_dolu($n) { return !empty($n['yok']) || !empty($n['k']) || ($n['ks'] ?? '') !== '' || !empty($n['tek']) || !empty($n['yzl']); }
// İstekteki konu seçimini denetler. Sınıfın seviyesinde olmayan konu kabul edilmez.
function dr_konu($k, $grup, $ders) {
    if (!is_array($k)) pdur('Konu bilgisi hatalı.', 422);
    $a = dr_plan_anahtar($grup, $ders); $y = [];
    $sec = array_values(array_unique(array_filter(is_array($k['k'] ?? null) ? $k['k'] : [], 'is_string')));
    if ($sec) {
        if ($a === '' || array_diff($sec, array_column(dr_plan()[$a]['konular'], 0))) pdur('Seçilen konu ' . grup_adi($grup) . ' sınıfının planında yok.', 422);
        if (count($sec) > 8) pdur('Bir haftaya en çok 8 konu seçilebilir.', 422);
        $y['k'] = $sec;
    }
    $ks = metni($k['ks'] ?? '', 80); if ($ks !== '') $y['ks'] = $ks;
    if (!empty($k['tek'])) $y['tek'] = true;
    if (!empty($k['yzl'])) $y['yzl'] = true;
    return $y;
}
// Planlarda bulunmayan hafta okul tatilidir: konu girilebilir ama beklenmez
function dr_tatil($pzt) { return !in_array($pzt, dr_plan()['6|Fen Bilimleri']['hafta'], true); }
// Planın o haftaki konuları
function dr_meb($grup, $ders, $pzt) {
    if (dr_tatil($pzt)) return 'Okullar tatil';
    $p = dr_plan()[dr_seviye($grup) . '|' . $ders] ?? null;
    if (!$p) return '';
    if (isset($p['tema'])) return isset($p['tema'][$pzt]) ? 'Tema: ' . $p['tema'][$pzt] : '';
    return implode(', ', array_column(array_filter($p['konular'], function ($x) use ($pzt) { return $x[2] <= $pzt && $x[3] >= $pzt; }), 1));
}
// Son ders haftasına kadar varılan en ileri konu, planın o haftasıyla karşılaştırılır (tekrar haftasında eski konu seçilmesi geri saydırmaz).
// notlar: [pazartesi => not] (sıralı). Dönen: [ayni|geri|ileri|bekle, hafta sayısı]
function dr_durum($anahtar, $notlar, $ayHaftalari) {
    $p = dr_plan()[$anahtar]; $kn = array_column($p['konular'], null, 0); $son = '';
    foreach ($ayHaftalari as $h) if (isset($notlar[$h]) && dr_dolu($notlar[$h]) && empty($notlar[$h]['yok'])) $son = $h;
    if ($son === '') return ['bekle', 0];
    $en = null;
    foreach ($notlar as $h => $n) if ($h <= $son) foreach ($n['k'] ?? [] as $id) if (isset($kn[$id]) && ($en === null || [$kn[$id][2], $kn[$id][3]] > [$en[2], $en[3]])) $en = $kn[$id];
    if ($en === null) return ['bekle', 0];
    $sira = function ($t) use ($p) { $i = 0; foreach ($p['hafta'] as $n => $h) if ($h <= $t) $i = $n; return $i; };   // tatil haftası, önceki plan haftası sayılır
    $w = $sira($son); $ilk = $sira($en[2]); $bit = $sira($en[3]);
    if ($ilk > $w) return ['ileri', $ilk - $w];
    $gerek = 0; foreach ($p['konular'] as $x) if ($sira($x[2]) <= $w) $gerek = max($gerek, min($w, $sira($x[3])));      // plan bittikten sonraki boş haftalar geri saydırmaz
    return $bit < $gerek ? ['geri', $gerek - $bit] : ['ayni', 0];
}
function dr_satirlar($ay, $pid = null) {
    $hf = dr_haftalar($ay); $ayd = dr_dosya($ay); $kd = kadro(); $b = dn_beklenen(); $prog = $b; $not = [];
    foreach (glob(odev_klasor() . '/ders-notu/20*.json') ?: [] as $y) {
        $p = basename($y, '.json'); if ($p > end($hf)) continue;
        foreach (dosya_json('ders-notu/' . $p . '.json')['notlar'] ?? [] as $k => $n) {
            $not[$k][$p] = $n;
            if (!isset($b[$k]) && in_array($p, $hf, true) && count($q = explode('|', $k)) === 3) $b[$k] = $q;
        }
    }
    $hoca = []; foreach ($b as $x) $hoca[$x[0] . '|' . $x[1]][$x[2]] = true;
    $l = [];
    foreach ($b as $k => $x) {
        if ($pid !== null && $x[2] !== $pid) continue;
        $a = dr_plan_anahtar($x[0], $x[1]); $n = $not[$k] ?? []; ksort($n);
        $ortak = count($hoca[$x[0] . '|' . $x[1]]) > 1; $on = $ayd['onay'][$x[2]] ?? null;
        $h = [];
        foreach ($hf as $p) { $e = $n[$p] ?? []; $h[] = ['t' => $p, 'k' => $e['k'] ?? [], 'ks' => $e['ks'] ?? '', 'tek' => !empty($e['tek']), 'yzl' => !empty($e['yzl']), 'yok' => !empty($e['yok']), 'metin' => $e['m'] ?? '', 'dolu' => dr_dolu($e), 'tatil' => dr_tatil($p), 'meb' => dr_meb($x[0], $x[1], $p)]; }
        $d = $a === '' ? [isset(dr_plan()[dr_seviye($x[0]) . '|' . $x[1]]['tema']) ? 'tema' : 'yok', 0] : ($ortak ? ['ortak', 0] : ($on['d'][$x[0] . '|' . $x[1]] ?? dr_durum($a, $n, $hf)));
        $l[] = ['grup' => (string)$x[0], 'ad' => grup_adi($x[0]), 'ders' => $x[1], 'pid' => $x[2], 'hoca' => $kd[$x[2]]['ad'] ?? $x[2], 'plan' => $a, 'eski' => !isset($prog[$k]), 'h' => $h, 'durum' => $d, 'neden' => $ayd['neden'][$k] ?? ''];
    }
    usort($l, function ($a, $b) { return strnatcmp($a['ad'], $b['ad']) ?: strcmp($a['ders'], $b['ders']); });
    return $l;
}
function dr_onay_acik($ay) { $h = dr_haftalar($ay); return dn_bugun() >= date('Y-m-d', strtotime(end($h) . ' +4 days')); }      // ayın son haftasının Cuması
// "Bugün" sayfasındaki hatırlatma: onaya açılmış, onaylanmamış aylar. Öğretmene kendi ayları, yönetime bekleyen öğretmen sayısı
function dr_bekleyen($ben, $yon) {
    $l = []; $kim = array_unique(array_column(dn_beklenen(), 2));
    foreach (array_slice(dr_aylar(), 0, 3) as $ay) if (dr_onay_acik($ay)) {
        $on = dr_dosya($ay)['onay']; $b = array_filter($kim, function ($p) use ($on) { return !isset($on[$p]); });
        if ($yon ? $b : in_array($ben['pid'], $b, true)) $l[] = ['ay' => $ay, 'say' => count($b)];
    }
    return $l;
}
function dr_cevap($ay, $ben) {
    $yon = rol($ben, 'yonetim'); $s = dr_satirlar($ay, $yon ? null : $ben['pid']); $on = [];
    foreach (dr_dosya($ay)['onay'] as $p => $o) if ($yon || $p === $ben['pid']) $on[$p] = $o['z'];
    cevap(['ok' => true, 'ay' => $ay, 'aylar' => dr_aylar(), 'ilk' => DR_ILK, 'haftalar' => array_map(function ($p) { return ['t' => $p, 'son' => hafta_sonu($p)]; }, dr_haftalar($ay)), 'bugun' => dn_bugun(), 'acik' => dr_onay_acik($ay),
           'acilis' => date('Y-m-d', strtotime(array_slice(dr_haftalar($ay), -1)[0] . ' +4 days')), 'nedenBoy' => DR_NEDEN, 'satirlar' => $s, 'onay' => (object)$on, 'planlar' => (object)dr_planlar($s)]);
}
function dr_islem($islem, $g, $ben) {
    $aylar = dr_aylar(); $ay = (string)($g['ay'] ?? '');
    if (!$aylar) { if ($islem === 'dr_liste') cevap(['ok' => true, 'aylar' => [], 'ilk' => DR_ILK]); pdur('Aylık rapor henüz başlamadı.', 403); }
    if ($islem === 'dr_liste') {
        // Yeni ayın ilk günlerinde biten ay açılır: onay o ay için beklenir
        if (!in_array($ay, $aylar, true)) $ay = isset($aylar[1]) && !dr_onay_acik($aylar[0]) && (int)date('j', strtotime(dn_bugun())) <= 14 ? $aylar[1] : $aylar[0];
        dr_cevap($ay, $ben);
    }
    if (!in_array($ay, $aylar, true)) pdur('Ay bulunamadı.', 404);
    $yon = rol($ben, 'yonetim'); $pid = (string)($g['pid'] ?? $ben['pid']);
    if ($pid !== $ben['pid'] && !$yon) pdur('Yalnız kendi raporunuzu düzeltebilirsiniz.', 403);
    $kilit = kilitle();
    if (!$kilit) pdur('Kaydedilemedi. Lütfen tekrar deneyin.', 503);
    $dur = function ($m, $k = 422) use ($kilit) { kilit_ac($kilit); pdur($m, $k); };
    $yol = 'ders-notu/ay-' . $ay . '.json'; $v = dr_dosya($ay); $onayli = isset($v['onay'][$pid]);
    if ($islem === 'dr_ac') {                                  // {ay, pid}: onayı geri açar
        if (!$yon) $dur('Onaylanan raporu yönetim yeniden açar.', 403);
        unset($v['onay'][$pid]); dosya_yaz($yol, $v);
    } elseif ($onayli) $dur('Bu ayın raporu onaylandı. Değişiklik için yönetimin raporu yeniden açması gerekir.', 403);
    elseif ($islem === 'dr_onay') {                            // {ay}: herkes yalnız kendi raporunu onaylar
        if ($pid !== $ben['pid']) $dur('Raporu öğretmenin kendisi onaylar.', 403);
        if (!dr_onay_acik($ay)) $dur('Onay, ayın son haftasının Cuma günü açılır.', 403);
        $s = dr_satirlar($ay, $pid); $d = [];
        if (!$s) $dur('Bu ay raporunuz yok.', 404);
        foreach ($s as $x) {
            if (!$x['eski']) foreach ($x['h'] as $h) if (!$h['dolu'] && !$h['tatil']) $dur($x['ad'] . ' ' . $x['ders'] . ': konusu girilmemiş hafta var.');
            if ($x['durum'][0] === 'geri' && $x['neden'] === '') $dur($x['ad'] . ' ' . $x['ders'] . ': geride kalma nedenini yazın.');
            if ($x['plan'] !== '' && $x['durum'][0] !== 'ortak') $d[$x['grup'] . '|' . $x['ders']] = $x['durum'];
        }
        $v['onay'][$pid] = ['z' => date('c'), 'd' => $d]; dosya_yaz($yol, $v);
    } else {
        $gr = (string)($g['grup'] ?? ''); $ders = metni($g['ders'] ?? '', 60); $k = "$gr|$ders|$pid";
        if (!in_array($k, array_map(function ($x) { return $x['grup'] . '|' . $x['ders'] . '|' . $x['pid']; }, dr_satirlar($ay, $pid)), true)) $dur('Bu ders raporda görünmüyor.', 403);
        if ($islem === 'dr_neden') {                           // {ay, grup, ders, pid?, neden}
            $n = metni($g['neden'] ?? '', DR_NEDEN);
            if ($n === '') unset($v['neden'][$k]); else $v['neden'][$k] = $n;
            dosya_yaz($yol, $v);
        } elseif ($islem === 'dr_konu') {                      // {ay, hafta, grup, ders, pid?, konu: {k, ks, tek} | yok: true}; veliye giden metne dokunmaz
            $h = (string)($g['hafta'] ?? '');
            if (!in_array($h, dr_haftalar($ay), true) || $h > dn_bugun()) $dur('Bu hafta düzeltilemez.', 403);
            $w = dosya_json('ders-notu/' . $h . '.json') + ['notlar' => [], 'gitti' => []]; $e = $w['notlar'][$k] ?? [];
            if (!empty($g['yok'])) {
                if (($e['m'] ?? '') !== '') $dur('Bu hafta için veli notu yazılmış; “ders işlenmedi” denemez.');
                $e = ['yok' => true, 'kim' => $ben['pid']] + (isset($e['z']) ? ['z' => $e['z']] : []);
            } else {
                $yeni = dr_konu($g['konu'] ?? null, $gr, $ders);
                if (!$yeni) $dur('Konu seçin ya da yazın.');
                $e = $yeni + ['kim' => $ben['pid']] + array_diff_key($e, ['k' => 1, 'ks' => 1, 'tek' => 1, 'yzl' => 1, 'yok' => 1]);
            }
            $e['kz'] = date('c'); $w['notlar'][$k] = $e; dosya_yaz('ders-notu/' . $h . '.json', $w);
        } else $dur('Geçersiz istek.', 400);
    }
    kilit_ac($kilit);
    dr_cevap($ay, $ben);
}
