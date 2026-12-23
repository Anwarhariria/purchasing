<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (Schema::hasTable('units')) {
            $exists = DB::table('units')->where('id', 'SEKR-D1')->exists();
            if (!$exists) {
                DB::table('units')->insert([
                    'id' => 'SEKR-D1',
                    'nama' => 'Sekretariat D1 Perhotelan',
                    'kode' => 'SEKR-D1',
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('units')) {
            DB::table('units')->where('id', 'SEKR-D1')->delete();
        }
    }
};
