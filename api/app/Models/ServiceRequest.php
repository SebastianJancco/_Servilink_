<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class ServiceRequest extends Model
{
    use SoftDeletes;

    public const PUBLICADA = 'publicada';
    public const CON_POSTULACIONES = 'con_postulaciones';
    public const ASIGNADA = 'asignada';
    public const FINALIZADA = 'finalizada';
    public const CANCELADA = 'cancelada';
    public const RETIRADA = 'retirada';

    /** Estados en los que un prestador todavía puede postular. */
    public const ABIERTAS = [self::PUBLICADA, self::CON_POSTULACIONES];

    protected $fillable = [
        'client_id', 'category_id', 'subcategory_id', 'custom_subcategory', 'title', 'description',
        'district_id', 'reference', 'available_from', 'available_to', 'time_from', 'time_to',
        'budget', 'contact_phone', 'status', 'published_at',
    ];

    /** El teléfono solo se expone cuando existe una asignación (ver ServiceRequestController@show). */
    protected $hidden = ['contact_phone'];

    protected $casts = [
        'available_from' => 'date',
        'available_to' => 'date',
        'budget' => 'decimal:2',
        'published_at' => 'datetime',
        'assigned_at' => 'datetime',
        'completed_at' => 'datetime',
        'cancelled_at' => 'datetime',
    ];

    public function client()
    {
        return $this->belongsTo(User::class, 'client_id');
    }

    public function category()
    {
        return $this->belongsTo(Category::class);
    }

    public function subcategory()
    {
        return $this->belongsTo(Subcategory::class);
    }

    public function district()
    {
        return $this->belongsTo(District::class);
    }

    public function photos()
    {
        return $this->hasMany(ServiceRequestPhoto::class)->orderBy('sort_order');
    }

    public function applications()
    {
        return $this->hasMany(Application::class);
    }

    public function assignment()
    {
        return $this->hasOne(Assignment::class);
    }

    public function histories()
    {
        return $this->hasMany(RequestStatusHistory::class);
    }

    public function isOpen(): bool
    {
        return in_array($this->status, self::ABIERTAS, true);
    }

    /** Cambia de estado y deja rastro en request_status_histories. */
    public function transitionTo(string $to, ?int $by = null, ?string $note = null): void
    {
        $from = $this->status;

        $this->status = $to;
        $now = now();
        match ($to) {
            self::ASIGNADA => $this->assigned_at = $now,
            self::FINALIZADA => $this->completed_at = $now,
            self::CANCELADA => $this->cancelled_at = $now,
            default => null,
        };
        $this->save();

        $this->histories()->create([
            'from_status' => $from,
            'to_status' => $to,
            'changed_by' => $by,
            'note' => $note,
        ]);
    }
}
