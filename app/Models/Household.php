<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Household extends Model
{
    protected $fillable = ['user_id', 'service_area_id', 'name', 'reference', 'physical_address', 'status'];
    public function resident(): BelongsTo { return $this->belongsTo(User::class, 'user_id'); }
    public function serviceArea(): BelongsTo { return $this->belongsTo(ServiceArea::class); }
    public function requests(): HasMany { return $this->hasMany(CollectionRequest::class); }
    public function complaints(): HasMany { return $this->hasMany(Complaint::class); }
}
