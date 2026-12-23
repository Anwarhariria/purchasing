import { expect, type Page } from "@playwright/test";

export const DEFAULT_PASSWORD = "123";

/**
 * Menghasilkan tanggal relatif (YYYY-MM-DD) sejumlah hari dari hari ini.
 */
export function relativeDateDaysFromToday(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Mengisi form login setelah React hydration selesai sehingga state input tidak ter-reset.
 */
export async function fillLoginCredentials(page: Page, email: string, password: string) {
  await page.waitForLoadState("networkidle");
  const emailInput = page.locator('input[type="email"]');
  const passwordInput = page.locator('input[type="password"]');
  await expect(emailInput).toBeVisible({ timeout: 15000 });

  await expect(async () => {
    await emailInput.fill(email);
    await passwordInput.fill(password);
    await page.waitForTimeout(200);
    await expect(emailInput).toHaveValue(email);
    await expect(passwordInput).toHaveValue(password);
  }).toPass({ timeout: 15000 });
}

/**
 * Login via UI dengan penanganan rate-limit 429 apabila diperlukan.
 */
export async function login(page: Page, email: string, password: string = DEFAULT_PASSWORD) {
  await page.goto("/", { waitUntil: "networkidle" });

  for (let attempt = 0; attempt < 3; attempt++) {
    await fillLoginCredentials(page, email, password);

    const loginRespPromise = page
      .waitForResponse(
        (r) => r.url().includes("/api/login") && r.request().method() === "POST",
        { timeout: 15000 },
      )
      .catch(() => null);

    const requestsPromise = page
      .waitForResponse(
        (r) =>
          r.url().includes("/api/requests") &&
          r.request().method() === "GET" &&
          r.status() === 200,
        { timeout: 25000 },
      )
      .catch(() => null);

    await page.getByRole("button", { name: /Masuk ke Sistem/i }).click();
    const resp = await loginRespPromise;

    if (resp && resp.status() === 429) {
      await page.waitForTimeout(62000);
      continue;
    }

    await expect(page.getByRole("button", { name: /Keluar/i })).toBeVisible({ timeout: 15000 });
    await requestsPromise;
    await page.waitForTimeout(300);
    return;
  }

  throw new Error(`Gagal login sebagai ${email} setelah beberapa percobaan.`);
}

/**
 * Logout melalui tombol Keluar dan pastikan kembali ke halaman login.
 */
export async function logout(page: Page) {
  await closeAllModals(page);
  const keluarBtn = page.getByRole("button", { name: /Keluar/i });
  if (await keluarBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    await keluarBtn.click();
  }
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 15000 });
}

/**
 * Menutup dialog jika masih terbuka.
 */
export async function closeAllModals(page: Page) {
  for (let i = 0; i < 3; i++) {
    const count = await page.locator('[role="dialog"]').count();
    if (count === 0) break;
    await page.keyboard.press("Escape");
    await page.waitForTimeout(250);
  }
}

/**
 * Mengambil dialog teratas yang sedang terbuka.
 */
export function topDialog(page: Page) {
  return page.locator('[role="dialog"]').last();
}

/**
 * Memastikan status pengajuan pada tabel utama berubah sesuai status yang diharapkan.
 */
export async function expectTableRowStatus(
  page: Page,
  kode: string,
  expectedStatus: RegExp,
) {
  await closeAllModals(page);
  const searchInput = page.getByPlaceholder(/Cari PR/i);
  await expect(searchInput).toBeVisible({ timeout: 15000 });
  await searchInput.fill(kode);

  const row = page.locator(`tbody tr:has-text("${kode}")`).first();
  await expect(row).toBeVisible({ timeout: 15000 });
  await expect(row).toContainText(expectedStatus, { timeout: 15000 });
  return row;
}

/**
 * Membuka modal detail pengajuan dari baris tabel berdasarkan kode pengajuan.
 */
export async function openDetailFromTable(page: Page, kode: string) {
  const row = await expectTableRowStatus(page, kode, /.+/);
  await row.getByRole("button", { name: /Detail/i }).first().click();
  await expect(topDialog(page)).toBeVisible({ timeout: 10000 });
  return topDialog(page);
}
