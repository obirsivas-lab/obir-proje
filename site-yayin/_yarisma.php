<?php
// Canlı yarışma çekirdeği (yarisma-api.php, odev-yonetim.php ve yıldız hesabı kullanır). Doğrudan açılmaz.
// Saklama: obir-odev/yarisma/ içinde liste.json (yarışma bilgisi + cevap anahtarı), <id>.soru.json, <id>.durum.json (cevaplar), <id>.sonuc.json (bitince; yıldızlar).
// Tek saat sunucunun saatidir: hangi soruda olunduğu başlangıç saatinden hesaplanır. Durdurulunca saat durur, devam edince "kayma" eklenir.
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) { http_response_code(404); exit; }

const YR_KAPI = 300;        // oda başlangıçtan 5 dakika önce açılır (kullanıcı kararı 2026-12-13)
const YR_ARA = 15;          // sorular arası (çözüm ve tepkiler)
const YR_ALTIN = 4400;      // ms; Altın Soru tanıtımı
const YR_PAY = 2000;        // ms; süre bitince doğru cevap açılmadan önceki bekleme
const YR_GEC = 1500;        // ms; yolda geciken cevap için hoşgörü (doğru cevap açılmadan biter)
const YR_HEDEF = .7;        // sınıf hedefi: katılan × soru sayısının %70'i doğru
const YR_HERKAC = 5;        // her 5 doğru 1 yıldız
const YR_SON = 1800;        // sn; bitişten sonra sonuç ekranı bu kadar açık kalır
const YR_KOPMA = 8000;      // ms; oda bu kadar süre hiç cevap verememişse site kesilmiştir (açık her ekran en geç 3 sn'de bir sorar)
const YR_KOPMA_EN = 600000; // ms; bundan uzun sessizlikte saat geri alınmaz (herkesin bıraktığı yarışma yine biter)
const YR_KOPMA_KISI = 5;    // en az bu kadar yarışmacı odadaydıysa; bir iki kişinin telefonu kapanınca saat oynamaz
const YR_KOPMA_PAY = 8000;  // ms; herkes yeniden bağlansın diye kesildiği andan bu kadar geriye (aynı evrenin içinde) dönülür
const YR_TEPKI = ['gozluk', 'okcu', 'dans', 'roket', 'ates', 'alkis', 'agla', 'beyin'];

function yr_yol($ad) { return odev_klasor() . '/yarisma/' . $ad; }
function yr_liste() { return json_oku(yr_yol('liste.json'), []); }      // [id => bilgi] · bozuksa null
function yr_durum($id) { return json_oku(yr_yol($id . '.durum.json'), []); }
// Yarışmanın kendi kilidi: cevaplar, öğretmen kayıtlarının genel kilidini bekletmez
function yr_kilit() {
    $d = yr_yol('');
    if (!is_dir($d) && !@mkdir($d, 0700, true) && !is_dir($d)) return null;
    $k = @fopen($d . '.kilit', 'c');
    return $k && flock($k, LOCK_EX) ? $k : null;
}
// Durumu kilit altında okuyup $f ile değiştirir. $f false döndürürse yazılmaz. Hata olursa null.
function yr_degistir($id, $f) {
    $k = yr_kilit();
    if (!$k) return null;
    $d = yr_durum($id);
    if (is_array($d) && $f($d) !== false && !json_yaz(yr_yol($id . '.durum.json'), $d)) $d = null;
    kilit_ac($k);
    return $d;
}

