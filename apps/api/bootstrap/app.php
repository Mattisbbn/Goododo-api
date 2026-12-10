<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Foundation\Events\DiagnosingHealth;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        then: function (): void {
            Route::get('/', fn () => response()->json(['status' => 'ok']));
            Route::get('/up', function () {
                event(new DiagnosingHealth);

                return response()->json(['status' => 'ok']);
            });
        },
    )
    ->withMiddleware(function (Middleware $middleware): void {
        if (env('TRUST_COOLIFY_PROXY', false)) {
            $middleware->trustProxies(at: '*', headers: Request::HEADER_X_FORWARDED_FOR);
        }

        $middleware->redirectGuestsTo(fn () => null);
        $middleware->preventRequestsDuringMaintenance(except: ['up']);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(fn (Request $request) => true);
    })->create();
