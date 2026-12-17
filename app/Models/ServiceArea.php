<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ServiceArea extends Model
{
    protected $fillable = ['province', 'district', 'sector', 'cell', 'village', 'is_active'];
    protected function casts(): array { return ['is_active' => 'boolean']; }
    public function providers(): BelongsToMany { return $this->belongsToMany(Provider::class)->withTimestamps(); }
    public function households(): HasMany { return $this->hasMany(Household::class); }
    public function schedules(): HasMany { return $this->hasMany(CollectionSchedule::class); }
}
