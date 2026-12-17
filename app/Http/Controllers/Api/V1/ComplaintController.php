<?php

namespace App\Http\Controllers\Api\V1;

use App\Models\Complaint;
use App\Models\CollectionRequest as WasteRequest;
use App\Services\AccessScope;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ComplaintController extends ResourceController
{
    protected string $model = Complaint::class;
    protected string $resource = 'complaints';
    protected array $relations = ['resident:id,name,email', 'household', 'request:id,status', 'provider:id,name'];
    protected array $createRules = [
        'household_id' => ['required', 'exists:households,id'], 'collection_request_id' => ['nullable', 'exists:collection_requests,id'],
        'category' => ['required', 'in:MISSED_COLLECTION,DELAYED_COLLECTION,INCOMPLETE_COLLECTION,OTHER'],
        'description' => ['required', 'string', 'min:10', 'max:5000'],
    ];
    protected array $updateRules = [];
    public function index(Request $request): JsonResponse
    {
        $q = $this->scope->apply(Complaint::query()->with($this->relations), $request->user(), 'complaints');
        if ($request->filled('status')) $q->where('status', $request->query('status'));
        return ApiResponse::paginated($q->latest()->paginate(15)->withQueryString());
    }
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate($this->createRules);
        $household = \App\Models\Household::findOrFail($data['household_id']);
        abort_unless($request->user()->role->name === 'ADMIN' || $household->user_id === $request->user()->id, 403);
        $provider = $household->serviceArea->providers()->where('providers.status', true)->firstOrFail();
        if (! empty($data['collection_request_id'])) {
            $related = WasteRequest::findOrFail($data['collection_request_id']);
            abort_unless($related->household_id === $household->id && $related->provider_id === $provider->id, 422, 'Request does not match household service.');
        }
        $item = Complaint::create([...$data, 'user_id' => $request->user()->id, 'provider_id' => $provider->id, 'status' => 'SUBMITTED']);
        return ApiResponse::success($item->load($this->relations), 'Complaint submitted', 201);
    }
    public function show(Request $request, int $id): JsonResponse { return ApiResponse::success($this->scope->apply(Complaint::query(), $request->user(), 'complaints')->with($this->relations)->findOrFail($id)); }
    public function status(Request $request, int $id): JsonResponse
    {
        abort_unless(in_array($request->user()->role->name, ['ADMIN', 'PROVIDER_MANAGER']), 403);
        $item = $this->scope->apply(Complaint::query(), $request->user(), 'complaints')->findOrFail($id);
        $data = $request->validate(['status' => ['required', 'in:UNDER_REVIEW,IN_PROGRESS,REJECTED,CLOSED']]);
        $allowed = ['SUBMITTED' => ['UNDER_REVIEW', 'REJECTED'], 'UNDER_REVIEW' => ['IN_PROGRESS', 'REJECTED'], 'IN_PROGRESS' => ['CLOSED'], 'RESOLVED' => ['CLOSED']];
        abort_unless(in_array($data['status'], $allowed[$item->status] ?? [], true), 422, 'Invalid complaint status transition.');
        $item->update($data);
        return ApiResponse::success($item->refresh(), 'Complaint status updated');
    }
    public function resolve(Request $request, int $id): JsonResponse
    {
        abort_unless(in_array($request->user()->role->name, ['ADMIN', 'PROVIDER_MANAGER']), 403);
        $item = $this->scope->apply(Complaint::query(), $request->user(), 'complaints')->findOrFail($id);
        abort_unless(in_array($item->status, ['SUBMITTED', 'UNDER_REVIEW', 'IN_PROGRESS'], true), 422, 'Complaint is already closed or resolved.');
        $data = $request->validate(['resolution_notes' => ['required', 'string', 'min:5', 'max:5000']]);
        $item->update([...$data, 'status' => 'RESOLVED', 'resolved_at' => now()]);
        return ApiResponse::success($item->refresh(), 'Complaint resolved');
    }
}
