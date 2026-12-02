<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class CategorySeeder extends Seeder
{
    public function run(): void
    {
        // Mismos oficios y subcategorías que usa registro-solicitud.js.
        // La opción "Otro" del formulario se guarda en service_requests.custom_subcategory.
        $data = [
            'Electricidad' => ['Instalaciones', 'Cortocircuito / apagón', 'Tomacorrientes e interruptores', 'Tablero eléctrico', 'Iluminación', 'Cableado'],
            'Gasfitería' => ['Fuga de agua', 'Desagüe obstruido', 'Instalación de grifería', 'Terma / calentador', 'Tanque / cisterna'],
            'Limpieza' => ['Limpieza general', 'Post-obra', 'Alfombras y muebles', 'Vidrios'],
            'Carpintería' => ['Puertas y ventanas', 'Muebles a medida', 'Reparación de muebles', 'Closets'],
            'Pintura' => ['Interiores', 'Exteriores', 'Impermeabilización', 'Retoques'],
            'Albañilería' => ['Muros y tabiques', 'Pisos y revestimientos', 'Techos', 'Acabados'],
            'Jardinería' => ['Mantenimiento', 'Poda', 'Diseño de jardín', 'Riego'],
            'Reparaciones' => ['Electrodomésticos', 'Cerraduras', 'Pequeños arreglos'],
            'Soporte tecnológico' => ['Computadoras', 'Redes e internet', 'Impresoras', 'Celulares'],
            'Otro' => [],
        ];

        $order = 0;
        foreach ($data as $name => $subs) {
            $category = Category::updateOrCreate(
                ['slug' => Str::slug($name)],
                ['name' => $name, 'is_active' => true, 'sort_order' => $order++]
            );

            foreach ($subs as $sub) {
                $category->subcategories()->updateOrCreate(
                    ['slug' => Str::slug($sub)],
                    ['name' => $sub, 'is_active' => true]
                );
            }
        }
    }
}
