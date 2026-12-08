<?php

return [
    'driver' => 'argon2id',

    'argon' => [
        'memory' => (int) env('ARGON_MEMORY', 65536),
        'threads' => (int) env('ARGON_THREADS', 1),
        'time' => (int) env('ARGON_TIME', 4),
        // Laravel upgrades legacy bcrypt passwords after successful authentication.
        'verify' => false,
    ],

    'rehash_on_login' => true,
];
