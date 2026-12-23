<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\ProcurementRequest;
use App\Models\RequestDetail;
use App\Models\KatalogBarang;
use App\Models\Unit;
use App\Models\StatusLog;
use App\Enums\StatusPengajuan;
use Illuminate\Support\Facades\DB;

class SeedSimulasiSekrD1 extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'ramalan:seed-sekr-d1 
                            {--months=24 : Jumlah bulan riwayat pengadaan Alur B (default 24)}
                            {--hapus : Hapus seluruh data pengajuan simulasi SEKR-D1}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Menghasilkan 24 bulan data simulasi pengadaan Alur B khusus Sekretariat D1 (SEKR-D1) periode 2024-11 s.d. 2026-10.';

    /**
     * Execute the console command.
     *
     * Parameter Dokumentasi SEKR-D1:
     * 1. Unit Target: SEKR-D1 (Sekretariat D1 Perhotelan)
     * 2. Skala Volume: 0.5 (50% dari volume Sekretariat D3 yang berskala 1.0)
     * 3. Tingkat Dasar (Base Demands per Barang):
     *    - KAT-001 (Kertas HVS A4): 10.0 * 0.5 = 5.0
     *    - KAT-002 (Kertas HVS F4): 8.0 * 0.5 = 4.0
     *    - KAT-003 (Tinta Canon): 3.0 * 0.5 = 1.5
     *    - KAT-004 (Tinta Epson): 3.0 * 0.5 = 1.5
     *    - KAT-005 (Toner HP 85A): 2.0 * 0.5 = 1.0
     *    - KAT-006 (Map Snelhechter): 8.0 * 0.5 = 4.0
     *    - KAT-007 (Pulpen Gel): 6.0 * 0.5 = 3.0
     *    - KAT-008 (Spidol Whiteboard): 6.0 * 0.5 = 3.0
     *    - KAT-009 (Stapler Max HD-10): 2.0 * 0.5 = 1.0
     *    - KAT-010 (Sabun Dettol): 6.0 * 0.5 = 3.0
     *    - KAT-011 (Tisu Paseo): 8.0 * 0.5 = 4.0
     *    - KAT-012 (Lakban Daimaru): 6.0 * 0.5 = 3.0
     * 4. Tren Pertumbuhan Linier: +0.8% per bulan (trend = 1.0 + 0.008 * (mIdx - 1))
     * 5. Pola Musiman:
     *    - Awal Semester (Bulan 2, 3, 8, 9): Naik 1.55x untuk ATK/Kertas/Spidol (KAT-001, KAT-002, KAT-005, KAT-007, KAT-008, KAT-009)
     *    - Masa Ujian (Bulan 5, 6, 11, 12): Naik 1.4x untuk Kertas dan Tinta/Toner (KAT-001, KAT-002, KAT-003, KAT-004, KAT-005)
     * 6. Noise Acak: +-20% (mt_rand(-20, 20) / 100.0)
     * 7. Seed Acak Tetap: mt_srand(101) dikunci sebelum iterasi agar deterministik dan dapat diulang
     */
    public function handle(): int
    {
        // 0. Penanganan opsi --hapus
        if ($this->option('hapus')) {
            $simReqs = ProcurementRequest::where('unit_id', 'SEKR-D1')
                ->where(function ($q) {
                    $q->where('sumber', 'simulasi')
                      ->orWhere('id', 'like', 'PR-SIM-%-SEKR-D1');
                })
                ->get();

            $countReq = $simReqs->count();
            $ids = $simReqs->pluck('id');
            $countDetails = RequestDetail::whereIn('request_id', $ids)->count();

            RequestDetail::whereIn('request_id', $ids)->delete();
            StatusLog::whereIn('pengajuan_id', $ids)->delete();
            ProcurementRequest::whereIn('id', $ids)->delete();

            $this->info("Berhasil menghapus {$countReq} pengajuan simulasi SEKR-D1 dan {$countDetails} baris detail.");
            return 0;
        }

        $monthsCount = (int) $this->option('months');
        if ($monthsCount < 6) {
            $this->error('Jumlah bulan minimal 6.');
            return 1;
        }

        $this->info("Memulai pembuatan data simulasi {$monthsCount} bulan Alur B khusus SEKR-D1 (sumber=simulasi)...");

        // 1. Data Unit SEKR-D1
        $unitModel = Unit::find('SEKR-D1');
        $unitName = $unitModel?->nama ?? 'Sekretariat D1 Perhotelan';
        $unitSlug = 'SEKR-D1';
        $applicant = 'Staf Sekretariat D1';
        $scale = 0.5; // 50% dari volume Sekretariat D3

        // 2. Ambil 12 Katalog Barang Alur B
        $katalogItems = KatalogBarang::where('aktif', true)->orderBy('id')->get();
        if ($katalogItems->isEmpty()) {
            $this->warn('Tabel katalog_barang kosong. Silakan jalankan db:seed terlebih dahulu.');
            return 1;
        }

        $baseDemands = [
            'KAT-001' => 10.0, // Kertas HVS A4
            'KAT-002' => 8.0,  // Kertas HVS F4
            'KAT-003' => 3.0,  // Tinta Canon
            'KAT-004' => 3.0,  // Tinta Epson
            'KAT-005' => 2.0,  // Toner HP 85A
            'KAT-006' => 8.0,  // Map Snelhechter
            'KAT-007' => 6.0,  // Pulpen Gel
            'KAT-008' => 6.0,  // Spidol Whiteboard
            'KAT-009' => 2.0,  // Stapler Max HD-10
            'KAT-010' => 6.0,  // Sabun Dettol
            'KAT-011' => 8.0,  // Tisu Paseo
            'KAT-012' => 6.0,  // Lakban Daimaru
        ];

        // 3. Susun daftar periode bulanan (berakhir di 2026-10)
        // 24 bulan: 2024-11 s/d 2026-10
        $endYear = 2026;
        $endMonth = 10;
        $periods = [];
        for ($i = $monthsCount - 1; $i >= 0; $i--) {
            $dt = (new \DateTimeImmutable(sprintf('%04d-%02d-01', $endYear, $endMonth)))->modify("-{$i} month");
            $periods[] = [
                'periode' => $dt->format('Y-m'),
                'year' => (int) $dt->format('Y'),
                'month' => (int) $dt->format('n'),
                'month_idx' => $monthsCount - $i, // 1 to 24
            ];
        }

        // KUNCI SEED ACAK tetap (seed = 101) agar konsisten dan dapat diulang
        mt_srand(101);

        $totalCreatedRequests = 0;
        $totalCreatedDetails = 0;

        DB::beginTransaction();
        try {
            // Hapus data simulasi SEKR-D1 sebelumnya untuk mencegah duplikasi (idempotent)
            $oldSimIds = ProcurementRequest::where('unit_id', 'SEKR-D1')
                ->where(function ($q) {
                    $q->where('sumber', 'simulasi')
                      ->orWhere('id', 'like', 'PR-SIM-%-SEKR-D1');
                })
                ->pluck('id');

            if ($oldSimIds->isNotEmpty()) {
                RequestDetail::whereIn('request_id', $oldSimIds)->delete();
                StatusLog::whereIn('pengajuan_id', $oldSimIds)->delete();
                ProcurementRequest::whereIn('id', $oldSimIds)->delete();
            }

            foreach ($periods as $pInfo) {
                $periode = $pInfo['periode'];
                $month = $pInfo['month'];
                $mIdx = $pInfo['month_idx'];
                $periodeClean = str_replace('-', '', $periode);

                // Trend pertumbuhan ringan (+0.8% per bulan)
                $trend = 1.0 + (0.008 * ($mIdx - 1));

                $unitReqId = "PR-SIM-{$periodeClean}-{$unitSlug}";
                $unitPriceTotal = 0.0;
                $reqDetails = [];

                foreach ($katalogItems as $kItem) {
                    $itemId = $kItem->id;
                    $base = ($baseDemands[$itemId] ?? 5.0) * $scale;

                    // Musiman awal semester (Februari, Maret, Agustus, September)
                    $seasonality = 1.0;
                    if (in_array($month, [2, 3, 8, 9])) {
                        if (in_array($itemId, ['KAT-001', 'KAT-002', 'KAT-005', 'KAT-007', 'KAT-008', 'KAT-009'])) {
                            $seasonality *= 1.55;
                        }
                    }

                    // Musiman masa ujian semester (Mei, Juni, November, Desember)
                    if (in_array($month, [5, 6, 11, 12])) {
                        if (in_array($itemId, ['KAT-001', 'KAT-002', 'KAT-003', 'KAT-004', 'KAT-005'])) {
                            $seasonality *= 1.40;
                        }
                    }

                    // Noise acak +-20% (dikunci seed 101)
                    $noise = 1.0 + (mt_rand(-20, 20) / 100.0);

                    // Kuantitas akhir bulat minimal 1
                    $qty = (int) round($base * $trend * $seasonality * $noise);
                    $qty = max(1, $qty);

                    $subtotal = $qty * $kItem->harga_acuan;
                    $unitPriceTotal += $subtotal;

                    $reqDetails[] = [
                        'code_id' => "D-SIM-{$periodeClean}-{$unitSlug}-{$itemId}",
                        'request_id' => $unitReqId,
                        'name' => $kItem->nama,
                        'qty' => $qty,
                        'needed_qty' => $qty,
                        'stock_in_lab' => 0,
                        'unit' => $kItem->satuan,
                        'price' => $kItem->harga_acuan,
                        'qty_final' => $qty,
                        'created_at' => "{$periode}-05 09:00:00",
                        'updated_at' => "{$periode}-05 09:00:00",
                    ];
                }

                // Buat pengajuan Alur B dengan status SELESAI dan sumber simulasi
                ProcurementRequest::create([
                    'id' => $unitReqId,
                    'unit_id' => $unitSlug,
                    'sumber' => 'simulasi',
                    'item' => "Pengadaan Rutin Logistik & ATK {$periode} - {$unitName}",
                    'category' => 'Pengadaan Barang & ATK Unit',
                    'unit_kerja' => $unitName,
                    'department' => $unitName,
                    'applicant' => $applicant,
                    'date' => "{$periode}-05",
                    'need_by' => "{$periode}-12",
                    'purpose' => "Pemenuhan kebutuhan operasional dan logistik bulanan unit D1",
                    'alur' => 'B',
                    'status' => StatusPengajuan::SELESAI->value,
                    'price' => $unitPriceTotal,
                    'disbursed_amount' => $unitPriceTotal,
                    'dana_diterima' => $unitPriceTotal,
                    'actual_spent' => $unitPriceTotal,
                    'nominal_transfer' => $unitPriceTotal,
                    'faktor_f' => 1.0,
                    'catatan_keuangan' => 'Pencairan operasional rutin bulanan.',
                    'created_at' => "{$periode}-05 09:00:00",
                    'updated_at' => "{$periode}-15 14:00:00",
                ]);

                RequestDetail::insert($reqDetails);

                $totalCreatedRequests++;
                $totalCreatedDetails += count($reqDetails);
            }

            DB::commit();
            $this->info("Berhasil membuat {$totalCreatedRequests} pengajuan dan {$totalCreatedDetails} rincian barang untuk SEKR-D1.");
            return 0;
        } catch (\Throwable $e) {
            DB::rollBack();
            $this->error("Gagal melakukan seeding simulasi SEKR-D1: " . $e->getMessage());
            return 1;
        }
    }
}
