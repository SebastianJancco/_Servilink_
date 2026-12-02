<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/** admin-categorias.html */
class CategoryController extends Controller
{
    public function index()
    {
        return Category::with('subcategories')->orderBy('sort_order')->get();
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100', 'unique:categories,name'],
            'description' => ['nullable', 'string', 'max:500'],
            'icon' => ['nullable', 'string', 'max:50'],
            'is_active' => ['boolean'],
            'sort_order' => ['integer', 'min:0'],
        ]);

        return response()->json(Category::create($data + ['slug' => Str::slug($data['name'])]), 201);
    }

    public function update(Request $request, Category $category)
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:100', 'unique:categories,name,'.$category->id],
            'description' => ['nullable', 'string', 'max:500'],
            'icon' => ['nullable', 'string', 'max:50'],
            'is_active' => ['boolean'],
            'sort_order' => ['integer', 'min:0'],
        ]);

        if (isset($data['name'])) {
            $data['slug'] = Str::slug($data['name']);
        }
        $category->update($data);

        return $category;
    }

    /** Si ya tiene solicitudes no se borra: se desactiva para conservar el historial. */
    public function destroy(Category $category)
    {
        if ($category->serviceRequests()->exists()) {
            $category->update(['is_active' => false]);

            return response()->json(['message' => 'La categoría tiene solicitudes; se desactivó en lugar de borrarse.']);
        }

        $category->delete();

        return response()->noContent();
    }
}
