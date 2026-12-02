<?php

namespace App\Http\Controllers;

use App\Models\ProviderProfile;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/** "Conviértete en trabajador" (registro-trabajador.html): crea el perfil en estado pendiente. */
class ProviderOnboardingController extends Controller
{
    private const REQUIRED_DOCS = ['dni_front', 'dni_back', 'selfie'];
    private const OPTIONAL_DOCS = ['background', 'training', 'risk_license', 'portfolio'];

    public function store(Request $request)
    {
        $user = $request->user();

        $existing = $user->providerProfile;
        abort_if($existing && $existing->status !== ProviderProfile::INFO_SOLICITADA && $existing->status !== ProviderProfile::RECHAZADO,
            422, 'Ya tienes una postulación en curso o aprobada.');

        $data = $request->validate([
            'document_type' => ['required', Rule::in(['DNI', 'CE', 'Pasaporte'])],
            'document_number' => ['required', 'string', 'max:30'],
            'birthdate' => ['required', 'date', 'before:-18 years'],
            'district_id' => ['required', 'exists:districts,id'],
            'address' => ['nullable', 'string', 'max:255'],
            'work_phone' => ['required', 'string', 'max:20'],
            'emergency_phone' => ['nullable', 'string', 'max:20'],
            'years_experience' => ['required', 'integer', 'between:0,60'],
            'certification_type' => ['required', Rule::in(['certificacion', 'especialista', 'no'])],
            'has_epp' => ['boolean'],
            'bio' => ['nullable', 'string', 'max:1500'],
            'categories' => ['required', 'array', 'min:1'],
            'categories.*' => ['exists:categories,id'],
            'zones' => ['required', 'array', 'min:1'],
            'zones.*' => ['exists:districts,id'],
            'references' => ['nullable', 'array', 'max:3'],
            'references.*.name' => ['required_with:references', 'string', 'max:120'],
            'references.*.phone' => ['nullable', 'string', 'max:20'],
            'references.*.relationship' => ['nullable', 'string', 'max:60'],
            // Documentos: JPG/PNG/PDF, 5 MB
            ...collect(self::REQUIRED_DOCS)->mapWithKeys(fn ($d) => ["documents.$d" => ['required', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120']])->all(),
            ...collect(self::OPTIONAL_DOCS)->mapWithKeys(fn ($d) => ["documents.$d" => ['nullable', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120']])->all(),
        ]);

        $profile = DB::transaction(function () use ($request, $user, $data, $existing) {
            $fields = collect($data)->only([
                'document_type', 'document_number', 'birthdate', 'district_id', 'address', 'work_phone',
                'emergency_phone', 'years_experience', 'certification_type', 'has_epp', 'bio',
            ])->all();

            $profile = ProviderProfile::updateOrCreate(
                ['user_id' => $user->id],
                $fields + ['status' => ProviderProfile::PENDIENTE, 'rejection_reason' => null]
            );

            $profile->categories()->sync($data['categories']);
            $profile->zones()->sync($data['zones']);

            $profile->references()->delete();
            foreach ($data['references'] ?? [] as $ref) {
                $profile->references()->create($ref);
            }

            foreach ($request->file('documents', []) as $type => $file) {
                // Al reenviar un tipo de documento se reemplaza el anterior.
                $profile->documents()->where('type', $type)->delete();
                $profile->documents()->create([
                    'type' => $type,
                    // Disco privado: los documentos de identidad NO deben ser públicos.
                    'file_path' => $file->store("provider-documents/{$profile->id}", 'local'),
                    'original_name' => $file->getClientOriginalName(),
                    'mime_type' => $file->getMimeType(),
                    'size' => $file->getSize(),
                    'status' => 'pendiente',
                ]);
            }

            return $profile;
        });

        return response()->json($profile->load('categories', 'zones', 'references', 'documents'), 201);
    }

    public function show(Request $request)
    {
        $profile = $request->user()->providerProfile;
        abort_unless($profile, 404, 'Aún no enviaste tu postulación.');

        return $profile->load('categories', 'zones', 'references', 'documents');
    }
}
