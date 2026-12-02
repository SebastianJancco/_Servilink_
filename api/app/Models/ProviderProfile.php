<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class ProviderProfile extends Model
{
    use SoftDeletes;

    public const PENDIENTE = 'pendiente';
    public const INFO_SOLICITADA = 'info_solicitada';
    public const APROBADO = 'aprobado';
    public const RECHAZADO = 'rechazado';
    public const SUSPENDIDO = 'suspendido';

    protected $fillable = [
        'user_id', 'document_type', 'document_number', 'birthdate', 'district_id', 'address',
        'work_phone', 'emergency_phone', 'years_experience', 'certification_type', 'has_epp',
        'references_text', 'bio', 'status', 'rejection_reason', 'is_available',
    ];

    protected $casts = [
        'birthdate' => 'date',
        'has_epp' => 'boolean',
        'is_available' => 'boolean',
        'verified_at' => 'datetime',
        'rating_avg' => 'decimal:2',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function district()
    {
        return $this->belongsTo(District::class);
    }

    public function verifier()
    {
        return $this->belongsTo(User::class, 'verified_by');
    }

    public function documents()
    {
        return $this->hasMany(ProviderDocument::class);
    }

    public function categories()
    {
        return $this->belongsToMany(Category::class, 'provider_categories')->withTimestamps();
    }

    public function zones()
    {
        return $this->belongsToMany(District::class, 'provider_zones')->withTimestamps();
    }

    public function references()
    {
        return $this->hasMany(ProviderReference::class);
    }

    public function portfolioItems()
    {
        return $this->hasMany(PortfolioItem::class);
    }

    public function isApproved(): bool
    {
        return $this->status === self::APROBADO;
    }
}
