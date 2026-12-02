<?php

namespace App\Http\Controllers;

use App\Models\Application;
use App\Models\Assignment;
use App\Models\ServiceRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AssignmentController extends Controller
{
    /** Cliente acepta una postulación → se crea la asignación y se libera el contacto. */
    public function accept(Request $request, Application $application)
    {
        $data = $request->validate([
            'scheduled_at' => ['nullable', 'date', 'after:now'],
            'agreed_price' => ['nullable', 'numeric', 'min:0', 'max:99999999'],
        ]);

        $assignment = DB::transaction(function () use ($request, $application, $data) {
            // Bloqueo para evitar dos aceptaciones simultáneas sobre la misma solicitud.
            $sr = ServiceRequest::whereKey($application->service_request_id)->lockForUpdate()->firstOrFail();

            abort_unless($sr->client_id === $request->user()->id, 403);
            abort_unless($sr->isOpen(), 422, 'La solicitud ya no está abierta.');
            abort_unless($application->status === Application::PENDIENTE, 422, 'La postulación ya no está pendiente.');

            $application->update(['status' => Application::ACEPTADA]);
            $sr->applications()->where('id', '!=', $application->id)
                ->whereIn('status', [Application::PENDIENTE])
                ->update(['status' => Application::RECHAZADA]);

            $assignment = Assignment::create([
                'service_request_id' => $sr->id,
                'application_id' => $application->id,
                'client_id' => $sr->client_id,
                'provider_id' => $application->provider_id,
                'agreed_price' => $data['agreed_price'] ?? $application->proposed_price,
                'scheduled_at' => $data['scheduled_at'] ?? null,
                'status' => Assignment::COORDINADA,
                'contact_released_at' => now(),
            ]);

            $sr->transitionTo(ServiceRequest::ASIGNADA, $request->user()->id);

            return $assignment;
        });

        return response()->json($this->withContact($assignment), 201);
    }

    /** Cliente o trabajador involucrado: ven la asignación y el contacto de la otra parte. */
    public function show(Request $request, Assignment $assignment)
    {
        abort_unless($assignment->involves($request->user()), 403);

        return $this->withContact($assignment);
    }

    /** Trabajador/cliente: mis asignaciones. */
    public function mine(Request $request)
    {
        $id = $request->user()->id;

        return Assignment::where(fn ($q) => $q->where('client_id', $id)->orWhere('provider_id', $id))
            ->with('serviceRequest:id,title,status')
            ->latest()
            ->paginate(15);
    }

    public function start(Request $request, Assignment $assignment)
    {
        abort_unless($assignment->provider_id === $request->user()->id, 403);
        abort_unless($assignment->status === Assignment::COORDINADA, 422);

        $assignment->update(['status' => Assignment::EN_PROCESO]);

        return $assignment;
    }

    /** El cliente confirma que el servicio terminó. */
    public function complete(Request $request, Assignment $assignment)
    {
        abort_unless($assignment->client_id === $request->user()->id, 403);
        abort_unless(in_array($assignment->status, [Assignment::COORDINADA, Assignment::EN_PROCESO], true), 422);

        DB::transaction(function () use ($assignment, $request) {
            $assignment->update(['status' => Assignment::FINALIZADA, 'completed_at' => now()]);
            $assignment->serviceRequest->transitionTo(ServiceRequest::FINALIZADA, $request->user()->id);
        });

        return $assignment->fresh();
    }

    private function withContact(Assignment $assignment): Assignment
    {
        $assignment->load(
            'serviceRequest',
            'client:id,name,last_name,phone',
            'provider:id,name,last_name,phone'
        );
        $assignment->serviceRequest->makeVisible('contact_phone');

        return $assignment;
    }
}
