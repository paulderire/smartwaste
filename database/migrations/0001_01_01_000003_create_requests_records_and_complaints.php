<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('collection_requests', function (Blueprint $table) {
            $table->id(); $table->foreignId('household_id')->constrained()->restrictOnDelete();
            $table->foreignId('provider_id')->constrained()->restrictOnDelete();
            $table->foreignId('collection_team_id')->nullable()->constrained()->nullOnDelete();
            $table->date('preferred_collection_date'); $table->string('waste_category', 50);
            $table->text('description')->nullable(); $table->decimal('estimated_volume', 8, 2)->nullable();
            $table->text('special_instructions')->nullable(); $table->string('status', 30)->default('SUBMITTED');
            $table->timestamps(); $table->index(['provider_id', 'status', 'preferred_collection_date']);
            $table->index(['household_id', 'created_at']);
        });
        Schema::create('collection_records', function (Blueprint $table) {
            $table->id(); $table->foreignId('collection_request_id')->constrained()->restrictOnDelete();
            $table->foreignId('schedule_id')->nullable()->constrained('collection_schedules')->nullOnDelete();
            $table->foreignId('household_id')->constrained()->restrictOnDelete();
            $table->foreignId('collection_team_id')->constrained()->restrictOnDelete();
            $table->foreignId('worker_id')->constrained('users')->restrictOnDelete();
            $table->date('collection_date'); $table->time('actual_time')->nullable();
            $table->string('status', 30)->default('PENDING'); $table->text('notes')->nullable();
            $table->text('completion_remarks')->nullable(); $table->timestamps();
            $table->index(['collection_team_id', 'status', 'collection_date']); $table->index(['worker_id', 'status']);
        });
        Schema::create('complaints', function (Blueprint $table) {
            $table->id(); $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->foreignId('household_id')->constrained()->restrictOnDelete();
            $table->foreignId('collection_request_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('provider_id')->constrained()->restrictOnDelete();
            $table->string('category', 40); $table->text('description');
            $table->string('status', 30)->default('SUBMITTED'); $table->text('resolution_notes')->nullable();
            $table->timestamp('resolved_at')->nullable(); $table->timestamps();
            $table->index(['provider_id', 'status', 'created_at']); $table->index(['user_id', 'status']);
        });
        Schema::create('personal_access_tokens', function (Blueprint $table) {
            $table->id(); $table->morphs('tokenable'); $table->text('name');
            $table->string('token', 64)->unique(); $table->text('abilities')->nullable();
            $table->timestamp('last_used_at')->nullable(); $table->timestamp('expires_at')->nullable(); $table->timestamps();
        });
    }
    public function down(): void
    {
        Schema::dropIfExists('personal_access_tokens'); Schema::dropIfExists('complaints');
        Schema::dropIfExists('collection_records'); Schema::dropIfExists('collection_requests');
    }
};
