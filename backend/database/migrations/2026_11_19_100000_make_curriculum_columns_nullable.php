<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Prodi tanpa mata kuliah, atau mata kuliah tanpa menu, disimpan sebagai baris
 * "penanda" (course / menu_name kosong) supaya tetap ada setelah halaman dimuat ulang.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('curriculums', function (Blueprint $table) {
            $table->string('course')->nullable()->change();
            $table->string('menu_name')->nullable()->change();
            $table->json('ingredients')->nullable()->change();
        });
    }

    public function down(): void
    {
        // Hapus baris penanda dulu agar kolom bisa kembali NOT NULL
        \Illuminate\Support\Facades\DB::table('curriculums')
            ->whereNull('course')->orWhereNull('menu_name')->delete();

        Schema::table('curriculums', function (Blueprint $table) {
            $table->string('course')->nullable(false)->change();
            $table->string('menu_name')->nullable(false)->change();
            $table->json('ingredients')->nullable(false)->change();
        });
    }
};
