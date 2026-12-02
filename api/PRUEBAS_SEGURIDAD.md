# Seguridad en vivo (Guía 11 → contramedidas Guía 12)

Base: `http://127.0.0.1:8000/api` · Encabezado `Accept: application/json`
Atacante = cualquier cliente normal registrado en la app. Víctima = otro cliente con una solicitud publicada (anota su ID).

| # | Ataque | Petición | Resultado |
|---|---|---|---|
| 1 | Pedido ajeno | `GET /service-requests/{ID de la víctima}` con el token del atacante | **403** |
| 2 | Sexto login | `POST /auth/login` con clave incorrecta, 6 veces seguidas | el 6.º → **429** |
| 3 | Token tras cerrar sesión | copiar el token (DevTools › Session Storage `sl_api_token`), pulsar Salir, `GET /auth/me` con ese token | **401** |
| 4 | XSS como texto | publicar solicitud con título `<img src=x onerror=alert('XSS')>` y verla en `cliente_solicitud.html` | se ve como texto, sin alerta |
| 5 | Pruebas automáticas | `php artisan test --filter=SeguridadTest` | 4 en verde |
