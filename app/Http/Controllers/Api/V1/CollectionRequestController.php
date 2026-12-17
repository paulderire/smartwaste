<?php

namespace App\Http\Controllers\Api\V1;

use App\Models\CollectionRequest as WasteRequest;
use App\Models\CollectionTeam;
use App\Models\Household;
use App\Models\ServiceArea;
use App\Services\AccessScope;
use App\Services\RequestWorkflow;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CollectionRequestController extends ResourceController
{
    protected string $model = WasteRequest::class;
    protected string $resource = 'requests';
    protected array $relations = ['household.resident:id,name,email', 'provider:id,name', 'team:id,name'];
    protected array $createRules = [
        'household_id' => ['required', 'exists:households,id'], 'preferred_collection_date' => ['required', 'date', 'after_or_equal:today'],
        'waste_category' => ['required', 'in:GENERAL,RECYCLABLE,ORGANIC,HAZARDOUS,BULKY,OTHER'],
        'description' => ['nullable', 'string'], 'estimated_volume' => ['nullable', 'numeric', 'min:0.01', 'max:999999'],
        'special_instructions' => ['nullable', 'string'],
    ];
    protected array $updateRules = [
        'preferred_collection_date' => ['sometimes', 'date', 'after_or_equal:today'], 'waste_category' => ['sometimes', 'in:GENERAL,RECYCLABLE,ORGANIC,HAZARDOUS,BULKY,OTHER'],
        'description' => ['nullable', 'string'], 'estimated_volume' => ['nullable', 'numeric', 'min:0.01', 'max:999999'],
        'special_instructions' => ['nullable', 'string'],
    ];
    public function index(Request $request): JsonResponse
    {
        $q = $this->scope->apply(WasteRequest::query()->with($this->relations), $request->user(), 'requests');
        foreach (['status', 'provider_id', 'household_id'] as $key) if ($request->filled($key)) $q->where($key, $request->query($key));
        return ApiResponse::paginated($q->latest()->paginate(min(max($request->integer('per_page', 15), 1), 100))->withQueryString());
    }
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate($this->createRules);
        $household = Household::with('serviceArea.providers')->findOrFail($data['household_id']);
        abort_unless($request->user()->role->name === 'ADMIN' || $household->user_id === $request->user()->id, 403, 'Household is not yours.');
        $provider = $household->serviceArea->providers()->where('providers.status', true)->first();
        abort_unless($provider, 422, 'No active provider serves this household.');
        $item = WasteRequest::create([...$data, 'provider_id' => $provider->id, 'status' => 'SUBMITTED']);
        return ApiResponse::success($item->load($this->relations), 'Collection request created', 201);
    }
    public function show(Request $request, int $id): JsonResponse
    {
        return ApiResponse::success($this->scope->apply(WasteRequest::query(), $request->user(), 'requests')->with($this->relations)->findOrFail($id));
    }
    public function update(Request $request, int $id): JsonResponse
    {
        $item = $this->scope->apply(WasteRequest::query(), $request->user(), 'requests')->findOrFail($id);
        abort_unless($request->user()->role->name === 'ADMIN' || ($request->user()->role->name === 'RESIDENT' && $item->status === 'SUBMITTED'), 403, 'This request cannot be edited by this account.');
        $item->update($request->validate($this->updateRules));
        return ApiResponse::success($item->refresh()->load($this->relations), 'Collection request updated');
    }
    public function destroy(Request $request, int $id): JsonResponse
    {
        $item = $this->scope->apply(WasteRequest::query(), $request->user(), 'requests')->findOrFail($id);
        abort_unless($request->user()->role->name === 'ADMIN' || ($request->user()->role->name === 'RESIDENT' && $item->status === 'SUBMITTED'), 403);
        $item->delete(); return response()->json(null, 204);
    }
    public function status(Request $request, int $id, RequestWorkflow $workflow): JsonResponse
    {
        $data = $request->validate(['status' => ['required', 'in:APPROVED,REJECTED,CANCELLED']]);
        $item = $this->scope->apply(WasteRequest::query(), $request->user(), 'requests')->findOrFail($id);
        abort_unless(in_array($request->user()->role->name, ['ADMIN', 'PROVIDER_MANAGER']), 403);
        return ApiResponse::success($workflow->change($item, $data['status']), 'Request status updated');
    }
    public function assign(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['collection_team_id' => ['required', 'exists:collection_teams,id'], 'schedule_id' => ['nullable', 'exists:collection_schedules,id']]);
        $item = $this->scope->apply(WasteRequest::query(), $request->user(), 'requests')->findOrFail($id);
        abort_unless(in_array($request->user()->role->name, ['ADMIN', 'PROVIDER_MANAGER']), 403);
        $team = CollectionTeam::whereKey($data['collection_team_id'])->where('provider_id', $item->provider_id)->where('is_active', true)->firstOrFail();
        return DB::transaction(function () use ($request, $item, $team, $data) {
            $item->collection_team_id = $team->id;
            if ($item->status === 'MISSED') $item->status = 'SCHEDULED';
            if ($item->status === 'SUBMITTED') $item->status = 'APPROVED';
            if ($item->status === 'APPROVED') $item->status = 'ASSIGNED';
            $item->save();
            $scheduleId = $data['schedule_id'] ?? null;
            if ($scheduleId) {
                $schedule = \App\Models\CollectionSchedule::whereKey($scheduleId)->where('provider_id', $item->provider_id)->where('collection_team_id', $team->id)->where('service_area_id', $item->household->service_area_id)->firstOrFail();
            }
            $item->status = 'SCHEDULED'; $item->save();
            $workerId = $team->members()->wherePivot('is_active', true)->value('users.id');
            abort_unless($workerId, 422, 'Assign at least one active worker to the team.');
            $existingRecord = \App\Models\CollectionRecord::where('collection_request_id', $item->id)->first();
            if ($existingRecord) {
                $existingRecord->update(['schedule_id' => $scheduleId, 'collection_team_id' => $team->id, 'worker_id' => $workerId, 'collection_date' => $item->preferred_collection_date, 'status' => 'PENDING']);
            }
            $record = \App\Models\CollectionRecord::firstOrCreate(
                ['collection_request_id' => $item->id],
                ['schedule_id' => $scheduleId, 'household_id' => $item->household_id, 'collection_team_id' => $team->id,
                 'worker_id' => $workerId, 'collection_date' => $item->preferred_collection_date, 'status' => 'PENDING']
            );
            return ApiResponse::success(['request' => $item->load($this->relations), 'collection' => $record], 'Request assigned');
        });
    }
}
