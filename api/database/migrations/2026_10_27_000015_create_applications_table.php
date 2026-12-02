<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('applications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_request_id')->constrained()->cascadeOnDelete();
            $table->foreignId('provider_id')->constrained('users')->cascadeOnDelete();
            $table->text('message')->nullable();
            $table->decimal('proposed_price', 10, 2)->nullable();
            $table->string('status')->default('pendiente'); // pendiente | aceptada | rechazada | retirada
            $table->timestamps();

            $table->unique(['service_request_id', 'provider_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('applications');
    }
};
