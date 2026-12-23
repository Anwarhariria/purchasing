# Panduan Sinkronisasi Model Peramalan ke Server Production (BUG-10)

Dokumen ini berisi prosedur aman untuk menyinkronkan basis data dan model peramalan di server production (`rf_v2`, 6 unit) agar setara dengan model hasil evaluasi terbaru (`rf_v4`, 7 unit termasuk `SEKR-D1` / 84 deret).

> **Prasyarat Wajib (BUG-09):**  
> Prosedur ini **hanya boleh dijalankan setelah** layanan Python FastAPI (`forecast-service`) terpasang dan aktif di server (`curl http://127.0.0.1:8001/health` mengembalikan `status: ok`), serta nilai `INTERNAL_TOKEN` di `forecast-service/.env` sudah sama persis dengan `FORECAST_INTERNAL_TOKEN` di `backend_src/.env`.

---

## Ringkasan Komponen Terkait di Backend

1. **Migrasi Unit Baru (`2026_11_18_175723_add_sekr_d1_to_units_table.php`)**  
   Menambahkan baris unit `SEKR-D1` (*Sekretariat D1 Perhotelan*) ke tabel `units` secara aman (mengecek `exists()` terlebih dahulu sehingga tidak duplikat).
2. **Perintah Seeding Khusus SEKR-D1 (`php artisan ramalan:seed-sekr-d1`)**  
   Membentuk 24 bulan riwayat pengajuan Alur B simulasi (`2024-11` s.d. `2026-10`) khusus `unit_id = 'SEKR-D1'` (24 baris `requests` dengan `sumber = 'simulasi'` dan 288 baris `request_details` untuk 12 item katalog `KAT-001`..`KAT-012`).  
   - **Status Idempotensi:** Sudah idempoten. Di dalam transaksi database (`DB::beginTransaction()`), perintah ini menghapus data simulasi `SEKR-D1` sebelumnya (`unit_id = 'SEKR-D1'` dan `sumber = 'simulasi'` atau `id LIKE 'PR-SIM-%-SEKR-D1'`) sebelum menulis ulang dengan `mt_srand(101)` dan ID deterministik (`PR-SIM-YYYYMM-SEKR-D1`).  
   - **Keamanan Data Lain:** Tidak menghapus data simulasi 6 unit lainnya maupun pengajuan riil pengguna.
3. **Pelatihan Ulang & Pendaftaran Metadata Model (`php artisan ramalan:jadwal-bulanan`)**  
   Mengumpulkan seluruh dataset historis Alur B via `RamalanDatasetBuilder::build()` (sekarang 7 unit), memanggil endpoint `POST /train` di `forecast-service`, menyimpan metadata model baru ke tabel `model_peramalan` dengan `aktif = true` (dan menonaktifkan model lama `rf_v2`), lalu memanggil `POST /predict` untuk menyimpan hasil peramalan (`7 unit × 12 barang = 84 baris/periode`) ke tabel `ramalan`.

---

## Urutan Langkah Eksekusi yang Aman di Server Production

### Langkah 1 — Cadangkan Database Production (WAJIB)
Sebelum menjalankan migrasi atau perintah artisan apa pun, buat cadangan penuh database production menggunakan `mysqldump` (atau ekspor SQL melalui phpMyAdmin/aaPanel):

```bash
mysqldump -h 127.0.0.1 -u <DB_USER> -p <DB_DATABASE> > /tmp/backup_spake_prod_$(date +%Y%m%d_%H%M%S).sql
```

Verifikasi bahwa file backup terbentuk dan ukurannya tidak `0` byte:
```bash
ls -lh /tmp/backup_spake_prod_*.sql
```
*(Jangan lanjutkan ke langkah berikutnya bila backup gagal atau berukuran 0 byte.)*

---

### Langkah 2 — Pastikan Layanan AI (`forecast-service`) Aktif
```bash
curl -s http://127.0.0.1:8001/health
```
Pastikan respons JSON menunjukkan `"status":"ok"`.

---

### Langkah 3 — Jalankan Migrasi yang Tertunda (Tanpa `migrate:fresh`)
Masuk ke direktori backend server (mis. `/www/wwwroot/spake.asaindo.ac.id/backend_src`) lalu jalankan migrasi inkremental:

