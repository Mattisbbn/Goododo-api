<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\EmailLoginController;
use App\Http\Controllers\SocialAuthController;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => response()->json(['status' => 'ok']));

Route::get('/sleep-sessions', fn () => response()->json([
    'data' => [
        [
            'id' => 1,
            'started_at' => '2026-12-06T22:30:00Z',
            'ended_at' => '2026-12-07T06:30:00Z',
            'duration_minutes' => 480,
        ],
    ],
]));

Route::prefix('auth')->group(function (): void {
    Route::post('/email/start', [EmailLoginController::class, 'start'])->middleware('throttle:auth-email-send');
    Route::post('/email/verify', [EmailLoginController::class, 'verify'])->middleware('throttle:auth-email-verify');

    Route::middleware('auth:sanctum')->group(function (): void {
        Route::get('/user', [AuthController::class, 'user']);
        Route::post('/logout', [AuthController::class, 'logout']);
    });

    Route::get('/google/callback', [SocialAuthController::class, 'callback'])
        ->middleware('throttle:auth-social')->name('auth.google.callback');

    Route::prefix('social/google')
        ->middleware('throttle:auth-social')->group(function (): void {
            Route::post('/start', [SocialAuthController::class, 'start']);
            Route::post('/link', [SocialAuthController::class, 'link'])->middleware('auth:sanctum');
            Route::get('/redirect/{attempt}', [SocialAuthController::class, 'redirectToProvider'])
                ->where('attempt', '[A-Za-z0-9]{64}')->name('auth.social.redirect');
            Route::get('/callback', [SocialAuthController::class, 'callback'])->name('auth.social.callback');
            Route::post('/complete', [SocialAuthController::class, 'complete']);
            Route::post('/complete-link', [SocialAuthController::class, 'completeLink'])->middleware('auth:sanctum');
        });
});
