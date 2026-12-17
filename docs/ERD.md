# SWCMS Entity Relationship Diagram

```mermaid
erDiagram
  ROLES ||--o{ USERS : assigns
  PROVIDERS o|--o{ USERS : employs
  USERS ||--o{ HOUSEHOLDS : owns
  SERVICE_AREAS ||--o{ HOUSEHOLDS : covers
  PROVIDERS ||--o{ PROVIDER_SERVICE_AREA : assigned
  SERVICE_AREAS ||--o{ PROVIDER_SERVICE_AREA : served
  PROVIDERS ||--o{ COLLECTION_TEAMS : owns
  COLLECTION_TEAMS ||--o{ TEAM_MEMBERS : includes
  USERS ||--o{ TEAM_MEMBERS : joins
  PROVIDERS ||--o{ COLLECTION_SCHEDULES : publishes
  SERVICE_AREAS ||--o{ COLLECTION_SCHEDULES : schedules
  COLLECTION_TEAMS ||--o{ COLLECTION_SCHEDULES : performs
  HOUSEHOLDS ||--o{ COLLECTION_REQUESTS : requests
  PROVIDERS ||--o{ COLLECTION_REQUESTS : receives
  COLLECTION_TEAMS o|--o{ COLLECTION_REQUESTS : assigned
  COLLECTION_REQUESTS ||--o{ COLLECTION_RECORDS : tracked
  COLLECTION_SCHEDULES o|--o{ COLLECTION_RECORDS : fulfills
  HOUSEHOLDS ||--o{ COLLECTION_RECORDS : collected
  COLLECTION_TEAMS ||--o{ COLLECTION_RECORDS : carries_out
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
    bigint provider_id FK
    string name
    string email UK
    string password
    boolean is_active
  }
  PROVIDERS {
    bigint id PK
    string name
    string registration_number UK
    string email UK
    boolean status
  }
  SERVICE_AREAS {
    bigint id PK
    string province
    string district
    string sector
    string cell
    string village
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
    string reference UK
    string physical_address
  }
  COLLECTION_TEAMS {
    bigint id PK
    bigint provider_id FK
    string code
  }
  TEAM_MEMBERS {
    bigint id PK
    bigint collection_team_id FK
    bigint user_id FK
  }
  COLLECTION_SCHEDULES {
    bigint id PK
    bigint provider_id FK
    bigint service_area_id FK
    bigint collection_team_id FK
    date collection_date
  }
  COLLECTION_REQUESTS {
    bigint id PK
    bigint household_id FK
    bigint provider_id FK
    bigint collection_team_id FK
    string status
    date preferred_collection_date
  }
  COLLECTION_RECORDS {
    bigint id PK
    bigint collection_request_id FK
    bigint schedule_id FK
    bigint household_id FK
    bigint collection_team_id FK
    bigint worker_id FK
    string status
  }
  COMPLAINTS {
    bigint id PK
    bigint user_id FK
    bigint household_id FK
    bigint collection_request_id FK
    bigint provider_id FK
    string status
  }
```

The diagram reflects the Sequelize models in `src/db/models.js`. Local schema creation uses Sequelize `sync`; a reviewed migration history is still needed before production schema changes. A service area can be linked to multiple providers structurally, while the API should reject conflicting assignments.
