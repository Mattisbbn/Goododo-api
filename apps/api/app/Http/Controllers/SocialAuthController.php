<?php

namespace App\Http\Controllers;

use App\Http\Responses\AuthTokenResponse;
use App\Models\OAuthAttempt;
use App\Models\User;
use App\Services\SocialAccounts;
use App\Services\SocialIdentityProvider;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Cookie;

class SocialAuthController extends Controller
{
    private const EXPIRED = 'Demande de connexion invalide ou expirée.';

    private const FAILED = 'Impossible de vérifier l’identité auprès du fournisseur.';

    public function __construct(
        private SocialIdentityProvider $providers,
        private SocialAccounts $accounts,
    ) {}

    public function start(): JsonResponse
    {
        return $this->createAttempt();
    }

    public function link(Request $request): JsonResponse
    {
        return $this->createAttempt($request->user());
    }

    private function createAttempt(?User $actor = null): JsonResponse
    {
        $callbackUrl = $this->providers->callbackUrl();
        $origin = substr($callbackUrl, 0, -strlen(parse_url($callbackUrl, PHP_URL_PATH)));

        $proof = Str::random(64);
        $attempt = OAuthAttempt::create([
            'id' => Str::random(64),
            'actor_id' => $actor?->id,
            'provider' => 'google',
            'native' => false,
            'status' => OAuthAttempt::PENDING,
            'proof_hash' => hash('sha256', $proof),
            'nonce' => Str::random(64),
            'expires_at' => now()->addMinutes(5),
        ]);

        return response()->json([
            'attempt' => $attempt->id,
            'proof' => $proof,
            'url' => $origin.route('auth.social.redirect', ['attempt' => $attempt->id], absolute: false),
        ], 201)->header('Cache-Control', 'no-store');
    }

    public function redirectToProvider(string $attempt): RedirectResponse
    {
        $flow = $this->findAttempt($attempt);
        $this->providers->callbackUrl();

        $browserKey = Str::random(64);
        abort_unless($flow->claim(OAuthAttempt::PENDING, OAuthAttempt::REDIRECTED, [
            'browser_hash' => hash('sha256', $browserKey),
        ]), 422, self::EXPIRED);

        return $this->providers->redirect($flow, $this->state($flow, $browserKey))
            ->withCookie($this->browserCookie($flow, $browserKey)->withExpires($flow->expires_at))
            ->header('Cache-Control', 'no-store')
            ->header('Referrer-Policy', 'no-referrer');
    }

    public function callback(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'state' => ['required', 'string', 'regex:/\A[A-Za-z0-9]{64}\.[a-f0-9]{64}\z/'],
            'code' => ['nullable', 'string', 'max:4096'],
            'error' => ['nullable', 'string', 'max:255'],
        ]);
        $flow = $this->findAttempt(Str::before($data['state'], '.'));
        $browserKey = $request->cookie($this->cookieName($flow));

        abort_unless(
            is_string($browserKey)
            && hash_equals($flow->browser_hash ?? '', hash('sha256', $browserKey))
            && hash_equals($this->state($flow, $browserKey), $data['state'])
            && $flow->claim(OAuthAttempt::REDIRECTED, OAuthAttempt::PROCESSING),
            422,
            self::EXPIRED,
        );

        $identity = empty($data['error']) && filled($data['code'] ?? null) ? $this->providers->verify($flow) : null;
        $flow->identity = $identity;
        // The app must receive this code through the deep link as well as hold the original proof.
        $code = Str::random(64);
        $flow->claim(OAuthAttempt::PROCESSING, $identity === null ? OAuthAttempt::FAILED : OAuthAttempt::READY, [
            'identity' => $flow->getAttributes()['identity'],
            'browser_hash' => null,
            'handoff_hash' => hash('sha256', $code),
        ]);

        return redirect()->away('goododo://auth?code='.$code)
            ->withCookie($this->browserCookie($flow, '')->withExpires(1))
            ->header('Cache-Control', 'no-store')
            ->header('Referrer-Policy', 'no-referrer');
    }

    public function complete(Request $request): JsonResponse
    {
        return AuthTokenResponse::forUser($this->redeem($request));
    }

    public function completeLink(Request $request): JsonResponse
    {
        $this->redeem($request, $request->user());

        return response()->json(['provider' => 'google'])->header('Cache-Control', 'no-store');
    }

    private function redeem(Request $request, ?User $actor = null): User
    {
        $data = $request->validate([
            'attempt' => ['required', 'string', 'regex:/\A[A-Za-z0-9]{64}\z/'],
            'proof' => ['required', 'string', 'regex:/\A[A-Za-z0-9]{64}\z/'],
            'code' => ['required', 'string', 'regex:/\A[A-Za-z0-9]{64}\z/'],
        ]);
        $flow = $this->findAttempt($data['attempt']);

        abort_unless(
            $flow->actor_id === $actor?->id
            && hash_equals($flow->proof_hash, hash('sha256', $data['proof']))
            && in_array($flow->status, [OAuthAttempt::READY, OAuthAttempt::FAILED], true)
            && hash_equals($flow->handoff_hash ?? '', hash('sha256', $data['code']))
            && $flow->consume(),
            422,
            self::EXPIRED,
        );

        $identity = $flow->identity;
        abort_if($identity === null, 422, self::FAILED);

        return $this->accounts->resolve('google', $identity, $actor);
    }

    private function findAttempt(string $id): OAuthAttempt
    {
        $flow = OAuthAttempt::active()->where('provider', 'google')->where('native', false)->find($id);
        abort_if($flow === null, 422, self::EXPIRED);

        return $flow;
    }

    private function cookieName(OAuthAttempt $flow): string
    {
        return 'goododo_oauth_'.$flow->id;
    }

    private function browserCookie(OAuthAttempt $flow, string $value): Cookie
    {
        $callbackUrl = $this->providers->callbackUrl();

        return Cookie::create($this->cookieName($flow), $value)
            ->withPath(parse_url($callbackUrl, PHP_URL_PATH))
            ->withSecure(str_starts_with($callbackUrl, 'https://'))
            ->withSameSite(Cookie::SAMESITE_LAX);
    }

    private function state(OAuthAttempt $flow, string $browserKey): string
    {
        return $flow->id.'.'.hash_hmac('sha256', $flow->id, $browserKey);
    }
}
