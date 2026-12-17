<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CollectionSchedule extends Model
{
    protected $fillable = ['provider_id', 'service_area_id', 'collection_team_id', 'collection_date', 'planned_time', 'frequency', 'status', 'instructions'];
    protected function casts(): array { return ['collection_date' => 'date']; }
    public function provider(): BelongsTo { return $this->belongsTo(Provider::class); }
    public function serviceArea(): BelongsTo { return $this->belongsTo(ServiceArea::class); }
    public function team(): BelongsTo { return $this->belongsTo(CollectionTeam::class, 'collection_team_id'); }
    public function records(): HasMany { return $this->hasMany(CollectionRecord::class, 'schedule_id'); }
}
