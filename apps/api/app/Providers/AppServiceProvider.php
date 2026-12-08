<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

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
        RateLimiter::for('auth-email-send', function (Request $request): array {
            $input = $request->input('email');
            $email = is_string($input) ? Str::lower($input) : '';

            return [
                Limit::perMinute(10)->by('ip:'.$request->ip()),
                Limit::perMinute(1)->by('resend:'.hash('sha256', $email)),
                Limit::perHour(5)->by('email:'.hash('sha256', $email)),
            ];
        });
        RateLimiter::for('auth-email-verify', fn (Request $request) => Limit::perMinute(30)->by($request->ip()));
        RateLimiter::for('auth-social', fn (Request $request) => Limit::perMinute(30)->by($request->ip()));
    }
}
