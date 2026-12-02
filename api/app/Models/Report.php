<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Report extends Model
{
    public const PENDIENTE = 'pendiente';
    public const EN_REVISION = 'en_revision';
    public const RESUELTO = 'resuelto';
    public const DESCARTADO = 'descartado';

    protected $fillable = ['reporter_id', 'reportable_type', 'reportable_id', 'reason', 'description', 'status', 'reviewed_by', 'resolution_note'];

    public function reporter()
    {
        return $this->belongsTo(User::class, 'reporter_id');
    }

    public function reportable()
    {
        return $this->morphTo();
    }
}
