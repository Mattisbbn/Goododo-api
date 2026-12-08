<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('email_login_codes', function (Blueprint $table): void {
            $table->string('id', 64)->primary();
            $table->string('email');
            $table->string('code_hash', 64);
            $table->unsignedSmallInteger('failures')->default(0);
            $table->timestamp('expires_at')->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('email_login_codes');
    }
};
