# Smart Waste Collection Management System ERD

This diagram follows the Node.js Sequelize models in `src/db/models.js`. Each line points from the parent table to the child table; optional foreign keys are marked with `o|` on the child side.

```mermaid
erDiagram
  ROLES ||--o{ USERS : assigns
  PROVIDERS o|--o{ USERS : employs
  USERS ||--o{ HOUSEHOLDS : owns
  SERVICE_AREAS ||--o{ HOUSEHOLDS : covers
  PROVIDERS ||--o{ PROVIDER_SERVICE_AREA : serves
  SERVICE_AREAS ||--o{ PROVIDER_SERVICE_AREA : included_in
  PROVIDERS ||--o{ COLLECTION_TEAMS : owns
  COLLECTION_TEAMS ||--o{ TEAM_MEMBERS : has
  USERS ||--o{ TEAM_MEMBERS : joins
  PROVIDERS ||--o{ COLLECTION_SCHEDULES : publishes
  SERVICE_AREAS ||--o{ COLLECTION_SCHEDULES : scheduled_for
  COLLECTION_TEAMS ||--o{ COLLECTION_SCHEDULES : assigned_to
  HOUSEHOLDS ||--o{ COLLECTION_REQUESTS : submits
  PROVIDERS ||--o{ COLLECTION_REQUESTS : receives
  COLLECTION_TEAMS o|--o{ COLLECTION_REQUESTS : assigned
  COLLECTION_REQUESTS ||--o{ COLLECTION_RECORDS : tracked_by
  COLLECTION_SCHEDULES o|--o{ COLLECTION_RECORDS : fulfills
  HOUSEHOLDS ||--o{ COLLECTION_RECORDS : serviced
  COLLECTION_TEAMS ||--o{ COLLECTION_RECORDS : performs
  USERS ||--o{ COLLECTION_RECORDS : worker
  USERS ||--o{ COMPLAINTS : files
  HOUSEHOLDS ||--o{ COMPLAINTS : concerns
  COLLECTION_REQUESTS o|--o{ COMPLAINTS : references
  PROVIDERS ||--o{ COMPLAINTS : handles

  ROLES {
    bigint id PK
    string name UK
  }
  USERS {
    bigint id PK
    bigint role_id FK
    bigint provider_id FK "nullable"
    string name
    string email UK
    string phone "nullable"
    string password
    boolean is_active
  }
  PROVIDERS {
    bigint id PK
    string name
    string registration_number UK "nullable"
    string contact_person
    string phone
    string email UK "nullable"
    string address "nullable"
    boolean status
  }
  SERVICE_AREAS {
    bigint id PK
    string province
    string district
    string sector
    string cell "nullable"
    string village "nullable"
    boolean is_active
  }
  PROVIDER_SERVICE_AREA {
    bigint id PK
    bigint provider_id FK
    bigint service_area_id FK
  }
  HOUSEHOLDS {
    bigint id PK
    bigint user_id FK
    bigint service_area_id FK
    string name
    string reference UK
    text physical_address
    string status
  }
  COLLECTION_TEAMS {
    bigint id PK
    bigint provider_id FK
    string name
    string code
    boolean is_active
  }
  TEAM_MEMBERS {
    bigint id PK
    bigint collection_team_id FK
    bigint user_id FK
    boolean is_active
  }
  COLLECTION_SCHEDULES {
    bigint id PK
    bigint provider_id FK
    bigint service_area_id FK
    bigint collection_team_id FK
    date collection_date
    time planned_time "nullable"
    string frequency
    string status
    text instructions "nullable"
  }
  COLLECTION_REQUESTS {
    bigint id PK
    bigint household_id FK
    bigint provider_id FK
    bigint collection_team_id FK "nullable"
    date preferred_collection_date
    string waste_category
    text description "nullable"
    decimal estimated_volume "nullable"
    text special_instructions "nullable"
    string status
  }
  COLLECTION_RECORDS {
    bigint id PK
    bigint collection_request_id FK
    bigint schedule_id FK "nullable"
    bigint household_id FK
    bigint collection_team_id FK
    bigint worker_id FK "users.id"
    date collection_date
    time actual_time "nullable"
    string status
    text notes "nullable"
    text completion_remarks "nullable"
  }
  COMPLAINTS {
    bigint id PK
    bigint user_id FK
    bigint household_id FK
    bigint collection_request_id FK "nullable"
    bigint provider_id FK
    string category
    text description
    string status
    text resolution_notes "nullable"
    timestamp resolved_at "nullable"
  }
  REVOKED_TOKENS {
    bigint id PK
    string jti UK
    timestamp expires_at
  }
```

All tables also receive `created_at` and `updated_at` timestamps from Sequelize. `REVOKED_TOKENS` stores revoked JWT identifiers and expiry times. The schema also enforces composite uniqueness on `(provider_id, service_area_id)`, `(provider_id, code)`, and `(collection_team_id, user_id)`.
