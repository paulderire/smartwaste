<?php

namespace App\Http\Controllers\Api\V1;

use App\Models\Household;
use App\Services\AccessScope;
use Illuminate\Http\Request;

class HouseholdController extends ResourceController
{
    protected string $model = Household::class;
    protected string $resource = 'households';
    protected array $relations = ['resident:id,name,email', 'serviceArea.providers:id,name,phone,email'];
    protected array $createRules = [
        'service_area_id' => ['required', 'exists:service_areas,id'], 'name' => ['required', 'string', 'max:255'],
        'reference' => ['required', 'string', 'max:100', 'unique:households'], 'physical_address' => ['required', 'string'],
    ];
    protected array $updateRules = [
        'service_area_id' => ['sometimes', 'exists:service_areas,id'], 'name' => ['sometimes', 'string', 'max:255'],
        'physical_address' => ['sometimes', 'string'], 'status' => ['sometimes', 'in:ACTIVE,INACTIVE'],
    ];
    protected function prepareCreate(Request $request, array $data): array
    {
        $data['user_id'] = $request->user()->id;
        $area = \App\Models\ServiceArea::with('providers')->findOrFail($data['service_area_id']);
        $provider = $area->providers()->where('providers.status', true)->first();
        abort_unless($provider, 422, 'No active provider is assigned to this service area.');
        if ($request->user()->role->name !== 'ADMIN') {
            $data['user_id'] = $request->user()->id;
        }
        return $data;
    }
    protected function filters(): array { return ['service_area_id', 'status']; }
    protected function searchColumns(): array { return ['name', 'reference', 'physical_address']; }
    protected function sortable(): array { return ['id', 'name', 'created_at']; }
}
