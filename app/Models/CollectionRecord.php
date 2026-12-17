<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CollectionRecord extends Model
{
    protected $fillable = ['collection_request_id', 'schedule_id', 'household_id', 'collection_team_id', 'worker_id', 'collection_date', 'actual_time', 'status', 'notes', 'completion_remarks'];
    protected function casts(): array { return ['collection_date' => 'date']; }
    public function request(): BelongsTo { return $this->belongsTo(CollectionRequest::class, 'collection_request_id'); }
    public function schedule(): BelongsTo { return $this->belongsTo(CollectionSchedule::class, 'schedule_id'); }
    public function household(): BelongsTo { return $this->belongsTo(Household::class); }
    public function team(): BelongsTo { return $this->belongsTo(CollectionTeam::class, 'collection_team_id'); }
    public function worker(): BelongsTo { return $this->belongsTo(User::class, 'worker_id'); }
}
