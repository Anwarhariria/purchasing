import { test, expect } from "@playwright/test";
import { login, logout, fillLoginCredentials } from "./helpers";

test.describe("Tes Negatif Autentikasi & Otorisasi Peran (RBAC)", () => {
  test("Login dengan password salah menampilkan pesan error dan tetap di halaman login", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await fillLoginCredentials(page, "staf.pmb@gmail.com", "password-salah-e2e");

    const loginRespPromise = page.waitForResponse(
      (r) => r.url().includes("/api/login") && r.request().method() === "POST",
      { timeout: 15000 },
    );
    await page.getByRole("button", { name: /Masuk ke Sistem/i }).click();

    const resp = await loginRespPromise;
    expect(resp.status()).toBe(401);

    // Tetap berada di halaman login dan pesan error tampil
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.getByText(/salah|tidak valid|kredensial/i)).toBeVisible({ timeout: 10000 });
  });

  test("Peran tanpa hak akses tidak melihat menu peran lain dan ditolak 403 oleh API", async ({
    page,
  }) => {
    await login(page, "asdos@gmail.com");

    // 1. UI RBAC: Menu eksklusif Super Admin, Keuangan, dan Kaprodi tidak boleh tampil di sidebar Asdos
    const sidebar = page.locator("aside");
    await expect(sidebar).toBeVisible();
    await expect(sidebar.getByRole("button", { name: /Pengguna & Peran/i })).toHaveCount(0);
    await expect(sidebar.getByRole("button", { name: /Model Peramalan/i })).toHaveCount(0);
    await expect(sidebar.getByRole("button", { name: /Kelola Menu & Bahan/i })).toHaveCount(0);
    await expect(sidebar.getByRole("button", { name: /Pencairan Dana/i })).toHaveCount(0);
    await expect(sidebar.getByRole("button", { name: /Alokasi & Penugasan Belanja/i })).toHaveCount(0);

    // 2. Uji akses API terproteksi peran lain menggunakan token sesi Asdos -> harus 403 Forbidden
    const accessCheck = await page.evaluate(async () => {
      const token = localStorage.getItem("spake_token");
      const headers = {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      };
      const usersRes = await fetch("http://127.0.0.1:8000/api/users", { headers });
      const modelInfoRes = await fetch("http://127.0.0.1:8000/api/forecasting/model-info", {
        headers,
      });
      return {
        usersStatus: usersRes.status,
        modelInfoStatus: modelInfoRes.status,
      };
    });

    expect(accessCheck.usersStatus).toBe(403);
    expect(accessCheck.modelInfoStatus).toBe(403);

    await logout(page);
  });
});
