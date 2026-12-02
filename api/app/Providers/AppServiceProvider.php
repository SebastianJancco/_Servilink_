<?php

namespace App\Providers;

use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // reports y admin_actions guardan estos nombres cortos en vez de la clase completa.
        Relation::morphMap([
            'service_request' => \App\Models\ServiceRequest::class,
            'provider_profile' => \App\Models\ProviderProfile::class,
            'user' => \App\Models\User::class,
            'report' => \App\Models\Report::class,
        ]);
    }
}
