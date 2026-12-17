<?php

namespace App\Http\Controllers\Api\V1;

use App\Models\CollectionRecord;
use App\Models\CollectionRequest as WasteRequest;
use App\Services\AccessScope;
use App\Services\RequestWorkflow;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CollectionController extends ResourceController
{
    protected string $model = CollectionRecord::class;
    protected string $resource = 'records';
    protected array $relations = ['request', 'household', 'team', 'worker:id,name'];
    protected array $createRules = [
        'collection_request_id' => ['required', 'exists:collection_requests,id'],
        'schedule_id' => ['nullable', 'exists:collection_schedules,id'], 'collection_date' => ['required', 'date'],
        'actual_time' => ['nullable', 'date_format:H:i'], 'notes' => ['nullable', 'string'],
    ];
    protected array $updateRules = [];
    public function index(Request $request): JsonResponse
    {
        $q = $this->scope->apply(CollectionRecord::query()->with($this->relations), $request->user(), 'records');
        foreach (['status', 'collection_date'] as $key) if ($request->filled($key)) $q->where($key, $request->query($key));
        return ApiResponse::paginated($q->latest()->paginate(15)->withQueryString());
    }
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate($this->createRules); $user = $request->user();
        abort_unless(in_array($user->role->name, ['ADMIN', 'PROVIDER_MANAGER']), 403);
        $collectionRequest = WasteRequest::with('household')->findOrFail($data['collection_request_id']);
        abort_unless($collectionRequest->collection_team_id, 422, 'Request must be assigned first.');
        if ($user->role->name !== 'ADMIN') abort_unless($collectionRequest->provider_id === $user->provider_id, 403);
        $memberId = \App\Models\CollectionTeam::findOrFail($collectionRequest->collection_team_id)->members()->wherePivot('is_active', true)->value('users.id');
        abort_unless($memberId, 422, 'Team has no active worker.');
        $record = CollectionRecord::firstOrCreate(
            ['collection_request_id' => $collectionRequest->id],
            [...$data, 'household_id' => $collectionRequest->household_id,
             'collection_team_id' => $collectionRequest->collection_team_id, 'worker_id' => $memberId, 'status' => 'PENDING']
        );
        return ApiResponse::success($record->load($this->relations), 'Collection record retrieved or created', $record->wasRecentlyCreated ? 201 : 200);
    }
    public function show(Request $request, int $id): JsonResponse { return ApiResponse::success($this->scope->apply(CollectionRecord::query(), $request->user(), 'records')->with($this->relations)->findOrFail($id)); }
    public function status(Request $request, int $id, RequestWorkflow $workflow): JsonResponse
    {
        $data = $request->validate(['status' => ['required', 'in:IN_PROGRESS,COMPLETED,MISSED'], 'notes' => ['nullable', 'string'], 'completion_remarks' => ['nullable', 'string']]);
        $record = $this->scope->apply(CollectionRecord::query(), $request->user(), 'records')->findOrFail($id);
        abort_unless(in_array($request->user()->role->name, ['ADMIN', 'COLLECTION_WORKER']), 403);
        abort_unless($request->user()->role->name !== 'COLLECTION_WORKER' || $record->worker_id === $request->user()->id, 403);
        $allowed = ['PENDING' => ['IN_PROGRESS'], 'IN_PROGRESS' => ['COMPLETED', 'MISSED'], 'MISSED' => [], 'COMPLETED' => []];
        abort_unless(in_array($data['status'], $allowed[$record->status] ?? [], true), 422, 'Invalid collection status transition.');
        return DB::transaction(function () use ($record, $data) {
            $record->update(array_intersect_key($data, array_flip(['status', 'notes', 'completion_remarks'])));
            $requestStatus = ['IN_PROGRESS' => 'IN_PROGRESS', 'COMPLETED' => 'COMPLETED', 'MISSED' => 'MISSED'][$data['status']];
            $collectionRequest = $record->request;
            if ($collectionRequest->status !== $requestStatus) {
                app(RequestWorkflow::class)->change($collectionRequest, $requestStatus);
            }
            return ApiResponse::success($record->refresh()->load($this->relations), 'Collection status updated');
        });
    }
}
