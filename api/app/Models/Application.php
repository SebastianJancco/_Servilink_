<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Application extends Model
{
    public const PENDIENTE = 'pendiente';
    public const ACEPTADA = 'aceptada';
    public const RECHAZADA = 'rechazada';
    public const RETIRADA = 'retirada';

    protected $fillable = ['service_request_id', 'provider_id', 'message', 'proposed_price', 'status'];

    protected $casts = ['proposed_price' => 'decimal:2'];

    public function serviceRequest()
    {
        return $this->belongsTo(ServiceRequest::class);
    }

    public function provider()
    {
        return $this->belongsTo(User::class, 'provider_id');
    }

    public function assignment()
    {
        return $this->hasOne(Assignment::class);
    }
}
