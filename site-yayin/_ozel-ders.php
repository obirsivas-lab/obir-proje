<?php
// Özel dersler: öğrenci kaydı, ders işaretleme, ödemeler, ders başı ücretli öğretmen hesabı. Doğrudan açılmaz.
// obir-odev/ozel-ders.json: {ogr: {id: {...kimlik, veliler[], odeme, devir, bas, bitti?, planlar: {pl: {ders, hoca, ucretler: [{bas, ucret}], saatler: [{g, saat, adet, ilk, son?}], bitti?}}}},
//   kayit: {id: {o, plan, hoca, tarih, slot, saat, adet, d, telafi, ucretli, not, kim, z, veliNot?: {m, kim, z}, veliHaber?: {kim, z},
//     telafiP?: {tarih, saat, bit, adet, kim, z, degisti?, haber?: {kim, z}, hocaDegisti?, hocaHaber?: {kim, z}} (yapılmayan dersin planlanan telafisi), telafiIcin?: yapılmayan dersin kayıt id'si (telafi işaretlenince)}}, odeme: {id: {o, tarih, tutar, yol, not, kim, z}},
//   hocaUcret: {pid: [{bas, ucret}]}, hocaOdeme: {id: {hoca, tarih, tutar, not, kim, z}}}
// T.C., doğum tarihi, telefon ve para bilgisi yalnız yönetime gider; öğretmen yalnız kendi derslerini görür.
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) { http_response_code(404); exit; }

const OZEL_DK = 45, OZEL_GERI = 14, OZEL_GERI_YON = 60;        // bir ders (dk); öğretmenin / yönetimin geriye dönük gördüğü işaretlenmemiş gün
const OZEL_ILERI = 92;                                         // ders tablosunda gösterilen gelecek gün (yaklaşık 3 ay)
const OZEL_TELAFI_ILERI = 90;                                  // telafi en çok bu kadar gün sonraya planlanır
const OZEL_TOLERANS = 10;                                      // 45 dk'lık ders teneffüse taşabilir; bu kadar çakışma sayılmaz
const OZEL_HOCA_UCRET = ['ufuk-tunc' => 500, 'fatmanur-bal' => 500];       // ders başı ücretli öğretmenler (kullanıcı 2026-12-12); diğerleri maaşlı
const OZEL_ODEME = ['donem' => '4 haftada bir', 'pesin' => '4 haftalık peşin', 'ay' => 'Ay sonunda', 'ders' => 'Her dersten sonra'];
const OZEL_YOL = ['nakit' => 'Nakit', 'iban' => 'IBAN', 'pos' => 'POS'];
const OZEL_DURUM = ['yapildi', 'gelmedi', 'olmadi'];

