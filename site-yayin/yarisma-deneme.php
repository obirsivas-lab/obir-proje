<?php // Geçici dosya: kendini siler
http_response_code(404); header("Cache-Control: no-store"); @unlink(__FILE__); echo "kaldirildi";
