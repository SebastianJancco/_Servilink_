<?php

namespace Database\Seeders;

use App\Models\Role;
use Illuminate\Database\Seeder;

class RoleSeeder extends Seeder
{
    public function run(): void
    {
        $roles = [
            ['name' => 'Cliente', 'slug' => Role::CLIENTE, 'description' => 'Publica solicitudes de servicio'],
            ['name' => 'Trabajador', 'slug' => Role::TRABAJADOR, 'description' => 'Prestador de servicios verificado'],
            ['name' => 'Administrador', 'slug' => Role::ADMINISTRADOR, 'description' => 'Modera y verifica la plataforma'],
        ];

        foreach ($roles as $role) {
            Role::updateOrCreate(['slug' => $role['slug']], $role);
        }
    }
}
