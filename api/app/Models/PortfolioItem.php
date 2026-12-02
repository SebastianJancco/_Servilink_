<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PortfolioItem extends Model
{
    protected $fillable = ['provider_profile_id', 'title', 'description', 'image_path'];

    // Hace que el JSON incluya "url" con la dirección completa de la imagen.
    protected $appends = ['url'];

    public function profile()
    {
        return $this->belongsTo(ProviderProfile::class, 'provider_profile_id');
    }

    public function getUrlAttribute(): string
    {
        return asset('storage/'.$this->image_path);
    }
}
