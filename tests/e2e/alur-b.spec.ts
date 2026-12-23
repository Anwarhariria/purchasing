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

test("Alur B Full Lifecycle: Staf Unit -> Koordinator Unit -> Keuangan Umum -> Selesai", async ({
  page,
}) => {
  const buktiTransferPath = path.resolve("demo/fixtures/bukti-transfer.png");
  const bonBelanjaPath = path.resolve("demo/fixtures/bon-belanja.png");
  const needByDate = relativeDateDaysFromToday(14);

  // 1. Staf Unit (Sekretariat D3) mengajukan barang katalog dengan tanggal kebutuhan relatif (hari ini + 14 hari)
  await login(page, "staf.sekre@gmail.com");
  await page.getByRole("button", { name: "Pengajuan Barang" }).click();

  const createModal = topDialog(page);
  await expect(createModal).toBeVisible();

  await createModal.locator('input[type="date"][name="deadline"]').fill(needByDate);
  await createModal
    .getByPlaceholder(/Misal: untuk ujian/i)
    .fill("Kebutuhan ATK Sekretariat D3 E2E");

  // Pilih barang pertama dari katalog
  const searchInput = createModal.locator('[role="combobox"] input').first();
  await searchInput.fill("Kertas");
  const kertasOption = createModal.locator('[role="option"]').filter({ hasText: /Kertas/i }).first();
  await expect(kertasOption).toBeVisible({ timeout: 10000 });
  await kertasOption.click();

  await createModal.locator('input[type="number"]').first().fill("5");

  const createRespPromise = page.waitForResponse(
    (r) => r.url().endsWith("/api/requests") && r.request().method() === "POST",
    { timeout: 15000 },
  );
  await createModal.getByRole("button", { name: /Ajukan ke Koordinator Unit Kerja/i }).click();

  const createResp = await createRespPromise;
  expect(createResp.status()).toBe(201);
  const createdJson = await createResp.json();
  const kode: string = createdJson.data.id;
  expect(kode).toBeTruthy();

  // Verifikasi status di tabel = Diajukan
  await expectTableRowStatus(page, kode, /Diajukan/i);
  await logout(page);

  // 2. Koordinator Unit memverifikasi: DIAJUKAN -> DIVERIFIKASI_KOORD
  await login(page, "koord.sekre@gmail.com");
  const koordModal = await openDetailFromTable(page, kode);
  await koordModal
    .locator("textarea:visible")
    .first()
    .fill("Kuantitas ATK Sekretariat D3 disetujui E2E.");

  const koordStatusPromise = page.waitForResponse(
    (r) =>
      r.url().includes(`/api/requests/${kode}/status`) &&
      ["PUT", "PATCH"].includes(r.request().method()),
    { timeout: 15000 },
  );
  await koordModal.getByRole("button", { name: /Verifikasi & Teruskan/i }).click();
  await topDialog(page)
    .getByRole("button", { name: /Ya, Verifikasi & Teruskan/i })
    .click();

  const koordResp = await koordStatusPromise;
  expect(koordResp.status()).toBe(200);

  // Verifikasi status di tabel berubah menjadi Diverifikasi Koordinator
  await expectTableRowStatus(page, kode, /Diverifikasi Koordinator/i);
  await logout(page);

  // 3. Keuangan Umum mengalokasikan dana & belanja: DIVERIFIKASI_KOORD -> SEDANG_DIBELANJAKAN
  await login(page, "keuangan.umum@gmail.com");
  const keuModal = await openDetailFromTable(page, kode);

  await keuModal.getByRole("button", { name: /^f = 1/i }).click();
  await keuModal.getByPlaceholder(/Masukkan nominal transfer/i).fill("275000");
  await keuModal.locator('input[type="file"]').first().setInputFiles(buktiTransferPath);
  await keuModal
    .getByPlaceholder(/Contoh: Disetujui penuh/i)
    .fill("Alokasi belanja ATK disetujui 100% E2E.");

  const keuAllocPromise = page.waitForResponse(
    (r) =>
      r.url().includes(`/api/requests/${kode}/keputusan-keuangan`) &&
      r.request().method() === "POST",
    { timeout: 15000 },
  );
  await keuModal.getByRole("button", { name: /Simpan Keputusan Keuangan/i }).click();
  await topDialog(page)
    .getByRole("button", { name: /Ya, Eksekusi Pencairan/i })
    .click();

  const keuAllocResp = await keuAllocPromise;
  expect(keuAllocResp.status()).toBe(200);

  // Verifikasi status di tabel berubah menjadi Sedang Dibelanjakan
  await expectTableRowStatus(page, kode, /Sedang Dibelanjakan/i);
  await logout(page);

  // 4. Staf Unit mengonfirmasi barang diterima: SEDANG_DIBELANJAKAN -> BARANG_DITERIMA
  await login(page, "staf.sekre@gmail.com");
  const stafModal = await openDetailFromTable(page, kode);

  const receiveStatusPromise = page.waitForResponse(
    (r) =>
      r.url().includes(`/api/requests/${kode}/status`) &&
      ["PUT", "PATCH"].includes(r.request().method()),
    { timeout: 15000 },
  );
  await stafModal.getByRole("button", { name: /Konfirmasi Terima Barang/i }).click();
  const receiveResp = await receiveStatusPromise;
  expect(receiveResp.status()).toBe(200);

  // Verifikasi status di tabel berubah menjadi Barang Diterima
  await expectTableRowStatus(page, kode, /Barang Diterima/i);
  await logout(page);

  // 5. Keuangan Umum mengunggah SPJ & menutup pengadaan -> SELESAI
  await login(page, "keuangan.umum@gmail.com");
  const keuCloseModal = await openDetailFromTable(page, kode);

  await keuCloseModal.locator('input[type="number"]:visible').first().fill("275000");
  await keuCloseModal.locator('input[type="file"]').first().setInputFiles(bonBelanjaPath);

  const spjPromise = page.waitForResponse(
    (r) => r.url().includes(`/api/requests/${kode}/spj`) && r.request().method() === "POST",
    { timeout: 15000 },
  );
  await keuCloseModal.getByRole("button", { name: /Simpan SPJ & Nota Belanja/i }).click();
  const spjResp = await spjPromise;
  expect(spjResp.status()).toBe(200);

  await expect(keuCloseModal.getByText(/SPJ tersimpan/i)).toBeVisible({ timeout: 10000 });

  const closeStatusPromise = page.waitForResponse(
    (r) =>
      r.url().includes(`/api/requests/${kode}/status`) &&
      ["PUT", "PATCH"].includes(r.request().method()),
    { timeout: 15000 },
  );
  await keuCloseModal.getByRole("button", { name: /Selesaikan & Tutup Pengadaan/i }).click();
  const closeResp = await closeStatusPromise;
  expect(closeResp.status()).toBe(200);

  // Verifikasi status akhir di tabel menjadi Selesai
  await expectTableRowStatus(page, kode, /Selesai/i);
});
