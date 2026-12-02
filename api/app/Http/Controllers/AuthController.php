<?php

namespace App\Http\Controllers;

use App\Models\Role;
use App\Models\User;
use App\Models\VerificationCode;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class AuthController extends Controller
{
    /** Revisa que DNI, celular y correo estén libres, antes de pedir el código por correo. */
    public function checkAvailability(Request $request)
    {
        $request->validate([
            'email' => ['required', 'email', 'unique:users,email'],
            'phone' => ['required', 'string', 'max:20', 'unique:users,phone'],
            'dni' => ['required', 'digits:8', 'unique:users,dni'],
        ], [
            'email.unique' => 'Ya existe una cuenta con ese correo.',
            'phone.unique' => 'Ya existe una cuenta con ese celular.',
            'dni.unique' => 'Ya existe una cuenta con ese DNI.',
        ]);

        return response()->json(['available' => true]);
    }

    /** Registro de cliente (registro-cliente.html). Exige el correo verificado con el código enviado por email. */
    public function registerClient(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'phone' => ['required', 'string', 'max:20', 'unique:users,phone'],
            'dni' => ['required', 'digits:8', 'unique:users,dni'],
            'birthdate' => ['required', 'date', 'before:-18 years'],
            'district_id' => ['required', 'exists:districts,id'],
            'address' => ['nullable', 'string', 'max:255'],
        ]);

        $verified = VerificationCode::where('destination', $data['email'])
            ->where('channel', 'email')
            ->whereNull('user_id')
            ->whereNotNull('used_at')
            ->where('used_at', '>', now()->subMinutes(30))
            ->exists();

        if (! $verified) {
            throw ValidationException::withMessages(['email' => 'Primero verifica tu correo con el código que te enviamos.']);
        }

        $user = new User($data + ['status' => 'activo']);
        $user->email_verified_at = now();
        $user->save();
        $user->assignRole(Role::CLIENTE);

        return response()->json([
            'user' => $user->load('roles'),
            'token' => $user->createToken(Role::CLIENTE, [Role::CLIENTE])->plainTextToken,
        ], 201);
    }

    /**
     * Paso 1: login unificado. DNI para clientes y trabajadores;
     * correo electrónico para administradores. No se pide elegir rol.
     */
    public function login(Request $request)
    {
        $data = $request->validate([
            'login' => ['required', 'string', 'max:255'],
            'password' => ['required', 'string'],
        ]);

        $identificador = trim($data['login']);
        $esCorreo = filter_var($identificador, FILTER_VALIDATE_EMAIL) !== false;

        if (! $esCorreo && ! preg_match('/^[0-9]{8}$/D', $identificador)) {
            throw ValidationException::withMessages([
                'login' => 'Ingresa un DNI de 8 dígitos o un correo válido.',
            ]);
        }

        $usuario = $esCorreo
            ? User::where('email', $identificador)->first()
            : User::where('dni', $identificador)->first();

        if (! $usuario || ! Hash::check($data['password'], $usuario->password)) {
            throw ValidationException::withMessages(['login' => 'Datos incorrectos.']);
        }

        if ($usuario->status !== 'activo') {
            throw ValidationException::withMessages(['login' => 'Tu cuenta no está activa.']);
        }

        // Nunca confiar en un rol enviado por el navegador.
        $rolesPermitidos = $this->rolesPermitidosParaAcceso($usuario, $esCorreo);
        if ($rolesPermitidos === []) {
            throw ValidationException::withMessages([
                'login' => 'Esta cuenta no tiene acceso habilitado con este identificador.',
            ]);
        }

        $rolPrincipal = $this->rolPrincipal($rolesPermitidos);

        // Conserva el límite existente de desafíos de verificación.
        $recientes = VerificationCode::where('user_id', $usuario->id)
            ->where('created_at', '>', now()->subHour())
            ->count();
        abort_if($recientes >= 10, 429, 'Demasiados códigos solicitados. Intenta de nuevo en una hora.');

        $canal = $esCorreo ? 'email' : 'sms';
        $destino = $esCorreo ? $usuario->email : $usuario->phone;
        if (empty($destino)) {
            throw ValidationException::withMessages([
                'login' => 'Tu cuenta no tiene un medio de verificación configurado.',
            ]);
        }

        $codigo = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $desafio = VerificationCode::create([
            'user_id' => $usuario->id,
            'destination' => $destino,
            'channel' => $canal,
            'code_hash' => Hash::make($codigo),
            'expires_at' => now()->addMinutes(5),
        ]);
        // El código siempre se entrega al correo de la cuenta (el canal solo indica
        // con qué identificador se inició sesión: DNI o correo).
        $this->enviarCorreo($usuario->email, $codigo);

        return response()->json([
            'challenge' => $desafio->id,
            'role' => $rolPrincipal,
            'available_roles' => $rolesPermitidos,
            'channel' => $canal,
            'debug_code' => (app()->environment('local') || config('servilink.expose_otp')) ? $codigo : null,
        ]);
    }

    /** Paso 2: verifica el desafío y crea un token con permisos comprobados. */
    public function verifyLogin(Request $request)
    {
        $data = $request->validate([
            'challenge' => ['required', 'integer'],
            'code' => ['required', 'digits:6'],
        ]);

        $desafio = VerificationCode::whereKey($data['challenge'])
            ->whereNotNull('user_id')
            ->whereNull('used_at')
            ->first();

        if (! $desafio || ! in_array($desafio->channel, ['sms', 'email'], true)
            || $desafio->expires_at->isPast()) {
            throw ValidationException::withMessages([
                'code' => 'El código expiró. Inicia sesión de nuevo.',
            ]);
        }

        if ($desafio->attempts >= 3) {
            abort(429, 'Demasiados intentos. Inicia sesión de nuevo.');
        }

        if (! Hash::check($data['code'], $desafio->code_hash)) {
            $desafio->increment('attempts');
            throw ValidationException::withMessages(['code' => 'Código incorrecto.']);
        }

        $usuario = $desafio->user;
        abort_unless($usuario && $usuario->status === 'activo', 403);

        $esCorreo = $desafio->channel === 'email';
        $destinoActual = $esCorreo ? $usuario->email : $usuario->phone;
        abort_unless($destinoActual === $desafio->destination, 403);

        // Se vuelve a verificar el acceso, por si fue suspendido entre los pasos.
        $rolesPermitidos = $this->rolesPermitidosParaAcceso($usuario, $esCorreo);
        abort_if($rolesPermitidos === [], 403, 'Esta cuenta no tiene acceso habilitado.');
        $rolPrincipal = $this->rolPrincipal($rolesPermitidos);

        $desafio->update(['used_at' => now()]);
        $usuario->forceFill(['last_login_at' => now()])->save();

        return response()->json([
            'user' => $usuario->load('roles'),
            'role' => $rolPrincipal,
            'available_roles' => $rolesPermitidos,
            // Una cuenta de trabajador también puede operar como cliente sin registrarse de nuevo.
            'token' => $usuario->createToken($rolPrincipal, $rolesPermitidos)->plainTextToken,
        ]);
    }

    /** Roles autorizados según el identificador y el estado real de la cuenta. */
    private function rolesPermitidosParaAcceso(User $usuario, bool $esCorreo): array
    {
        if ($esCorreo) {
            return $usuario->hasRole(Role::ADMINISTRADOR) ? [Role::ADMINISTRADOR] : [];
        }

        $roles = [];
        if ($usuario->hasRole(Role::CLIENTE)) {
            $roles[] = Role::CLIENTE;
        }
        if ($usuario->hasRole(Role::TRABAJADOR) && $usuario->providerProfile?->isApproved()) {
            $roles[] = Role::TRABAJADOR;
        }

        return $roles;
    }

    /** Se abre el panel trabajador cuando está aprobado; de lo contrario el de cliente. */
    private function rolPrincipal(array $roles): string
    {
        if (in_array(Role::ADMINISTRADOR, $roles, true)) {
            return Role::ADMINISTRADOR;
        }
        if (in_array(Role::TRABAJADOR, $roles, true)) {
            return Role::TRABAJADOR;
        }
        return Role::CLIENTE;
    }

    public function me(Request $request)
    {
        return $request->user()->load('roles', 'district', 'providerProfile');
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->noContent();
    }
    /** Envía el código por correo usando la API HTTP de Brevo. */
    private function enviarCorreo(string $correo, string $codigo): void
    {
        $key = config('services.brevo.key');
        $from = config('services.brevo.from_email');
        if (! $key || ! $from) {
            return; // sin Brevo configurado no se envía nada (útil con EXPOSE_OTP_DEMO)
        }

        try {
            Http::timeout(15)
                ->withHeaders(['api-key' => $key, 'accept' => 'application/json'])
                ->post('https://api.brevo.com/v3/smtp/email', [
                    'sender' => ['name' => config('services.brevo.from_name'), 'email' => $from],
                    'to' => [['email' => $correo]],
                    'subject' => "Tu código de ServiLink: {$codigo}",
                    'textContent' => "Tu código de verificación de ServiLink es {$codigo}. Vence en 5 minutos. Si no lo solicitaste, ignora este mensaje.",
                    'htmlContent' => '<div style="font-family:Arial,sans-serif;max-width:420px">'
                        .'<h2 style="color:#0b4f5c">ServiLink</h2>'
                        .'<p>Tu código de verificación es:</p>'
                        ."<p style=\"font-size:32px;letter-spacing:6px;font-weight:bold\">{$codigo}</p>"
                        .'<p>Vence en 5 minutos. Si no lo solicitaste, ignora este mensaje.</p></div>',
                ])
                ->throw();
        } catch (\Throwable $e) {
            Log::error('Brevo: no se pudo enviar el código: '.$e->getMessage());
            abort(502, 'No se pudo enviar el correo con el código. Inténtalo de nuevo en unos minutos.');
        }
    }

    /** Envía un código de 6 dígitos (pasos de verificación del registro). */
    public function sendCode(Request $request)
    {
        $data = $request->validate([
            'destination' => ['required', 'string', 'max:255'],
            'channel' => ['required', Rule::in(['sms', 'email'])],
        ]);
        if ($data['channel'] === 'email') {
            $request->validate(['destination' => ['email']]);
        }

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        $recientes = VerificationCode::where('destination', $data['destination'])
            ->where('channel', $data['channel'])
            ->whereNull('user_id')
            ->where('created_at', '>', now()->subHour())
            ->count();
        abort_if($recientes >= 5, 429, 'Demasiados códigos solicitados. Intenta de nuevo en una hora.');

        VerificationCode::create([
            'destination' => $data['destination'],
            'channel' => $data['channel'],
            'code_hash' => Hash::make($code),
            'expires_at' => now()->addMinutes(5),
        ]);
        if ($data['channel'] === 'email') {
            $this->enviarCorreo($data['destination'], $code);
        }

        // Con EXPOSE_OTP_DEMO=true (o en local) se devuelve el código para pruebas.
        return response()->json([
            'message' => 'Código enviado.',
            'debug_code' => (app()->environment('local') || config('servilink.expose_otp')) ? $code : null,
        ]);
    }

    public function verifyCode(Request $request)
    {
        $data = $request->validate([
            'destination' => ['required', 'string', 'max:255'],
            'channel' => ['required', Rule::in(['sms', 'email'])],
            'code' => ['required', 'digits:6'],
        ]);

        $record = VerificationCode::where('destination', $data['destination'])
            ->where('channel', $data['channel'])
            ->whereNull('used_at')
            ->whereNull('user_id')
            ->latest('id')
            ->first();

        if (! $record || $record->expires_at->isPast()) {
            throw ValidationException::withMessages(['code' => 'El código expiró. Solicita uno nuevo.']);
        }

        if ($record->attempts >= 3) {
            abort(429, 'Demasiados intentos. Solicita un código nuevo.');
        }

        if (! Hash::check($data['code'], $record->code_hash)) {
            $record->increment('attempts');
            throw ValidationException::withMessages(['code' => 'Código incorrecto.']);
        }

        $record->update(['used_at' => now()]);

        $column = $data['channel'] === 'email' ? 'email' : 'phone';
        User::where($column, $data['destination'])->update([
            $column === 'email' ? 'email_verified_at' : 'phone_verified_at' => now(),
        ]);

        return response()->json(['verified' => true]);
    }
}
