<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\District;
use App\Models\ProviderProfile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Directorio público, portafolio, perfil, paneles y edición de solicitudes. */
class ExtraFeaturesTest extends TestCase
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

    /** Crea un trabajador con perfil, un oficio y una zona. */
    private function makeProvider(string $status, string $n): User
    {
        $user = $this->makeUser("prov{$n}@t.test", "95555555{$n}", "5555555{$n}", 'trabajador');

        $profile = ProviderProfile::create([
            'user_id' => $user->id,
            'document_type' => 'DNI',
            'document_number' => $user->dni,
            'work_phone' => '900000000',
            'years_experience' => 3,
            'certification_type' => 'no',
            'status' => $status,
            'is_available' => true,
        ]);
        $profile->categories()->attach(Category::first()->id);
        $profile->zones()->attach(District::first()->id);

        return $user;
    }

    private function makeClient(string $n = '1'): User
    {
        return $this->makeUser("cli{$n}@t.test", "91111111{$n}", "1111111{$n}", 'cliente');
    }

    private function publishRequest(User $client): int
    {
        Sanctum::actingAs($client, ['cliente']);

        return $this->postJson('/api/client/service-requests', [
            'category_id' => Category::first()->id,
            'title' => 'Fuga en el baño',
            'description' => 'Gotea el caño del lavatorio.',
            'district_id' => District::first()->id,
        ])->assertCreated()->json('id');
    }

    public function test_directorio_publico_solo_muestra_aprobados_y_oculta_datos_privados(): void
    {
        $this->makeProvider('aprobado', '1');
        $this->makeProvider('pendiente', '2');

        $response = $this->getJson('/api/providers')->assertOk();

        $this->assertCount(1, $response->json('data'));
        $response->assertJsonMissingPath('data.0.document_number');
        $response->assertJsonMissingPath('data.0.work_phone');
    }

    public function test_perfil_publico_de_un_trabajador(): void
    {
        $aprobado = $this->makeProvider('aprobado', '1');
        $pendiente = $this->makeProvider('pendiente', '2');

        $this->getJson("/api/providers/{$aprobado->id}")
            ->assertOk()
            ->assertJsonPath('user.name', 'Nombre')
            ->assertJsonMissingPath('document_number');

        // Un trabajador no aprobado no existe para el público
        $this->getJson("/api/providers/{$pendiente->id}")->assertNotFound();
    }

    public function test_directorio_filtra_por_categoria(): void
    {
        $this->makeProvider('aprobado', '1');
        $otra = Category::orderByDesc('id')->first()->id;

        $this->getJson('/api/providers?category_id='.$otra)
            ->assertOk()
            ->assertJsonCount(0, 'data');
    }

    public function test_trabajador_sube_y_borra_fotos_de_su_portafolio(): void
    {
        Storage::fake('public');
        $provider = $this->makeProvider('aprobado', '1');
        $otro = $this->makeProvider('aprobado', '3');

        Sanctum::actingAs($provider, ['trabajador']);
        $response = $this->postJson('/api/provider/portfolio', [
            'title' => 'Baño remodelado',
            'image' => UploadedFile::fake()->image('trabajo.jpg'),
        ])->assertCreated();

        $itemId = $response->json('id');
        $this->assertDatabaseHas('portfolio_items', ['id' => $itemId, 'title' => 'Baño remodelado']);

        // Otro trabajador no puede borrar mi foto
        Sanctum::actingAs($otro, ['trabajador']);
        $this->deleteJson("/api/provider/portfolio/{$itemId}")->assertForbidden();

        // Yo sí
        Sanctum::actingAs($provider, ['trabajador']);
        $this->deleteJson("/api/provider/portfolio/{$itemId}")->assertNoContent();
        $this->assertDatabaseMissing('portfolio_items', ['id' => $itemId]);
    }

    public function test_cambiar_contrasena_pide_la_actual(): void
    {
        $client = $this->makeClient();
        Sanctum::actingAs($client, ['cliente']);

        $this->postJson('/api/profile/password', [
            'current_password' => 'incorrecta',
            'password' => 'NuevaClave123',
            'password_confirmation' => 'NuevaClave123',
        ])->assertStatus(422);

        $this->postJson('/api/profile/password', [
            'current_password' => 'Password123',
            'password' => 'NuevaClave123',
            'password_confirmation' => 'NuevaClave123',
        ])->assertOk();

        $this->assertTrue(Hash::check('NuevaClave123', $client->fresh()->password));
    }

    public function test_cliente_edita_sus_datos_pero_no_el_dni(): void
    {
        $client = $this->makeClient();
        Sanctum::actingAs($client, ['cliente']);

        $this->patchJson('/api/profile', ['name' => 'Carlos', 'dni' => '99999999'])->assertOk();

        $this->assertSame('Carlos', $client->fresh()->name);
        $this->assertSame('11111111', $client->fresh()->dni); // el DNI no cambió
    }

    public function test_trabajador_se_marca_como_no_disponible(): void
    {
        $provider = $this->makeProvider('aprobado', '1');
        Sanctum::actingAs($provider, ['trabajador']);

        $this->patchJson('/api/provider/profile', ['is_available' => false])
            ->assertOk()
            ->assertJsonPath('is_available', false);
    }

    public function test_cliente_edita_solicitud_solo_si_nadie_ha_postulado(): void
    {
        $client = $this->makeClient();
        $provider = $this->makeProvider('aprobado', '1');
        $requestId = $this->publishRequest($client);

        // Antes de postular: se puede editar
        $this->putJson("/api/client/service-requests/{$requestId}", ['title' => 'Título nuevo'])
            ->assertOk()
            ->assertJsonPath('title', 'Título nuevo');

        // Un trabajador postula
        Sanctum::actingAs($provider, ['trabajador']);
        $this->postJson("/api/provider/service-requests/{$requestId}/apply", ['message' => 'Voy'])->assertCreated();

        // Ya no se puede editar
        Sanctum::actingAs($client, ['cliente']);
        $this->putJson("/api/client/service-requests/{$requestId}", ['title' => 'Otro'])->assertStatus(422);
    }

    public function test_paneles_de_cliente_y_trabajador(): void
    {
        $client = $this->makeClient();
        $provider = $this->makeProvider('aprobado', '1');
        $this->publishRequest($client);

        Sanctum::actingAs($client, ['cliente']);
        $this->getJson('/api/client/dashboard')
            ->assertOk()
            ->assertJsonPath('requests_total', 1);

        Sanctum::actingAs($provider, ['trabajador']);
        $this->getJson('/api/provider/dashboard')
            ->assertOk()
            ->assertJsonPath('open_opportunities', 1);
    }
}
