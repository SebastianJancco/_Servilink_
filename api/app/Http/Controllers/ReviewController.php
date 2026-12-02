<?php

namespace App\Http\Controllers;

use App\Models\Assignment;
use App\Models\ProviderProfile;
use App\Models\Review;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReviewController extends Controller
{
    /** Cliente valora un servicio finalizado (una sola vez por asignación). */
    public function store(Request $request, Assignment $assignment)
    {
        abort_unless($assignment->client_id === $request->user()->id, 403);
        abort_unless($assignment->status === Assignment::FINALIZADA, 422, 'Solo puedes valorar servicios finalizados.');
        abort_if($assignment->review()->exists(), 422, 'Este servicio ya fue valorado.');

        $data = $request->validate([
            'rating' => ['required', 'integer', 'between:1,5'],
            'comment' => ['nullable', 'string', 'max:1000'],
        ]);

        $review = DB::transaction(function () use ($assignment, $data) {
            $review = Review::create($data + [
                'assignment_id' => $assignment->id,
                'service_request_id' => $assignment->service_request_id,
                'client_id' => $assignment->client_id,
                'provider_id' => $assignment->provider_id,
                'is_visible' => true,
            ]);

            $stats = Review::where('provider_id', $assignment->provider_id)
                ->where('is_visible', true)
                ->selectRaw('AVG(rating) as avg_rating, COUNT(*) as total')
                ->first();

            ProviderProfile::where('user_id', $assignment->provider_id)->update([
                'rating_avg' => round((float) $stats->avg_rating, 2),
                'rating_count' => $stats->total,
            ]);

            return $review;
        });

        return response()->json($review, 201);
    }

    /** Público: valoraciones visibles de un trabajador. */
    public function forProvider(int $userId)
    {
        return Review::where('provider_id', $userId)
            ->where('is_visible', true)
            ->with('client:id,name')
            ->latest()
            ->paginate(15);
    }
}
