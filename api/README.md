# Servilink · Backend (API)

API hecha con **Laravel + Sanctum**. Conecta clientes que necesitan un servicio
(gasfitero, electricista, etc.) con trabajadores verificados.

## 1. Cómo levantarlo (primera vez)

Necesitas **PHP 8.3+** y **Composer**. Desde la carpeta `api/`:

```bash
composer install
cp .env.example .env            # en Windows: copy .env.example .env
php artisan key:generate
touch database/database.sqlite  # en Windows: type nul > database\database.sqlite
php artisan migrate --seed      # crea las tablas y carga datos iniciales
php artisan storage:link        # para que se vean las fotos subidas
php artisan serve               # queda en http://127.0.0.1:8000
```

El frontend ya apunta a `http://127.0.0.1:8000/api` (archivo `web/config.js`).

Para correr las pruebas automáticas: `php artisan test`

### Datos que crea el seeder
- Roles: cliente, trabajador, administrador
- Distritos de Cusco y categorías con subcategorías (Electricidad, Gasfitería, ...)
- Un **administrador**: correo y clave salen de `.env` (`ADMIN_EMAIL` / `ADMIN_PASSWORD`).
  Por defecto `admin@servilink.test` / `CambiaEsto123!`

## 2. Cómo funciona el login (2 pasos)

1. `POST /api/auth/login` con `{ login, password, role }`
   - cliente entra con **celular**, trabajador con **DNI**, administrador con **correo**
   - responde con un `challenge` (id del código enviado)
2. `POST /api/auth/login/verify` con `{ challenge, code, role }` → devuelve el **token**

> En modo `local` el código de 6 dígitos viene en el campo `debug_code` de la
> respuesta, porque todavía no hay proveedor de SMS. Lo mismo pasa con
> `/auth/send-code` en el registro.

El token se manda en todas las peticiones protegidas:
`Authorization: Bearer <token>`

## 3. Flujo del negocio

```
Cliente publica solicitud  ->  Trabajadores postulan  ->  Cliente acepta una
->  se libera el teléfono de ambos  ->  Trabajador inicia  ->  Cliente finaliza
->  Cliente deja reseña (actualiza la calificación del trabajador)
```

Para ser trabajador: un cliente envía su postulación con documentos
(`POST /api/provider/application`) y un **administrador** la aprueba.

## 4. Endpoints

### Público (sin login)
| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/api/districts` | Lista de distritos |
| GET | `/api/categories` | Categorías con subcategorías |
| GET | `/api/providers` | **Directorio de trabajadores aprobados**. Filtros: `category_id`, `district_id`, `search`, `available=1` |
| GET | `/api/providers/{userId}` | **Perfil público**: oficios, zonas, portafolio, últimas reseñas |
| GET | `/api/providers/{userId}/reviews` | Todas las reseñas de un trabajador |

### Autenticación
| Método | Ruta | Qué hace |
|---|---|---|
| POST | `/api/auth/check-availability` | Revisa que correo, celular y DNI estén libres |
| POST | `/api/auth/send-code` / `verify-code` | Verifica el celular antes de registrarse |
| POST | `/api/auth/register/client` | Registro de cliente |
| POST | `/api/auth/login` y `/login/verify` | Login en 2 pasos |
| GET | `/api/auth/me` | Datos del usuario logueado |
| POST | `/api/auth/logout` | Cierra sesión |

### Cualquier usuario logueado
| Método | Ruta | Qué hace |
|---|---|---|
| PATCH | `/api/profile` | **Editar** nombre, apellido, distrito, dirección |
| POST | `/api/profile/avatar` | **Subir foto** (campo `avatar`, multipart) |
| POST | `/api/profile/password` | **Cambiar contraseña** (`current_password`, `password`, `password_confirmation`) |
| POST | `/api/reports` | Reportar una solicitud o un perfil |
| GET | `/api/service-requests/{id}` | Ver una solicitud (según permisos) |
| GET | `/api/assignments` y `/{id}` | Mis asignaciones |
| GET/POST | `/api/provider/application` | Ver / enviar postulación para ser trabajador |

### Cliente (`/api/client/...`)
| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/client/dashboard` | **Resumen del panel** (conteos por estado, pendientes, últimas) |
| GET | `/client/service-requests` | Mis solicitudes (filtro `?status=`) |
| POST | `/client/service-requests` | Publicar solicitud (con fotos) |
| PUT | `/client/service-requests/{id}` | **Editar** solicitud (solo si nadie ha postulado) |
| POST | `/client/service-requests/{id}/cancel` | Cancelar |
| GET | `/client/service-requests/{id}/applications` | Ver quién postuló |
| POST | `/client/applications/{id}/accept` | Aceptar a un trabajador |
| POST | `/client/assignments/{id}/complete` | Marcar servicio finalizado |
| POST | `/client/assignments/{id}/review` | Dejar reseña (1 a 5) |

### Trabajador (`/api/provider/...`, debe estar aprobado)
| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/provider/dashboard` | **Resumen del panel** (calificación, trabajos, oportunidades) |
| PATCH | `/provider/profile` | **Editar** bio, disponibilidad (`is_available`), teléfono, zonas |
| GET/POST | `/provider/portfolio` | **Ver / subir** fotos de trabajos (`title`, `description`, `image`) |
| DELETE | `/provider/portfolio/{id}` | **Borrar** una foto del portafolio |
| GET | `/provider/feed` | Solicitudes de mis oficios y zonas. Filtros: `category_id`, `district_id`, `search` |
| GET | `/provider/applications` | Mis postulaciones |
| POST | `/provider/service-requests/{id}/apply` | Postular |
| DELETE | `/provider/applications/{id}` | Retirar postulación |
| POST | `/provider/assignments/{id}/start` | Iniciar el trabajo |

### Administrador (`/api/admin/...`)
Dashboard, revisión de trabajadores (aprobar / rechazar / pedir info / suspender),
revisión y descarga de documentos, CRUD de categorías, subcategorías y distritos,
moderación de solicitudes, reportes y suspensión de usuarios.
Todas las rutas están en `routes/api.php`.

## 5. Estructura de carpetas (lo importante)

```
app/Http/Controllers/   <- la lógica de cada endpoint
app/Http/Controllers/Admin/   <- lo del administrador
app/Http/Middleware/EnsureRole.php   <- revisa que el usuario tenga el rol
app/Models/             <- una clase por tabla
database/migrations/    <- crean las tablas
database/seeders/       <- datos iniciales
routes/api.php          <- TODAS las rutas
tests/Feature/          <- pruebas automáticas
```

## 6. Qué falta / limitaciones (para decirlo en la exposición)

- **SMS y correo no se envían de verdad.** En `AuthController` hay un `TODO`
  donde se conectaría un proveedor (Twilio, etc.). En local el código se devuelve en la respuesta.
- No hay "olvidé mi contraseña".
- No hay notificaciones ni chat dentro de la app (el contacto es por teléfono).
- Los estados y precios son simples: no hay pagos.
- Las fotos se guardan en el disco del servidor (`storage/`); en un hosting
  gratuito pueden borrarse al reiniciar.

## 7. Para publicarlo
Cambia en `.env`: `APP_ENV=production`, `APP_DEBUG=false`, la clave del admin,
`CORS_ALLOWED_ORIGINS` con la web del frontend, y usa MySQL/Postgres en vez de SQLite.
Con `APP_ENV=production` deja de devolverse el `debug_code`.
