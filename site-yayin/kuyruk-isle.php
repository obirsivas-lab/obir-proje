<?php
// Bekleyen başvuruları Google E-Tablo'ya aktarır (cron ya da elle). Dışarıya kişisel veri vermez.
header('Content-Type: application/json; charset=utf-8');
header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store');
require __DIR__ . '/_kuyruk.php';
kuyruk_isle(3);
echo json_encode(['ok' => kuyruk_klasor() !== null, 'bekleyen' => kuyruk_sayisi(), 'arkada' => function_exists('litespeed_finish_request') || function_exists('fastcgi_finish_request')]);
