<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class District extends Model
{
    protected $fillable = ['name', 'slug', 'province', 'is_active'];

    protected $casts = ['is_active' => 'boolean'];

    public function serviceRequests()
    {
        return $this->hasMany(ServiceRequest::class);
    }

    public function providerProfiles()
    {
        return $this->belongsToMany(ProviderProfile::class, 'provider_zones')->withTimestamps();
    }
}
