<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Role;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'], 'email' => ['required', 'email', 'max:255', 'unique:users'],
            'phone' => ['nullable', 'string', 'max:40'], 'password' => ['required', 'string', 'min:12', 'confirmed'],
        ]);
        $data['role_id'] = Role::where('name', 'RESIDENT')->value('id');
        $user = User::create($data);
        $token = $user->createToken('swcms-api', ['*'], now()->addHours(12))->plainTextToken;
        return ApiResponse::success(['user' => $user->load('role'), 'token' => $token], 'Account registered', 201);
    }

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => ['required', 'email'], 'password' => ['required', 'string']]);
        $user = User::with('role')->where('email', $data['email'])->first();
        if (! $user || ! $user->is_active || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['email' => ['The provided credentials are invalid.']]);
        }
        $token = $user->createToken('swcms-api', ['*'], now()->addHours(12))->plainTextToken;
        return ApiResponse::success(['user' => $user, 'token' => $token], 'Login successful');
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();
        return ApiResponse::success(null, 'Logged out');
    }

    public function me(Request $request): JsonResponse
    {
        return ApiResponse::success($request->user()->load('role', 'provider'), 'Profile retrieved');
    }

    public function changePassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'current_password'],
            'password' => ['required', 'string', 'min:12', 'confirmed'],
        ]);
        $request->user()->update(['password' => $data['password']]);
        $request->user()->tokens()->delete();
        return ApiResponse::success(null, 'Password changed; log in again');
    }
}
