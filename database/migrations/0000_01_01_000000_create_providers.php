<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('providers', function (Blueprint $table) {
            $table->id(); $table->string('name'); $table->string('registration_number')->nullable()->unique();
            $table->string('contact_person'); $table->string('phone', 40); $table->string('email')->nullable()->unique();
            $table->string('address')->nullable(); $table->boolean('status')->default(true); $table->timestamps();
        });
    }
    public function down(): void { Schema::dropIfExists('providers'); }
};