```bash
cd /www/wwwroot/spake.asaindo.ac.id/backend_src
php artisan migrate:status
php artisan migrate --force
```

> **Larangan:** Jangan pernah menjalankan `migrate:fresh`, `migrate:reset`, atau `db:wipe` di database production.

Pastikan unit `SEKR-D1` sudah terdaftar di tabel `units` sebelum seeding.

---

### Langkah 4 — Impor Data Simulasi Unit `SEKR-D1`
Jalankan perintah seeding khusus `SEKR-D1`:

```bash
php artisan ramalan:seed-sekr-d1 --months=24
```

Output yang diharapkan:
`Berhasil membuat 24 pengajuan dan 288 rincian barang untuk SEKR-D1.`

*(Catatan: Perintah ini aman jika perlu dijalankan ulang karena bersifat idempoten.)*

---

### Langkah 5 — Atur Sementara Parameter Lingkungan Pelatihan (Jika Menggunakan Dataset Simulasi 2024-11 s.d. 2026-10)
Periksa file `.env` backend server:
- Pastikan `FORECAST_SERVICE_URL=http://127.0.0.1:8001` dan `FORECAST_INTERNAL_TOKEN` terisi sama dengan `INTERNAL_TOKEN` di `forecast-service/.env`.
- Jika pelatihan ditujukan untuk mereproduksi periode eksperimen simulasi hingga Oktober 2026, pastikan sementara `FORECAST_DATA_SIMULASI=true` dan `RAMALAN_PERIODE_AKHIR=2026-10`, lalu bersihkan cache konfigurasi:
  ```bash
  php artisan config:clear
  ```

---

### Langkah 6 — Latih Ulang Model & Simpan Metadata + Cache Prediksi
Jalankan perintah penjadwalan bulanan untuk melatih model 7 unit dan memperbarui tabel `model_peramalan` serta `ramalan`:

```bash
php artisan ramalan:jadwal-bulanan
```

*Alternatif via API (jika ingin langsung dari UI Super Admin):* masuk ke menu **Model Peramalan** sebagai Super Admin dan klik tombol latih ulang model (endpoint `POST /api/forecasting/train-alur-b`), lalu buka halaman **Peramalan Kebutuhan Barang** untuk memicu pengisian cache `ramalan` periode berjalan.

---

### Langkah 7 — Kembalikan Konfigurasi Periode & Bersihkan Cache
Jika pada Langkah 5 menambahkan `RAMALAN_PERIODE_AKHIR=2026-10`, **kosongkan atau hapus** baris tersebut dari `.env` agar peramalan bulan berikutnya mengikuti kalender berjalan otomatis, lalu bersihkan cache konfigurasi:

```bash
php artisan config:clear
```

---

### Langkah 8 — Verifikasi Hasil Sinkronisasi
1. Periksa jumlah baris di database (hanya `SELECT`):
   - Jumlah unit pada tabel `units`: **7 unit** (termasuk `SEKR-D1`).
   - Jumlah pengajuan simulasi `SEKR-D1`: **24 baris** (`PR-SIM-202411-SEKR-D1` s.d. `PR-SIM-202610-SEKR-D1`).
   - Model aktif pada tabel `model_peramalan`: `aktif = 1` mengarah ke versi terbaru (7 unit) dengan `is_simulated = 1`.
   - Jumlah baris ramalan per periode target pada tabel `ramalan`: **84 baris** (`7 unit × 12 barang`).
2. Cek via aplikasi web (`https://spake.asaindo.ac.id`) dengan login akun `Keuangan Umum` → menu **Peramalan Kebutuhan Barang**: pastikan daftar unit menampilkan 7 unit (termasuk `Sekretariat D1 Perhotelan`) dan berjumlah **84 katalog**.

---

## Rencana Pemulihan (*Rollback*) Jika Terjadi Masalah
Jika hasil pelatihan tidak sesuai atau terjadi kegagalan di tengah proses:
1. Aktifkan kembali model lama (`rf_v2`) melalui menu Super Admin atau `POST /api/forecasting/activate-model/<id_rf_v2>`.
2. Jika data perlu dikembalikan ke kondisi awal sebelum migrasi/seeding:
   ```bash
   mysql -h 127.0.0.1 -u <DB_USER> -p <DB_DATABASE> < /tmp/backup_spake_prod_<timestamp>.sql
   ```
