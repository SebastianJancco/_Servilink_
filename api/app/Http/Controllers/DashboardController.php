<?php

namespace App\Http\Controllers;

use App\Models\Application;
use App\Models\Assignment;
use App\Models\Review;
use App\Models\ServiceRequest;
use Illuminate\Http\Request;

/** Números y listas cortas para los paneles (cliente-panel y trabajador-panel). */
class DashboardController extends Controller
{
    /** GET /api/client/dashboard */
    public function client(Request $request)
    {
        $id = $request->user()->id;

        // Cuántas solicitudes tengo en cada estado: ['publicada' => 2, 'finalizada' => 1, ...]
        $porEstado = ServiceRequest::where('client_id', $id)
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        // Postulaciones que aún no respondí (de mis solicitudes)
        $postulacionesPendientes = Application::where('status', Application::PENDIENTE)
            ->whereHas('serviceRequest', function ($q) use ($id) {
                $q->where('client_id', $id);
            })
            ->count();

        $serviciosActivos = Assignment::where('client_id', $id)
            ->whereIn('status', [Assignment::COORDINADA, Assignment::EN_PROCESO])
            ->count();

        $ultimas = ServiceRequest::where('client_id', $id)
            ->with('category:id,name')
            ->withCount('applications')
            ->latest()
            ->take(5)
            ->get();

        return [
            'requests_total' => $porEstado->sum(),
            'requests_by_status' => $porEstado,
            'pending_applications' => $postulacionesPendientes,
            'active_services' => $serviciosActivos,
            'latest_requests' => $ultimas,
        ];
    }

    /** GET /api/provider/dashboard */
    public function provider(Request $request)
    {
        $user = $request->user();
        $profile = $user->providerProfile;

        $postulaciones = Application::where('provider_id', $user->id)
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $enCurso = Assignment::where('provider_id', $user->id)
            ->whereIn('status', [Assignment::COORDINADA, Assignment::EN_PROCESO])
            ->count();

        $terminados = Assignment::where('provider_id', $user->id)
            ->where('status', Assignment::FINALIZADA)
            ->count();

        // Solicitudes nuevas que encajan con mis oficios y mis zonas (igual que el feed)
        $oportunidades = 0;
        if ($profile) {
            $oportunidades = ServiceRequest::whereIn('status', ServiceRequest::ABIERTAS)
                ->whereIn('category_id', $profile->categories()->pluck('categories.id'))
                ->whereIn('district_id', $profile->zones()->pluck('districts.id'))
                ->count();
        }

        $ultimasResenas = Review::where('provider_id', $user->id)
            ->where('is_visible', true)
            ->with('client:id,name')
            ->latest()
            ->take(3)
            ->get();

        return [
            'rating_avg' => $profile?->rating_avg,
            'rating_count' => $profile?->rating_count,
            'is_available' => $profile?->is_available,
            'applications_by_status' => $postulaciones,
            'active_jobs' => $enCurso,
            'completed_jobs' => $terminados,
            'open_opportunities' => $oportunidades,
            'latest_reviews' => $ultimasResenas,
        ];
    }
}
