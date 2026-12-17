<?php

use Illuminate\Support\Facades\Route;

Route::get('/docs/openapi.yaml', fn () => response()->file(base_path('docs/openapi.yaml'), [
    'Content-Type' => 'text/yaml; charset=utf-8',
]));
Route::get('/docs', fn () => response(<<<'HTML'
<!doctype html><html><head><meta charset="utf-8"><title>SWCMS API Docs</title><link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css"></head>
<body><div id="swagger-ui"></div><script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
<script>SwaggerUIBundle({url:'/docs/openapi.yaml',dom_id:'#swagger-ui'});</script></body></html>
HTML)->header('Content-Type', 'text/html; charset=utf-8'))->name('docs.openapi');
