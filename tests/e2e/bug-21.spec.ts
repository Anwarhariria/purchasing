import { test, expect } from "@playwright/test";
import { fillLoginCredentials, topDialog } from "./helpers";

test("BUG-21: Mata Kuliah Praktik otomatis terisi walau modal dibuka sebelum /api/curriculums selesai", async ({
  page,
}) => {
  // Perlambat respons /api/curriculums untuk mereproduksi klik cepat setelah login
  await page.route("**/api/curriculums*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });

  await page.goto("/", { waitUntil: "networkidle" });
  await fillLoginCredentials(page, "asdos@gmail.com", "123");

  const curriculumsDone = page.waitForResponse(
    (r) => r.url().includes("/api/curriculums") && r.status() === 200,
    { timeout: 15000 },
  );

  await page.getByRole("button", { name: /Masuk ke Sistem/i }).click();
  await expect(page.getByRole("button", { name: /Keluar/i })).toBeVisible({ timeout: 15000 });

  // Klik "Ajukan Bahan Praktik" SECEPATNYA sebelum /api/curriculums selesai dimuat
  await page.getByRole("button", { name: "Ajukan Bahan Praktik" }).click();

  const createModal = topDialog(page);
  await expect(createModal).toBeVisible();

  // Tunggu /api/curriculums selesai tanpa memilih ulang Prodi secara manual
  await curriculumsDone;

  // Pastikan dropdown Prodi & Mata Kuliah Praktik langsung terisi dan bukan placeholder kosong
  const prodiSelect = createModal.locator("select:visible").nth(0);
  const courseSelect = createModal.locator("select:visible").nth(2);

  await expect(prodiSelect).not.toHaveValue("", { timeout: 10000 });
  await expect(courseSelect).not.toHaveValue("", { timeout: 10000 });
  await expect(courseSelect).not.toContainText(/Belum ada mata kuliah praktik/i);

  // Pastikan rincian bahan resep ikut terisi otomatis
  await expect(createModal.locator('input[type="number"]:visible').first()).toBeVisible({
    timeout: 10000,
  });
});
