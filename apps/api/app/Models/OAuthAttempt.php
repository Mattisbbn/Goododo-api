<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;

class OAuthAttempt extends Model
{
    use MassPrunable;

    public const PENDING = 'pending';

    public const REDIRECTED = 'redirected';

    public const PROCESSING = 'processing';

    public const READY = 'ready';

    public const FAILED = 'failed';

    public $incrementing = false;

    public $timestamps = false;

    protected $keyType = 'string';

    protected $table = 'oauth_attempts';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'actor_id' => 'integer',
            'native' => 'boolean',
            'identity' => 'encrypted:array',
            'expires_at' => 'datetime',
        ];
    }

    #[Scope]
    protected function active(Builder $query): void
    {
        $query->where('expires_at', '>', now());
    }

    public function prunable(): Builder
    {
        return static::where('expires_at', '<=', now());
    }

    public function claim(string $from, string $to, array $attributes = []): bool
    {
        return static::query()->active()->whereKey($this->id)->where('status', $from)
            ->update(['status' => $to, ...$attributes]) === 1;
    }

    public function consume(): bool
    {
        return static::query()->active()->whereKey($this->id)->where('status', $this->status)->delete() === 1;
    }
}
