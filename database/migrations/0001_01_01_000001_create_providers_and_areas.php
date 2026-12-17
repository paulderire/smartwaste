<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('service_areas', function (Blueprint $table) {
            $table->id(); $table->string('province')->default('Kigali City'); $table->string('district');
            $table->string('sector'); $table->string('cell')->nullable(); $table->string('village')->nullable();
            $table->boolean('is_active')->default(true); $table->timestamps();
            $table->unique(['province', 'district', 'sector', 'cell', 'village'], 'service_area_location_unique');
            $table->index(['district', 'sector']);
        });
        Schema::create('provider_service_area', function (Blueprint $table) {
            $table->id(); $table->foreignId('provider_id')->constrained()->cascadeOnDelete();
            $table->foreignId('service_area_id')->constrained()->cascadeOnDelete();
            $table->timestamps(); $table->unique(['provider_id', 'service_area_id']);
        });
        Schema::create('households', function (Blueprint $table) {
            $table->id(); $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('service_area_id')->constrained()->restrictOnDelete();
            $table->string('name'); $table->string('reference')->unique(); $table->text('physical_address');
            $table->string('status', 30)->default('ACTIVE'); $table->timestamps(); $table->index(['user_id', 'service_area_id']);
        });
    }
    public function down(): void
    {
        Schema::dropIfExists('households'); Schema::dropIfExists('provider_service_area');
        Schema::dropIfExists('service_areas');
    }
};