function ozel_oku() {
    $v = dosya_json('ozel-ders.json') + ['ogr' => [], 'kayit' => [], 'odeme' => [], 'hocaUcret' => [], 'hocaOdeme' => []];
    foreach (OZEL_HOCA_UCRET as $p => $u) if (!isset($v['hocaUcret'][$p])) $v['hocaUcret'][$p] = [['bas' => '2000-01-01', 'ucret' => $u]];
    return $v;
}
// Her günün ilk yazmasından önceki hâl saklanır (son 60 gün)
function ozel_kaydet(array $v) {
    $d = odev_klasor(); $y = $d . '/yedek/ozel-ders-' . date('Y-m-d') . '.json';
    if (is_file($d . '/ozel-ders.json') && !is_file($y)) {
        if (!is_dir($d . '/yedek')) @mkdir($d . '/yedek', 0700, true);
        if (@copy($d . '/ozel-ders.json', $y)) @chmod($y, 0600);
        $l = glob($d . '/yedek/ozel-ders-*.json') ?: []; sort($l);
        foreach (array_slice($l, 0, -60) as $x) @unlink($x);
    }
    dosya_yaz('ozel-ders.json', $v);
}
// Ücret geçmişi: o günkü geçerli tutar. İlk satır hep baştan geçerlidir.
function ozel_ucret(array $g, $t) { $u = 0; foreach ($g as $x) if ($x['bas'] <= $t) $u = (int)$x['ucret']; return $u; }
function ozel_ucret_koy(array $g, $bas, $u) {
    if ($g && (int)end($g)['ucret'] === $u) return $g;
    $g = array_values(array_filter($g, function ($x) use ($bas) { return $x['bas'] < $bas; }));
    $g[] = ['bas' => $g ? $bas : '2000-01-01', 'ucret' => $u];
    return $g;
}
function ozel_saat_gecerli(array $o, array $s, $t) {
    return $t >= $s['ilk'] && (empty($s['son']) || $t <= $s['son']) && (empty($o['bitti']) || $t <= $o['bitti']) && (int)date('N', strtotime($t . ' 12:00')) === (int)$s['g'];
}
// Yapılmayan dersin telafisi işaretlendiyse o kaydın id'si, yoksa ''
function ozel_telafi_kaydi(array $v, $id) { foreach ($v['kayit'] as $i => $k) if (($k['telafiIcin'] ?? '') === (string)$id) return (string)$i; return ''; }
// Planlanmış, daha işaretlenmemiş telafiler: {yapılmayan dersin kayıt id'si: kayıt}
function ozel_telafiler(array $v) {
    $yap = [];
    foreach ($v['kayit'] as $k) if (isset($k['telafiIcin'])) $yap[$k['telafiIcin']] = 1;
    return array_filter($v['kayit'], function ($k, $id) use ($v, $yap) { return isset($k['telafiP']) && !isset($yap[$id]) && (empty($v['ogr'][$k['o']]['bitti']) || $k['telafiP']['tarih'] <= $v['ogr'][$k['o']]['bitti']); }, ARRAY_FILTER_USE_BOTH);
}
// O günkü özel dersler: [[bas, bit, ad, öğrenci id, plan id, pid, oid, telafiyse yapılmayan dersin kayıt id'si], …]
function ozel_gunu(array $v, $t) {
    $l = [];
    foreach (ozel_telafiler($v) as $id => $k) if ($k['telafiP']['tarih'] === $t) { $o = $v['ogr'][$k['o']]; $l[] = [saat_dk($k['telafiP']['saat']), saat_dk($k['telafiP']['bit']), $o['ad'], $k['o'], $k['plan'], $k['hoca'], $o['oid'] ?? '', (string)$id]; }
    foreach ($v['ogr'] as $id => $o) foreach ($o['planlar'] as $pl => $p) foreach ($p['saatler'] as $s)
        if (ozel_saat_gecerli($o, $s, $t)) { $b = saat_dk($s['saat']); $l[] = [$b, $b + OZEL_DK * $s['adet'], $o['ad'], (string)$id, (string)$pl, $p['hoca'], $o['oid'] ?? '']; }
    return $l;
}
// "Programım" / "Tüm Program" için haftalık liste (bugün geçerli olanlar)
function ozel_program(array $v) {
    $l = [];
    foreach ($v['ogr'] as $o) if (empty($o['bitti'])) foreach ($o['planlar'] as $p) foreach ($p['saatler'] as $s)
        if (empty($s['son'])) $l[] = ['g' => (int)$s['g'], 'saat' => $s['saat'], 'pid' => $p['hoca'], 'ad' => $o['ad'] . ' · ' . $p['ders'] . ($s['adet'] > 1 ? ' (' . $s['adet'] . ' ders)' : ''), 'ozel' => true];
    $b = date('Y-m-d'); $son = date('Y-m-d', strtotime('+6 days'));          // önümüzdeki 7 günün telafileri o günün altında görünür
    foreach (ozel_telafiler($v) as $k) if (($t = $k['telafiP']['tarih']) >= $b && $t <= $son)
        $l[] = ['g' => (int)date('N', strtotime($t . ' 12:00')), 'saat' => $k['telafiP']['saat'], 'pid' => $k['hoca'], 'ad' => $v['ogr'][$k['o']]['ad'] . ' · ' . $v['ogr'][$k['o']]['planlar'][$k['plan']]['ders'] . ' (telafi, ' . tr_tarih($t) . ')', 'ozel' => true];
    return $l;
}
// Ders programı dosyasındaki eski özel dersler; portala kaydı girilmiş olanlar çıkar (yoksa aynı ders iki kez görünür).
// Aynı öğretmen + aynı gün + aynı öğrenci: saat tutmasa da portaldaki kayıt geçerlidir. Dosyada ad kısa yazılı ("Ayşe B"). Ad farklıysa yalnız birebir aynı saat elenir.
function ozel_eski(array $kayitli) {       // $kayitli: [[gün, 'SS:DD', pid, öğrenci adı], …]
    $kel = function ($ad) { return preg_split('/ +/', ad_duz($ad), -1, PREG_SPLIT_NO_EMPTY); };
    $ayni = function ($kisa, $tam) use ($kel) {
        $k = $kel($kisa); $t = $kel($tam);
        foreach ($k as $a) { $b = false; foreach ($t as $i => $w) if (strncmp($w, $a, strlen($a)) === 0) { unset($t[$i]); $b = true; break; } if (!$b) return false; }
        return (bool)$k;
    };
    return array_values(array_filter(ders_programi()['ozel'] ?? [], function ($x) use ($kayitli, $ayni) {
        foreach ($kayitli as $y) if ($y[0] === (int)$x['g'] && $y[2] === $x['pid'] && ($y[1] === $x['saat'] || $ayni($x['ad'], $y[3]))) return false;
        return true;
    }));
}
function ozel_hocasi(array $v, $pid) {
    foreach ($v['ogr'] as $o) foreach ($o['planlar'] as $p) if ($p['hoca'] === $pid) return true;
    foreach ($v['kayit'] as $k) if ($k['hoca'] === $pid) return true;
    return false;
}
function ozel_bekleyen(array $v, $pid, $gun) {
    $var = []; $l = []; $bugun = date('Y-m-d'); $simdi = (int)date('G') * 60 + (int)date('i');
    foreach ($v['kayit'] as $k) if ($k['slot'] !== '') $var[$k['plan'] . $k['tarih'] . $k['slot']] = 1;
    for ($i = $gun; $i >= 0; $i--) {
        $t = date('Y-m-d', strtotime("-$i days"));
        foreach (ozel_gunu($v, $t) as $x) {
            $s = dk_saat($x[0]);
            if (($pid !== null && $x[5] !== $pid) || (!isset($x[7]) && isset($var[$x[4] . $t . $s]))) continue;
            $l[] = ['o' => $x[3], 'plan' => $x[4], 'ad' => $x[2], 'ders' => $v['ogr'][$x[3]]['planlar'][$x[4]]['ders'], 'hoca' => $x[5], 'tarih' => $t, 'slot' => $s, 'bit' => dk_saat(min(1439, $x[1])),
                    'adet' => isset($x[7]) ? $v['kayit'][$x[7]]['telafiP']['adet'] : intdiv($x[1] - $x[0], OZEL_DK), 'sonra' => $t === $bugun && $x[0] > $simdi, 'telafi' => $x[7] ?? ''];
        }
    }
    usort($l, function ($a, $b) { return strcmp($a['tarih'] . $a['slot'], $b['tarih'] . $b['slot']); });
    return $l;
}
function ozel_tutar(array $v, array $k) { return $k['ucretli'] ? $k['adet'] * ozel_ucret($v['ogr'][$k['o']]['planlar'][$k['plan']]['ucretler'], $k['tarih']) : 0; }
// Öğrencinin hesabı: borç > 0 öğrenci borçlu, < 0 peşin ödemesi var. vade: ödeme istenecek mi
function ozel_hesap(array $v, $id) {
    $id = (string)$id; $o = $v['ogr'][$id]; $bugun = date('Y-m-d'); $ders = 0; $tutar = 0; $buAy = 0; $od = 0; $son = '';
    foreach ($v['kayit'] as $k) if ($k['o'] === $id) {
        $x = ozel_tutar($v, $k); $tutar += $x;
        if ($k['d'] === 'yapildi') { $ders += $k['adet']; $son = max($son, $k['tarih']); }
        if (substr($k['tarih'], 0, 7) === substr($bugun, 0, 7)) $buAy += $x;
    }
    foreach ($v['odeme'] as $k) if ($k['o'] === $id) $od += $k['tutar'];
    $hafta = 0; $enAz = 0;
    if (empty($o['bitti'])) foreach ($o['planlar'] as $p) foreach ($p['saatler'] as $s) if (empty($s['son'])) { $x = $s['adet'] * ozel_ucret($p['ucretler'], $bugun); $hafta += $x; $enAz = $enAz ? min($enAz, $x) : $x; }
    $b = (int)($o['devir'] ?? 0) + $tutar - $od;
    if (!empty($o['bitti'])) $vade = $b > 0;
    elseif ($o['odeme'] === 'pesin') $vade = $b > 0 || ($hafta > 0 && -$b < $enAz);
    elseif ($o['odeme'] === 'donem') $vade = $b > 0 && ($hafta <= 0 || $b >= 4 * $hafta);
    elseif ($o['odeme'] === 'ay') $vade = $b - $buAy > 0;
    else $vade = $b > 0;
    return ['ders' => $ders, 'tutar' => $tutar, 'odenen' => $od, 'borc' => $b, 'vade' => $vade, 'dort' => 4 * $hafta, 'son' => $son];
}
// Öğrencinin ders tablosu: işaretlenen dersler + haftalık saatten gelen işaretlenmemiş ve gelecek dersler (saklanmaz, her seferinde hesaplanır).
// Hangi ödemenin hangi dersi karşıladığı da burada çıkar: para önce eski borca, sonra tarih sırasıyla ücretli işaretlenmiş derslere, kalanı sıradaki derslere yazılır.
// Gelmeyen / olmayan dersin parası böylece kendiliğinden sonraki derse geçer. Toplam her zaman ozel_hesap ile aynıdır.
// satır: h = yapildi | gelmedi | olmadi | bekliyor (saati geçti, işaretlenmedi) | planli ; tutar, odendi, od: [{t, tutar}] (t '' = önceden peşin)
function ozel_tablo(array $v, $id) {
    $id = (string)$id; $o = $v['ogr'][$id]; $bugun = date('Y-m-d'); $simdi = date('H:i'); $alt = date('Y-m-d', strtotime('-400 days')); $ust = date('Y-m-d', strtotime('+' . OZEL_ILERI . ' days'));
    $l = []; $var = [];
    foreach ($v['kayit'] as $kid => $k) if ($k['o'] === $id) {
        if ($k['slot'] !== '') $var[$k['plan'] . $k['tarih'] . $k['slot']] = 1;
        $l[] = ['id' => (string)$kid, 'plan' => $k['plan'], 'hoca' => $k['hoca'], 'tarih' => $k['tarih'], 'slot' => $k['slot'], 'saat' => $k['saat'], 'adet' => $k['adet'], 'h' => $k['d'], 'telafi' => $k['telafi'], 'not' => $k['not'], 'tutar' => ozel_tutar($v, $k),
                'veliNot' => isset($k['veliNot']), 'veliHaber' => isset($k['veliHaber'])];
    }
    // planlanan telafi: yapılmayan dersin parası zaten alınıyorsa telafi ücretsizdir
    foreach (ozel_telafiler($v) as $kid => $k) if ($k['o'] === $id) {
        $x = $k['telafiP'];
        $l[] = ['id' => '', 'tel' => (string)$kid, 'plan' => $k['plan'], 'hoca' => $k['hoca'], 'tarih' => $x['tarih'], 'slot' => '', 'saat' => $x['saat'], 'adet' => $x['adet'], 'h' => $x['tarih'] < $bugun || ($x['tarih'] === $bugun && $x['saat'] <= $simdi) ? 'bekliyor' : 'planli', 'telafi' => true, 'not' => '', 'veliNot' => false, 'veliHaber' => false,
                'tutar' => $k['ucretli'] ? 0 : $x['adet'] * ozel_ucret($o['planlar'][$k['plan']]['ucretler'], $x['tarih'])];
    }
    foreach ($o['planlar'] as $pl => $p) foreach ($p['saatler'] as $s) {
        $t = max($alt, $s['ilk']); $t = date('Y-m-d', strtotime($t . ' 12:00 +' . (((int)$s['g'] - (int)date('N', strtotime($t . ' 12:00')) + 7) % 7) . ' days'));
        for (; $t <= $ust; $t = date('Y-m-d', strtotime($t . ' 12:00 +7 days'))) {
            if (!ozel_saat_gecerli($o, $s, $t) || isset($var[$pl . $t . $s['saat']])) continue;
            $var[$pl . $t . $s['saat']] = 1;
            $l[] = ['id' => '', 'plan' => (string)$pl, 'hoca' => $p['hoca'], 'tarih' => $t, 'slot' => $s['saat'], 'saat' => $s['saat'], 'adet' => $s['adet'], 'h' => $t < $bugun || ($t === $bugun && $s['saat'] <= $simdi) ? 'bekliyor' : 'planli', 'telafi' => false, 'not' => '', 'veliNot' => false, 'veliHaber' => false,
                    'tutar' => $s['adet'] * ozel_ucret($p['ucretler'], $t)];
        }
    }
    usort($l, function ($a, $b) { return strcmp($a['tarih'] . $a['saat'] . $a['plan'], $b['tarih'] . $b['saat'] . $b['plan']); });
    $od = [];
    foreach ($v['odeme'] as $i => $k) if ($k['o'] === $id) $od[] = ['id' => (string)$i, 't' => $k['tarih'], 'z' => $k['z'], 'kalan' => $k['tutar']];
    usort($od, function ($a, $b) { return strcmp($a['t'] . $a['z'], $b['t'] . $b['z']); });
    $devir = (int)($o['devir'] ?? 0);
    if ($devir < 0) array_unshift($od, ['id' => '', 't' => '', 'z' => '', 'kalan' => -$devir]);
    foreach ($od as &$x) $x += ['devir' => 0, 'ders' => ['once' => 0, 'sonra' => 0, 'duran' => 0, 'bos' => 0], 'ilk' => '', 'son' => ''];
    unset($x);
    $devirKalan = max(0, $devir); $i = 0;
    while ($devirKalan > 0 && $i < count($od)) { $a = min($devirKalan, $od[$i]['kalan']); $od[$i]['kalan'] -= $a; $od[$i]['devir'] += $a; $devirKalan -= $a; if (!$od[$i]['kalan']) $i++; }
    $acik = ['bekliyor', 'planli'];
    foreach ([false, true] as $tur) foreach ($l as &$r) if (in_array($r['h'], $acik, true) === $tur) {
        $r['odendi'] = 0; $r['od'] = [];
        while ($r['odendi'] < $r['tutar'] && $i < count($od)) {
            $a = min($r['tutar'] - $r['odendi'], $od[$i]['kalan']);
            if ($a > 0) {
                $r['odendi'] += $a; $r['od'][] = ['t' => $od[$i]['t'], 'tutar' => $a]; $od[$i]['kalan'] -= $a;
                $od[$i]['ders'][$tur ? 'duran' : ($r['h'] !== 'yapildi' ? 'bos' : ($od[$i]['t'] !== '' && $r['tarih'] <= $od[$i]['t'] ? 'once' : 'sonra'))] += $a / $r['tutar'] * $r['adet'];
                if ($od[$i]['ilk'] === '' || $r['tarih'] < $od[$i]['ilk']) $od[$i]['ilk'] = $r['tarih'];
                $od[$i]['son'] = max($od[$i]['son'], $r['tarih']);
            }
            if (!$od[$i]['kalan']) $i++;
        }
    }
    unset($r);
    // bugüne kadar: plan = haftalık saatten gelen ders sayısı; telafi ve ek dersler ayrı
    $z = ['plan' => 0, 'yapildi' => 0, 'ek' => 0, 'gelmedi' => 0, 'ucretliBos' => 0, 'olmadi' => 0, 'bekliyor' => 0, 'alinan' => 0, 'alinmayan' => 0, 'alinmayanTl' => $devirKalan, 'devirTl' => $devirKalan, 'bosTl' => 0, 'bosKalan' => 0, 'pesin' => 0, 'pesinTl' => 0];
    foreach ($l as $r) {
        $oran = $r['tutar'] ? $r['odendi'] / $r['tutar'] * $r['adet'] : 0;
        if ($r['tutar'] && ($r['h'] === 'gelmedi' || $r['h'] === 'olmadi')) $z['ucretliBos'] += $r['adet'];
        if ($r['h'] !== 'planli') { $z[$r['h']] += $r['adet']; if ($r['slot'] !== '') $z['plan'] += $r['adet']; elseif ($r['h'] === 'yapildi') $z['ek'] += $r['adet']; }
        if (in_array($r['h'], $acik, true)) { $z['pesin'] += $oran; $z['pesinTl'] += $r['odendi']; }
        elseif ($r['tutar']) {
            $z['alinmayanTl'] += $r['tutar'] - $r['odendi'];
            if ($r['h'] === 'yapildi') { $z['alinan'] += $oran; $z['alinmayan'] += $r['adet'] - $oran; }
            else { $z['bosTl'] += $r['odendi']; $z['bosKalan'] += $r['tutar'] - $r['odendi']; }        // gelmedi ama ücretli: yapılan dersle karışmaz
        }
    }
    foreach ($od as $x) $z['pesinTl'] += $x['kalan'];
    foreach (['alinan', 'alinmayan', 'pesin'] as $a) $z[$a] = round($z[$a], 1);
    $ks = [];
    foreach ($od as $x) $ks[$x['id']] = ['devir' => $x['devir'], 'fazla' => $x['kalan'], 'ilk' => $x['ilk'], 'son' => $x['son']] + array_map(function ($n) { return round($n, 1); }, $x['ders']);
    return ['satirlar' => $l, 'ozet' => $z, 'kapsam' => $ks];
}
function ozel_tc($t) {
    if (!preg_match('/^[1-9]\d{10}$/', $t)) return false;
    $h = array_map('intval', str_split($t));
    $a = (($h[0] + $h[2] + $h[4] + $h[6] + $h[8]) * 7 - ($h[1] + $h[3] + $h[5] + $h[7])) % 10;
    return ($a + 10) % 10 === $h[9] && array_sum(array_slice($h, 0, 10)) % 10 === $h[10];
}
function ozel_tel($t) {
    $r = (string)preg_replace('/\D+/', '', (string)$t);
    $r = (string)preg_replace('/^(90|0)(?=\d{10}$)/', '', $r);
    return preg_match('/^[2-5]\d{9}$/', $r) ? $r : '';
}
// Velinin göreceği ders notu: satır sonları kalır, öteki denetim karakterleri atılır
function ozel_not_metni($v, $n = 1500) {
    if (!is_string($v)) return '';
    $v = str_replace(["\r\n", "\r"], "\n", $v);
    $v = (string)preg_replace(['/[\x00-\x09\x0B-\x1F]+/', '/[ ]+\n/', '/\n{3,}/'], [' ', "\n", "\n\n"], $v);
    $v = trim($v);
    return preg_match('/^.{0,' . $n . '}/us', $v, $m) ? rtrim($m[0]) : '';
}
// Yapılan özel dersten sonra veliye giden WhatsApp mesajı (yönetim gönderir)
function ozel_veli_mesaji(array $v, array $k, $hoca) {
    $o = $v['ogr'][$k['o']]; $p = $o['planlar'][$k['plan']];
    return "Sayın Velimiz,\n" . (string)preg_replace('/ (\S+)$/', ' ' . substr($k['tarih'], 0, 4) . ' $1', tr_tarih($k['tarih'])) . ', saat ' . str_replace(':', '.', $k['saat']) . "\n"
         . 'Öğrencimiz ' . $o['ad'] . ' ile ' . $p['ders'] . ' birebir dersimiz' . ($k['adet'] > 1 ? ' (' . $k['adet'] . ' ders)' : '') . ' yapılmıştır. Ders ile ilgili öğretmen notu aşağıdaki gibidir:' . "\n\n"
         . $k['veliNot']['m'] . "\n\n" . ($hoca !== '' ? 'Öğretmen: ' . $hoca . "\n" : '') . 'Obir Kurs Merkezi';
}
// Planlanan telafinin veli mesajı (yönetim gönderir)
function ozel_telafi_mesaji(array $v, array $k, $hoca) {
    $o = $v['ogr'][$k['o']]; $x = $k['telafiP']; $ders = $o['planlar'][$k['plan']]['ders'];
    return "Sayın Velimiz,\nÖğrencimiz " . $o['ad'] . ' ile ' . tr_tarih($k['tarih']) . ' günü yapılamayan ' . $ders . ' birebir dersimizin telafi' . (!empty($x['degisti']) ? " zamanı değişmiştir. Yeni gün ve saat:\n\n" : "si planlanmıştır:\n\n")
         . tr_tarih($x['tarih']) . ', saat ' . str_replace(':', '.', $x['saat'] . ' – ' . $x['bit']) . ($hoca !== '' ? "\nÖğretmen: " . $hoca : '') . "\n\nBilginize sunarız.\nObir Kurs Merkezi";
}
// Planlanan telafinin öğretmene giden mesajı (yönetim gönderir)
function ozel_telafi_hoca_mesaji(array $v, array $k, $hoca) {
    $o = $v['ogr'][$k['o']]; $x = $k['telafiP']; $ders = $o['planlar'][$k['plan']]['ders'];
    return 'Sayın ' . $hoca . ', ' . $o['ad'] . ' ile ' . tr_tarih($k['tarih']) . ' günü yapılamayan ' . $ders . ' özel dersinizin telafi' . (!empty($x['hocaDegisti']) ? " zamanı değişmiştir. Yeni gün ve saat:\n" : "si planlanmıştır:\n")
         . tr_tarih($x['tarih']) . ', saat ' . str_replace(':', '.', $x['saat'] . ' – ' . $x['bit']) . ' (' . $x['adet'] . " ders)\nBilginize sunarız. Obir Kurs Merkezi";
}
// Veli telefonları: özel ders kaydındaki veliler; yoksa kurumda kayıtlı öğrencinin velileri. Yalnız cep numarası WhatsApp'a gider.
function ozel_veli_wa(array $o, $m) {
    $l = [];
    foreach ($o['veliler'] as $w) if (preg_match('/^5\d{9}$/', $w['tel'])) $l[] = ['ad' => $w['ad'] ?: ($w['yakin'] ?: 'Veli'), 'tel' => '90' . $w['tel']];
    if (!$l && ($o['oid'] ?? '') !== '') foreach (dosya_json('veli.json')[$o['oid']] ?? [] as $w) if (preg_match('/^905\d{9}$/', (string)($w['tel'] ?? ''))) $l[] = ['ad' => $w['ad'] ?: 'Veli', 'tel' => $w['tel']];
    if (!$l) $l[] = ['ad' => 'Kayıtlı cep telefonu yok; kişiyi WhatsApp’ta siz seçin', 'tel' => ''];
    return array_map(function ($w) use ($m) { return ['ad' => $w['ad'], 'wa' => 'https://wa.me/' . $w['tel'] . '?text=' . rawurlencode($m)]; }, $l);
}
function ozel_para($x, $enCok = 1000000) { return is_int($x) && $x > 0 && $x <= $enCok ? $x : null; }

