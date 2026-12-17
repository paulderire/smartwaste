<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CollectionRequest extends Model
{
    protected $fillable = ['household_id', 'provider_id', 'preferred_collection_date', 'waste_category', 'description', 'estimated_volume', 'special_instructions', 'status', 'collection_team_id'];
    protected function casts(): array { return ['preferred_collection_date' => 'date', 'estimated_volume' => 'decimal:2']; }
    public function household(): BelongsTo { return $this->belongsTo(Household::class); }
    public function provider(): BelongsTo { return $this->belongsTo(Provider::class); }
    public function team(): BelongsTo { return $this->belongsTo(CollectionTeam::class, 'collection_team_id'); }
    public function records(): HasMany { return $this->hasMany(CollectionRecord::class); }
    public function complaints(): HasMany { return $this->hasMany(Complaint::class); }
}
