<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('oauth_attempts', function (Blueprint $table): void {
            $table->string('id', 64)->primary();
            $table->foreignId('actor_id')->nullable()->constrained('users')->cascadeOnDelete();
            $table->string('provider', 16);
            $table->boolean('native');
            $table->string('status', 16);
            $table->string('proof_hash', 64);
            $table->string('nonce', 64);
            $table->string('browser_hash', 64)->nullable();
            $table->string('handoff_hash', 64)->nullable();
            $table->text('identity')->nullable();
            $table->timestamp('expires_at')->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('oauth_attempts');
    }
};
