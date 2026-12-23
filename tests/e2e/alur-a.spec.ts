import { test, expect } from "@playwright/test";
import path from "node:path";
import {
  login,
  logout,
  relativeDateDaysFromToday,
  expectTableRowStatus,
  openDetailFromTable,
  topDialog,
} from "./helpers";

test("Alur A Full Lifecycle: Asdos -> Koordinator Lab -> Kaprodi -> Keuangan Kitchen -> Selesai", async ({
  page,
}) => {
  const buktiTransferPath = path.resolve("demo/fixtures/bukti-transfer.png");
  const bonBelanjaPath = path.resolve("demo/fixtures/bon-belanja.png");
  const needByDate = relativeDateDaysFromToday(14);

  // 1. Asdos Kitchen membuat pengajuan bahan praktik dengan tanggal kebutuhan (hari ini + 14 hari)
  const curriculumsPromise = page.waitForResponse(
    (r) => r.url().includes("/api/curriculums") && r.status() === 200,
    { timeout: 30000 },
  );
  await login(page, "asdos@gmail.com");
  await curriculumsPromise;
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: "Ajukan Bahan Praktik" }).click();

  const createModal = topDialog(page);
  await expect(createModal).toBeVisible();

  // Pilih jumlah kelompok (select ke-4 dalam modal) agar item bahan terhitung, pastikan daftar bahan terisi
  const courseSelect = createModal.locator("select:visible").nth(2);
  await expect(courseSelect).not.toHaveValue("", { timeout: 10000 });
  await createModal.locator("select:visible").nth(3).selectOption({ index: 1 });
  await expect(createModal.locator("tbody tr, input[type='number']:visible").first()).toBeVisible({
    timeout: 10000,
  });
  await createModal.locator('input[type="date"][name="deadline"]').fill(needByDate);
  await createModal.getByPlaceholder(/Contoh: Praktik/i).fill("Praktik Masak E2E Alur A");

  const createRespPromise = page.waitForResponse(
    (r) => r.url().endsWith("/api/requests") && r.request().method() === "POST",
    { timeout: 15000 },
  );
  await createModal.getByRole("button", { name: "Ajukan ke Koordinator Lab" }).click();

  const createResp = await createRespPromise;
  expect(createResp.status()).toBe(201);
  const createdJson = await createResp.json();
  const kode: string = createdJson.data.id;
  expect(kode).toBeTruthy();

  // Verifikasi status di tabel = Diajukan
  await expectTableRowStatus(page, kode, /Diajukan/i);
  await logout(page);

  // 2. Koordinator Lab memverifikasi: DIAJUKAN -> DIVERIFIKASI_KOORD
  await login(page, "koordinator@gmail.com");
  const koordModal = await openDetailFromTable(page, kode);
  await koordModal
    .locator("textarea:visible")
    .first()
    .fill("Standar porsi resep telah diverifikasi E2E.");

  const koordStatusPromise = page.waitForResponse(
    (r) =>
      r.url().includes(`/api/requests/${kode}/status`) &&
      ["PUT", "PATCH"].includes(r.request().method()),
    { timeout: 15000 },
  );
  await koordModal.getByRole("button", { name: /Verifikasi & Teruskan/i }).click();

  // Konfirmasi modal
  await topDialog(page)
    .getByRole("button", { name: /Ya, Verifikasi & Teruskan/i })
    .click();

  const koordResp = await koordStatusPromise;
  expect(koordResp.status()).toBe(200);

  // Verifikasi status di tabel berubah menjadi Diverifikasi Koordinator
  await expectTableRowStatus(page, kode, /Diverifikasi Koordinator/i);
  await logout(page);

  // 3. Kaprodi menyetujui: DIVERIFIKASI_KOORD -> DISETUJUI_KAPRODI
  await login(page, "kaprodi@gmail.com");
  const kaprodiModal = await openDetailFromTable(page, kode);
  await kaprodiModal.locator("textarea:visible").first().fill("Kurikulum praktikum disetujui E2E.");

  const kaprodiStatusPromise = page.waitForResponse(
    (r) =>
      r.url().includes(`/api/requests/${kode}/status`) &&
      ["PUT", "PATCH"].includes(r.request().method()),
    { timeout: 15000 },
  );
  await kaprodiModal.getByRole("button", { name: /Setujui Kurikulum & Ajukan ke Keuangan/i }).click();
  await topDialog(page)
    .getByRole("button", { name: /Ya, Setujui & Ajukan/i })
    .click();

  const kaprodiResp = await kaprodiStatusPromise;
  expect(kaprodiResp.status()).toBe(200);

  // Verifikasi status di tabel berubah menjadi Disetujui Kaprodi
  await expectTableRowStatus(page, kode, /Disetujui Kaprodi/i);
  await logout(page);

  // 4. Keuangan Kitchen mencairkan dana: DISETUJUI_KAPRODI -> DANA_DICAIRKAN
  await login(page, "keuangan.kitchen@gmail.com");
  const keuModal = await openDetailFromTable(page, kode);
  await keuModal.locator('input[type="file"]').first().setInputFiles(buktiTransferPath);
  await keuModal
    .getByPlaceholder(/Contoh: Disetujui penuh/i)
    .fill("Transfer dana kasbon praktikum E2E.");

  const keuDisbursePromise = page.waitForResponse(
    (r) =>
      r.url().includes(`/api/requests/${kode}/keputusan-keuangan`) &&
      r.request().method() === "POST",
    { timeout: 15000 },
  );
  await keuModal.getByRole("button", { name: /Simpan Keputusan Keuangan/i }).click();
  await topDialog(page)
    .getByRole("button", { name: /Ya, Eksekusi Pencairan/i })
    .click();

  const keuDisburseResp = await keuDisbursePromise;
  expect(keuDisburseResp.status()).toBe(200);

  // Verifikasi status di tabel berubah menjadi Dana Dicairkan
  await expectTableRowStatus(page, kode, /Dana Dicairkan/i);
  await logout(page);

  // 5. Asdos konfirmasi terima barang & unggah bon belanja
  await login(page, "asdos@gmail.com");
  const asdosReceiveModal = await openDetailFromTable(page, kode);

  const receiveStatusPromise = page.waitForResponse(
    (r) =>
      r.url().includes(`/api/requests/${kode}/status`) &&
      ["PUT", "PATCH"].includes(r.request().method()),
    { timeout: 15000 },
  );
  await asdosReceiveModal.getByRole("button", { name: /Konfirmasi Terima Barang/i }).click();
  const receiveResp = await receiveStatusPromise;
  expect(receiveResp.status()).toBe(200);

  // Verifikasi status di tabel berubah menjadi Barang Diterima
  await expectTableRowStatus(page, kode, /Barang Diterima/i);

  // Buka kembali detail lalu unggah bon belanja (SPJ)
  const asdosSpjTriggerModal = await openDetailFromTable(page, kode);
  await asdosSpjTriggerModal.getByRole("button", { name: /Unggah Bon & Lapor Belanja/i }).click();

  const spjModal = topDialog(page);
  await expect(spjModal).toBeVisible();
  await spjModal.locator('input[type="file"]').setInputFiles(bonBelanjaPath);

  const spjPromise = page.waitForResponse(
    (r) => r.url().includes(`/api/requests/${kode}/spj`) && r.request().method() === "POST",
    { timeout: 15000 },
  );
  await spjModal.getByRole("button", { name: /Kirim Laporan ke Keuangan/i }).click();
  const spjResp = await spjPromise;
  expect(spjResp.status()).toBe(200);

  // Verifikasi status di tabel berubah menjadi Laporan Belanja Diajukan
  await expectTableRowStatus(page, kode, /Laporan Belanja Diajukan/i);
  await logout(page);

  // 6. Keuangan Kitchen verifikasi laporan belanja & tutup transaksi -> SELESAI
  await login(page, "keuangan.kitchen@gmail.com");
  const keuCloseModal = await openDetailFromTable(page, kode);

  const closeStatusPromise = page.waitForResponse(
    (r) =>
      r.url().includes(`/api/requests/${kode}/status`) &&
      ["PUT", "PATCH"].includes(r.request().method()),
    { timeout: 15000 },
  );
  await keuCloseModal.getByRole("button", { name: /Verifikasi Laporan Belanja & Tutup Selesai/i }).click();
  const closeResp = await closeStatusPromise;
  expect(closeResp.status()).toBe(200);

  // Verifikasi status akhir di tabel menjadi Selesai
  await expectTableRowStatus(page, kode, /^Selesai$|Selesai/i);
});
