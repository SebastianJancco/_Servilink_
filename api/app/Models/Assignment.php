<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Assignment extends Model
{
    public const COORDINADA = 'coordinada';
    public const EN_PROCESO = 'en_proceso';
    public const FINALIZADA = 'finalizada';
    public const CANCELADA = 'cancelada';

    protected $fillable = [
        'service_request_id', 'application_id', 'client_id', 'provider_id', 'agreed_price',
        'scheduled_at', 'status', 'contact_released_at', 'completed_at',
    ];

    protected $casts = [
        'agreed_price' => 'decimal:2',
        'scheduled_at' => 'datetime',
        'contact_released_at' => 'datetime',
        'completed_at' => 'datetime',
    ];

    public function serviceRequest()
    {
        return $this->belongsTo(ServiceRequest::class);
    }

    public function application()
    {
        return $this->belongsTo(Application::class);
    }

    public function client()
    {
        return $this->belongsTo(User::class, 'client_id');
    }

    public function provider()
    {
        return $this->belongsTo(User::class, 'provider_id');
    }

    public function review()
    {
        return $this->hasOne(Review::class);
    }

    public function involves(User $user): bool
    {
        return in_array($user->id, [$this->client_id, $this->provider_id], true);
    }
}
