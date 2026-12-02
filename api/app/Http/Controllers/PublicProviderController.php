<?php

namespace App\Http\Controllers;

use App\Models\ProviderProfile;
use App\Models\Review;
use Illuminate\Http\Request;

/**
 * Directorio público de trabajadores (trabajadores.html).
 * No hace falta iniciar sesión. Solo se muestran trabajadores APROBADOS.
 */
class PublicProviderController extends Controller
{
    // Columnas que SÍ se pueden mostrar al público.
    // (Nunca mostramos DNI, dirección, teléfonos ni el motivo de rechazo.)
    private const PUBLIC_COLUMNS = [
        'id', 'user_id', 'district_id', 'years_experience', 'certification_type',
        'bio', 'rating_avg', 'rating_count', 'is_available',
    ];

    /**
     * GET /api/providers
     * Filtros opcionales por query string:
     *   ?category_id=1   ?district_id=2   ?search=juan   ?available=1
     */
    public function index(Request $request)
    {
        $query = ProviderProfile::query()
            ->select(self::PUBLIC_COLUMNS)
            ->where('status', ProviderProfile::APROBADO)
            ->with([
                'user:id,name,last_name,avatar_path',
                'district:id,name',
                'categories:id,name',
            ]);

        // Filtro por oficio
        if ($request->filled('category_id')) {
            $categoryId = $request->query('category_id');
            $query->whereHas('categories', function ($q) use ($categoryId) {
                $q->where('categories.id', $categoryId);
            });
        }

        // Filtro por zona donde trabaja
        if ($request->filled('district_id')) {
            $districtId = $request->query('district_id');
            $query->whereHas('zones', function ($q) use ($districtId) {
                $q->where('districts.id', $districtId);
            });
        }

        // Solo los que están disponibles
        if ($request->boolean('available')) {
            $query->where('is_available', true);
        }

        // Búsqueda por nombre o apellido
        if ($request->filled('search')) {
            $text = $request->query('search');
            $query->whereHas('user', function ($q) use ($text) {
                $q->where(function ($w) use ($text) {
                    $w->where('name', 'like', "%{$text}%")
                        ->orWhere('last_name', 'like', "%{$text}%");
                });
            });
        }

        // Los mejor calificados primero
        return $query->orderByDesc('rating_avg')
            ->orderByDesc('rating_count')
            ->paginate(12);
    }

    /**
     * GET /api/providers/{userId}
     * Perfil público de un trabajador (con su portafolio y últimas reseñas).
     * Ojo: se busca por el id del USUARIO, igual que /providers/{userId}/reviews.
     */
    public function show(int $userId)
    {
        $profile = ProviderProfile::query()
            ->select(self::PUBLIC_COLUMNS)
            ->where('user_id', $userId)
            ->where('status', ProviderProfile::APROBADO)
            ->with([
                'user:id,name,last_name,avatar_path',
                'district:id,name',
                'categories:id,name',
                'zones:id,name',
                'portfolioItems',
            ])
            ->firstOrFail();

        $reviews = Review::where('provider_id', $userId)
            ->where('is_visible', true)
            ->with('client:id,name')
            ->latest()
            ->take(5)
            ->get();

        return response()->json(array_merge($profile->toArray(), [
            'recent_reviews' => $reviews,
        ]));
    }
}
