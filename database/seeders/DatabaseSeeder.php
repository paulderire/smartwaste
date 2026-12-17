<?php

namespace Database\Seeders;

use App\Models\CollectionRequest;
use App\Models\CollectionSchedule;
use App\Models\CollectionTeam;
use App\Models\Complaint;
use App\Models\Household;
use App\Models\Provider;
use App\Models\Role;
use App\Models\ServiceArea;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->environment('production')) {
            throw new \RuntimeException('Demo accounts must not be seeded in production.');
        }

        foreach (['ADMIN', 'RESIDENT', 'PROVIDER_MANAGER', 'COLLECTION_WORKER'] as $name) Role::firstOrCreate(['name' => $name]);
        $password = 'ChangeMe!2026';
        $providerA = Provider::firstOrCreate(['name' => 'Green Kigali Collectors'], [
            'registration_number' => 'DEMO-GKC-001', 'contact_person' => 'Demo Manager', 'phone' => '+250788000101',
            'email' => 'office@green-kigali.local', 'address' => 'Kigali City', 'status' => true,
        ]);
        $providerB = Provider::firstOrCreate(['name' => 'Clean City Services'], [
            'registration_number' => 'DEMO-CCS-002', 'contact_person' => 'Demo Contact', 'phone' => '+250788000202',
            'email' => 'office@clean-city.local', 'address' => 'Kigali City', 'status' => true,
        ]);
        $areaA = ServiceArea::firstOrCreate(['province' => 'Kigali City', 'district' => 'Gasabo', 'sector' => 'Kimironko', 'cell' => 'Bibare']);
        $areaB = ServiceArea::firstOrCreate(['province' => 'Kigali City', 'district' => 'Nyarugenge', 'sector' => 'Nyarugenge', 'cell' => 'Kiyovu']);
        $providerA->serviceAreas()->syncWithoutDetaching([$areaA->id]); $providerB->serviceAreas()->syncWithoutDetaching([$areaB->id]);
        $makeUser = fn ($email, $role, $provider = null) => User::firstOrCreate(
            ['email' => $email],
            ['name' => ucfirst(strstr($email, '@', true)), 'role_id' => Role::where('name', $role)->value('id'),
             'provider_id' => $provider?->id, 'password' => $password, 'is_active' => true]
        );
        $makeUser('admin@swcms.local', 'ADMIN');
        $manager = $makeUser('manager@green-kigali.local', 'PROVIDER_MANAGER', $providerA);
        $worker = $makeUser('worker@green-kigali.local', 'COLLECTION_WORKER', $providerA);
        $resident = $makeUser('resident@example.rw', 'RESIDENT');
        $otherResident = $makeUser('resident2@example.rw', 'RESIDENT');
        $team = CollectionTeam::firstOrCreate(['provider_id' => $providerA->id, 'code' => 'TEAM-01'], ['name' => 'Kimironko Team', 'is_active' => true]);
        $team->members()->syncWithoutDetaching([$worker->id]);
        $household = Household::firstOrCreate(['reference' => 'DEMO-HH-001'], ['user_id' => $resident->id, 'service_area_id' => $areaA->id, 'name' => 'Demo Household One', 'physical_address' => 'Kimironko, Gasabo', 'status' => 'ACTIVE']);
        $household2 = Household::firstOrCreate(['reference' => 'DEMO-HH-002'], ['user_id' => $otherResident->id, 'service_area_id' => $areaA->id, 'name' => 'Demo Household Two', 'physical_address' => 'Kimironko, Gasabo', 'status' => 'ACTIVE']);
        $schedule = CollectionSchedule::firstOrCreate(['provider_id' => $providerA->id, 'collection_team_id' => $team->id, 'collection_date' => now()->addDays(2)->toDateString()], [
            'service_area_id' => $areaA->id, 'planned_time' => '09:00', 'frequency' => 'WEEKLY', 'status' => 'PLANNED', 'instructions' => 'Demo seed schedule',
        ]);
        $completed = CollectionRequest::firstOrCreate(['household_id' => $household->id, 'description' => 'Seeded completed collection'], [
            'provider_id' => $providerA->id, 'preferred_collection_date' => now()->subDay()->toDateString(), 'waste_category' => 'GENERAL', 'status' => 'COMPLETED',
        ]);
        $pending = CollectionRequest::firstOrCreate(['household_id' => $household2->id, 'description' => 'Seeded pending collection'], [
            'provider_id' => $providerA->id, 'preferred_collection_date' => now()->addDays(2)->toDateString(), 'waste_category' => 'RECYCLABLE', 'status' => 'SUBMITTED',
        ]);
        $complaint = Complaint::firstOrCreate(['user_id' => $otherResident->id, 'description' => 'Seeded missed collection complaint'], [
            'household_id' => $household2->id, 'collection_request_id' => $pending->id, 'provider_id' => $providerA->id,
            'category' => 'MISSED_COLLECTION', 'status' => 'SUBMITTED',
        ]);
    }
}
