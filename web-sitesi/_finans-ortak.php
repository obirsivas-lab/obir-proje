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
