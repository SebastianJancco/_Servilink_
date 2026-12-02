<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Uso: ->middleware('role:administrador')
 * Exige que el usuario tenga el rol Y que el token se haya emitido
 * al iniciar sesión con ese rol (login por rol, como en login.html).
 */
class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user) {
            abort(401, 'No autenticado.');
        }

        foreach ($roles as $role) {
            if ($user->hasRole($role) && $user->tokenCan($role)) {
                return $next($request);
            }
        }

        abort(403, 'No tienes permiso para esta acción.');
    }
}
