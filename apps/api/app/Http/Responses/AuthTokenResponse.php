<?php

namespace App\Http\Responses;

use App\Models\User;
use Illuminate\Http\JsonResponse;

class AuthTokenResponse
{
    public static function forUser(User $user, int $status = 200): JsonResponse
    {
        return response()->json([
            'token' => $user->createToken('Goododo')->plainTextToken,
            'token_type' => 'Bearer',
            'user' => $user,
        ], $status)->header('Cache-Control', 'no-store');
    }
}
