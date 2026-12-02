<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ServiceRequestPhoto extends Model
{
    protected $fillable = ['service_request_id', 'file_path', 'original_name', 'mime_type', 'size', 'sort_order'];

    protected $appends = ['url'];

    public function serviceRequest()
    {
        return $this->belongsTo(ServiceRequest::class);
    }

    public function getUrlAttribute(): string
    {
        return asset('storage/'.$this->file_path);
    }
}
