<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminAction;
use App\Models\ProviderDocument;
use App\Models\ProviderProfile;
use App\Models\Role;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/** Revisión KYC (admin-solicitudes.html / admin-trabajadores.html). */
class ProviderReviewController extends Controller
{
    public function index(Request $request)
    {
        return ProviderProfile::query()
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->with('user:id,name,last_name,email', 'categories:id,name')
            ->latest()
            ->paginate(20);
    }

    public function show(ProviderProfile $profile)
    {
        return $profile->load('user', 'district', 'categories', 'zones', 'references', 'documents');
    }

    public function approve(Request $request, ProviderProfile $profile)
    {
        abort_unless(in_array($profile->status, [ProviderProfile::PENDIENTE, ProviderProfile::INFO_SOLICITADA, ProviderProfile::SUSPENDIDO], true), 422, 'Estado no válido para aprobar.');

        DB::transaction(function () use ($request, $profile) {
            $profile->update([
                'status' => ProviderProfile::APROBADO,
                'rejection_reason' => null,
                'verified_at' => now(),
                'verified_by' => $request->user()->id,
            ]);
            $profile->user->assignRole(Role::TRABAJADOR);
            AdminAction::log($request->user(), 'provider.approve', $profile);
        });

        return $profile->fresh();
    }

    public function reject(Request $request, ProviderProfile $profile)
    {
        $data = $request->validate(['reason' => ['required', 'string', 'max:1000']]);

        $profile->update(['status' => ProviderProfile::RECHAZADO, 'rejection_reason' => $data['reason']]);
        AdminAction::log($request->user(), 'provider.reject', $profile, $data['reason']);

        return $profile->fresh();
    }

    public function requestInfo(Request $request, ProviderProfile $profile)
    {
        $data = $request->validate(['note' => ['required', 'string', 'max:1000']]);

        $profile->update(['status' => ProviderProfile::INFO_SOLICITADA, 'rejection_reason' => $data['note']]);
        AdminAction::log($request->user(), 'provider.request_info', $profile, $data['note']);

        return $profile->fresh();
    }

    public function suspend(Request $request, ProviderProfile $profile)
    {
        $data = $request->validate(['reason' => ['required', 'string', 'max:1000']]);

        $profile->update(['status' => ProviderProfile::SUSPENDIDO, 'rejection_reason' => $data['reason']]);
        AdminAction::log($request->user(), 'provider.suspend', $profile, $data['reason']);

        return $profile->fresh();
    }

    public function reviewDocument(Request $request, ProviderDocument $document)
    {
        $data = $request->validate([
            'status' => ['required', 'in:valido,invalido'],
            'review_note' => ['nullable', 'string', 'max:500'],
        ]);

        $document->update($data + ['reviewed_by' => $request->user()->id, 'reviewed_at' => now()]);

        return $document;
    }

    /** Descarga protegida: los documentos están en disco privado. */
    public function downloadDocument(ProviderDocument $document)
    {
        abort_unless(Storage::disk('local')->exists($document->file_path), 404);

        return Storage::disk('local')->download($document->file_path, $document->original_name);
    }
}
