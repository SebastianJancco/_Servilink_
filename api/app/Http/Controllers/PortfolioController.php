<?php

namespace App\Http\Controllers;

use App\Models\PortfolioItem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

/**
 * Portafolio del trabajador: fotos de trabajos que ya hizo.
 * Solo lo usa un trabajador aprobado (rutas con role:trabajador).
 */
class PortfolioController extends Controller
{
    private const MAX_ITEMS = 12;

    /** GET /api/provider/portfolio - mis trabajos publicados */
    public function index(Request $request)
    {
        $profile = $this->myProfile($request);

        return $profile->portfolioItems()->latest()->get();
    }

    /** POST /api/provider/portfolio (multipart/form-data) */
    public function store(Request $request)
    {
        $profile = $this->myProfile($request);

        $data = $request->validate([
            'title' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'image' => ['required', 'image', 'max:4096'], // hasta 4 MB
        ]);

        // Para que nadie llene el servidor de fotos
        abort_if(
            $profile->portfolioItems()->count() >= self::MAX_ITEMS,
            422,
            'Solo puedes tener '.self::MAX_ITEMS.' trabajos en tu portafolio.'
        );

        // Se guarda en el disco "public" para que se pueda ver en la web
        $path = $request->file('image')->store("portfolio/{$profile->id}", 'public');

        $item = $profile->portfolioItems()->create([
            'title' => $data['title'],
            'description' => $data['description'] ?? null,
            'image_path' => $path,
        ]);

        return response()->json($item, 201);
    }

    /** DELETE /api/provider/portfolio/{item} */
    public function destroy(Request $request, PortfolioItem $item)
    {
        $profile = $this->myProfile($request);

        // Solo puedes borrar tus propias fotos
        abort_unless($item->provider_profile_id === $profile->id, 403);

        Storage::disk('public')->delete($item->image_path);
        $item->delete();

        return response()->noContent();
    }

    /** Devuelve el perfil del trabajador logueado (debe estar aprobado). */
    private function myProfile(Request $request)
    {
        $profile = $request->user()->providerProfile;

        abort_unless($profile && $profile->isApproved(), 403, 'Tu perfil de trabajador no está aprobado.');

        return $profile;
    }
}
