<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminAction;
use App\Models\Report;
use App\Models\ServiceRequest;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ModerationController extends Controller
{
    /** Resumen para admin.html */
    public function dashboard()
    {
        return [
            'providers_pending' => \App\Models\ProviderProfile::where('status', 'pendiente')->count(),
            'providers_approved' => \App\Models\ProviderProfile::where('status', 'aprobado')->count(),
            'requests_open' => ServiceRequest::whereIn('status', ServiceRequest::ABIERTAS)->count(),
            'requests_total' => ServiceRequest::count(),
            'reports_pending' => Report::where('status', 'pendiente')->count(),
            'clients' => User::whereHas('roles', fn ($q) => $q->where('slug', 'cliente'))->count(),
        ];
    }

    public function requests(Request $request)
    {
        return ServiceRequest::query()
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->with('client:id,name,last_name', 'category:id,name', 'district:id,name')
            ->latest()
            ->paginate(20);
    }

    /** Retira una solicitud inapropiada. */
    public function retireRequest(Request $request, ServiceRequest $serviceRequest)
    {
        $data = $request->validate(['note' => ['required', 'string', 'max:1000']]);

        DB::transaction(function () use ($request, $serviceRequest, $data) {
            $serviceRequest->update(['moderated_by' => $request->user()->id, 'moderation_note' => $data['note']]);
            $serviceRequest->applications()->whereIn('status', ['pendiente'])->update(['status' => 'rechazada']);
            $serviceRequest->transitionTo(ServiceRequest::RETIRADA, $request->user()->id, $data['note']);
            AdminAction::log($request->user(), 'request.retire', $serviceRequest, $data['note']);
        });

        return $serviceRequest->fresh();
    }

    public function reports(Request $request)
    {
        return Report::query()
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->with('reporter:id,name,last_name', 'reportable')
            ->latest()
            ->paginate(20);
    }

    public function resolveReport(Request $request, Report $report)
    {
        $data = $request->validate([
            'status' => ['required', 'in:en_revision,resuelto,descartado'],
            'resolution_note' => ['nullable', 'string', 'max:1000'],
        ]);

        $report->update($data + ['reviewed_by' => $request->user()->id]);
        AdminAction::log($request->user(), 'report.'.$data['status'], $report, $data['resolution_note'] ?? null);

        return $report;
    }

    public function suspendUser(Request $request, User $user)
    {
        abort_if($user->id === $request->user()->id, 422, 'No puedes suspenderte a ti mismo.');
        $data = $request->validate(['reason' => ['required', 'string', 'max:1000']]);

        $user->update(['status' => 'suspendido']);
        $user->tokens()->delete(); // cierra todas sus sesiones
        AdminAction::log($request->user(), 'user.suspend', $user, $data['reason']);

        return $user->only('id', 'status');
    }
}
