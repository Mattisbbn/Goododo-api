<?php

namespace App\Services;

use App\Models\OAuthAttempt;
use GuzzleHttp\Client;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\AbstractProvider;
use Laravel\Socialite\Two\User;
use Throwable;

class SocialIdentityProvider
{
    public function callbackUrl(): string
    {
        abort_unless(filled(config('services.google.client_id')) && filled(config('services.google.client_secret')),
            503, 'Le client OAuth Google doit être configuré sur l’API.');

        $url = config('services.google.redirect');
        $parts = parse_url($url);
        $loopback = in_array($parts['host'] ?? '', ['localhost', '127.0.0.1', '[::1]'], true);
        abort_unless(
            filter_var($url, FILTER_VALIDATE_URL)
            && in_array($parts['path'] ?? '', [route('auth.google.callback', absolute: false), route('auth.social.callback', absolute: false)], true)
            && array_intersect(['user', 'pass', 'query', 'fragment'], array_keys($parts)) === []
            && ($parts['scheme'] === 'https' || ($parts['scheme'] === 'http' && $loopback && app()->isLocal())),
            503,
            'GOOGLE_REDIRECT_URI doit pointer vers /api/auth/google/callback sur une adresse HTTPS. HTTP est réservé à localhost en développement.',
        );

        return $url;
    }

    public function redirect(OAuthAttempt $attempt, string $state): RedirectResponse
    {
        return $this->driver()->with([
            'state' => $state,
            'code_challenge' => rtrim(strtr(base64_encode(hash('sha256', $attempt->nonce, true)), '+/', '-_'), '='),
            'code_challenge_method' => 'S256',
        ])->redirect();
    }

    public function verify(OAuthAttempt $attempt): ?array
    {
        try {
            return $this->identity($this->driver()->with(['code_verifier' => $attempt->nonce])->user());
        } catch (Throwable $exception) {
            // Upstream exception messages can contain OAuth credentials or personal data.
            Log::warning('OAuth provider verification failed.', [
                'provider' => $attempt->provider,
                'exception_type' => $exception::class,
            ]);

            return null;
        }
    }

    private function driver(): AbstractProvider
    {
        $driver = clone Socialite::driver('google');
        $driver->setRequest(request());
        $driver->setHttpClient(new Client(config('services.oauth_http')));

        return $driver->stateless();
    }

    private function identity(User $user): ?array
    {
        $id = $user->getId();
        if ((! is_string($id) && ! is_int($id)) || (string) $id === '' || strlen((string) $id) > 255) {
            return null;
        }

        $raw = $user->getRaw();
        $claims = $user->getEmail();
        $email = is_string($claims) && strlen($claims) <= 255 && filter_var($claims, FILTER_VALIDATE_EMAIL)
            ? Str::lower($claims)
            : null;
        $verified = ($raw['email_verified'] ?? false) === true;
        $name = $user->getName();

        return [
            'id' => (string) $id,
            'email' => $email,
            'email_verified' => $email !== null && $verified,
            'name' => is_string($name) && trim($name) !== '' ? Str::limit(trim($name), 255, '') : null,
        ];
    }
}
