<?php

namespace App\Http\Controllers\Api\V1;

use App\Models\CollectionSchedule;
use App\Models\CollectionTeam;
use App\Services\AccessScope;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ScheduleController extends ResourceController
{
    protected string $model = CollectionSchedule::class;
    protected string $resource = 'schedules';
    protected array $relations = ['provider:id,name', 'serviceArea', 'team:id,name,code'];
    protected array $createRules = [
        'provider_id' => ['nullable', 'exists:providers,id'],
        'service_area_id' => ['required', 'exists:service_areas,id'], 'collection_team_id' => ['required', 'exists:collection_teams,id'],
        'collection_date' => ['required', 'date', 'after_or_equal:today'], 'planned_time' => ['nullable', 'date_format:H:i'],
        'frequency' => ['required', 'in:ONCE,DAILY,WEEKLY,MONTHLY'], 'instructions' => ['nullable', 'string'],
    ];
    protected array $updateRules = [
        'service_area_id' => ['sometimes', 'exists:service_areas,id'], 'collection_team_id' => ['sometimes', 'exists:collection_teams,id'],
        'collection_date' => ['sometimes', 'date', 'after_or_equal:today'], 'planned_time' => ['nullable', 'date_format:H:i'],
        'frequency' => ['sometimes', 'in:ONCE,DAILY,WEEKLY,MONTHLY'], 'status' => ['sometimes', 'in:PLANNED,CANCELLED,COMPLETED'],
        'instructions' => ['nullable', 'string'],
    ];
    public function index(Request $request): JsonResponse
    {
        $q = CollectionSchedule::with($this->relations);
        if (! in_array($request->user()->role->name, ['ADMIN', 'RESIDENT'], true)) $q->where('provider_id', $request->user()->provider_id);
        if ($request->user()->role->name === 'COLLECTION_WORKER') $q->whereHas('team.members', fn ($m) => $m->whereKey($request->user()->id)->where('team_members.is_active', true));
        if ($request->user()->role->name === 'RESIDENT') $q->whereHas('serviceArea.households', fn ($h) => $h->where('user_id', $request->user()->id));
        foreach (['service_area_id', 'collection_date', 'status'] as $key) if ($request->filled($key)) $q->where($key, $request->query($key));
        return ApiResponse::paginated($q->paginate(15)->withQueryString());
    }
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate($this->createRules);
        $team = CollectionTeam::findOrFail($data['collection_team_id']);
        $providerId = $request->user()->role->name === 'ADMIN' ? $request->integer('provider_id') : $request->user()->provider_id;
        abort_unless($providerId && $team->provider_id === $providerId, 403, 'Team does not belong to your provider.');
        abort_unless($team->is_active && $team->provider->serviceAreas()->whereKey($data['service_area_id'])->exists(), 422, 'Team provider is not assigned to the selected service area.');
        $conflict = CollectionSchedule::where('collection_team_id', $team->id)->whereDate('collection_date', $data['collection_date'])->where('status', 'PLANNED')->exists();
        abort_if($conflict, 409, 'The team already has a planned schedule for that date.');
        $item = CollectionSchedule::create([...$data, 'provider_id' => $providerId]);
        return ApiResponse::success($item->load($this->relations), 'Schedule created', 201);
    }
    public function show(Request $request, int $id): JsonResponse { return ApiResponse::success($this->scoped($request)->with($this->relations)->findOrFail($id)); }
    public function update(Request $request, int $id): JsonResponse
    {
        $item = $this->scoped($request)->findOrFail($id); $data = $request->validate($this->updateRules);
        $teamId = $data['collection_team_id'] ?? $item->collection_team_id;
        $areaId = $data['service_area_id'] ?? $item->service_area_id;
        $team = CollectionTeam::whereKey($teamId)->where('provider_id', $item->provider_id)->firstOrFail();
        abort_unless($team->provider->serviceAreas()->whereKey($areaId)->exists(), 422, 'Team provider must cover the selected service area.');
        $item->update($data); return ApiResponse::success($item->refresh()->load($this->relations), 'Schedule updated');
    }
    public function destroy(Request $request, int $id): JsonResponse { $this->scoped($request)->findOrFail($id)->delete(); return response()->json(null, 204); }
    private function scoped(Request $request) { $q = CollectionSchedule::query(); if ($request->user()->role->name !== 'ADMIN' && $request->user()->role->name !== 'RESIDENT') $q->where('provider_id', $request->user()->provider_id); if ($request->user()->role->name === 'COLLECTION_WORKER') $q->whereHas('team.members', fn ($m) => $m->whereKey($request->user()->id)->where('team_members.is_active', true)); if ($request->user()->role->name === 'RESIDENT') $q->whereHas('serviceArea.households', fn ($h) => $h->where('user_id', $request->user()->id)); return $q; }
}