// ---- zaman ----
function yr_simdi() { return (int)round(microtime(true) * 1000); }
// yarışmanın başlangıcına göre şu an (ms)
function yr_an($y) { return (empty($y['durdu']) ? yr_simdi() : (int)$y['durdu']) - (int)($y['kayma'] ?? 0) - strtotime($y['bas']) * 1000; }
function yr_sure($y) {
    $t = 0;
    foreach ($y['sure'] as $i => $s) $t += ($y['ozel'][$i] ? YR_ALTIN : 0) + $s * 1000 + YR_PAY + YR_ARA * 1000;
    return $t;
}
// [evre, soru sırası, evrenin başı, evrenin sonu]  evre: kapali bekle altin soru kontrol sonuc son
function yr_evre($y, $t) {
    if ($t < -YR_KAPI * 1000 || !yr_hazir($y)) return ['kapali', -1, $t, -YR_KAPI * 1000];
    if ($t < 0) return ['bekle', -1, -YR_KAPI * 1000, 0];
    $a = 0;
    foreach ($y['sure'] as $i => $s) {
        foreach ([['altin', $y['ozel'][$i] ? YR_ALTIN : 0], ['soru', $s * 1000], ['kontrol', YR_PAY], ['sonuc', YR_ARA * 1000]] as $e) {
            if ($t < $a + $e[1]) return [$e[0], $i, $a, $a + $e[1]];
            $a += $e[1];
        }
    }
    return ['son', count($y['sure']), $a, $a];
}
// Yalnız duyurulmuş (soruları henüz yüklenmemiş) yarışma: ilanı görünür, odası açılmaz, yıldız getirmez
function yr_hazir($y) { return (bool)$y['sure']; }
function yr_bitti($y) { return yr_an($y) >= yr_sure($y); }

// ---- kesinti koruması ----  (30 Aralık 2026; 7. sınıf yarışmasında site 95 sn kesilince 14. soru kaybolmuştu)
// Odanın cevap verebildiği son an <id>.nabiz dosyasındadır. Herkes birden susup geri gelince saat, kesildiği yere alınır ("kayma" artar).
function yr_nabiz($id) { return (int)@file_get_contents(yr_yol($id . '.nabiz')); }
// İstek başarıyla bitince çağrılır. Kesinti bekliyorsa dokunmaz (donup sonradan tamamlanan istek kesintiyi gizlemesin); saati yr_koru düzeltir.
function yr_nabiz_at($id, $zorla = false) {
    $n = yr_nabiz($id); $ara = yr_simdi() - $n;
    if ($zorla || !$n || $ara > YR_KOPMA_EN || ($ara >= 500 && $ara < YR_KOPMA)) @file_put_contents(yr_yol($id . '.nabiz'), (string)yr_simdi(), LOCK_EX);
}
// Düzeltilmemiş kesinti varsa saate eklenecek ms, yoksa 0
function yr_kesinti($id, $y) {
    $n = yr_nabiz($id);
    if (!$n || !empty($y['durdu']) || !yr_hazir($y)) return 0;
    $ara = yr_simdi() - $n;
    if ($ara < YR_KOPMA || $ara > YR_KOPMA_EN) return 0;
    $t = yr_an($y); $t0 = $t - $ara;                                              // $t0: yarışma saatine göre son nabız
    if ($t <= 0 || $t0 >= yr_sure($y) - YR_ARA * 1000 - YR_PAY) return 0;         // başlamadı ya da son soru zaten bitmişti
    $t0 = max(0, $t0); [, $no, $bas] = yr_evre($y, $t0);
    $kisi = 0;
    foreach (yr_durum($id)['k'] ?? [] as $x) if ($x['tip'] === 'y' && ($x['gn'] ?? -1) >= $no - 1) $kisi++;
    return $kisi < YR_KOPMA_KISI ? 0 : $t - $t0 + min(YR_KOPMA_PAY, $t0 - $bas);
}
// Odaya gelen her istekte, saat okunmadan önce: gerekirse saati düzeltir, yarışmanın güncel bilgisini döndürür (okunamazsa null).
// Sıra önemli: önce nabız, sonra liste okunur; düzelten önce listeyi, sonra nabzı yazar. Yoksa eski saatle doğru cevap sızabilir.
function yr_koru($id) {
    $n = yr_nabiz($id);
    if (!$n || yr_simdi() - $n < YR_KOPMA) return yr_liste()[$id] ?? null;
    $k = yr_kilit();
    if (!$k) return null;
    $L = yr_liste(); $y = $L[$id] ?? null;                    // kilit altında yeniden okunur: aynı anda dönenlerden yalnız ilki düzeltir
    $ek = $y && !is_file(yr_yol($id . '.sonuc.json')) ? yr_kesinti($id, $y) : 0;
    if ($ek) {
        $y['kayma'] = (int)($y['kayma'] ?? 0) + $ek;
        $y['kesinti'][] = [date('H:i:s'), $ek];               // rapor ve izleme için
        $L[$id] = $y;
        if (!json_yaz(yr_yol('liste.json'), $L)) $y = null;
    }
    if ($y) yr_nabiz_at($id, true);                           // karar verildi; eski nabız sonradan yanlış düzeltmeye yol açmasın
    kilit_ac($k);
    return $y;
}

