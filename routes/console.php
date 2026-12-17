<?php

use Illuminate\Support\Facades\Artisan;

Artisan::command('swcms:about', function () {
    $this->info('SWCMS API v1');
});
