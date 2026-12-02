<?php

/*
| En producción define CORS_ALLOWED_ORIGINS con el dominio de tu frontend, por ejemplo:
| CORS_ALLOWED_ORIGINS=https://servilink.netlify.app
| Varios orígenes se separan con coma. Con * (valor por defecto) acepta cualquiera: solo para desarrollo.
*/
return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],
    'allowed_methods' => ['*'],
    'allowed_origins' => array_values(array_filter(array_map('trim', explode(',', env('CORS_ALLOWED_ORIGINS', '*'))))),
    'allowed_origins_patterns' => [],
    'allowed_headers' => ['*'],
    'exposed_headers' => [],
    'max_age' => 0,
    'supports_credentials' => false,
];
