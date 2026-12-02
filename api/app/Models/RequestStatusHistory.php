<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RequestStatusHistory extends Model
{
    protected $fillable = ['service_request_id', 'from_status', 'to_status', 'changed_by', 'note'];

    public function serviceRequest()
    {
        return $this->belongsTo(ServiceRequest::class);
    }

    public function author()
    {
        return $this->belongsTo(User::class, 'changed_by');
    }
}
