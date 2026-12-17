<?php

namespace App\Http\Controllers\Api\V1;

use App\Models\Provider;

class ProviderController extends ResourceController
{
    protected string $model = Provider::class;
    protected string $resource = 'providers';
    protected array $relations = ['serviceAreas'];
    protected array $createRules = [
        'name' => ['required', 'string', 'max:255'], 'registration_number' => ['nullable', 'string', 'unique:providers'],
        'contact_person' => ['required', 'string'], 'phone' => ['required', 'string', 'max:40'],
        'email' => ['nullable', 'email', 'unique:providers'], 'address' => ['nullable', 'string'],
        'service_area_ids' => ['sometimes', 'array'], 'service_area_ids.*' => ['exists:service_areas,id'],
    ];
    protected array $updateRules = [
        'name' => ['sometimes', 'string', 'max:255'], 'contact_person' => ['sometimes', 'string'],
        'phone' => ['sometimes', 'string', 'max:40'], 'email' => ['nullable', 'email'],
        'address' => ['nullable', 'string'], 'status' => ['sometimes', 'boolean'],
        'service_area_ids' => ['sometimes', 'array'], 'service_area_ids.*' => ['exists:service_areas,id'],
    ];
    protected function prepareCreate(\Illuminate\Http\Request $request, array $data): array
    {
        $areas = $data['service_area_ids'] ?? []; unset($data['service_area_ids']);
        $data['_areas'] = $areas; return $data;
    }
    public function store(\Illuminate\Http\Request $request): \Illuminate\Http\JsonResponse
    {
        $data = $this->prepareCreate($request, $request->validate($this->createRules));
        $areas = $data['_areas']; unset($data['_areas']);
        $item = Provider::create($data); $item->serviceAreas()->sync($areas);
        return \App\Support\ApiResponse::success($item->load('serviceAreas'), 'Provider created', 201);
    }
    public function update(\Illuminate\Http\Request $request, int $id): \Illuminate\Http\JsonResponse
    {
        $item = Provider::findOrFail($id); $data = $request->validate($this->updateRules);
        if (array_key_exists('service_area_ids', $data)) { $item->serviceAreas()->sync($data['service_area_ids']); unset($data['service_area_ids']); }
        $item->update($data);
        return \App\Support\ApiResponse::success($item->refresh()->load('serviceAreas'), 'Provider updated');
    }
    protected function filters(): array { return ['status']; }
    protected function searchColumns(): array { return ['name', 'registration_number', 'contact_person', 'email']; }
    protected function sortable(): array { return ['id', 'name', 'created_at']; }
}
