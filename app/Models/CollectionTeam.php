<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CollectionTeam extends Model
{
    protected $fillable = ['provider_id', 'name', 'code', 'is_active'];
    protected function casts(): array { return ['is_active' => 'boolean']; }
    public function provider(): BelongsTo { return $this->belongsTo(Provider::class); }
    public function members(): BelongsToMany { return $this->belongsToMany(User::class, 'team_members')->withPivot('is_active')->withTimestamps(); }
    public function schedules(): HasMany { return $this->hasMany(CollectionSchedule::class); }
    public function collectionRecords(): HasMany { return $this->hasMany(CollectionRecord::class); }
}