// ---- puan ----
// $acilan: cevabı açıklanan son soru (dahil). Her yarışmacının doğru sayısı, doğru cevap sürelerinin toplamı, bildiği Altın Soru sayısı; sıralı döner.
// Misafir öğretmen (tip h) listeye girmez.
function yr_puan($y, $d, $acilan) {
    $K = [];
    foreach ($d['k'] ?? [] as $key => $x) {
        if ($x['tip'] !== 'y') continue;
        $p = ['key' => (string)$key, 'ad' => $x['ad'], 'no' => $x['no'], 'd' => 0, 'z' => 0, 'alt' => 0, 'gs' => $x['gs'] ?? 0, 'gn' => $x['gn'] ?? -1];
        foreach ($x['c'] ?? [] as $n => $c) {
            $n = (int)$n;
            if ($n > $acilan || $c[0] !== $y['dogru'][$n]) continue;
            $p['d']++; $p['z'] += $c[1];
            if ($y['ozel'][$n]) $p['alt']++;
        }
        $K[] = $p;
    }
    usort($K, function ($a, $b) { return ($b['d'] <=> $a['d']) ?: (($a['z'] <=> $b['z']) ?: ($a['no'] <=> $b['no'])); });
    return $K;
}
// Hedefin paydası: en az bir soru gören yarışmacılar (odaya bakıp çıkan, sınıfın hedefini bozmaz)
function yr_hedef($y, $K) {
    $n = count(array_filter($K, function ($p) { return $p['gs'] > 0; }));
    return (int)ceil($n * count($y['sure']) * YR_HEDEF - 1e-9);
}
// Bitirdi sayılmak: son soruyu ekranında görmüş ve soruların en az yarısında odada olmuş (bağlantısı kısa süre kopan kaybetmez)
function yr_sonuc_hesapla($y, $d) {
    $n = count($y['sure']); $K = yr_puan($y, $d, $n - 1);
    $top = array_sum(array_column($K, 'd')); $h = yr_hedef($y, $K); $tut = $h > 0 && $top >= $h;
    $l = []; $sira = 0;
    foreach ($K as $p) {
        $bitir = $p['gn'] >= $n - 1 && $p['gs'] * 2 >= $n; $sira++;
        $s = []; $bes = intdiv($p['d'], YR_HERKAC);
        if ($bitir) $s[] = ['bitir', 1, 'Canlı yarışmayı bitirdin'];
        if ($bes) $s[] = ['dogru', $bes, 'Yarışmada ' . $p['d'] . ' doğru yaptın'];
        if ($p['alt']) $s[] = ['altin', $p['alt'], 'Altın Soruyu bildin'];
        if ($tut && $bitir) $s[] = ['hedef', 1, 'Sınıfça %70 hedefine ulaştınız'];
        if ($sira <= 3 && $p['d'] > 0) $s[] = ['kursu', 4 - $sira, 'Yarışmada ' . $sira . '. oldun'];
        $l[$p['key']] = ['ad' => $p['ad'], 'sira' => $sira, 'd' => $p['d'], 'gs' => $p['gs'], 'kalem' => $s];
    }
    return ['toplam' => $top, 'hedef' => $h, 'tuttu' => $tut, 'kisi' => $l];
}
// Biten yarışmanın sonucu: ilk istendiğinde hesaplanıp saklanır. Bitmediyse ya da okunamıyorsa null.
function yr_sonuc($id, $y) {
    static $on = [];
    if (isset($on[$id])) return $on[$id];
    $s = json_oku(yr_yol($id . '.sonuc.json'), []);
    if (!$s) {
        if (!yr_bitti($y)) return null;
        $k = yr_kilit();
        $y = yr_liste()[$id] ?? $y;                          // saat bu arada düzeltilmiş olabilir
        if (!yr_bitti($y) || yr_kesinti($id, $y)) { kilit_ac($k); return null; }     // kesinti sürerken sonuç dondurulmaz
        $d = yr_durum($id);
        if (is_array($d)) {
            $s = yr_sonuc_hesapla($y, $d) + ['bas' => $y['bas']];
            if ($k) json_yaz(yr_yol($id . '.sonuc.json'), $s);
        }
        kilit_ac($k);
        if (!$s) return null;
    }
    return $on[$id] = $s;
}
// Öğrencinin yarışma yıldızları (_odev-ortak.php ogrenci_yildizlari ekler). Prova ve iptal edilen yarışma yıldız getirmez.
function yarisma_yildizlari($oid) {
    static $L = null;
    if ($L === null) { $L = yr_liste(); if (!is_array($L)) $L = []; }
    $l = [];
    foreach ($L as $id => $y) {
        if (!empty($y['prova']) || !empty($y['iptal']) || !yr_hazir($y) || !yr_bitti($y)) continue;
        $s = yr_sonuc($id, $y);
        foreach ($s['kisi'][$oid]['kalem'] ?? [] as $x) $l[] = ['k' => $id . ':' . $x[0], 'y' => $x[1], 'ad' => $x[2], 't' => substr($y['bas'], 0, 10), 'ref' => $y['baslik']];
    }
    return $l;
}

