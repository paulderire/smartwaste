<?php

namespace App\Services;

use App\Models\CollectionRecord;
use App\Models\CollectionRequest;
use App\Models\Complaint;
use App\Models\Household;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

final class AccessScope
{
    public function apply(Builder $query, User $user, string $resource): Builder
    {
        $role = $user->role?->name;
        if ($role === 'ADMIN') return $query;

        return match ($resource) {
            'households' => $role === 'RESIDENT' ? $query->where('user_id', $user->id) : $this->whereProviderHouseholds($query, $user),
            'requests' => $role === 'RESIDENT'
                ? $query->whereHas('household', fn (Builder $q) => $q->where('user_id', $user->id))
                : ($role === 'COLLECTION_WORKER'
                    ? $query->whereHas('team.members', fn (Builder $q) => $q->whereKey($user->id)->where('team_members.is_active', true))
                    : $query->where('provider_id', $user->provider_id)),
            'complaints' => $role === 'RESIDENT'
                ? $query->where('user_id', $user->id)
                : $query->where('provider_id', $user->provider_id),
            'records' => $role === 'RESIDENT'
                ? $query->whereHas('household', fn (Builder $q) => $q->where('user_id', $user->id))
                : ($role === 'COLLECTION_WORKER' ? $query->where('worker_id', $user->id) : $query->whereHas('team', fn (Builder $q) => $q->where('provider_id', $user->provider_id))),
            'providers' => $query->whereKey($user->provider_id),
            default => $query->whereRaw('1 = 0'),
        };
    }

    private function whereProviderHouseholds(Builder $query, User $user): Builder
    {
        return $query->whereHas('serviceArea.providers', fn (Builder $q) => $q->whereKey($user->provider_id));
    }
}
