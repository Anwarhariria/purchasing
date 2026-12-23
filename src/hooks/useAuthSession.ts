import { useState, useEffect, type FormEvent } from "react";
import type { Role, UserAccount } from "@/types/procurement";
import { SpakeApi, SESSION_MAX_AGE_MS } from "@/lib/api-client";
import { toast } from "sonner";

export function useAuthSession(
  users: UserAccount[] = [],
  notify: (msg: string) => void,
  onResetSection?: (defaultSection: string) => void,
) {
  const [currentView, setCurrentView] = useState<"login" | "dashboard">("login");
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [role, setRole] = useState<Role | null>(null);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;

    // 1. Sync saved user & role from localStorage safely on client
    try {
      const saved = localStorage.getItem("spake_user");
      const token = localStorage.getItem("spake_token");
      const loginAt = Number(localStorage.getItem("spake_login_at") || 0);
      const sessionValid = loginAt > 0 && Date.now() - loginAt < SESSION_MAX_AGE_MS - 60_000;
      if (saved && token && !sessionValid) {
        // Token sudah kedaluwarsa di server: bersihkan sesi lama tanpa memanggil API (hindari error 401)
        localStorage.removeItem("spake_user");
        localStorage.removeItem("spake_role");
        localStorage.removeItem("spake_token");
        localStorage.removeItem("spake_login_at");
        setCurrentUser(null);
        setRole(null);
        toast.info("Sesi login Anda telah berakhir. Silakan masuk kembali.", { id: "spake-session" });
      } else if (saved && token) {
        const parsed = JSON.parse(saved);
        setCurrentUser(parsed);
        if (parsed?.role) setRole(parsed.role as Role);
      } else {
        setCurrentUser(null);
        setRole(null);
      }
    } catch {
      setCurrentUser(null);
      setRole(null);
    }

    // 2. Sync initial view based on URL hash / search parameters
    const initialHash = window.location.hash;
    const initialSearch = window.location.search;
    if (initialHash === "#dashboard" || initialSearch.includes("view=dashboard")) {
      setCurrentView("dashboard");
    } else {
      setCurrentView("login");
    }

    const handleHashChange = () => {
      const hash = window.location.hash;
      const search = window.location.search;
      if (hash === "#dashboard" || search.includes("view=dashboard")) {
        setCurrentView("dashboard");
      } else {
        setCurrentView("login");
      }
    };

    // Token ditolak server (dicabut / kedaluwarsa) di tengah pemakaian → keluarkan pengguna dengan rapi
    const handleUnauthorized = () => {
      setCurrentUser(null);
      setRole(null);
      setCurrentView("login");
      toast.info("Sesi login Anda telah berakhir. Silakan masuk kembali.", { id: "spake-session" });
    };

    window.addEventListener("hashchange", handleHashChange);
    window.addEventListener("spake:unauthorized", handleUnauthorized);
    return () => {
      window.removeEventListener("hashchange", handleHashChange);
      window.removeEventListener("spake:unauthorized", handleUnauthorized);
    };
  }, []);

  const handleGoToLogin = () => {
    setCurrentView("login");
    if (typeof window !== "undefined") {
      window.location.hash = "login";
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  };

  const handleBackToLanding = () => {
    handleGoToLogin();
  };

  // Simpan sesi saat pengguna login / berganti peran.
  // Penghapusan sesi HANYA dilakukan di handleLogout (atau saat token kedaluwarsa di api-client).
  // Sebelumnya cabang "else" di sini ikut menghapus sesi saat halaman baru dimuat (state awal masih null),
  // sehingga menekan F5 membuat pengguna langsung keluar.
  useEffect(() => {
    if (typeof window !== "undefined" && currentUser) {
      localStorage.setItem("spake_user", JSON.stringify(currentUser));
      localStorage.setItem("spake_role", currentUser.role);
    }
  }, [currentUser]);

  useEffect(() => {
    if (typeof window !== "undefined" && role) {
      localStorage.setItem("spake_role", role);
    }
  }, [role]);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setLoginError("");
    try {
      const res = await SpakeApi.login(loginEmail.trim(), loginPassword.trim());
      if (res && res.user) {
        setCurrentUser(res.user);
        setRole(res.user.role as Role);
        onResetSection?.("Ringkasan");
        setCurrentView("dashboard");
        if (typeof window !== "undefined") {
          window.location.hash = "dashboard";
        }
        notify(`Selamat datang, ${res.user.name} (${res.user.role})!`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("429") || msg.toLowerCase().includes("terlalu banyak")) {
        setLoginError("Terlalu banyak percobaan login. Coba lagi dalam 1 menit.");
      } else {
        setLoginError(msg || "Email atau kata sandi tidak valid.");
      }
    }
  }

  async function handleLogout() {
    try {
      await SpakeApi.logout();
    } catch {
      // ignore logout errors on client teardown
    }
    setCurrentUser(null);
    setRole(null);
    setCurrentView("login");
    if (typeof window !== "undefined") {
      localStorage.removeItem("spake_user");
      localStorage.removeItem("spake_role");
      localStorage.removeItem("spake_token");
      localStorage.removeItem("spake_login_at");
      window.location.hash = "";
    }
    setLoginError("");
    notify("Anda telah keluar dari sesi SPAKE.");
  }

  function handleRoleChange(newRole: Role) {
    setRole(newRole);
    const roleUser = users.find((u) => u.role === newRole);
    if (roleUser) {
      setCurrentUser(roleUser);
    }
    onResetSection?.("Ringkasan");
    notify(`Mode peran dialihkan ke: ${newRole}`);
  }

  return {
    currentView,
    setCurrentView,
    currentUser,
    setCurrentUser,
    role,
    setRole,
    loginEmail,
    setLoginEmail,
    loginPassword,
    setLoginPassword,
    loginError,
    setLoginError,
    handleGoToLogin,
    handleBackToLanding,
    handleLogin,
    handleLogout,
    handleRoleChange,
  };
}
