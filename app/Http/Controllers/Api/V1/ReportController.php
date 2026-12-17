<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\CollectionRecord;
use App\Models\CollectionRequest as WasteRequest;
use App\Models\Complaint;
use App\Models\Household;
use App\Models\Provider;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReportController extends Controller
{
    public function dashboard(Request $request): JsonResponse
    {
        $user = $request->user(); $role = $user->role->name;
        $providerId = $role === 'ADMIN' ? null : $user->provider_id;
        $requests = WasteRequest::query(); $complaints = Complaint::query(); $records = CollectionRecord::query();
        if ($role === 'RESIDENT') {
            $requests->whereHas('household', fn ($q) => $q->where('user_id', $user->id));
            $complaints->where('user_id', $user->id);
            $records->whereHas('household', fn ($q) => $q->where('user_id', $user->id));
        } elseif ($providerId) {
            $requests->where('provider_id', $providerId); $complaints->where('provider_id', $providerId);
            $records->whereHas('team', fn ($q) => $q->where('provider_id', $providerId));
            if ($role === 'COLLECTION_WORKER') $records->where('worker_id', $user->id);
        }
        $data = [
            'households' => $role === 'RESIDENT' ? Household::where('user_id', $user->id)->count() : Household::when($providerId, fn ($q) => $q->whereHas('serviceArea.providers', fn ($p) => $p->whereKey($providerId)))->count(),
            'requests' => (clone $requests)->count(), 'pending_requests' => (clone $requests)->whereIn('status', ['SUBMITTED', 'APPROVED', 'ASSIGNED', 'SCHEDULED'])->count(),
            'completed_collections' => (clone $records)->where('status', 'COMPLETED')->count(),
            'missed_collections' => (clone $records)->where('status', 'MISSED')->count(),
            'open_complaints' => (clone $complaints)->whereNotIn('status', ['RESOLVED', 'REJECTED', 'CLOSED'])->count(),
            'resolved_complaints' => (clone $complaints)->where('status', 'RESOLVED')->count(),
        ];
        if ($role === 'ADMIN') $data += ['residents' => User::whereHas('role', fn ($q) => $q->where('name', 'RESIDENT'))->count(), 'providers' => Provider::count(), 'teams' => \App\Models\CollectionTeam::count()];
        return ApiResponse::success($data, 'Dashboard statistics');
    }

    public function collections(Request $request): JsonResponse
    {
        $query = CollectionRecord::query()->select('collection_date', 'status', DB::raw('COUNT(*) as total'))
            ->when($request->user()->role->name !== 'ADMIN', function ($q) use ($request) {
                $q->whereHas('team', fn ($team) => $team->where('provider_id', $request->user()->provider_id));
                if ($request->user()->role->name === 'COLLECTION_WORKER') $q->where('worker_id', $request->user()->id);
            })
            ->when($request->filled('from'), fn ($q) => $q->whereDate('collection_date', '>=', $request->query('from')))
            ->when($request->filled('to'), fn ($q) => $q->whereDate('collection_date', '<=', $request->query('to')))
            ->groupBy('collection_date', 'status')->orderBy('collection_date');
        return ApiResponse::success($query->get(), 'Collection report');
    }
    public function providers(Request $request): JsonResponse
    {
        abort_unless($request->user()->role->name === 'ADMIN', 403);
        $rows = Provider::withCount(['requests as total_requests', 'requests as completed_requests' => fn ($q) => $q->where('status', 'COMPLETED')])
            ->withCount(['teams', 'users as managers_count' => fn ($q) => $q->whereHas('role', fn ($r) => $r->where('name', 'PROVIDER_MANAGER'))])->get();
        return ApiResponse::success($rows, 'Provider report');
    }
    public function complaints(Request $request): JsonResponse
    {
        $query = Complaint::query()->select('provider_id', 'status', DB::raw('COUNT(*) as total'))
            ->when($request->user()->role->name !== 'ADMIN', fn ($q) => $q->where('provider_id', $request->user()->provider_id))
            ->groupBy('provider_id', 'status');
        return ApiResponse::success($query->with('provider:id,name')->get(), 'Complaint report');
    }
}