function ozel_islem($islem, array $g, array $ben) {
    $bugun = date('Y-m-d'); $yon = rol($ben, 'yonetim');
    $yazar = !in_array($islem, ['ozd_liste', 'ozd_ogr', 'ozd_aktar', 'ozd_hatirlat', 'ozd_durum', 'ozd_veli_mesaj', 'ozd_telafi_hoca'], true);
    $kilit = $yazar ? kilitle() : true;
    if (!$kilit) pdur('Kaydedilemedi.', 503);
    $v = ozel_oku();
    if (!$yon && !ozel_hocasi($v, $ben['pid'])) pdur('Bu bölüm için yetkiniz yok.', 403);
    $kadro = kadro();
    $ad = function ($p) use ($kadro) { return $kadro[$p]['ad'] ?? ''; };
    $gunOnce = function ($n) { return date('Y-m-d', strtotime("-$n days")); };
    $bitir = function () use (&$v) { ozel_kaydet($v); cevap(['ok' => true]); };
    $kid = function ($on) { return $on . '-' . bin2hex(random_bytes(5)); };
    $gid = is_string($g['id'] ?? null) ? $g['id'] : '';
    $kayitGor = function ($id, $k) use (&$v, $yon, $ad, $ben, $gunOnce) {
        $o = $v['ogr'][$k['o']]; $tp = null;
        if (isset($k['telafiP'])) {
            $tk = ozel_telafi_kaydi($v, $id); $h = $k['telafiP']['haber'] ?? null;
            $tp = array_intersect_key($k['telafiP'], array_flip(['tarih', 'saat', 'bit', 'adet'])) + ['d' => $tk !== '' ? $v['kayit'][$tk]['d'] : '', 'haber' => $h ? ['ad' => $ad($h['kim']), 'z' => substr($h['z'], 0, 16)] : null,
                'hocaHaber' => isset($k['telafiP']['hocaHaber']), 'hocaBilir' => $k['telafiP']['kim'] === $k['hoca']];      // öğretmen kendisi planladıysa haber vermeye gerek yok
        }
        return ['id' => (string)$id, 'telP' => $tp, 'ad' => $o['ad'], 'ders' => $o['planlar'][$k['plan']]['ders'], 'hocaAd' => $ad($k['hoca']), 'kimAd' => $k['kim'] !== $k['hoca'] ? $ad($k['kim']) : '',
                'duzenle' => $yon || $k['tarih'] >= $gunOnce(OZEL_GERI),
                'veliNot' => $k['veliNot']['m'] ?? '', 'veliNotAd' => isset($k['veliNot']) ? $ad($k['veliNot']['kim']) : '',
                'veliHaber' => isset($k['veliHaber']) ? ['ad' => $ad($k['veliHaber']['kim']), 'z' => substr($k['veliHaber']['z'], 0, 16)] : null]
            + array_intersect_key($k, array_flip(['o', 'plan', 'hoca', 'tarih', 'slot', 'saat', 'adet', 'd', 'telafi', 'not'])) + ($yon ? ['ucretli' => $k['ucretli'], 'tutar' => ozel_tutar($v, $k)] : []);
    };
    $yeniUstte = function ($a, $b) { return strcmp($b['tarih'] . ($b['saat'] ?? ''), $a['tarih'] . ($a['saat'] ?? '')); };

    if ($islem === 'ozd_hatirlat') {                // ekran açıkken aralıklarla sorulur: saati gelen ve bugün gelecek, işaretlenmemiş dersler
        cevap(['ok' => true, 'bugun' => $bugun, 'simdi' => date('H:i'), 'bekleyen' => array_map(function ($x) use ($ad) { return ['ad' => $x['ad'], 'ders' => $x['ders'], 'hocaAd' => $ad($x['hoca']), 'tarih' => $x['tarih'], 'slot' => $x['slot']]; },
            ozel_bekleyen($v, $yon ? null : $ben['pid'], $yon ? OZEL_GERI_YON : OZEL_GERI))]);
    }
    if ($islem === 'ozd_liste') {
        $og = []; $ky = [];
        $alt = date('Y-m-01', strtotime('first day of last month'));
        foreach ($v['kayit'] as $id => $k) if (($yon || $k['hoca'] === $ben['pid']) && $k['tarih'] >= $alt) $ky[] = $kayitGor($id, $k);
        usort($ky, $yeniUstte);
        foreach ($v['ogr'] as $id => $o) {
            $pl = [];
            foreach ($o['planlar'] as $p => $x) if (empty($x['bitti']) && ($yon || $x['hoca'] === $ben['pid']))
                $pl[] = ['id' => (string)$p, 'ders' => $x['ders'], 'hoca' => $x['hoca'], 'hocaAd' => $ad($x['hoca']), 'saatler' => array_values(array_filter($x['saatler'], function ($s) { return empty($s['son']); }))]
                      + ($yon ? ['ucret' => ozel_ucret($x['ucretler'], $bugun)] : []);
            if (!$yon && (!$pl || !empty($o['bitti']))) continue;
            $x = ['id' => (string)$id, 'ad' => $o['ad'], 'sinif' => $o['sinif'], 'planlar' => $pl];
            if ($yon) {
                $ek = [];
                foreach (['tc' => 'T.C. no', 'dt' => 'doğum tarihi', 'okul' => 'okul'] as $a => $b) if (($o[$a] ?? '') === '') $ek[] = $b;
                if (!array_filter($o['veliler'], function ($w) { return $w['tel'] !== ''; })) $ek[] = 'veli telefonu';
                $x += ['bitti' => $o['bitti'] ?? '', 'odeme' => $o['odeme'], 'hesap' => ozel_hesap($v, $id), 'eksik' => $ek];
            }
            $og[] = $x;
        }
        $tl = [];
        foreach (ozel_telafiler($v) as $id => $k) if (($yon || $k['hoca'] === $ben['pid']) && $k['telafiP']['tarih'] >= $bugun) {
            $x = $kayitGor($id, $k);
            if ($yon) { $m = ozel_telafi_mesaji($v, $k, $ad($k['hoca'])); $x += ['mesaj' => $m, 'veli' => ozel_veli_wa($v['ogr'][$k['o']], $m)]; }
            $tl[] = $x;
        }
        usort($tl, function ($a, $b) { return strcmp($a['telP']['tarih'] . $a['telP']['saat'], $b['telP']['tarih'] . $b['telP']['saat']); });
        $gun = $yon ? OZEL_GERI_YON : OZEL_GERI;
        $c = ['ok' => true, 'bugun' => $bugun, 'yonetim' => $yon, 'dk' => OZEL_DK, 'ogrenciler' => $og, 'kayitlar' => $ky, 'telafiler' => $tl,
              'bekleyen' => array_map(function ($x) use ($ad) { return $x + ['hocaAd' => $ad($x['hoca'])]; }, ozel_bekleyen($v, $yon ? null : $ben['pid'], $gun))];
        if ($yon) {
            $hl = [];
            foreach ($kadro as $p => $k) if (!empty($k['aktif']) && in_array('ogretmen', $k['roller'] ?? [], true)) $hl[] = ['pid' => (string)$p, 'ad' => $k['ad'], 'gorev' => $k['gorev'] ?? ''];
            $hs = [];
            foreach ($v['hocaUcret'] as $p => $u) {
                $ay = []; $top = 0; $od = []; $odT = 0;
                foreach ($v['kayit'] as $k) if ($k['hoca'] === (string)$p && $k['d'] === 'yapildi') {
                    $x = $k['adet'] * ozel_ucret($u, $k['tarih']); $a = substr($k['tarih'], 0, 7); $top += $x;
                    $ay[$a] = ['ay' => $a, 'ders' => ($ay[$a]['ders'] ?? 0) + $k['adet'], 'tutar' => ($ay[$a]['tutar'] ?? 0) + $x];
                }
                foreach ($v['hocaOdeme'] as $id => $k) if ($k['hoca'] === (string)$p) { $odT += $k['tutar']; $od[] = ['id' => (string)$id, 'tarih' => $k['tarih'], 'tutar' => $k['tutar'], 'not' => $k['not']]; }
                krsort($ay); usort($od, $yeniUstte);
                $hs[] = ['pid' => (string)$p, 'ad' => $ad($p) ?: (string)$p, 'ucret' => ozel_ucret($u, $bugun), 'aylar' => array_values($ay), 'hak' => $top, 'odenen' => $odT, 'odemeler' => $od];
            }
            $pr = [];
            foreach (portal_ogrenciler() as $o) if (!empty($o['oid'])) $pr[] = ['oid' => $o['oid'], 'ad' => $o['ad'], 'grupAd' => ($o['grup'] ?? '') !== '' ? grup_adi($o['grup']) : ''];
            usort($pr, function ($a, $b) { return strnatcmp($a['grupAd'], $b['grupAd']) ?: strcasecmp($a['ad'], $b['ad']); });
            // ders notu yazılmış, veliye daha gönderilmemiş dersler (son 60 gün): WhatsApp bağlantısı hazır gelir, tek dokunuşla açılır
            $vg = [];
            foreach ($v['kayit'] as $id => $k) if ($k['d'] === 'yapildi' && isset($k['veliNot']) && !isset($k['veliHaber']) && $k['tarih'] >= $gunOnce(OZEL_GERI_YON)) {
                $m = ozel_veli_mesaji($v, $k, $ad($k['hoca']));
                $vg[] = $kayitGor($id, $k) + ['mesaj' => $m, 'veli' => ozel_veli_wa($v['ogr'][$k['o']], $m)];
            }
            usort($vg, $yeniUstte);
            // son 7 günde "gönderildi" işaretlenenler: yanlışlıkla işaretleneni geri almak ya da yeniden göndermek için
            $gt = []; $yedi = date('Y-m-d', strtotime('-7 days'));
            foreach ($v['kayit'] as $id => $k) if (isset($k['veliNot'], $k['veliHaber']) && substr($k['veliHaber']['z'], 0, 10) >= $yedi) {
                $m = ozel_veli_mesaji($v, $k, $ad($k['hoca']));
                $gt[] = $kayitGor($id, $k) + ['mesaj' => $m, 'veli' => ozel_veli_wa($v['ogr'][$k['o']], $m)];
            }
            usort($gt, function ($a, $b) { return strcmp($b['veliHaber']['z'], $a['veliHaber']['z']); });
            $c += ['veliGonder' => $vg, 'veliGitti' => $gt, 'hocalar' => $hl, 'hocaHesap' => $hs, 'portal' => $pr, 'odemeler' => OZEL_ODEME, 'yollar' => OZEL_YOL];
        }
        cevap($c);
    }

    if ($islem === 'ozd_isaretle') {                // {id?, o, plan, tarih, slot, saat, adet, d, telafi, not, ucretli?, tel?} ; tel = planlanan telafi hangi kaydın yerine; slot boşsa haftalık saat dışında yapılan ders
        $id = $gid; $e = null;
        if ($id !== '') { $e = $v['kayit'][$id] ?? null; if (!$e || (!$yon && $e['hoca'] !== $ben['pid'])) pdur('Kayıt bulunamadı; sayfayı yenileyin.', 404); }
        $o = $e ? $e['o'] : (string)($g['o'] ?? ''); $pl = $e ? $e['plan'] : (string)($g['plan'] ?? '');
        $tel = !$e && is_string($g['tel'] ?? null) ? $g['tel'] : '';
        if ($tel !== '') {
            $tk = ozel_telafiler($v)[$tel] ?? null;
            if (!$tk || (!$yon && $tk['hoca'] !== $ben['pid'])) pdur('Planlanan telafi bulunamadı; sayfayı yenileyin.', 404);
            $o = $tk['o']; $pl = $tk['plan'];
        } elseif (!$e && ($g['slot'] ?? '') === '') foreach (ozel_telafiler($v) as $i => $k)       // elle eklenen ders planlı telafinin kendisiyse ona bağlanır, iki kez görünmez
            if (($yon || $k['hoca'] === $ben['pid']) && $k['plan'] === $pl && $k['telafiP']['tarih'] === ($g['tarih'] ?? '')) { $tel = (string)$i; break; }
        $p = $v['ogr'][$o]['planlar'][$pl] ?? null;
        if (!$p || (!$e && $tel === '' && !$yon && $p['hoca'] !== $ben['pid'])) pdur('Özel ders kaydı bulunamadı; sayfayı yenileyin.', 404);
        $t = (string)($g['tarih'] ?? ''); $s = saat_gecerli($g['saat'] ?? ''); $slot = $e ? $e['slot'] : ($tel !== '' ? '' : saat_gecerli($g['slot'] ?? '')); $d = (string)($g['d'] ?? '');
        $alt = $gunOnce($yon ? 400 : OZEL_GERI);
        if (!tarih_mi($t) || $t > $bugun || $t < $alt || ($e && $e['tarih'] < $alt)) pdur($yon ? 'Günü kontrol edin; ders günü gelmeden işaretlenemez.' : 'Yalnız bugünü ve son ' . OZEL_GERI . ' günü işaretleyebilirsiniz. Daha eskisi için yönetime haber verin.', 403);
        if ($s === '') pdur('Ders saatini yazın.');
        if (!in_array($d, OZEL_DURUM, true)) pdur('Geçersiz istek.');
        $a = $g['adet'] ?? null;
        if (!is_int($a) || $a < 1 || $a > 6) pdur('Ders sayısını seçin.');
        if ($d === 'yapildi' && $t === $bugun && saat_dk($s) > (int)date('G') * 60 + (int)date('i')) pdur('Ders başlamadan “Yapıldı” işaretlenemez.', 409);
        if ($e && $t !== $e['tarih'] && $slot !== '') pdur('Haftalık saatteki dersin günü değişmez. Bu dersi “Olmadı” yapıp yapılan günü ayrıca ekleyin.', 409);
        if (!$e && $slot !== '' && !array_filter($p['saatler'], function ($x) use ($v, $o, $slot, $t) { return $x['saat'] === $slot && ozel_saat_gecerli($v['ogr'][$o], $x, $t); })) pdur('Ders saati değişmiş; sayfayı yenileyin.', 409);
        foreach ($v['kayit'] as $i => $k) if ((string)$i !== $id && $k['plan'] === $pl && $k['tarih'] === $t && ($k['saat'] === $s || ($slot !== '' && $k['slot'] === $slot))) pdur('Bu ders zaten işaretlenmiş; sayfayı yenileyin.', 409);
        $uc = $e && $e['d'] === $d ? $e['ucretli'] : $d === 'yapildi' && ($tel === '' || !$v['kayit'][$tel]['ucretli']);      // yapılmayan dersin parası alındıysa telafiden bir daha alınmaz
        if ($yon && is_bool($g['ucretli'] ?? null)) $uc = $g['ucretli'];
        if ($id === '') $id = $kid('ok');
        $v['kayit'][$id] = ['o' => $o, 'plan' => $pl, 'hoca' => $e['hoca'] ?? ($tel !== '' ? $v['kayit'][$tel]['hoca'] : $p['hoca']), 'tarih' => $t, 'slot' => $slot, 'saat' => $s, 'adet' => $a, 'd' => $d, 'telafi' => $tel !== '' || !empty($g['telafi']), 'ucretli' => $uc,
                            'not' => metni($g['not'] ?? '', 200), 'kim' => $ben['pid'], 'z' => date('c')]
                           + ($e && $d === 'yapildi' ? array_intersect_key($e, ['veliNot' => 1, 'veliHaber' => 1]) : [])
                           + ($e ? array_intersect_key($e, ['telafiIcin' => 1] + ($d === 'yapildi' ? [] : ['telafiP' => 1])) : ($tel !== '' ? ['telafiIcin' => $tel] : []));      // düzeltmede veli notu ve gönderildi işareti kalır
        ozel_kaydet($v);
        cevap(['ok' => true, 'id' => $id, 'kayit' => $kayitGor($id, $v['kayit'][$id])]);
    }
    if ($islem === 'ozd_kayit_sil') {
        $k = $v['kayit'][$gid] ?? null;
        if (!$k || (!$yon && $k['hoca'] !== $ben['pid'])) pdur('Kayıt bulunamadı; sayfayı yenileyin.', 404);
        if (!$yon && $k['tarih'] < $gunOnce(OZEL_GERI)) pdur('Eski kaydı yalnız yönetim değiştirir.', 403);
        unset($v['kayit'][$gid]);
        $bitir();
    }

    if ($islem === 'ozd_telafi') {                  // {id: yapılmayan dersin kaydı, tarih, saat, bit, adet, onay?} ya da {id, sil: true}
        $k = $v['kayit'][$gid] ?? null;
        if (!$k || (!$yon && $k['hoca'] !== $ben['pid'])) pdur('Kayıt bulunamadı; sayfayı yenileyin.', 404);
        if ($k['d'] === 'yapildi') pdur('Telafi yalnız yapılmayan derse planlanır.', 409);
        if (ozel_telafi_kaydi($v, $gid) !== '') pdur('Bu dersin telafisi zaten işaretlenmiş.', 409);
        if (!empty($g['sil'])) { unset($v['kayit'][$gid]['telafiP']); $bitir(); }
        $o = $v['ogr'][$k['o']]; $t = (string)($g['tarih'] ?? ''); $s = saat_gecerli($g['saat'] ?? ''); $b = saat_gecerli($g['bit'] ?? ''); $a = $g['adet'] ?? null;
        if (!empty($o['bitti'])) pdur('Öğrencinin özel dersi bitmiş; önce kartından yeniden başlatın.', 409);
        if (!tarih_mi($t) || $t < $bugun || $t > date('Y-m-d', strtotime('+' . OZEL_TELAFI_ILERI . ' days'))) pdur('Telafi gününü kontrol edin; bugün ya da sonraki bir gün olmalı.');
        if ($s === '' || $b === '' || $b <= $s) pdur('Başlama ve bitiş saatini kontrol edin.');
        if (!is_int($a) || $a < 1 || $a > 6) pdur('Ders sayısını seçin.');
        $x0 = saat_dk($s); $x1 = saat_dk($b); $gn = (int)date('N', strtotime($t . ' 12:00')); $ck = [];
        $bk = function ($b0, $b1, $kim) use ($x0, $x1, &$ck) { if (min($x1, $b1) - max($x0, $b0) > OZEL_TOLERANS) $ck[] = str_replace(':', '.', dk_saat($b0) . ' – ' . dk_saat($b1)) . ': ' . $kim; };
        $w = $v; unset($w['kayit'][$gid]['telafiP']); $oid = (string)($o['oid'] ?? ''); $gr = '';
        if ($oid !== '') foreach (portal_ogrenciler() as $q) if (($q['oid'] ?? '') === $oid) $gr = (string)($q['grup'] ?? '');
        foreach (ders_programi()['dersler'] ?? [] as $q) if ((int)$q['g'] === $gn) {
            $b0 = saat_dk($q['saat']);
            if (($q['pid'] ?? '') === $k['hoca']) $bk($b0, $b0 + DERS_DK, $ad($k['hoca']) . ', ' . grup_adi($q['grup']) . ' dersinde');
            if ($gr !== '' && $q['grup'] === $gr) $bk($b0, $b0 + DERS_DK, $o['ad'] . ', sınıfta ' . $q['ders'] . ' dersinde');
        }
        foreach (ozel_gunu($w, $t) as $q) {
            if ($q[4] === $k['plan'] && $q[0] === $x0) pdur('Öğrencinin bu gün ve saatte zaten bu dersi var; başka bir saat seçin.', 409);
            if ($q[3] === $k['o']) $bk($q[0], $q[1], $o['ad'] . ', ' . $o['planlar'][$q[4]]['ders'] . ' özel dersinde');
            elseif ($q[5] === $k['hoca']) $bk($q[0], $q[1], $ad($k['hoca']) . ', ' . $q[2] . ' ile özel derste');
        }
        foreach (dosya_json('etut.json') as $q) if ($q['durum'] === 'planli' && $q['tarih'] === $t) {
            if ($q['hoca'] === $k['hoca']) $bk(saat_dk($q['bas']), saat_dk($q['bit']), $ad($k['hoca']) . ', etütte');
            if ($oid !== '' && isset($q['ogr'][$oid])) $bk(saat_dk($q['bas']), saat_dk($q['bit']), $o['ad'] . ', etütte');
        }
        if ($ck && empty($g['onay'])) cevap(['ok' => true, 'cakisma' => array_slice(array_values(array_unique($ck)), 0, 6)]);
        $e = $k['telafiP'] ?? null;
        $ayni = $e && $e['tarih'] === $t && $e['saat'] === $s && $e['bit'] === $b;
        $n = ['tarih' => $t, 'saat' => $s, 'bit' => $b, 'adet' => $a, 'kim' => $ben['pid'], 'z' => date('c')];
        if ($ayni) $n += array_intersect_key($e, ['haber' => 1, 'degisti' => 1]);
        if ($ayni && $e['adet'] === $a) $n += array_intersect_key($e, ['hocaHaber' => 1, 'hocaDegisti' => 1]);
        elseif ($e && (isset($e['hocaHaber']) || !empty($e['hocaDegisti']))) $n['hocaDegisti'] = true;
        if (!$ayni && $e && (isset($e['haber']) || !empty($e['degisti']))) $n['degisti'] = true;       // veliye eski saat bildirilmişti: yeni mesaj "değişmiştir" der
        $v['kayit'][$gid]['telafiP'] = $n;
        ozel_kaydet($v);
        $c = ['ok' => true, 'kayit' => $kayitGor($gid, $v['kayit'][$gid])];
        if ($yon) { $m = ozel_telafi_mesaji($v, $v['kayit'][$gid], $ad($k['hoca'])); $c += ['mesaj' => $m, 'veli' => ozel_veli_wa($o, $m)]; }
        cevap($c);
    }

    if ($islem === 'ozd_veli_not') {               // {id, m} ; dersi yapan öğretmen (son OZEL_GERI gün) ya da yönetim. Boş m notu siler.
        $k = $v['kayit'][$gid] ?? null;
        if (!$k || (!$yon && $k['hoca'] !== $ben['pid'])) pdur('Kayıt bulunamadı; sayfayı yenileyin.', 404);
        if ($k['d'] !== 'yapildi') pdur('Ders notu yalnız yapılan derse yazılır.', 409);
        if (!$yon && $k['tarih'] < $gunOnce(OZEL_GERI)) pdur('Eski dersin notunu yalnız yönetim değiştirir.', 403);
        if (!$yon && isset($k['veliHaber'])) pdur('Bu not veliye gönderildi; değişiklik için yönetime haber verin.', 409);
        $m = ozel_not_metni($g['m'] ?? '');
        if ($m === '') unset($v['kayit'][$gid]['veliNot'], $v['kayit'][$gid]['veliHaber']);
        else $v['kayit'][$gid]['veliNot'] = ['m' => $m, 'kim' => $ben['pid'], 'z' => date('c')];
        $bitir();
    }

    if (!$yon) pdur('Bu işlemi yönetim yapar.', 403);

    if (in_array($islem, ['ozd_telafi_hoca', 'ozd_telafi_hoca_tel', 'ozd_telafi_hoca_haber'], true)) {      // telafiyi öğretmene haber verme; numara etütlerle ortak (hoca-tel.json)
        $k = $v['kayit'][$gid] ?? null;
        if (!isset($k['telafiP'])) pdur('Planlanan telafi bulunamadı; sayfayı yenileyin.', 404);
        $h = $k['hoca']; $tl = dosya_json('hoca-tel.json');
        if ($ad($h) === '') pdur('Öğretmen bulunamadı.', 404);
        if ($islem === 'ozd_telafi_hoca_tel') {     // {id, tel} ; boş gelirse numara silinir
            $ham = metni($g['tel'] ?? '', 30); $no = cep_no($ham);
            if ($ham !== '' && $no === '') pdur('Cep telefonunu 05xx xxx xx xx biçiminde yazın.');
            if ($no === '') unset($tl[$h]); else $tl[$h] = $no;
            dosya_yaz('hoca-tel.json', $tl);
        } elseif ($islem === 'ozd_telafi_hoca_haber') {         // {id, geri?}
            if (!empty($g['geri'])) unset($v['kayit'][$gid]['telafiP']['hocaHaber']); else $v['kayit'][$gid]['telafiP']['hocaHaber'] = ['kim' => $ben['pid'], 'z' => date('c')];
            ozel_kaydet($v);
        }
        $hb = $v['kayit'][$gid]['telafiP']['hocaHaber'] ?? null; $m = ozel_telafi_hoca_mesaji($v, $k, $ad($h)); $no = $tl[$h] ?? '';
        cevap(['ok' => true, 'ad' => $ad($h), 'tel' => $no !== '' ? '0' . substr($no, 2) : '', 'wa' => 'https://wa.me/' . $no . '?text=' . rawurlencode($m), 'mesaj' => $m, 'haber' => $hb ? ($ad($hb['kim']) ?: '?') : '']);
    }
    if ($islem === 'ozd_telafi_haber') {           // {id, geri?} ; telafi günü veliye bildirildi işareti
        if (!isset($v['kayit'][$gid]['telafiP'])) pdur('Planlanan telafi bulunamadı; sayfayı yenileyin.', 404);
        if (!empty($g['geri'])) unset($v['kayit'][$gid]['telafiP']['haber']); else $v['kayit'][$gid]['telafiP']['haber'] = ['kim' => $ben['pid'], 'z' => date('c')];
        $bitir();
    }
    if ($islem === 'ozd_veli_haber') {             // {id, geri?} ; veliye gönderildi işareti
        $k = $v['kayit'][$gid] ?? null;
        if (!$k || !isset($k['veliNot'])) pdur('Ders notu bulunamadı; sayfayı yenileyin.', 404);
        if (!empty($g['geri'])) unset($v['kayit'][$gid]['veliHaber']); else $v['kayit'][$gid]['veliHaber'] = ['kim' => $ben['pid'], 'z' => date('c')];
        $bitir();
    }
    if ($islem === 'ozd_veli_mesaj') {             // öğrenci kartından: bir dersin veli mesajı ve WhatsApp bağlantıları
        $k = $v['kayit'][$gid] ?? null;
        if (!$k || !isset($k['veliNot'])) pdur('Ders notu bulunamadı; sayfayı yenileyin.', 404);
        $m = ozel_veli_mesaji($v, $k, $ad($k['hoca']));
        cevap(['ok' => true, 'mesaj' => $m, 'veli' => ozel_veli_wa($v['ogr'][$k['o']], $m)]);
    }

    $tablo = function ($id) use ($v, $ad) {
        $t = ozel_tablo($v, $id);
        foreach ($t['satirlar'] as &$r) { $r['ders'] = $v['ogr'][$id]['planlar'][$r['plan']]['ders']; $r['hocaAd'] = $ad($r['hoca']); }
        unset($r);
        return $t;
    };
    if ($islem === 'ozd_durum') {                   // bütün öğrenciler, bugüne kadar: dersler ve parası
        $l = [];
        foreach ($v['ogr'] as $id => $o) {
            $t = $tablo((string)$id); $h = ozel_hesap($v, $id);
            if (!empty($o['bitti']) && $h['borc'] === 0) continue;
            $t['satirlar'] = array_values(array_filter($t['satirlar'], function ($r) { return $r['h'] !== 'planli' || $r['odendi']; }));
            $l[] = ['id' => (string)$id, 'ad' => $o['ad'], 'sinif' => $o['sinif'], 'bitti' => $o['bitti'] ?? '', 'hesap' => $h] + $t;
        }
        cevap(['ok' => true, 'ogrenciler' => $l]);
    }
    if ($islem === 'ozd_ogr') {
        $o = $v['ogr'][$gid] ?? null;
        if (!$o) pdur('Öğrenci bulunamadı.', 404);
        $ky = []; $od = [];
        foreach ($v['kayit'] as $i => $k) if ($k['o'] === $gid) $ky[] = $kayitGor($i, $k);
        foreach ($v['odeme'] as $i => $k) if ($k['o'] === $gid) $od[] = ['id' => (string)$i, 'kimAd' => $ad($k['kim'])] + $k;
        usort($ky, $yeniUstte); usort($od, $yeniUstte);
        $pl = [];
        foreach ($o['planlar'] as $p => $x) $pl[] = $x + ['id' => (string)$p, 'hocaAd' => $ad($x['hoca']), 'ucret' => ozel_ucret($x['ucretler'], '9999-12-31')];
        $o['planlar'] = $pl;
        cevap(['ok' => true, 'ogr' => ['id' => $gid] + $o, 'hesap' => ozel_hesap($v, $gid), 'kayitlar' => $ky, 'odemeler' => $od] + $tablo($gid));
    }
    if ($islem === 'ozd_ogr_yaz') {                 // {id?, kimlik alanları, veliler[], odeme, devir, bas, planlar: [{id?, ders, hoca, ucret, ucretBas?, saatler: [{g, saat, adet}]}], onay?}
        $id = $gid; $e = $id !== '' ? ($v['ogr'][$id] ?? null) : null;
        if ($id !== '' && !$e) pdur('Öğrenci bulunamadı.', 404);
        $n = ['ad' => metni($g['ad'] ?? '', 60), 'sinif' => metni($g['sinif'] ?? '', 12), 'tc' => (string)preg_replace('/\s+/', '', metni($g['tc'] ?? '', 20)), 'dt' => (string)($g['dt'] ?? ''),
              'okul' => metni($g['okul'] ?? '', 100), 'adres' => metni($g['adres'] ?? '', 200), 'not' => metni($g['not'] ?? '', 400)];
        if ($n['ad'] === '') pdur('Öğrencinin adını soyadını yazın.');
        if ($n['sinif'] === '') pdur('Sınıfını seçin.');
        if ($n['tc'] !== '' && !ozel_tc($n['tc'])) pdur('T.C. kimlik numarası hatalı; rakamları kontrol edin ya da şimdilik boş bırakın.');
        if ($n['dt'] !== '' && (!tarih_mi($n['dt']) || $n['dt'] < '1960-01-01' || $n['dt'] >= $bugun)) pdur('Doğum tarihini kontrol edin.');
        foreach ($v['ogr'] as $i => $o) if ((string)$i !== $id && $n['tc'] !== '' && ($o['tc'] ?? '') === $n['tc']) pdur('Bu T.C. numarasıyla kayıtlı öğrenci var: ' . $o['ad'], 409);
        $n['oid'] = ''; $gr = '';
        if (is_string($g['oid'] ?? null) && $g['oid'] !== '') foreach (portal_ogrenciler() as $o) if (($o['oid'] ?? '') === $g['oid']) { $n['oid'] = $o['oid']; $gr = (string)($o['grup'] ?? ''); }
        $n['veliler'] = [];
        foreach (array_slice(is_array($g['veliler'] ?? null) ? $g['veliler'] : [], 0, 3) as $w) if (is_array($w)) {
            $va = metni($w['ad'] ?? '', 60); $ht = metni($w['tel'] ?? '', 30); $vt = ozel_tel($ht);
            if ($va === '' && $ht === '') continue;
            if ($ht !== '' && $vt === '') pdur(($va ?: 'Veli') . ' için telefon numarası hatalı. Örnek: 0532 123 45 67');
            $n['veliler'][] = ['yakin' => metni($w['yakin'] ?? '', 20), 'ad' => $va, 'tel' => $vt];
        }
        if (!is_string($g['odeme'] ?? null) || !isset(OZEL_ODEME[$g['odeme']])) pdur('Ödeme şeklini seçin.');
        $n['odeme'] = $g['odeme'];
        $dv = $g['devir'] ?? 0;
        if (!is_int($dv) || abs($dv) > 1000000) pdur('Önceki borç tutarını kontrol edin.');
        $n['devir'] = $dv;
        $bas = (string)($g['bas'] ?? ($e ? $e['bas'] : $bugun));
        if ((!$e || $bas !== $e['bas']) && (!tarih_mi($bas) || $bas < $gunOnce(400) || $bas > date('Y-m-d', strtotime('+365 days')))) pdur('Başlangıç gününü kontrol edin.');
        $n['planlar'] = []; $ck = []; $dun = $gunOnce(1);
        // başlangıç günü değişti: ilk günden beri geçerli saatler yeni güne taşınır; sonradan eklenen saatin kendi başlangıcı durur
        if ($e && $bas !== $e['bas']) {
            $eb = $e['bas']; $ekd = 0;
            foreach ($v['kayit'] as $k) if ($k['o'] === $id && $k['tarih'] < $bas && $bas > $eb) pdur('Başlangıç günü ileri alınamaz: ' . tr_tarih($k['tarih']) . ' günü işaretlenmiş ders var.', 409);
            foreach ($e['planlar'] as &$p) {
                foreach ($p['saatler'] as &$s) if ($s['ilk'] <= $eb || $s['ilk'] < $bas) $s['ilk'] = $bas;
                unset($s);
                $p['saatler'] = array_values(array_filter($p['saatler'], function ($s) { return empty($s['son']) || $s['son'] >= $s['ilk']; }));
            }
            unset($p);
            // önceden "başka gün yapılan ders" diye girilmiş eski ders haftalık saate denk geliyorsa o dersin kendisi sayılır, iki kez görünmez
            foreach ($v['kayit'] as &$k) if ($k['o'] === $id && $k['slot'] === '' && $k['tarih'] >= $bas && $k['tarih'] < $eb) {
                if (array_filter($e['planlar'][$k['plan']]['saatler'] ?? [], function ($s) use ($e, $k) { return $s['saat'] === $k['saat'] && ozel_saat_gecerli($e, $s, $k['tarih']); })) { $k['slot'] = $k['saat']; $k['telafi'] = false; }
                else $ekd++;
            }
            unset($k);
            if ($bas < $eb && $dv > 0) $ck[] = 'Önceki borç olarak ' . number_format($dv, 0, ',', '.') . ' TL yazılı. Geriye alınan derslerin parası bu borcun içindeyse iki kez sayılır; öyleyse önceki borcu silin';
            if ($ekd) $ck[] = $ekd . ' eski ders “başka gün yapılan ders” olarak zaten girilmiş; tabloda aynı ders iki kez görünürse birini kaldırın';
        }
        foreach (is_array($g['planlar'] ?? null) ? array_slice($g['planlar'], 0, 8) : [] as $p) {
            if (!is_array($p)) continue;
            $pid = is_string($p['id'] ?? null) ? $p['id'] : ''; $pe = $pid !== '' ? ($e['planlar'][$pid] ?? null) : null;
            if ($pid !== '' && (!$pe || !empty($pe['bitti']))) pdur('Ders bulunamadı; sayfayı yenileyin.', 404);
            $ds = metni($p['ders'] ?? '', 40); $h = is_string($p['hoca'] ?? null) ? $p['hoca'] : '';
            if ($ds === '') pdur('Dersi seçin.');
            if (empty($kadro[$h]['aktif']) && (!$pe || $pe['hoca'] !== $h)) pdur($ds . ' dersi için öğretmen seçin.');
            $u = ozel_para($p['ucret'] ?? null, 100000);
            if ($u === null) pdur($ds . ' dersinin ücretini yazın.');
            $ub = (string)($p['ucretBas'] ?? $bugun);
            if (!tarih_mi($ub)) pdur('Yeni ücretin başladığı günü kontrol edin.');
            $st = []; $gel = [];
            foreach (is_array($p['saatler'] ?? null) ? array_slice($p['saatler'], 0, 10) : [] as $s) {
                $sg = (int)($s['g'] ?? 0); $ss = saat_gecerli($s['saat'] ?? ''); $sa = $s['adet'] ?? null;
                if ($sg < 1 || $sg > 7 || $ss === '') pdur($ds . ' dersinin gününü ve saatini seçin.');
                if (!is_int($sa) || $sa < 1 || $sa > 4) pdur($ds . ' için kaç ders yapılacağını seçin.');
                if (isset($gel["$sg|$ss"])) pdur($ds . ' için aynı gün ve saat iki kez yazılmış.');
                $gel["$sg|$ss"] = ['g' => $sg, 'saat' => $ss, 'adet' => $sa];
            }
            // değişen / kalkan saat silinmez, dünle biter: o güne kadarki işaretlenmemiş dersler görünmeye devam eder
            foreach ($pe['saatler'] ?? [] as $s) {
                $a = $s['g'] . '|' . $s['saat'];
                if (!empty($s['son'])) { $st[] = $s; continue; }            // eski saatler durur: ders tablosu geçmişi bunlardan çizer
                if (isset($gel[$a]) && $gel[$a]['adet'] === $s['adet']) { $st[] = $s; unset($gel[$a]); continue; }
                if ($s['ilk'] <= $dun) { $s['son'] = $dun; $st[] = $s; }
            }
            foreach ($gel as $s) {
                $st[] = $s + ['ilk' => $e ? max($bugun, $bas) : $bas];
                $x0 = saat_dk($s['saat']); $x1 = $x0 + OZEL_DK * $s['adet'];
                $bk = function ($b0, $b1, $kim) use ($x0, $x1, $s, &$ck) { if (min($x1, $b1) - max($x0, $b0) > OZEL_TOLERANS) $ck[] = GUN_AD[$s['g']] . ' ' . str_replace(':', '.', $s['saat']) . ': ' . $kim; };
                foreach (ders_programi()['dersler'] ?? [] as $x) if ((int)$x['g'] === $s['g']) {
                    $b0 = saat_dk($x['saat']);
                    if (($x['pid'] ?? '') === $h) $bk($b0, $b0 + DERS_DK, $ad($h) . ', ' . grup_adi($x['grup']) . ' dersinde');
                    if ($gr !== '' && $x['grup'] === $gr) $bk($b0, $b0 + DERS_DK, $n['ad'] . ', sınıfta ' . $x['ders'] . ' dersinde');
                }
                foreach ($v['ogr'] as $i => $o) if ((string)$i !== $id && empty($o['bitti'])) foreach ($o['planlar'] as $q) if ($q['hoca'] === $h) foreach ($q['saatler'] as $y)
                    if (empty($y['son']) && (int)$y['g'] === $s['g']) $bk(saat_dk($y['saat']), saat_dk($y['saat']) + OZEL_DK * $y['adet'], $ad($h) . ', ' . $o['ad'] . ' ile özel derste');
                foreach ($n['planlar'] as $q) foreach ($q['saatler'] as $y) if (empty($y['son']) && (int)$y['g'] === $s['g']) $bk(saat_dk($y['saat']), saat_dk($y['saat']) + OZEL_DK * $y['adet'], $n['ad'] . ', ' . $q['ders'] . ' özel dersinde');
            }
            $n['planlar'][$pe ? $pid : $kid('pl')] = ['ders' => $ds, 'hoca' => $h, 'ucretler' => ozel_ucret_koy($pe['ucretler'] ?? [], $ub, $u), 'saatler' => $st];
        }
        if (!$n['planlar'] && empty($e['bitti'])) pdur('En az bir ders ekleyin. Öğrenci bıraktıysa kartındaki “Özel dersi bitti” düğmesini kullanın.');
        // listeden çıkarılan ders: işaretlenmiş kaydı varsa biter, yoksa silinir
        foreach ($e['planlar'] ?? [] as $pl => $p) if (!isset($n['planlar'][$pl])) {
            if (empty($p['bitti'])) {
                if (!array_filter($v['kayit'], function ($k) use ($pl) { return $k['plan'] === (string)$pl; })) continue;
                $p['bitti'] = $bugun;
                foreach ($p['saatler'] as &$s) if (empty($s['son'])) $s['son'] = $bugun;
                unset($s);
            }
            $n['planlar'][$pl] = $p;
        }
        foreach ($v['ogr'] as $i => $o) if ((string)$i !== $id && ad_duz($o['ad']) === ad_duz($n['ad'])) array_unshift($ck, $n['ad'] . ' adıyla kayıtlı bir öğrenci daha var');
        if ($ck && empty($g['onay'])) cevap(['ok' => true, 'cakisma' => array_slice(array_values(array_unique($ck)), 0, 8)]);
        $n += ['bas' => $bas, 'kim' => $e['kim'] ?? $ben['pid'], 'z' => date('c')] + (!empty($e['bitti']) ? ['bitti' => $e['bitti']] : []);
        if ($id === '') $id = $kid('oz');
        $v['ogr'][$id] = $n;
        ozel_kaydet($v);
        cevap(['ok' => true, 'id' => $id]);
    }
    if ($islem === 'ozd_odeme_yaz') {
        $o = (string)($g['o'] ?? ''); $t = (string)($g['tarih'] ?? ''); $u = ozel_para($g['tutar'] ?? null); $yol = (string)($g['yol'] ?? '');
        if (!isset($v['ogr'][$o])) pdur('Öğrenci bulunamadı.', 404);
        if (!tarih_mi($t) || $t > $bugun || $t < $gunOnce(400)) pdur('Ödeme gününü kontrol edin.');
        if ($u === null) pdur('Tutarı yazın.');
        if (!isset(OZEL_YOL[$yol])) pdur('Nasıl ödendiğini seçin.');
        if (empty($g['onay'])) foreach ($v['odeme'] as $k) if ($k['o'] === $o && $k['tarih'] === $t && $k['tutar'] === $u) cevap(['ok' => true, 'ayni' => true]);
        $v['odeme'][$kid('od')] = ['o' => $o, 'tarih' => $t, 'tutar' => $u, 'yol' => $yol, 'not' => metni($g['not'] ?? '', 200), 'kim' => $ben['pid'], 'z' => date('c')];
        $bitir();
    }
    if ($islem === 'ozd_odeme_sil' || $islem === 'ozd_hoca_odeme_sil') {
        $a = $islem === 'ozd_odeme_sil' ? 'odeme' : 'hocaOdeme';
        if (!isset($v[$a][$gid])) pdur('Ödeme bulunamadı; sayfayı yenileyin.', 404);
        unset($v[$a][$gid]);
        $bitir();
    }
    if ($islem === 'ozd_hoca_odeme') {
        $h = (string)($g['hoca'] ?? ''); $t = (string)($g['tarih'] ?? ''); $u = ozel_para($g['tutar'] ?? null);
        if (!isset($v['hocaUcret'][$h])) pdur('Öğretmen bulunamadı.', 404);
        if (!tarih_mi($t) || $t > $bugun || $t < $gunOnce(400)) pdur('Ödeme gününü kontrol edin.');
        if ($u === null) pdur('Tutarı yazın.');
        $v['hocaOdeme'][$kid('ho')] = ['hoca' => $h, 'tarih' => $t, 'tutar' => $u, 'not' => metni($g['not'] ?? '', 200), 'kim' => $ben['pid'], 'z' => date('c')];
        $bitir();
    }
    if ($islem === 'ozd_hoca_ucret') {
        $h = (string)($g['hoca'] ?? ''); $t = (string)($g['bas'] ?? ''); $u = ozel_para($g['ucret'] ?? null, 100000);
        if (empty($kadro[$h]['aktif'])) pdur('Öğretmen bulunamadı.', 404);
        if (!tarih_mi($t) || $u === null) pdur('Ders başı ücreti ve başladığı günü yazın.');
        $v['hocaUcret'][$h] = ozel_ucret_koy($v['hocaUcret'][$h] ?? [], $t, $u);
        $bitir();
    }
    if ($islem === 'ozd_ogr_bitir' || $islem === 'ozd_ogr_sil') {
        if (!isset($v['ogr'][$gid])) pdur('Öğrenci bulunamadı.', 404);
        if ($islem === 'ozd_ogr_sil') {
            foreach (['kayit', 'odeme'] as $a) foreach ($v[$a] as $k) if ($k['o'] === $gid) pdur('Ders ya da ödeme kaydı olan öğrenci silinmez; “Özel dersi bitti” düğmesini kullanın.', 409);
            unset($v['ogr'][$gid]);
        } elseif (!empty($g['geri'])) {
            $bt = $v['ogr'][$gid]['bitti'] ?? $bugun;
            unset($v['ogr'][$gid]['bitti']);
            // ara verilen günler ders sayılmaz; aradan önceki işaretlenmemiş dersler listede kalır
            if ($bt < $bugun) foreach ($v['ogr'][$gid]['planlar'] as &$p) {
                $st = [];
                foreach ($p['saatler'] as $s) {
                    if (!empty($s['son'])) { $st[] = $s; continue; }
                    if ($s['ilk'] <= $bt) $st[] = ['son' => $bt] + $s;
                    $s['ilk'] = max($bugun, $s['ilk']); $st[] = $s;
                }
                $p['saatler'] = $st;
            }
            unset($p);
        } else $v['ogr'][$gid]['bitti'] = $bugun;
        $bitir();
    }
    if ($islem === 'ozd_aktar') {                   // Excel dökümü; T.C. ve telefon içermez
        $dn = ['yapildi' => 'Ders yapıldı', 'gelmedi' => 'Öğrenci gelmedi', 'olmadi' => 'Ders olmadı']; $l = [];
        foreach ($v['ogr'] as $o) if (!empty($o['devir'])) $l[] = [$o['bas'], $o['ad'], 'Önceki borç', '', '', '', $o['devir'], '', ''];
        foreach ($v['kayit'] as $k) $l[] = [$k['tarih'], $v['ogr'][$k['o']]['ad'], $dn[$k['d']] . ($k['telafi'] ? ' (telafi)' : ''), $v['ogr'][$k['o']]['planlar'][$k['plan']]['ders'], $ad($k['hoca']), $k['d'] === 'yapildi' ? $k['adet'] : 0, ozel_tutar($v, $k), '', $k['not']];
        foreach ($v['odeme'] as $k) $l[] = [$k['tarih'], $v['ogr'][$k['o']]['ad'], 'Ödeme (' . OZEL_YOL[$k['yol']] . ')', '', '', '', '', $k['tutar'], $k['not']];
        foreach ($v['hocaOdeme'] as $k) $l[] = [$k['tarih'], '', 'Öğretmene ödeme', '', $ad($k['hoca']), '', '', -$k['tutar'], $k['not']];
        usort($l, function ($a, $b) { return strcmp($a[0] . $a[1], $b[0] . $b[1]); });
        cevap(['ok' => true, 'satirlar' => $l]);
    }
    pdur('Geçersiz istek.');
}
