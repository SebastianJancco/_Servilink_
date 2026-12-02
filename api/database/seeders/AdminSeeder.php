<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::firstOrCreate(
            ['email' => env('ADMIN_EMAIL', 'admin@servilink.test')],
            [
                'name' => 'Administrador',
                'last_name' => 'Servilink',
                'password' => env('ADMIN_PASSWORD', 'CambiaEsto123!'), // el cast 'hashed' la encripta
                'status' => 'activo',
                'email_verified_at' => now(),
            ]
        );

        $admin->assignRole(Role::ADMINISTRADOR);
    }
}
