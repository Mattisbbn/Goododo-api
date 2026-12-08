<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;

class EmailLoginCode extends Model
{
    use MassPrunable;

    public $incrementing = false;

    public $timestamps = false;

    protected $keyType = 'string';

    protected $fillable = ['id', 'email', 'code_hash', 'expires_at'];

    public function prunable(): Builder
    {
        return static::where('expires_at', '<=', now());
    }
}
