<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = ['role_id', 'provider_id', 'name', 'email', 'phone', 'password', 'is_active'];
    protected $hidden = ['password', 'remember_token'];
    protected function casts(): array
    {
        return ['email_verified_at' => 'datetime', 'password' => 'hashed', 'is_active' => 'boolean'];
    }

    public function role(): BelongsTo { return $this->belongsTo(Role::class); }
    public function provider(): BelongsTo { return $this->belongsTo(Provider::class); }
    public function households(): HasMany { return $this->hasMany(Household::class); }
    public function complaints(): HasMany { return $this->hasMany(Complaint::class); }
    public function collectionRecords(): HasMany { return $this->hasMany(CollectionRecord::class, 'worker_id'); }
}
