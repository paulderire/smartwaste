<?php

namespace App\Http\Controllers\Api\V1;

use App\Models\CollectionTeam;
use App\Services\AccessScope;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TeamController extends ResourceController
{
    protected string $model = CollectionTeam::class;
    protected string $resource = 'teams';
    protected array $relations = ['provider:id,name', 'members:id,name,email'];
    protected array $createRules = [
        'name' => ['required', 'string', 'max:255'], 'code' => ['required', 'string', 'max:80'],
        'provider_id' => ['nullable', 'exists:providers,id'],
        'member_ids' => ['sometimes', 'array'], 'member_ids.*' => ['exists:users,id'],
    ];
    protected array $updateRules = [
        'name' => ['sometimes', 'string', 'max:255'], 'is_active' => ['sometimes', 'boolean'],
        'member_ids' => ['sometimes', 'array'], 'member_ids.*' => ['exists:users,id'],
    ];
    public function index(Request $request): JsonResponse
    {
        $query = CollectionTeam::with($this->relations);
        if ($request->user()->role->name !== 'ADMIN') $query->where('provider_id', $request->user()->provider_id);
        if ($request->user()->role->name === 'COLLECTION_WORKER') $query->whereHas('members', fn ($q) => $q->whereKey($request->user()->id));
        return ApiResponse::paginated($query->paginate(15));
    }
    public function show(Request $request, int $id): JsonResponse
    {
        $q = CollectionTeam::with($this->relations);
        $this->scopeTeam($q, $request->user());
        return ApiResponse::success($q->findOrFail($id));
    }
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate($this->createRules); $members = $data['member_ids'] ?? []; unset($data['member_ids']);
        $providerId = $request->user()->role->name === 'ADMIN' ? $request->integer('provider_id') : $request->user()->provider_id;
        abort_unless($providerId, 422, 'Provider is required.');
        $this->validateMembers($members, $providerId);
        $team = CollectionTeam::create([...$data, 'provider_id' => $providerId]);
        $team->members()->sync($members);
        return ApiResponse::success($team->load($this->relations), 'Team created', 201);
    }
    public function update(Request $request, int $id): JsonResponse
    {
        $q = CollectionTeam::query(); $this->scopeTeam($q, $request->user()); $team = $q->findOrFail($id);
        $data = $request->validate($this->updateRules);
        if (array_key_exists('member_ids', $data)) {
            $this->validateMembers($data['member_ids'], $team->provider_id); $team->members()->sync($data['member_ids']); unset($data['member_ids']);
        }
        $team->update($data);
        return ApiResponse::success($team->refresh()->load($this->relations), 'Team updated');
    }
    public function destroy(Request $request, int $id): JsonResponse
    {
        $q = CollectionTeam::query(); $this->scopeTeam($q, $request->user()); $q->findOrFail($id)->delete();
        return response()->json(null, 204);
    }
    private function scopeTeam($q, $user): void
    {
        if ($user->role->name !== 'ADMIN') $q->where('provider_id', $user->provider_id);
        if ($user->role->name === 'COLLECTION_WORKER') $q->whereHas('members', fn ($m) => $m->whereKey($user->id));
    }
    private function validateMembers(array $ids, int $providerId): void
    {
        foreach ($ids as $id) abort_unless(\App\Models\User::whereKey($id)->where('provider_id', $providerId)->whereHas('role', fn ($q) => $q->where('name', 'COLLECTION_WORKER'))->exists(), 422, 'Every team member must be a worker for this provider.');
    }
    protected function filters(): array { return ['provider_id', 'is_active']; }
    protected function searchColumns(): array { return ['name', 'code']; }
}