// ---- adlar ----  Ekranda yalnız ad görünür; aynı adda iki kişi varsa soyadının baş harfi eklenir ("Ahmet D."),
// o da aynıysa ayrılana kadar soyadından bir harf daha ("Ahmet De."). [anahtar => tam ad] alır.
function yr_buyukten($a) {                  // "IŞIL" -> "Işıl" (portalda adlar büyük harfle durur)
    if (!preg_match('/^(.)(.*)$/us', $a, $m)) return $a;
    return $m[1] . preg_replace_callback('/[A-Z]/', function ($x) { return strtolower($x[0]); }, strtr($m[2], ['I' => 'ı', 'İ' => 'i', 'Ç' => 'ç', 'Ğ' => 'ğ', 'Ö' => 'ö', 'Ş' => 'ş', 'Ü' => 'ü']));
}
function yr_adlar(array $tam) {
    $ad = []; $soy = []; $r = [];
    foreach ($tam as $k => $a) { $p = preg_split('/\s+/u', trim($a)); $ad[$k] = yr_buyukten($p[0]); $soy[$k] = count($p) > 1 ? yr_buyukten(end($p)) : ''; $r[$k] = $ad[$k]; }
    for ($n = 1; $n <= 12; $n++) {
        $say = array_count_values($r); $cift = array_filter($r, function ($x) use ($say) { return $say[$x] > 1; });
        if (!$cift) break;
        foreach ($cift as $k => $_) if (preg_match('/^.{1,' . $n . '}/us', $soy[$k], $h)) $r[$k] = $ad[$k] . ' ' . $h[0] . ($h[0] === $soy[$k] ? '' : '.');
    }
    return $r;
}
