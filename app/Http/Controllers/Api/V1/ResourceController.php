<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\AccessScope;
use App\Support\ApiResponse;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class ResourceController extends Controller
{
    protected string $model;
    protected string $resource;
    protected array $createRules = [];
    protected array $updateRules = [];
    protected array $relations = [];

    public function __construct(protected AccessScope $scope) {}

    public function index(Request $request): JsonResponse
    {
        $query = ($this->model)::query()->with($this->relations);
        $query = $this->scope->apply($query, $request->user(), $this->resource);
        if ($term = $request->query('search')) {
            $query->where(function ($q) use ($term) {
                foreach ($this->searchColumns() as $column) $q->orWhere($column, 'like', '%'.$term.'%');
            });
        }
        foreach ($this->filters() as $key) if ($request->filled($key)) $query->where($key, $request->query($key));
        $sort = $request->query('sort', 'created_at');
        if (in_array($sort, $this->sortable(), true)) $query->orderBy($sort, $request->query('direction') === 'asc' ? 'asc' : 'desc');
        return ApiResponse::paginated($query->paginate(min(max((int) $request->query('per_page', 15), 1), 100))->withQueryString());
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $query = $this->scope->apply(($this->model)::query(), $request->user(), $this->resource);
        $item = $query->with($this->relations)->findOrFail($id);
        return ApiResponse::success($item, 'Resource retrieved');
    }

    public function store(Request $request): JsonResponse
    {
        $item = ($this->model)::create($this->prepareCreate($request, $request->validate($this->createRules)));
        return ApiResponse::success($item->load($this->relations), 'Resource created', 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $query = $this->scope->apply(($this->model)::query(), $request->user(), $this->resource);
        $item = $query->findOrFail($id);
        $item->update($this->prepareUpdate($request, $request->validate($this->updateRules)));
        return ApiResponse::success($item->refresh()->load($this->relations), 'Resource updated');
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $query = $this->scope->apply(($this->model)::query(), $request->user(), $this->resource);
        $query->findOrFail($id)->delete();
        return response()->json(null, 204);
    }

    protected function prepareCreate(Request $request, array $data): array { return $data; }
    protected function prepareUpdate(Request $request, array $data): array { return $data; }
    protected function filters(): array { return []; }
    protected function searchColumns(): array { return ['name']; }
    protected function sortable(): array { return ['id', 'created_at']; }
}
