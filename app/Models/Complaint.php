<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Complaint extends Model
{
    protected $fillable = ['user_id', 'household_id', 'collection_request_id', 'provider_id', 'category', 'description', 'status', 'resolution_notes', 'resolved_at'];
    protected function casts(): array { return ['resolved_at' => 'datetime']; }
    public function resident(): BelongsTo { return $this->belongsTo(User::class, 'user_id'); }
    public function household(): BelongsTo { return $this->belongsTo(Household::class); }
    public function request(): BelongsTo { return $this->belongsTo(CollectionRequest::class, 'collection_request_id'); }
    public function provider(): BelongsTo { return $this->belongsTo(Provider::class); }
}
