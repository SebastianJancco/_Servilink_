<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Role extends Model
{
    public const CLIENTE = 'cliente';
    public const TRABAJADOR = 'trabajador';
    public const ADMINISTRADOR = 'administrador';

    protected $fillable = ['name', 'slug', 'description'];

    public function users()
    {
        return $this->belongsToMany(User::class)->withTimestamps();
    }
}
