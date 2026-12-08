<?php

namespace Tests\Feature;

use App\Models\User;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Middleware;
use GuzzleHttp\Psr7\Response;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Tests\TestCase;

class SocialAuthenticationTest extends TestCase
{
    use RefreshDatabase;

    private array $httpHistory = [];

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'app.url' => 'http://localhost:8000',
            'app.key' => 'base64:'.base64_encode(random_bytes(32)),
            'services.google.client_id' => 'google-test-client',
            'services.google.client_secret' => 'google-test-secret',
            'services.google.redirect' => 'https://goododo.test/api/auth/google/callback',
        ]);
    }

    public function test_google_callback_matches_its_registered_origin_and_requires_a_one_time_browser_and_app_proof(): void
    {
        $this->providerReplies();
        $attempt = $this->postJson('/api/auth/social/google/start')->assertCreated()->json();
        $this->assertStringStartsWith('https://goododo.test/', $attempt['url']);
        $proof = $this->authorize($attempt);
        $this->assertCount(2, $this->httpHistory);
        $this->assertDatabaseEmpty('personal_access_tokens');

        $this->postJson('/api/auth/social/google/complete', [...$proof, 'proof' => Str::random(64)])->assertUnprocessable();
        $this->postJson('/api/auth/social/google/complete', [...$proof, 'code' => Str::random(64)])->assertUnprocessable();
        $this->postJson('/api/auth/social/google/complete', $proof)
            ->assertOk()->assertJsonPath('user.email', 'camille@example.test')->assertJsonStructure(['token']);
        $this->postJson('/api/auth/social/google/complete', $proof)->assertUnprocessable();
        $this->assertDatabaseHas('social_accounts', ['provider' => 'google', 'provider_user_id' => 'google-user']);
    }

    public function test_google_email_match_requires_linking_from_the_authenticated_account(): void
    {
        config(['services.google.redirect' => 'https://goododo.test/api/auth/social/google/callback']);
        $owner = User::factory()->create(['email' => 'Camille@example.test']);
        $token = $owner->createToken('owner')->plainTextToken;

        $this->providerReplies();
        $guest = $this->postJson('/api/auth/social/google/start')->assertCreated()->json();
        $this->postJson('/api/auth/social/google/complete', $this->authorize($guest))->assertConflict();
        $this->assertDatabaseEmpty('social_accounts');

        $this->providerReplies();
        $linked = $this->withToken($token)->postJson('/api/auth/social/google/link')->assertCreated()->json();
        Auth::forgetGuards();
        $proof = $this->authorize($linked);
        $this->postJson('/api/auth/social/google/complete', $proof)->assertUnprocessable();
        $this->postJson('/api/auth/social/google/complete-link', $proof)->assertOk()->assertExactJson(['provider' => 'google']);
        $this->assertSame(1, $owner->socialAccounts()->count());
        $this->assertDatabaseCount('personal_access_tokens', 1);
    }

    public function test_google_rejects_an_invalid_callback_and_accepts_localhost_for_local_development(): void
    {
        config(['services.google.redirect' => 'https://goododo.test/wrong-path']);
        $this->postJson('/api/auth/social/google/start')->assertServiceUnavailable();
        $this->app->instance('env', 'local');
        config(['services.google.redirect' => 'http://10.216.175.41:8000/api/auth/google/callback']);
        $this->postJson('/api/auth/social/google/start')->assertServiceUnavailable();
        config(['services.google.redirect' => 'http://localhost:8000/api/auth/google/callback']);
        $this->postJson('/api/auth/social/google/start')->assertCreated();
    }

    private function authorize(array $attempt): array
    {
        $redirect = $this->get($attempt['url'])->assertRedirect();
        parse_str(parse_url($redirect->headers->get('Location'), PHP_URL_QUERY), $params);
        $cookie = $redirect->headers->getCookies()[0];
        $this->assertSame('S256', $params['code_challenge_method']);
        $this->assertSame(config('services.google.redirect'), $params['redirect_uri']);
        $this->assertSame(parse_url($params['redirect_uri'], PHP_URL_PATH), $cookie->getPath());
        $this->assertTrue($cookie->isSecure());
        $query = http_build_query(['state' => $params['state'], 'code' => 'google-code']);
        $callback = $params['redirect_uri'].'?'.$query;
        $this->getJson($callback)->assertUnprocessable();
        $cookies = [$cookie->getName() => $cookie->getValue()];
        $response = $this->call('GET', $callback, [], $cookies)->assertRedirect();
        $this->call('GET', $callback, [], $cookies)->assertUnprocessable();

        $location = $response->headers->get('Location');
        $this->assertStringStartsWith('goododo://auth?code=', $location);
        parse_str(parse_url($location, PHP_URL_QUERY), $handoff);

        return ['attempt' => $attempt['attempt'], 'proof' => $attempt['proof'], 'code' => $handoff['code']];
    }

    private function providerReplies(): void
    {
        $handler = HandlerStack::create(new MockHandler([
            new Response(200, [], '{"access_token":"google-access-token","scope":"openid email profile"}'),
            new Response(200, [], '{"sub":"google-user","email":"camille@example.test","email_verified":true,"name":"Camille"}'),
        ]));
        $handler->push(Middleware::history($this->httpHistory));
        config(['services.oauth_http.handler' => $handler]);
    }
}
