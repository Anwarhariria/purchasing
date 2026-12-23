<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Sistem dipakai lintas universitas, jadi departemen Kaprodi bawaan
 * tidak lagi dikunci ke "D3 Perhotelan".
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('users')) {
            DB::table('users')
                ->where('department', 'Program Studi D3 Perhotelan')
                ->update(['department' => 'Program Studi Perhotelan']);
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('users')) {
            DB::table('users')
                ->where('department', 'Program Studi Perhotelan')
                ->update(['department' => 'Program Studi D3 Perhotelan']);
        }
    }
};
