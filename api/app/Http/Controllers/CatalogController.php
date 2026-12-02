<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\District;

/** Catálogos públicos para llenar los selects del frontend. */
class CatalogController extends Controller
{
    public function districts()
    {
        return District::where('is_active', true)->orderBy('name')->get(['id', 'name', 'slug', 'province']);
    }

    public function categories()
    {
        return Category::where('is_active', true)
            ->with(['subcategories' => fn ($q) => $q->where('is_active', true)->select('id', 'category_id', 'name', 'slug')])
            ->orderBy('sort_order')
            ->get(['id', 'name', 'slug', 'description', 'icon']);
    }
}
