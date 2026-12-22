<?php
// Finans yetkisi. Doğrudan açılmaz. Yetki rolle değil kişiyle verilir: "yonetim" rolü finans görmez (karar 2026-12-22).
//   tam   : kurucu raporu, kasa toplamları, bütün raporlar, gider/maaş  -> yalnız Fırat Kemal Öztürk
//   giris : tahsilat ve yeni kayıt girişi; yalnız seçilen öğrencinin borcu/taksitleri, toplam yok -> Müjgan Kantar
// Listede olmayan herkes (öğretmenler, rehberlik, Elif Hanım) finans-api.php'den 403 alır.
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) { http_response_code(404); exit; }

const FINANS_TAM = ['firat-kemal-ozturk'];
const FINANS_GIRIS = ['mujgan-kantar'];

function finans_yetki($pid) {
    if (in_array($pid, FINANS_TAM, true)) return 'tam';
    if (in_array($pid, FINANS_GIRIS, true)) return 'giris';
    return '';
}
// Finans verisi public_html'in yanındaki obir-finans/ klasöründe (ödev verisinden ayrı; yedeği ayrı alınır)
function finans_klasor() { return odev_kok() . '/obir-finans'; }

// ---- Yeni kayıt ve portal bağı (2026-12-22) ----
// Yönetim panelinde açılan kayıtlar: obir-finans/<yil>-kayit.json {sonNo, sonSoz, ogrenciler:{oid:{...}}, sozlesmeler:[...]} (T.C./adres YOK)
function fin_kayit_yol($yil) { return finans_klasor() . '/' . $yil . '-kayit.json'; }
// Kalıcı öğrenci numarası (oid) = hmac(kalıcı anahtar, T.C.)[:24]; anahtar portal-araclari ile aynıdır (finans_yukle.py --anahtar ile yüklenir)
function fin_oid($tc) {
    $a = trim((string)@file_get_contents(finans_klasor() . '/oid-anahtar.txt'));
    if (!preg_match('/^[a-f0-9]{64}$/', $a)) return '';
    return substr(hash_hmac('sha256', $tc, hex2bin($a)), 0, 24);
}
function fin_kayit_tuz_al() {
    $y = finans_klasor() . '/kayit-tuz.txt';
    $a = trim((string)@file_get_contents($y));
    if (preg_match('/^[a-f0-9]{32}$/', $a)) return $a;
    if (!is_dir(finans_klasor())) @mkdir(finans_klasor(), 0700, true);
    $a = bin2hex(random_bytes(16));
    $f = @fopen($y, 'x');                                  // yarışta ikinci yazan eskisini okur
    if ($f) { fwrite($f, $a); fclose($f); @chmod($y, 0600); return $a; }
    $b = trim((string)@file_get_contents($y));
    return preg_match('/^[a-f0-9]{32}$/', $b) ? $b : '';
}
// Kayıt şartı için önbellek: obir-finans/aktif-oid.json {yil: {olusturma, aktif:[oid], bilinen:[oid]}} (K12 aktarımı + panel kayıtları)
function fin_aktif_yaz($yil) {
    $v = json_oku(finans_klasor() . '/' . $yil . '.json', []);
    $k = json_oku(fin_kayit_yol($yil), []);
    $ak = []; $bi = [];
    foreach (array_merge(is_array($v['sozlesmeler'] ?? null) ? $v['sozlesmeler'] : [], is_array($k['sozlesmeler'] ?? null) ? $k['sozlesmeler'] : []) as $s) {
        if (empty($s['oid'])) continue;
        $bi[$s['oid']] = true;
        if (($s['durum'] ?? '') === 'aktif') $ak[$s['oid']] = true;
    }
    $t = json_oku(finans_klasor() . '/aktif-oid.json', []);
    if (!is_array($t)) $t = [];
    $t[$yil] = ['olusturma' => (string)($v['olusturma'] ?? ''), 'aktif' => array_keys($ak), 'bilinen' => array_keys($bi)];
    return json_yaz(finans_klasor() . '/aktif-oid.json', $t);
}
