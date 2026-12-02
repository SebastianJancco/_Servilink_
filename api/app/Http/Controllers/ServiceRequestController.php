<?php

namespace App\Http\Controllers;

use App\Models\Role;
use App\Models\ServiceRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class ServiceRequestController extends Controller
{
    /** Cliente: sus propias solicitudes. */
    public function mine(Request $request)
    {
        return $request->user()->serviceRequests()
            ->when($request->query('status'), fn ($q, $status) => $q->where('status', $status))
            ->with('category:id,name', 'district:id,name')
            ->withCount('applications')
            ->latest()
            ->paginate(15);
    }

    /** Cliente: publicar solicitud (registro-solicitud.html). */
    public function store(Request $request)
    {
        $data = $request->validate([
            'category_id' => ['required', 'exists:categories,id'],
            'subcategory_id' => ['nullable', 'exists:subcategories,id'],
            'custom_subcategory' => ['nullable', 'string', 'max:120'],
            'title' => ['required', 'string', 'max:150'],
            'description' => ['required', 'string', 'max:3000'],
            'district_id' => ['required', 'exists:districts,id'],
            'reference' => ['nullable', 'string', 'max:255'],
            'available_from' => ['nullable', 'date', 'after_or_equal:today'],
            'available_to' => ['nullable', 'date', 'after_or_equal:available_from'],
            'time_from' => ['nullable', 'date_format:H:i'],
            'time_to' => ['nullable', 'date_format:H:i'],
            'budget' => ['nullable', 'numeric', 'min:0', 'max:99999999'],
            'contact_phone' => ['nullable', 'string', 'max:20'],
            'photos' => ['nullable', 'array', 'max:5'],
            'photos.*' => ['image', 'max:4096'],
        ]);

        $serviceRequest = DB::transaction(function () use ($request, $data) {
            $sr = ServiceRequest::create(
                collect($data)->except('photos')->all() + [
                    'client_id' => $request->user()->id,
                    'status' => ServiceRequest::PUBLICADA,
                    'published_at' => now(),
                ]
            );

            foreach ($request->file('photos', []) as $i => $file) {
                $sr->photos()->create([
                    'file_path' => $file->store("service-requests/{$sr->id}", 'public'),
                    'original_name' => $file->getClientOriginalName(),
                    'mime_type' => $file->getMimeType(),
                    'size' => $file->getSize(),
                    'sort_order' => $i,
                ]);
            }

            $sr->histories()->create([
                'from_status' => null,
                'to_status' => ServiceRequest::PUBLICADA,
                'changed_by' => $request->user()->id,
            ]);

            return $sr;
        });

        return response()->json($serviceRequest->load('photos', 'category', 'district'), 201);
    }

    /**
     * Cliente: edita su solicitud.
     * Solo se puede mientras esté "publicada" (nadie ha postulado todavía),
     * para no cambiarle las reglas a un trabajador que ya postuló.
     */
    public function update(Request $request, ServiceRequest $serviceRequest)
    {
        abort_unless($serviceRequest->client_id === $request->user()->id, 403);
        abort_unless(
            $serviceRequest->status === ServiceRequest::PUBLICADA,
            422,
            'Solo puedes editar una solicitud que aún no tiene postulaciones.'
        );

        $data = $request->validate([
            'category_id' => ['sometimes', 'exists:categories,id'],
            'subcategory_id' => ['nullable', 'exists:subcategories,id'],
            'custom_subcategory' => ['nullable', 'string', 'max:120'],
            'title' => ['sometimes', 'string', 'max:150'],
            'description' => ['sometimes', 'string', 'max:3000'],
            'district_id' => ['sometimes', 'exists:districts,id'],
            'reference' => ['nullable', 'string', 'max:255'],
            'available_from' => ['nullable', 'date', 'after_or_equal:today'],
            'available_to' => ['nullable', 'date', 'after_or_equal:available_from'],
            'time_from' => ['nullable', 'date_format:H:i'],
            'time_to' => ['nullable', 'date_format:H:i'],
            'budget' => ['nullable', 'numeric', 'min:0', 'max:99999999'],
            'contact_phone' => ['nullable', 'string', 'max:20'],
        ]);

        $serviceRequest->update($data);

        return $serviceRequest->fresh()->load('photos', 'category', 'district');
    }

    /** Trabajador aprobado: solicitudes abiertas en sus categorías y zonas. */
    public function feed(Request $request)
    {
        $profile = $request->user()->providerProfile;
        $categoryIds = $profile->categories()->pluck('categories.id');
        $districtIds = $profile->zones()->pluck('districts.id');

        return ServiceRequest::whereIn('status', ServiceRequest::ABIERTAS)
            ->whereIn('category_id', $categoryIds)
            ->whereIn('district_id', $districtIds)
            // Filtros opcionales: ?category_id=1  ?district_id=2  ?search=fuga
            ->when($request->query('category_id'), fn ($q, $id) => $q->where('category_id', $id))
            ->when($request->query('district_id'), fn ($q, $id) => $q->where('district_id', $id))
            ->when($request->query('search'), fn ($q, $text) => $q->where('title', 'like', "%{$text}%"))
            ->with('category:id,name', 'district:id,name', 'client:id,name')
            ->withCount('applications')
            ->latest('published_at')
            ->paginate(15);
    }

    public function show(Request $request, ServiceRequest $serviceRequest)
    {
        $user = $request->user();
        $isOwner = $serviceRequest->client_id === $user->id;
        $isAdmin = $user->hasRole(Role::ADMINISTRADOR) && $user->tokenCan(Role::ADMINISTRADOR);
        $isProvider = $user->hasRole(Role::TRABAJADOR) && $user->tokenCan(Role::TRABAJADOR);

        abort_unless($isOwner || $isAdmin || ($isProvider && $serviceRequest->isOpen()) || $this->isAssignedProvider($serviceRequest, $user->id), 403);

        $serviceRequest->load('photos', 'category', 'subcategory', 'district', 'assignment');

        // Privacidad: el teléfono solo se libera si existe una asignación y eres parte de ella.
        $assignment = $serviceRequest->assignment;
        if ($assignment && $assignment->contact_released_at && $assignment->involves($user)) {
            $serviceRequest->makeVisible('contact_phone');
        }

        return $serviceRequest;
    }

    /** Cliente: cancela su solicitud (solo si aún no está finalizada/cancelada). */
    public function cancel(Request $request, ServiceRequest $serviceRequest)
    {
        abort_unless($serviceRequest->client_id === $request->user()->id, 403);
        abort_if(in_array($serviceRequest->status, [ServiceRequest::FINALIZADA, ServiceRequest::CANCELADA], true), 422, 'La solicitud ya no se puede cancelar.');

        DB::transaction(function () use ($serviceRequest, $request) {
            $serviceRequest->applications()->whereIn('status', ['pendiente', 'aceptada'])->update(['status' => 'rechazada']);
            $serviceRequest->assignment?->update(['status' => 'cancelada']);
            $serviceRequest->transitionTo(ServiceRequest::CANCELADA, $request->user()->id, $request->input('note'));
        });

        return $serviceRequest->fresh();
    }

    private function isAssignedProvider(ServiceRequest $sr, int $userId): bool
    {
        return $sr->assignment()->where('provider_id', $userId)->exists();
    }
}
