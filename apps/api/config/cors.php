<?php

$defaultOrigins = env('APP_ENV') === 'local' ? 'http://localhost:8081,http://127.0.0.1:8081' : '';

return [
    'paths' => ['api/*'],
    'allowed_origins' => array_values(array_filter(array_map(
        'trim',
        explode(',', (string) env('CORS_ALLOWED_ORIGINS', $defaultOrigins)),
    ))),
];
