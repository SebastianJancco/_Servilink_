<?php

namespace Database\Seeders;

use App\Models\District;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class DistrictSeeder extends Seeder
{
    public function run(): void
    {
        // Cusco Metropolitano; ajusta la lista a la que use tu frontend.
        $districts = ['Cusco', 'Wanchaq', 'Santiago', 'San Sebastián', 'San Jerónimo', 'Saylla'];

        foreach ($districts as $name) {
            District::updateOrCreate(
                ['slug' => Str::slug($name)],
                ['name' => $name, 'province' => 'Cusco', 'is_active' => true]
            );
        }
    }
}
