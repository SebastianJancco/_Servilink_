<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;

class UserController extends Controller
{
    public function index(Request $request)
    {
        $usuarios = User::query()
            ->with(['roles:id,slug', 'district:id,name'])
            ->select('id', 'name', 'last_name', 'email', 'phone', 'dni', 'status', 'district_id', 'created_at')
            ->latest()
            ->paginate(50);

        return response()->json($usuarios);
    }
}
