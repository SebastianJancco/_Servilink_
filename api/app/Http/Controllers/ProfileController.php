<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/**
 * Perfil del usuario logueado (cualquier rol).
 * El DNI, celular y correo NO se cambian aquí porque están verificados por código.
 */
class ProfileController extends Controller
{
    /** PATCH /api/profile - cambiar datos básicos */
    public function update(Request $request)
    {
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:100'],
            'last_name' => ['sometimes', 'required', 'string', 'max:100'],
            'district_id' => ['sometimes', 'required', 'exists:districts,id'],
            'address' => ['nullable', 'string', 'max:255'],
        ]);

        $user = $request->user();
        $user->update($data);

        return $user->fresh()->load('roles', 'district');
    }

    /** POST /api/profile/avatar (multipart/form-data, campo "avatar") */
    public function avatar(Request $request)
    {
        $request->validate([
            'avatar' => ['required', 'image', 'max:2048'], // hasta 2 MB
        ]);

        $user = $request->user();

        // Borramos la foto anterior para no acumular archivos
        if ($user->avatar_path) {
            Storage::disk('public')->delete($user->avatar_path);
        }

        $user->avatar_path = $request->file('avatar')->store("avatars/{$user->id}", 'public');
        $user->save();

        return response()->json([
            'avatar_path' => $user->avatar_path,
            'avatar_url' => $user->avatar_url,
        ]);
    }

    /** POST /api/profile/password */
    public function changePassword(Request $request)
    {
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user = $request->user();

        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => 'La contraseña actual no es correcta.',
            ]);
        }

        // El modelo User ya encripta la contraseña solo (cast 'hashed')
        $user->update(['password' => $data['password']]);

        // Cerramos las otras sesiones abiertas, menos la actual
        $token = $user->currentAccessToken();
        if ($token instanceof \Laravel\Sanctum\PersonalAccessToken) {
            $user->tokens()->where('id', '!=', $token->id)->delete();
        }

        return response()->json(['message' => 'Contraseña actualizada.']);
    }

    /**
     * PATCH /api/provider/profile (solo trabajador aprobado)
     * Cambiar bio, disponibilidad, teléfono de trabajo y zonas donde atiende.
     */
    public function updateProvider(Request $request)
    {
        $profile = $request->user()->providerProfile;
        abort_unless($profile && $profile->isApproved(), 403, 'Tu perfil de trabajador no está aprobado.');

        $data = $request->validate([
            'bio' => ['nullable', 'string', 'max:1500'],
            'is_available' => ['sometimes', 'boolean'],
            'work_phone' => ['sometimes', 'required', 'string', 'max:20'],
            'emergency_phone' => ['nullable', 'string', 'max:20'],
            'zones' => ['sometimes', 'array', 'min:1'],
            'zones.*' => ['exists:districts,id'],
        ]);

        // "zones" no es una columna: es una relación, se guarda aparte
        $zones = $data['zones'] ?? null;
        unset($data['zones']);

        $profile->update($data);

        if ($zones !== null) {
            $profile->zones()->sync($zones);
        }

        return $profile->fresh()->load('categories', 'zones');
    }
}
