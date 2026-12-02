<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('service_requests', function (Blueprint $table) {
            $table->index('client_id');
            $table->index('published_at');
        });

        Schema::table('applications', function (Blueprint $table) {
            $table->index('provider_id');
        });

        Schema::table('assignments', function (Blueprint $table) {
            $table->index('client_id');
            $table->index('provider_id');
        });

        Schema::table('reviews', function (Blueprint $table) {
            $table->index('provider_id');
        });
    }

    public function down(): void
    {
        Schema::table('reviews', function (Blueprint $table) {
            $table->dropIndex(['provider_id']);
        });

        Schema::table('assignments', function (Blueprint $table) {
            $table->dropIndex(['client_id']);
            $table->dropIndex(['provider_id']);
        });

        Schema::table('applications', function (Blueprint $table) {
            $table->dropIndex(['provider_id']);
        });

        Schema::table('service_requests', function (Blueprint $table) {
            $table->dropIndex(['client_id']);
            $table->dropIndex(['published_at']);
        });
    }
};
