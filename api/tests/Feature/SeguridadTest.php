<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\District;
use App\Models\ServiceRequest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Seguridad en vivo: repite los ataques y comprueba que fallan.
 * Ejecutar:  php artisan test --filter=SeguridadTest
 */
class SeguridadTest extends TestCase
{
    use RefreshDatabase;

    private User $atacante;
    private User $victima;
    private ServiceRequest $solicitudVictima;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(); // roles, distritos, categorías y administrador de la app

        $this->atacante = $this->cliente('Atacante', 'atacante@test.pe', '900000001', '70000001');
        $this->victima = $this->cliente('Victima', 'victima@test.pe', '900000002', '70000002');

        $this->solicitudVictima = ServiceRequest::create([
            'client_id' => $this->victima->id,
            'category_id' => Category::first()->id,
            'district_id' => District::first()->id,
            'title' => 'Solicitud de la víctima',
            'description' => 'Datos privados',
            'status' => ServiceRequest::PUBLICADA,
            'published_at' => now(),
        ]);
    }

    private function cliente(string $nombre, string $email, string $tel, string $dni): User
    {
        $u = User::create([
            'name' => $nombre, 'last_name' => 'Prueba', 'email' => $email,
            'password' => 'secreto123', 'phone' => $tel, 'dni' => $dni, 'status' => 'activo',
        ]);
        $u->assignRole('cliente');

        return $u;
    }

    /** 1. Pedido ajeno: 403. */
    public function test_pedido_ajeno_responde_403(): void
    {
        Sanctum::actingAs($this->atacante, ['cliente']);

        $this->getJson("/api/service-requests/{$this->solicitudVictima->id}")->assertForbidden();
    }

    /** 2. Sexto login: 429. */
    public function test_sexto_login_responde_429(): void
    {
        for ($i = 1; $i <= 5; $i++) {
            $this->postJson('/api/auth/login', ['login' => '70000001', 'password' => 'mala'.$i])
                ->assertStatus(422);
        }

        $this->postJson('/api/auth/login', ['login' => '70000001', 'password' => 'mala6'])
            ->assertStatus(429);
    }

    /** 3. Token tras cerrar sesión: 401. */
    public function test_token_tras_cerrar_sesion_responde_401(): void
    {
        $token = $this->atacante->createToken('cliente', ['cliente'])->plainTextToken;
        $cabecera = ['Authorization' => "Bearer {$token}"];

        $this->withHeaders($cabecera)->getJson('/api/auth/me')->assertOk();
        $this->withHeaders($cabecera)->postJson('/api/auth/logout')->assertNoContent();

        $this->app['auth']->forgetGuards(); // simula una petición nueva

        $this->withHeaders($cabecera)->getJson('/api/auth/me')->assertUnauthorized();
    }

    /** 4. XSS como texto: se guarda tal cual y se entrega como JSON (el frontend lo escapa). */
    public function test_xss_se_trata_como_texto(): void
    {
        Sanctum::actingAs($this->atacante, ['cliente']);
        $xss = "<img src=x onerror=alert('XSS')>";

        $id = $this->postJson('/api/client/service-requests', [
            'category_id' => $this->solicitudVictima->category_id,
            'district_id' => $this->solicitudVictima->district_id,
            'title' => $xss,
            'description' => 'Prueba de XSS',
        ])->assertCreated()->json('id');

        $respuesta = $this->getJson("/api/service-requests/{$id}")->assertOk();

        $respuesta->assertJsonPath('title', $xss);
        $this->assertStringContainsString('application/json', $respuesta->headers->get('Content-Type'));
    }
}
