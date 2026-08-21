<?php
require 'C:/xampp/htdocs/msnm/vendor/autoload.php';
$app = require 'C:/xampp/htdocs/msnm/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();
echo 'vite.asset_url: ' . (config('vite.asset_url') ?? 'null') . PHP_EOL;
echo 'app.url: ' . (config('app.url') ?? 'null') . PHP_EOL;
echo 'vite.base: ' . (config('vite.base') ?? 'null') . PHP_EOL;
