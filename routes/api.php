<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CollectionController;
use App\Http\Controllers\Api\V1\CollectionRequestController;
use App\Http\Controllers\Api\V1\ComplaintController;
use App\Http\Controllers\Api\V1\HouseholdController;
use App\Http\Controllers\Api\V1\ProviderController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\ScheduleController;
use App\Http\Controllers\Api\V1\ServiceAreaController;
use App\Http\Controllers\Api\V1\TeamController;
use App\Http\Controllers\Api\V1\UserController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->middleware('throttle:60,1')->group(function (): void {
    Route::prefix('auth')->group(function (): void {
        Route::post('register', [AuthController::class, 'register'])->middleware('throttle:6,1');
        Route::post('login', [AuthController::class, 'login'])->middleware('throttle:6,1');
    });
    Route::middleware(['auth:sanctum', 'throttle:60,1'])->group(function (): void {
        Route::prefix('auth')->group(function (): void {
            Route::post('logout', [AuthController::class, 'logout']); Route::get('me', [AuthController::class, 'me']);
            Route::put('password', [AuthController::class, 'changePassword']);
        });
        Route::get('households', [HouseholdController::class, 'index']); Route::post('households', [HouseholdController::class, 'store']);
        Route::get('households/{id}', [HouseholdController::class, 'show']); Route::put('households/{id}', [HouseholdController::class, 'update']); Route::delete('households/{id}', [HouseholdController::class, 'destroy']);
        Route::get('schedules', [ScheduleController::class, 'index']); Route::get('schedules/{id}', [ScheduleController::class, 'show']);
        Route::get('collection-requests', [CollectionRequestController::class, 'index']); Route::post('collection-requests', [CollectionRequestController::class, 'store']);
        Route::get('collection-requests/{id}', [CollectionRequestController::class, 'show']); Route::put('collection-requests/{id}', [CollectionRequestController::class, 'update']); Route::delete('collection-requests/{id}', [CollectionRequestController::class, 'destroy']);
        Route::patch('collection-requests/{id}/status', [CollectionRequestController::class, 'status']); Route::post('collection-requests/{id}/assign', [CollectionRequestController::class, 'assign'])->middleware('role:ADMIN,PROVIDER_MANAGER');
        Route::get('collections', [CollectionController::class, 'index']); Route::post('collections', [CollectionController::class, 'store'])->middleware('role:ADMIN,PROVIDER_MANAGER');
        Route::get('collections/{id}', [CollectionController::class, 'show']); Route::patch('collections/{id}/status', [CollectionController::class, 'status']);
        Route::get('complaints', [ComplaintController::class, 'index']); Route::post('complaints', [ComplaintController::class, 'store']);
        Route::get('complaints/{id}', [ComplaintController::class, 'show']); Route::patch('complaints/{id}/status', [ComplaintController::class, 'status'])->middleware('role:ADMIN,PROVIDER_MANAGER');
        Route::post('complaints/{id}/resolve', [ComplaintController::class, 'resolve'])->middleware('role:ADMIN,PROVIDER_MANAGER');
        Route::get('reports/dashboard', [ReportController::class, 'dashboard']); Route::get('reports/collections', [ReportController::class, 'collections']);
        Route::get('reports/providers', [ReportController::class, 'providers']); Route::get('reports/complaints', [ReportController::class, 'complaints']);
        Route::middleware('role:ADMIN')->group(function (): void {
            Route::get('providers', [ProviderController::class, 'index']); Route::post('providers', [ProviderController::class, 'store']);
            Route::get('providers/{id}', [ProviderController::class, 'show']); Route::put('providers/{id}', [ProviderController::class, 'update']); Route::delete('providers/{id}', [ProviderController::class, 'destroy']);
            Route::get('service-areas', [ServiceAreaController::class, 'index']); Route::post('service-areas', [ServiceAreaController::class, 'store']);
            Route::get('service-areas/{id}', [ServiceAreaController::class, 'show']); Route::put('service-areas/{id}', [ServiceAreaController::class, 'update']); Route::delete('service-areas/{id}', [ServiceAreaController::class, 'destroy']);
        });
        Route::middleware('role:ADMIN,PROVIDER_MANAGER')->group(function (): void {
            Route::get('teams', [TeamController::class, 'index']); Route::post('teams', [TeamController::class, 'store']);
            Route::get('teams/{id}', [TeamController::class, 'show']); Route::put('teams/{id}', [TeamController::class, 'update']); Route::delete('teams/{id}', [TeamController::class, 'destroy']);
            Route::post('schedules', [ScheduleController::class, 'store']); Route::put('schedules/{id}', [ScheduleController::class, 'update']); Route::delete('schedules/{id}', [ScheduleController::class, 'destroy']);
        });
        Route::middleware('role:ADMIN')->group(function (): void {
            Route::get('users', [UserController::class, 'index']); Route::post('users', [UserController::class, 'store']);
            Route::get('users/{id}', [UserController::class, 'show']); Route::put('users/{id}', [UserController::class, 'update']); Route::delete('users/{id}', [UserController::class, 'destroy']);
        });
    });
});
