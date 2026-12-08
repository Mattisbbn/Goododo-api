<?php

namespace App\Http\Controllers;

use App\Http\Responses\AuthTokenResponse;
use App\Models\EmailLoginCode;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Mail\Message;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Throwable;

class EmailLoginController extends Controller
{
    public function start(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => ['required', 'string', 'email', 'max:255']]);
        $email = Str::lower($data['email']);
        $transport = config('mail.mailers.'.config('mail.default').'.transport');
        abort_if(
            blank($transport) || in_array($transport, ['log', 'array', 'failover', 'roundrobin'], true),
            503,
            'L’envoi de codes par e-mail nécessite un service de messagerie configuré.',
        );

        $id = Str::random(64);
        $code = sprintf('%08d', random_int(0, 99_999_999));
        $attempt = EmailLoginCode::create([
            'id' => $id,
            'email' => $email,
            'code_hash' => $this->digest($id, $code),
            'expires_at' => now()->addMinutes(10),
        ]);

        try {
            $sent = Mail::raw("Ton code de connexion Goododo est $code. Il expire dans 10 minutes.", function (Message $message) use ($email): void {
                $message->to($email)->subject('Ton code de connexion Goododo');
            });
        } catch (Throwable $exception) {
            $sent = null;
            Log::warning('Goododo login code delivery failed.', ['exception_type' => $exception::class]);
        }

        if ($sent === null) {
            $attempt->delete();
            abort(503, 'Le code n’a pas pu être envoyé. Réessaie dans un instant.');
        }

        return response()->json(['attempt' => $id], 202)->header('Cache-Control', 'no-store');
    }

    public function verify(Request $request): JsonResponse
    {
        $data = $request->validate([
            'attempt' => ['required', 'string', 'regex:/\A[A-Za-z0-9]{64}\z/'],
            'code' => ['required', 'string', 'regex:/\A[0-9]{8}\z/'],
        ]);

        return DB::transaction(function () use ($data): ?JsonResponse {
            $attempt = EmailLoginCode::query()->where('expires_at', '>', now())->lockForUpdate()->find($data['attempt']);
            if ($attempt === null) {
                return null;
            }

            if (! hash_equals($attempt->code_hash, $this->digest($attempt->id, $data['code']))) {
                if ($attempt->failures >= 4) {
                    $attempt->delete();
                } else {
                    $attempt->increment('failures');
                }

                return null;
            }

            $user = User::matchingEmail($attempt->email)->first()
                ?? User::firstOrCreate(['email' => $attempt->email], [
                    'name' => Str::before($attempt->email, '@'),
                    'password' => Str::random(64),
                ]);
            if ($user->email_verified_at === null) {
                $user->forceFill(['email_verified_at' => now()])->save();
            }
            $attempt->delete();

            return AuthTokenResponse::forUser($user);
        }) ?? abort(422, 'Code incorrect, expiré ou déjà utilisé.');
    }

    private function digest(string $id, string $code): string
    {
        return hash_hmac('sha256', $id.':'.$code, app('encrypter')->getKey());
    }
}
