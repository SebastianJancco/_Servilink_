<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Review extends Model
{
    protected $fillable = ['assignment_id', 'service_request_id', 'client_id', 'provider_id', 'rating', 'comment', 'is_visible'];

    protected $casts = ['rating' => 'integer', 'is_visible' => 'boolean'];

    public function assignment()
    {
        return $this->belongsTo(Assignment::class);
    }

    public function client()
    {
        return $this->belongsTo(User::class, 'client_id');
    }

    public function provider()
    {
        return $this->belongsTo(User::class, 'provider_id');
    }
}
