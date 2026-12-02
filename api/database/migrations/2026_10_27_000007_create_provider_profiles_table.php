<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('provider_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('document_type'); // DNI | CE | Pasaporte
            $table->string('document_number', 30);
            $table->date('birthdate')->nullable();
            $table->foreignId('district_id')->nullable()->constrained()->nullOnDelete();
            $table->string('address')->nullable();
            $table->string('work_phone')->nullable();
            $table->string('emergency_phone')->nullable();
            $table->unsignedTinyInteger('years_experience')->default(0);
            $table->string('certification_type')->default('no'); // certificacion | especialista | no
            $table->boolean('has_epp')->default(false);
            $table->text('references_text')->nullable();
            $table->text('bio')->nullable();
            $table->string('status')->default('pendiente'); // pendiente | info_solicitada | aprobado | rechazado | suspendido
            $table->text('rejection_reason')->nullable();
            $table->timestamp('verified_at')->nullable();
            $table->foreignId('verified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->decimal('rating_avg', 3, 2)->default(0);
            $table->unsignedInteger('rating_count')->default(0);
            $table->boolean('is_available')->default(true);
            $table->timestamps();
            $table->softDeletes();

            $table->index('status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('provider_profiles');
    }
};
