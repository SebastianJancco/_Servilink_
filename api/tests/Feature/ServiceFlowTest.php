<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\District;
use App\Models\ProviderProfile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Flujo de negocio: publicar → postular → aceptar → finalizar → valorar. */
class ServiceFlowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    private function makeUser(string $email, string $phone, string $dni, string $role): User
    {
        $user = User::create([
            'name' => 'Nombre',
            'last_name' => 'Apellido',
            'email' => $email,
            'password' => 'Password123',
            'phone' => $phone,
            'dni' => $dni,
            'status' => 'activo',
        ]);
        $user->assignRole($role);

        return $user;
    }

    private function makeProvider(string $status): User
    {
        $user = $this->makeUser('p'.$status.'@t.test', $status === 'aprobado' ? '922222222' : '933333333', $status === 'aprobado' ? '22222222' : '33333333', 'trabajador');

        ProviderProfile::create([
            'user_id' => $user->id,
            'document_type' => 'DNI',
            'document_number' => $user->dni,
            'years_experience' => 1,
            'certification_type' => 'no',
            'status' => $status,
            'is_available' => true,
        ]);

        return $user;
    }

    private function publishRequest(User $client): int
    {
        Sanctum::actingAs($client, ['cliente']);

        return $this->postJson('/api/client/service-requests', [
            'category_id' => Category::first()->id,
            'title' => 'Fuga en el baño',
            'description' => 'Gotea el caño del lavatorio.',
            'district_id' => District::first()->id,
            'budget' => 120,
            'contact_phone' => '911111111',
        ])->assertCreated()->json('id');
    }

    public function test_flujo_completo_publicar_postular_aceptar_finalizar_y_valorar(): void
    {
        $client = $this->makeUser('c@t.test', '911111111', '11111111', 'cliente');
        $provider = $this->makeProvider('aprobado');

        $requestId = $this->publishRequest($client);

        Sanctum::actingAs($provider, ['trabajador']);
        $applicationId = $this->postJson("/api/provider/service-requests/{$requestId}/apply", [
            'message' => 'Puedo ir hoy', 'proposed_price' => 100,
        ])->assertCreated()->json('id');

        // Al aceptar, recién se libera el teléfono del trabajador.
        Sanctum::actingAs($client, ['cliente']);
        $assignmentId = $this->postJson("/api/client/applications/{$applicationId}/accept")
            ->assertCreated()
            ->assertJsonPath('provider.phone', '922222222')
            ->json('id');

        $this->assertDatabaseHas('service_requests', ['id' => $requestId, 'status' => 'asignada']);

        $this->postJson("/api/client/assignments/{$assignmentId}/complete")
            ->assertOk()
            ->assertJsonPath('status', 'finalizada');

        $this->postJson("/api/client/assignments/{$assignmentId}/review", ['rating' => 5, 'comment' => 'Excelente'])
            ->assertCreated();

        $profile = ProviderProfile::where('user_id', $provider->id)->firstOrFail();
        $this->assertSame('5.00', (string) $profile->rating_avg);
        $this->assertSame(1, $profile->rating_count);
    }

    public function test_trabajador_no_aprobado_no_puede_postular(): void
    {
        $client = $this->makeUser('c@t.test', '911111111', '11111111', 'cliente');
        $pendiente = $this->makeProvider('pendiente');
        $requestId = $this->publishRequest($client);

        Sanctum::actingAs($pendiente, ['trabajador']);
        $this->postJson("/api/provider/service-requests/{$requestId}/apply", ['message' => 'Hola'])
            ->assertForbidden();
    }

    public function test_no_se_puede_postular_dos_veces(): void
    {
        $client = $this->makeUser('c@t.test', '911111111', '11111111', 'cliente');
        $provider = $this->makeProvider('aprobado');
        $requestId = $this->publishRequest($client);

        Sanctum::actingAs($provider, ['trabajador']);
        $this->postJson("/api/provider/service-requests/{$requestId}/apply", ['message' => 'Uno'])->assertCreated();
        $this->postJson("/api/provider/service-requests/{$requestId}/apply", ['message' => 'Dos'])->assertStatus(422);
    }

    public function test_el_telefono_del_cliente_no_se_ve_antes_de_la_asignacion(): void
    {
        $client = $this->makeUser('c@t.test', '911111111', '11111111', 'cliente');
        $provider = $this->makeProvider('aprobado');
        $requestId = $this->publishRequest($client);

        Sanctum::actingAs($provider, ['trabajador']);
        $this->getJson("/api/service-requests/{$requestId}")
            ->assertOk()
            ->assertJsonMissingPath('contact_phone');
    }
}
