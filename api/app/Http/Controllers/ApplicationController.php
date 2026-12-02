<?php

namespace App\Http\Controllers;

use App\Models\Application;
use App\Models\ServiceRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ApplicationController extends Controller
{
    /** Trabajador: postular a una solicitud abierta. */
    public function store(Request $request, ServiceRequest $serviceRequest)
    {
        $data = $request->validate([
            'message' => ['nullable', 'string', 'max:1000'],
            'proposed_price' => ['nullable', 'numeric', 'min:0', 'max:99999999'],
        ]);

        $user = $request->user();

        abort_unless($serviceRequest->isOpen(), 422, 'La solicitud ya no recibe postulaciones.');
        abort_if($serviceRequest->client_id === $user->id, 422, 'No puedes postular a tu propia solicitud.');

        $profile = $user->providerProfile;
        abort_unless($profile && $profile->isApproved() && $profile->is_available, 403, 'Tu perfil no está habilitado para postular.');

        // El UNIQUE(service_request_id, provider_id) es la garantía final; esto da un mensaje claro.
        abort_if(
            Application::where('service_request_id', $serviceRequest->id)->where('provider_id', $user->id)->exists(),
            422,
            'Ya postulaste a esta solicitud.'
        );

        $application = DB::transaction(function () use ($serviceRequest, $user, $data) {
            $app = Application::create($data + [
                'service_request_id' => $serviceRequest->id,
                'provider_id' => $user->id,
                'status' => Application::PENDIENTE,
            ]);

            if ($serviceRequest->status === ServiceRequest::PUBLICADA) {
                $serviceRequest->transitionTo(ServiceRequest::CON_POSTULACIONES, $user->id);
            }

            return $app;
        });

        return response()->json($application, 201);
    }

    /** Cliente dueño: ve quién postuló. Sin teléfonos. */
    public function indexForRequest(Request $request, ServiceRequest $serviceRequest)
    {
        abort_unless($serviceRequest->client_id === $request->user()->id, 403);

        return $serviceRequest->applications()
            ->with(['provider' => fn ($q) => $q->select('id', 'name', 'last_name', 'avatar_path')->with('providerProfile:id,user_id,bio,years_experience,rating_avg,rating_count')])
            ->latest()
            ->get();
    }

    /** Trabajador: sus postulaciones. */
    public function mine(Request $request)
    {
        return $request->user()->applications()
            ->with('serviceRequest:id,title,status,district_id', 'serviceRequest.district:id,name')
            ->latest()
            ->paginate(15);
    }

    public function withdraw(Request $request, Application $application)
    {
        abort_unless($application->provider_id === $request->user()->id, 403);
        abort_unless($application->status === Application::PENDIENTE, 422, 'Solo puedes retirar postulaciones pendientes.');

        $application->update(['status' => Application::RETIRADA]);

        return $application;
    }
}
