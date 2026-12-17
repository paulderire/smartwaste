<?php

namespace App\Http\Controllers\Api\V1;

use App\Models\ServiceArea;
use Illuminate\Http\Request;

class ServiceAreaController extends ResourceController
{
    protected string $model = ServiceArea::class;
    protected string $resource = 'service_areas';
    protected array $relations = ['providers:id,name'];
    protected array $createRules = [
        'province' => ['sometimes', 'string', 'max:100'], 'district' => ['required', 'string', 'max:100'],
        'sector' => ['required', 'string', 'max:100'], 'cell' => ['nullable', 'string', 'max:100'],
        'village' => ['nullable', 'string', 'max:100'], 'provider_ids' => ['sometimes', 'array'],
        'provider_ids.*' => ['exists:providers,id'],
    ];
    protected array $updateRules = [
        'province' => ['sometimes', 'string', 'max:100'], 'district' => ['sometimes', 'string', 'max:100'],
        'sector' => ['sometimes', 'string', 'max:100'], 'cell' => ['nullable', 'string', 'max:100'],
        'village' => ['nullable', 'string', 'max:100'], 'is_active' => ['sometimes', 'boolean'],
        'provider_ids' => ['sometimes', 'array'], 'provider_ids.*' => ['exists:providers,id'],
    ];
    protected function prepareCreate(Request $request, array $data): array
    {
        $providers = $data['provider_ids'] ?? []; unset($data['provider_ids']);
        $data['_providers'] = $providers; return $data;
    }
    public function store(Request $request): \Illuminate\Http\JsonResponse
    {
        $data = $this->prepareCreate($request, $request->validate($this->createRules));
        $providers = $data['_providers']; unset($data['_providers']);
        $item = ServiceArea::create($data);
        $this->syncProviders($item, $providers);
        return \App\Support\ApiResponse::success($item->load('providers'), 'Service area created', 201);
    }
    public function update(Request $request, int $id): \Illuminate\Http\JsonResponse
    {
        $item = ServiceArea::findOrFail($id); $data = $request->validate($this->updateRules);
        if (array_key_exists('provider_ids', $data)) { $this->syncProviders($item, $data['provider_ids']); unset($data['provider_ids']); }
        $item->update($data);
        return \App\Support\ApiResponse::success($item->refresh()->load('providers'), 'Service area updated');
    }
    private function syncProviders(ServiceArea $area, array $ids): void
    {
        foreach ($ids as $id) {
            $conflict = $area->providers()->where('providers.id', '<>', $id)->exists();
            abort_if($conflict, 409, 'Service area already has a provider. An administrator must resolve the assignment first.');
        }
        $area->providers()->sync($ids);
    }
    protected function filters(): array { return ['district', 'sector', 'is_active']; }
    protected function searchColumns(): array { return ['district', 'sector', 'cell', 'village']; }
    protected function sortable(): array { return ['id', 'district', 'sector', 'created_at']; }
}
