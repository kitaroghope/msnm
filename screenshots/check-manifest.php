<?php
$m = json_decode(file_get_contents('C:/xampp/htdocs/msnm/public/build/manifest.json'), true);
$e = $m['resources/js/app.js'];
echo "Entry file: " . $e['file'] . PHP_EOL;
$css = $m['resources/css/app.css'];
echo "CSS file: " . $css['file'] . PHP_EOL;
echo "Dynamic imports (first 3): " . json_encode(array_slice($e['dynamicImports'] ?? [], 0, 3)) . PHP_EOL;
