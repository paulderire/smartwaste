<?php

namespace App\Http\Controllers\Api\V1;

use App\Models\Role;
use App\Models\User;
use Illuminate\Http\Request;

class UserController extends ResourceController
{
    protected string $model = User::class;
    protected string $resource = 'users';
    protected array $relations = ['role'];
    protected array $createRules = [
        'name' => ['required', 'string', 'max:255'], 'email' => ['required', 'email', 'unique:users'],
        'phone' => ['nullable', 'string', 'max:40'], 'password' => ['required', 'string', 'min:12'],
        'role' => ['required', 'in:RESIDENT,PROVIDER_MANAGER,COLLECTION_WORKER'],
        'provider_id' => ['nullable', 'exists:providers,id'], 'is_active' => ['sometimes', 'boolean'],
    ];
    protected array $updateRules = [
        'name' => ['sometimes', 'string', 'max:255'], 'email' => ['sometimes', 'email'],
        'phone' => ['nullable', 'string', 'max:40'], 'password' => ['sometimes', 'string', 'min:12'],
        'role' => ['sometimes', 'in:RESIDENT,PROVIDER_MANAGER,COLLECTION_WORKER'],
        'provider_id' => ['nullable', 'exists:providers,id'], 'is_active' => ['sometimes', 'boolean'],
    ];
    protected function prepareCreate(Request $request, array $data): array
    {
        $data['role_id'] = Role::where('name', $data['role'])->value('id');
        unset($data['role']);
        if ($data['role_id'] !== Role::where('name', 'RESIDENT')->value('id') && empty($data['provider_id'])) abort(422, 'Provider is required for operational roles.');
        return $data;
    }
    protected function prepareUpdate(Request $request, array $data): array
    {
        if (isset($data['role'])) { $data['role_id'] = Role::where('name', $data['role'])->value('id'); unset($data['role']); }
        if (($data['role_id'] ?? null) && $data['role_id'] !== Role::where('name', 'RESIDENT')->value('id') && empty($data['provider_id'])) {
            abort(422, 'Provider is required for operational roles.');
        }
        return $data;
    }
    protected function filters(): array { return ['is_active', 'provider_id']; }
    protected function searchColumns(): array { return ['name', 'email', 'phone']; }
    protected function sortable(): array { return ['id', 'name', 'email', 'created_at']; }
}
