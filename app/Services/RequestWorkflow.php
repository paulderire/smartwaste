<?php

namespace App\Services;

use App\Models\CollectionRequest;
use Illuminate\Validation\ValidationException;

final class RequestWorkflow
{
    private const TRANSITIONS = [
        'SUBMITTED' => ['APPROVED', 'REJECTED', 'CANCELLED'],
        'APPROVED' => ['ASSIGNED', 'CANCELLED'],
        'ASSIGNED' => ['SCHEDULED', 'CANCELLED'],
        'SCHEDULED' => ['IN_PROGRESS', 'CANCELLED', 'MISSED'],
        'IN_PROGRESS' => ['COMPLETED', 'MISSED'],
        'MISSED' => ['SCHEDULED'],
        'COMPLETED' => [],
        'REJECTED' => [],
        'CANCELLED' => [],
    ];

    public function change(CollectionRequest $request, string $next): CollectionRequest
    {
        if (! in_array($next, self::TRANSITIONS[$request->status] ?? [], true)) {
            throw ValidationException::withMessages(['status' => ["Transition from {$request->status} to {$next} is not allowed."]]);
        }

        $request->update(['status' => $next]);
        return $request->refresh();
    }
}
