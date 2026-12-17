<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('collection_teams', function (Blueprint $table) {
            $table->id(); $table->foreignId('provider_id')->constrained()->cascadeOnDelete();
            $table->string('name'); $table->string('code'); $table->boolean('is_active')->default(true); $table->timestamps();
            $table->unique(['provider_id', 'code']);
        });
        Schema::create('team_members', function (Blueprint $table) {
            $table->id(); $table->foreignId('collection_team_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete(); $table->boolean('is_active')->default(true); $table->timestamps();
            $table->unique(['collection_team_id', 'user_id']);
        });
        Schema::create('collection_schedules', function (Blueprint $table) {
            $table->id(); $table->foreignId('provider_id')->constrained()->cascadeOnDelete();
            $table->foreignId('service_area_id')->constrained()->restrictOnDelete();
            $table->foreignId('collection_team_id')->constrained()->restrictOnDelete();
            $table->date('collection_date'); $table->time('planned_time')->nullable();
            $table->string('frequency', 20)->default('ONCE'); $table->string('status', 30)->default('PLANNED');
            $table->text('instructions')->nullable(); $table->timestamps();
            $table->index(['provider_id', 'collection_date', 'status']);
        });
    }
    public function down(): void
    {
        Schema::dropIfExists('collection_schedules'); Schema::dropIfExists('team_members'); Schema::dropIfExists('collection_teams');
    }
};
