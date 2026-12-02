<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\District;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class DistrictController extends Controller
{
    public function index()
    {
        return District::orderBy('name')->get();
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'province' => ['nullable', 'string', 'max:100'],
        ]);

        return response()->json(District::create($data + ['slug' => Str::slug($data['name']), 'is_active' => true]), 201);
    }

    public function update(Request $request, District $district)
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:100'],
            'province' => ['nullable', 'string', 'max:100'],
            'is_active' => ['boolean'],
        ]);

        if (isset($data['name'])) {
            $data['slug'] = Str::slug($data['name']);
        }
        $district->update($data);

        return $district;
    }
}
