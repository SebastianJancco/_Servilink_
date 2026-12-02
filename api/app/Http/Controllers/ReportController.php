<?php

namespace App\Http\Controllers;

use App\Models\ProviderProfile;
use App\Models\Report;
use App\Models\ServiceRequest;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ReportController extends Controller
{
    /** Cualquier usuario autenticado puede reportar una solicitud o un perfil. */
    public function store(Request $request)
    {
        $data = $request->validate([
            'type' => ['required', Rule::in(['service_request', 'provider_profile'])],
            'id' => ['required', 'integer'],
            'reason' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:2000'],
        ]);

        $class = $data['type'] === 'service_request' ? ServiceRequest::class : ProviderProfile::class;
        $target = $class::findOrFail($data['id']);

        $report = Report::create([
            'reporter_id' => $request->user()->id,
            'reportable_type' => $target->getMorphClass(),
            'reportable_id' => $target->getKey(),
            'reason' => $data['reason'],
            'description' => $data['description'] ?? null,
            'status' => Report::PENDIENTE,
        ]);

        return response()->json($report, 201);
    }
}
