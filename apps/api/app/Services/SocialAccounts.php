<?php

namespace App\Services;

use App\Models\SocialAccount;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SocialAccounts
{
    public function resolve(string $provider, array $identity, ?User $actor): User
    {
        $key = ['provider' => $provider, 'provider_user_id' => $identity['id']];

        try {
            return DB::transaction(function () use ($key, $identity, $actor): User {
                $account = SocialAccount::where($key)->first();

                if ($actor !== null) {
                    if ($account?->user_id === $actor->id) {
                        return $actor;
                    }

                    abort_if(
                        $account || $actor->socialAccounts()->where('provider', $key['provider'])->exists(),
                        409,
                        'Cette identité ou ce fournisseur est déjà associé.',
                    );

                    $actor->socialAccounts()->create($key);

                    return $actor;
                }

                if ($account !== null) {
                    return $account->user;
                }

                abort_if(! $identity['email_verified'], 422, 'Google doit transmettre une adresse e-mail vérifiée pour la première connexion.');
                abort_if(
                    User::matchingEmail($identity['email'])->exists(),
                    409,
                    'Un compte utilise déjà cette adresse e-mail. Connecte-toi à ce compte pour y associer le fournisseur.',
                );

                $user = User::create([
                    'name' => $identity['name'] ?? Str::before($identity['email'], '@'),
                    'email' => $identity['email'],
                    'password' => Str::random(64),
                ]);
                if ($identity['email_verified']) {
                    $user->forceFill(['email_verified_at' => now()])->save();
                }
                $user->socialAccounts()->create($key);

                return $user;
            });
        } catch (UniqueConstraintViolationException) {
            abort(409, 'Ce compte ou cette identité vient d’être associé. Relance la connexion.');
        }
    }
}
