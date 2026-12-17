<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ApiSecurityTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['ADMIN', 'RESIDENT', 'PROVIDER_MANAGER', 'COLLECTION_WORKER'] as $name) Role::firstOrCreate(['name' => $name]);
    }

    public function test_public_registration_cannot_select_an_elevated_role(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'Bad Actor', 'email' => 'bad@example.rw', 'role' => 'ADMIN',
            'password' => 'long-enough-password', 'password_confirmation' => 'long-enough-password',
        ]);
        $response->assertCreated();
        $this->assertSame('RESIDENT', User::where('email', 'bad@example.rw')->first()->role->name);
    }

    public function test_private_route_requires_a_token(): void
    {
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_resident_cannot_read_user_administration(): void
    {
        $resident = User::create(['role_id' => Role::where('name', 'RESIDENT')->value('id'), 'name' => 'Resident', 'email' => 'resident@test.rw', 'password' => 'correct-horse-battery', 'is_active' => true]);
        $this->actingAs($resident, 'sanctum')->getJson('/api/v1/users')->assertForbidden();
    }
}
