<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('service_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('category_id')->constrained();
            $table->foreignId('subcategory_id')->nullable()->constrained()->nullOnDelete();
            $table->string('custom_subcategory')->nullable();
            $table->string('title');
            $table->text('description');
            $table->foreignId('district_id')->constrained();
            $table->string('reference')->nullable();
            $table->date('available_from')->nullable();
            $table->date('available_to')->nullable();
            $table->time('time_from')->nullable();
            $table->time('time_to')->nullable();
            $table->decimal('budget', 10, 2)->nullable();
            $table->string('contact_phone')->nullable();
            $table->string('status')->default('publicada'); // publicada | con_postulaciones | asignada | finalizada | cancelada | retirada
            $table->timestamp('published_at')->nullable();
            $table->timestamp('assigned_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->foreignId('moderated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->text('moderation_note')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index('status');
            $table->index(['category_id', 'district_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('service_requests');
    }
};
