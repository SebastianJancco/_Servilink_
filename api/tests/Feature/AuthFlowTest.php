<?php

namespace Tests\Feature;

use App\Models\District;
use App\Models\User;
use App\Models\VerificationCode;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuthFlowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(); // roles, distritos, categorías y administrador
    }

    private function payload(array $override = []): array
    {
        return array_merge([
            'name' => 'Juan',
            'last_name' => 'Prueba',
            'email' => 'cliente@servilink.test',
            'password' => 'Cliente12345',
            'password_confirmation' => 'Cliente12345',
            'phone' => '987654321',
            'dni' => '12345678',
            'birthdate' => '2000-01-15',
            'district_id' => District::first()->id,
        ], $override);
    }

    /** Simula que el celular ya se verificó con el código SMS. */
    private function verifyPhone(string $phone): void
    {
        VerificationCode::create([
            'destination' => $phone,
            'channel' => 'sms',
            'code_hash' => Hash::make('123456'),
            'expires_at' => now()->addMinutes(5),
            'used_at' => now(),
        ]);
    }

    private function registerClient(): void
    {
        $this->verifyPhone('987654321');
        $this->postJson('/api/auth/register/client', $this->payload())->assertCreated();
    }

    /** Paso 1 del login; en pruebas no se devuelve el código, así que se fija uno conocido. */
    private function startLogin(string $login, string $password, string $role): int
    {
        $challenge = $this->postJson('/api/auth/login', [
            'login' => $login, 'password' => $password, 'role' => $role,
        ])->assertOk()->json('challenge');

        VerificationCode::findOrFail($challenge)->update(['code_hash' => Hash::make('123456')]);

        return $challenge;
    }

    public function test_registro_exige_celular_verificado(): void
    {
        $this->postJson('/api/auth/register/client', $this->payload())
            ->assertStatus(422)
            ->assertJsonValidationErrors('phone');

        $this->assertDatabaseMissing('users', ['email' => 'cliente@servilink.test']);
    }

    public function test_registro_de_cliente_con_celular_verificado(): void
    {
        $this->registerClient();

        $user = User::where('email', 'cliente@servilink.test')->firstOrFail();
        $this->assertTrue($user->hasRole('cliente'));
        $this->assertNotNull($user->phone_verified_at);
        $this->assertNotSame('Cliente12345', $user->password); // se guarda encriptada
    }

    public function test_disponibilidad_detecta_dni_repetido(): void
    {
        $this->postJson('/api/auth/check-availability', [
            'email' => 'nuevo@servilink.test', 'phone' => '911111111', 'dni' => '12345678',
        ])->assertOk();

        $this->registerClient();

        $this->postJson('/api/auth/check-availability', [
            'email' => 'nuevo@servilink.test', 'phone' => '911111111', 'dni' => '12345678',
        ])->assertStatus(422)->assertJsonValidationErrors('dni');
    }

    public function test_login_es_en_dos_pasos_y_el_primero_no_entrega_token(): void
    {
        $this->registerClient();

        $paso1 = $this->postJson('/api/auth/login', [
            'login' => '987654321', 'password' => 'Cliente12345', 'role' => 'cliente',
        ])->assertOk()->assertJsonStructure(['challenge', 'role', 'channel']);

        $this->assertArrayNotHasKey('token', $paso1->json());

        VerificationCode::findOrFail($paso1->json('challenge'))->update(['code_hash' => Hash::make('123456')]);

        $this->postJson('/api/auth/login/verify', [
            'challenge' => $paso1->json('challenge'), 'code' => '123456', 'role' => 'cliente',
        ])->assertOk()->assertJsonStructure(['token', 'user']);
    }

    public function test_login_con_clave_incorrecta_falla(): void
    {
        $this->registerClient();

        $this->postJson('/api/auth/login', [
            'login' => '987654321', 'password' => 'ClaveMala999', 'role' => 'cliente',
        ])->assertStatus(422)->assertJsonValidationErrors('login');
    }

    public function test_tres_codigos_incorrectos_bloquean_el_intento(): void
    {
        $this->registerClient();
        $challenge = $this->startLogin('987654321', 'Cliente12345', 'cliente');

        for ($i = 0; $i < 3; $i++) {
            $this->postJson('/api/auth/login/verify', [
                'challenge' => $challenge, 'code' => '000000', 'role' => 'cliente',
            ])->assertStatus(422);
        }

        // Aun con el código correcto, el cuarto intento ya está bloqueado.
        $this->postJson('/api/auth/login/verify', [
            'challenge' => $challenge, 'code' => '123456', 'role' => 'cliente',
        ])->assertStatus(429);
    }

    public function test_un_cliente_no_entra_a_rutas_de_admin_y_el_admin_no_entra_a_rutas_de_cliente(): void
    {
        $this->registerClient();
        $adminEmail = env('ADMIN_EMAIL', 'admin@servilink.test');
        $adminPass = env('ADMIN_PASSWORD', 'CambiaEsto123!');

        // Token de administrador
        $c1 = $this->startLogin($adminEmail, $adminPass, 'administrador');
        $adminToken = $this->postJson('/api/auth/login/verify', [
            'challenge' => $c1, 'code' => '123456', 'role' => 'administrador',
        ])->assertOk()->json('token');

        // Token de cliente
        $c2 = $this->startLogin('987654321', 'Cliente12345', 'cliente');
        $clientToken = $this->postJson('/api/auth/login/verify', [
            'challenge' => $c2, 'code' => '123456', 'role' => 'cliente',
        ])->assertOk()->json('token');

        $this->withToken($adminToken)->getJson('/api/admin/dashboard')->assertOk();
        $this->withToken($adminToken)->getJson('/api/client/service-requests')->assertForbidden();
        $this->withToken($clientToken)->getJson('/api/admin/dashboard')->assertForbidden();
        $this->withToken($clientToken)->getJson('/api/client/service-requests')->assertOk();
    }
}
