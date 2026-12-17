<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Provider extends Model
{
    protected $fillable = ['name', 'registration_number', 'contact_person', 'phone', 'email', 'address', 'status'];
    protected function casts(): array { return ['status' => 'boolean']; }
    public function users(): HasMany { return $this->hasMany(User::class); }
    public function serviceAreas(): BelongsToMany { return $this->belongsToMany(ServiceArea::class)->withTimestamps(); }
    public function teams(): HasMany { return $this->hasMany(CollectionTeam::class); }
    public function schedules(): HasMany { return $this->hasMany(CollectionSchedule::class); }
    public function requests(): HasMany { return $this->hasMany(CollectionRequest::class); }
}
