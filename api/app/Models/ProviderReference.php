<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProviderReference extends Model
{
    protected $fillable = ['provider_profile_id', 'name', 'phone', 'relationship', 'is_verified', 'notes'];

    protected $casts = ['is_verified' => 'boolean'];

    public function profile()
    {
        return $this->belongsTo(ProviderProfile::class, 'provider_profile_id');
    }
}
