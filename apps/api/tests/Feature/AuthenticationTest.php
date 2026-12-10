<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Mail\Message;
use Illuminate\Mail\SentMessage;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Mail;
use Mockery;
use Symfony\Component\Mime\Email;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config(['app.key' => 'base64:'.base64_encode(random_bytes(32))]);
    }

    public function test_email_code_creates_a_verified_account_and_can_only_be_used_once(): void
    {
        [$attempt, $code] = $this->sendCode('Camille@example.test');
        $this->assertDatabaseEmpty('users');
        $this->postJson('/api/auth/email/verify', [
            'attempt' => $attempt, 'code' => $code === '00000000' ? '00000001' : '00000000',
        ])->assertUnprocessable();
        $proof = ['attempt' => $attempt, 'code' => $code];
        $session = $this->postJson('/api/auth/email/verify', $proof)
            ->assertOk()->assertJsonPath('user.email', 'camille@example.test');
        $this->postJson('/api/auth/email/verify', $proof)->assertUnprocessable();

        $user = User::sole();
        $this->assertNotNull($user->email_verified_at);
        $otherToken = $user->createToken('autre appareil')->plainTextToken;
        $token = $session->json('token');
        $this->withToken($token)->getJson('/api/auth/user')->assertOk()->assertJsonPath('id', $user->id);
        Auth::forgetGuards();
        $this->postJson('/api/auth/logout')->assertNoContent();
        Auth::forgetGuards();
        $this->getJson('/api/auth/user')->assertUnauthorized();
        Auth::forgetGuards();
        $this->withToken($otherToken)->getJson('/api/auth/user')->assertOk();
    }

    public function test_email_code_reuses_an_existing_account_and_limits_resends(): void
    {
        $user = User::factory()->create(['email' => 'Camille@example.test']);
        [$attempt, $code] = $this->sendCode('camille@example.test', sends: 11);
        for ($request = 1; $request < 10; $request++) {
            $this->postJson('/api/auth/email/start', ['email' => 'CAMILLE@example.test'])->assertAccepted();
        }
        $this->postJson('/api/auth/email/start', ['email' => 'CAMILLE@example.test'])->assertTooManyRequests();
        $this->travel(1)->minute();
        $this->postJson('/api/auth/email/start', ['email' => 'CAMILLE@example.test'])->assertAccepted();
        $this->postJson('/api/auth/email/verify', compact('attempt', 'code'))
            ->assertOk()->assertJsonPath('user.id', $user->id);
        $this->assertDatabaseCount('users', 1);
    }

    public function test_email_codes_expire_and_five_invalid_codes_consume_the_attempt(): void
    {
        [$attempt, $code] = $this->sendCode('expired@example.test');
        $this->travel(11)->minutes();
        $this->postJson('/api/auth/email/verify', compact('attempt', 'code'))->assertUnprocessable();

        [$attempt, $code] = $this->sendCode('limited@example.test');
        $wrongCode = $code === '00000000' ? '00000001' : '00000000';
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/auth/email/verify', ['attempt' => $attempt, 'code' => $wrongCode])->assertUnprocessable();
        }
        $this->postJson('/api/auth/email/verify', compact('attempt', 'code'))->assertUnprocessable();
        $this->assertDatabaseEmpty('personal_access_tokens');
    }

    public function test_unconfigured_mail_is_reported_without_creating_a_code(): void
    {
        config(['mail.default' => 'log']);
        $this->postJson('/api/auth/email/start', ['email' => 'camille@example.test'])->assertServiceUnavailable();
        $this->assertDatabaseEmpty('email_login_codes');
    }

    public function test_public_api_is_accessible_and_obsolete_authentication_routes_are_disabled(): void
    {
        $this->get('/api/auth/user')->assertUnauthorized();
        $this->postJson('/api/auth/logout')->assertUnauthorized();
        $this->postJson('/api/auth/social/google/link')->assertUnauthorized();
        $this->postJson('/api/auth/social/google/complete-link')->assertUnauthorized();
        $this->get('/sanctum/csrf-cookie')->assertNotFound();
        $this->postJson('/api/auth/login')->assertNotFound();
        $this->postJson('/api/auth/register')->assertNotFound();
        $this->postJson('/api/auth/social/apple/start')->assertNotFound();
        $this->postJson('/api/auth/social/facebook/start')->assertNotFound();
        $this->getJson('/api/health')->assertOk();
        $this->getJson('/api/sleep-sessions')->assertOk();
    }

    private function sendCode(string $email, int $sends = 1): array
    {
        config(['mail.default' => 'smtp']);
        $code = null;
        Mail::shouldReceive('raw')->times($sends)->withArgs(function (string $body, callable $address) use (&$code, $email): bool {
            preg_match('/[0-9]{8}/', $body, $matches);
            $code = $matches[0];
            $message = new Message(new Email);
            $address($message);
            $this->assertSame(strtolower($email), $message->getSymfonyMessage()->getTo()[0]->getAddress());

            return true;
        })->andReturn(Mockery::mock(SentMessage::class));

        $response = $this->postJson('/api/auth/email/start', ['email' => $email])
            ->assertAccepted()->assertJsonMissingPath('code')->assertJsonMissingPath('token');

        return [$response->json('attempt'), $code];
    }
}
