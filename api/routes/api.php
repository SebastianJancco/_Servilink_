<?php

use App\Http\Controllers\Admin;
use App\Http\Controllers\ApplicationController;
use App\Http\Controllers\AssignmentController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CatalogController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\PortfolioController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProviderOnboardingController;
use App\Http\Controllers\PublicProviderController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\ReviewController;
use App\Http\Controllers\ServiceRequestController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Servilink  (prefijo /api, auth con Laravel Sanctum)
|--------------------------------------------------------------------------
*/

// ---------- Público ----------
Route::get('districts', [CatalogController::class, 'districts']);
Route::get('categories', [CatalogController::class, 'categories']);
Route::get('providers', [PublicProviderController::class, 'index']);
Route::get('providers/{userId}', [PublicProviderController::class, 'show'])->whereNumber('userId');
Route::get('providers/{userId}/reviews', [ReviewController::class, 'forProvider'])->whereNumber('userId');

Route::prefix('auth')->group(function () {
    Route::post('register/client', [AuthController::class, 'registerClient'])->middleware('throttle:10,1');
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:5,1');
    Route::post('login/verify', [AuthController::class, 'verifyLogin'])->middleware('throttle:10,1');
    Route::post('check-availability', [AuthController::class, 'checkAvailability'])->middleware('throttle:10,1');
    Route::post('send-code', [AuthController::class, 'sendCode'])->middleware('throttle:5,1');
    Route::post('verify-code', [AuthController::class, 'verifyCode'])->middleware('throttle:10,1');
});

// ---------- Autenticado (cualquier rol) ----------
Route::middleware('auth:sanctum')->group(function () {
    Route::get('auth/me', [AuthController::class, 'me']);
    Route::post('auth/logout', [AuthController::class, 'logout']);

    // Mi perfil
    Route::patch('profile', [ProfileController::class, 'update']);
    Route::post('profile/avatar', [ProfileController::class, 'avatar']);
    Route::post('profile/password', [ProfileController::class, 'changePassword']);

    Route::post('reports', [ReportController::class, 'store']);
    Route::get('service-requests/{serviceRequest}', [ServiceRequestController::class, 'show']);
    Route::get('assignments/{assignment}', [AssignmentController::class, 'show']);
    Route::get('assignments', [AssignmentController::class, 'mine']);

    // Cualquier cliente puede pedir convertirse en trabajador
    Route::get('provider/application', [ProviderOnboardingController::class, 'show']);
    Route::post('provider/application', [ProviderOnboardingController::class, 'store']);
});

// ---------- Cliente ----------
Route::middleware(['auth:sanctum', 'role:cliente'])->prefix('client')->group(function () {
    Route::get('dashboard', [DashboardController::class, 'client']);
    Route::get('service-requests', [ServiceRequestController::class, 'mine']);
    Route::post('service-requests', [ServiceRequestController::class, 'store']);
    Route::put('service-requests/{serviceRequest}', [ServiceRequestController::class, 'update']);
    Route::post('service-requests/{serviceRequest}/cancel', [ServiceRequestController::class, 'cancel']);
    Route::get('service-requests/{serviceRequest}/applications', [ApplicationController::class, 'indexForRequest']);

    Route::post('applications/{application}/accept', [AssignmentController::class, 'accept']);
    Route::post('assignments/{assignment}/complete', [AssignmentController::class, 'complete']);
    Route::post('assignments/{assignment}/review', [ReviewController::class, 'store']);
});

// ---------- Trabajador (aprobado) ----------
Route::middleware(['auth:sanctum', 'role:trabajador'])->prefix('provider')->group(function () {
    Route::get('dashboard', [DashboardController::class, 'provider']);
    Route::patch('profile', [ProfileController::class, 'updateProvider']);
    Route::get('portfolio', [PortfolioController::class, 'index']);
    Route::post('portfolio', [PortfolioController::class, 'store']);
    Route::delete('portfolio/{item}', [PortfolioController::class, 'destroy']);
    Route::get('feed', [ServiceRequestController::class, 'feed']);
    Route::get('applications', [ApplicationController::class, 'mine']);
    Route::post('service-requests/{serviceRequest}/apply', [ApplicationController::class, 'store']);
    Route::delete('applications/{application}', [ApplicationController::class, 'withdraw']);
    Route::post('assignments/{assignment}/start', [AssignmentController::class, 'start']);
});

// ---------- Administrador ----------
Route::middleware(['auth:sanctum', 'role:administrador'])->prefix('admin')->group(function () {
    Route::get('dashboard', [Admin\ModerationController::class, 'dashboard']);
    Route::get('users', [Admin\UserController::class, 'index']);

    Route::get('providers', [Admin\ProviderReviewController::class, 'index']);
    Route::get('providers/{profile}', [Admin\ProviderReviewController::class, 'show']);
    Route::post('providers/{profile}/approve', [Admin\ProviderReviewController::class, 'approve']);
    Route::post('providers/{profile}/reject', [Admin\ProviderReviewController::class, 'reject']);
    Route::post('providers/{profile}/request-info', [Admin\ProviderReviewController::class, 'requestInfo']);
    Route::post('providers/{profile}/suspend', [Admin\ProviderReviewController::class, 'suspend']);
    Route::patch('provider-documents/{document}', [Admin\ProviderReviewController::class, 'reviewDocument']);
    Route::get('provider-documents/{document}/download', [Admin\ProviderReviewController::class, 'downloadDocument']);

    Route::get('categories', [Admin\CategoryController::class, 'index']);
    Route::post('categories', [Admin\CategoryController::class, 'store']);
    Route::put('categories/{category}', [Admin\CategoryController::class, 'update']);
    Route::delete('categories/{category}', [Admin\CategoryController::class, 'destroy']);
    Route::post('categories/{category}/subcategories', [Admin\SubcategoryController::class, 'store']);
    Route::put('subcategories/{subcategory}', [Admin\SubcategoryController::class, 'update']);
    Route::delete('subcategories/{subcategory}', [Admin\SubcategoryController::class, 'destroy']);

    Route::get('districts', [Admin\DistrictController::class, 'index']);
    Route::post('districts', [Admin\DistrictController::class, 'store']);
    Route::put('districts/{district}', [Admin\DistrictController::class, 'update']);

    Route::get('service-requests', [Admin\ModerationController::class, 'requests']);
    Route::post('service-requests/{serviceRequest}/retire', [Admin\ModerationController::class, 'retireRequest']);
    Route::get('reports', [Admin\ModerationController::class, 'reports']);
    Route::patch('reports/{report}', [Admin\ModerationController::class, 'resolveReport']);
    Route::post('users/{user}/suspend', [Admin\ModerationController::class, 'suspendUser']);
});
