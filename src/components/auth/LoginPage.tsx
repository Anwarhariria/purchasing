import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
  CheckCircle2,
  Building2,
  ArrowLeft,
  Check,
} from "lucide-react";
import { SpakeApi } from "@/lib/api-client";

interface LoginPageProps {
  loginEmail: string;
  setLoginEmail: (email: string) => void;
  loginPassword: string;
  setLoginPassword: (pass: string) => void;
  loginError: string;
  onLogin: (e: React.FormEvent) => void;
}

const ALUR_A_ROLES = [
  { value: "Asdos Kitchen", label: "Asdos" },
  { value: "Koordinator Lab", label: "Koordinator" },
  { value: "Kaprodi", label: "Kaprodi" },
  { value: "Keuangan Kitchen", label: "Keuangan" },
];

const ALUR_B_ROLES = [
  { value: "Staf Unit", label: "Staf" },
  { value: "Koordinator Unit", label: "Koordinator" },
  { value: "Keuangan Umum", label: "Keuangan" },
];

const LEMBAGA_LIST = [
  { id: "LSP", label: "LSP", nama: "Lembaga Sertifikasi Profesi" },
  { id: "PMB", label: "PMB", nama: "Penerimaan Mahasiswa Baru" },
  { id: "PERPUS", label: "Perpustakaan", nama: "Perpustakaan" },
  { id: "SEKR-S1", label: "Sekretariat S1", nama: "Sekretariat S1 Terapan Perhotelan" },
  { id: "SEKR-S2", label: "Sekretariat S2", nama: "Sekretariat S2 Terapan Pariwisata" },
  { id: "SEKR-D3", label: "Sekretariat D3", nama: "Sekretariat D3 Perhotelan" },
  { id: "SEKR-D1", label: "Sekretariat D1", nama: "Sekretariat D1 Perhotelan" },
];

export function LoginPage({
  loginEmail,
  setLoginEmail,
  loginPassword,
  setLoginPassword,
  loginError,
  onLogin,
}: LoginPageProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [showPassword, setShowPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Form State Registrasi
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [regAlur, setRegAlur] = useState<"A" | "B">("A");
  const [regRole, setRegRole] = useState("Asdos Kitchen");
  const [regUnitId, setRegUnitId] = useState("PMB");

  const [regError, setRegError] = useState("");
  const [regSuccess, setRegSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSelectAlur = (alur: "A" | "B") => {
    setRegAlur(alur);
    if (alur === "A") {
      setRegRole("Asdos Kitchen");
    } else {
      setRegRole("Staf Unit");
      if (!regUnitId) setRegUnitId("PMB");
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regPassword !== regConfirmPassword) {
      setRegError("Konfirmasi kata sandi tidak cocok. Harap periksa kembali.");
      return;
    }
    if (regPassword.length < 4) {
      setRegError("Kata sandi minimal 4 karakter.");
      return;
    }

    setIsSubmitting(true);
    setRegError("");

    try {
      let dept = "Laboratorium Dapur & Restoran Perhotelan";
      if (regAlur === "A") {
        if (regRole === "Kaprodi") dept = "Program Studi Perhotelan";
        else if (regRole === "Keuangan Kitchen") dept = "Keuangan Kitchen (Praktikum & Kasbon)";
        else if (regRole === "Koordinator Lab") dept = "Laboratorium Terpadu Kitchen Perhotelan";
      } else {
        const u = LEMBAGA_LIST.find((item) => item.id === regUnitId);
        dept = u ? u.nama : "Unit Kerja Kampus";
      }

      await SpakeApi.register({
        name: regName.trim(),
        email: regEmail.trim(),
        password: regPassword,
        role: regRole,
        unit_id: regAlur === "B" ? regUnitId : null,
        department: dept,
      });

      setRegSuccess(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Pendaftaran gagal. Silakan coba lagi.";
      setRegError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBackToLogin = () => {
    if (regEmail) {
      setLoginEmail(regEmail);
    }
    setMode("login");
    setRegSuccess(false);
    setRegError("");
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col justify-between overflow-x-hidden font-sans text-foreground">
      {/* ====== FULLSCREEN HERO BACKGROUND ASSET ====== */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <img
          src="/login-campus.jpg"
          alt="Gedung Pasca Sarjana Universitas Asa Indonesia"
          className="h-full w-full object-cover object-center"
        />
        {/* Navy gradient overlay for balanced readability and vivid background visibility */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#071326]/65 via-[#091a38]/55 to-[#071326]/75" />
      </div>

      {/* ====== MAIN CARD (CENTERED OVER HERO) ====== */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-6 my-2">
        <div className="w-full max-w-lg min-w-0">
          {/* Brand Header */}
          <div className="text-center mb-4">
            <div className="inline-flex size-16 items-center justify-center rounded-2xl bg-white/95 p-2 shadow-2xl border border-white/30 mb-2 drop-shadow-md backdrop-blur-xs">
              <img
                src="/logo-asaindo.png"
                alt="Logo Universitas Asa Indonesia"
                className="h-full w-full object-contain"
              />
            </div>
            <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight drop-shadow-md">
              SPAKE
            </h1>
            <p className="text-xs sm:text-sm text-blue-100 font-medium mt-0.5 leading-snug drop-shadow-xs">
              Sistem Pengadaan Kampus Terpadu &bull; Universitas Asa Indonesia
            </p>
          </div>

          {/* Transparent Frosted Glass Card */}
          <div className="rounded-3xl border border-white/20 bg-black/45 backdrop-blur-xl p-6 sm:p-7 shadow-2xl text-white">
            {/* TAMPILAN MASUK (LOGIN) */}
            {mode === "login" && (
              <>
                <div className="mb-4 text-center">
                  <h2 className="text-xl font-extrabold text-white drop-shadow-sm">
                    Masuk ke Akun Anda
                  </h2>
                  <p className="text-xs text-blue-100/80 mt-1">
                    Silakan masukkan email &amp; kata sandi institusi Anda.
                  </p>
                </div>

                {loginError && (
                  <div className="mb-4 rounded-xl border border-rose-400/40 bg-rose-500/25 backdrop-blur-md p-3 text-xs font-semibold text-rose-100 shadow-sm leading-relaxed">
                    {loginError}
                  </div>
                )}

                <form onSubmit={onLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-white mb-1.5">
                      Email Institusi
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-3.5 size-4 text-blue-200" />
                      <Input
                        type="email"
                        required
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="nama@gmail.com"
                        className="pl-10 h-11 text-xs rounded-xl bg-white/10 border-white/20 text-white placeholder:text-blue-100/40 focus-visible:ring-blue-400 focus-visible:border-white/50 backdrop-blur-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-white mb-1.5">
                      Kata Sandi
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-3.5 size-4 text-blue-200" />
                      <Input
                        type={showPassword ? "text" : "password"}
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="••••••••"
                        autoComplete="current-password"
                        className="pl-10 pr-11 h-11 text-xs rounded-xl bg-white/10 border-white/20 text-white placeholder:text-blue-100/40 focus-visible:ring-blue-400 focus-visible:border-white/50 backdrop-blur-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                        title={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 flex size-8 items-center justify-center rounded-lg text-blue-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                      >
                        {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-11 bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-xl transition-all mt-2 rounded-xl border border-blue-400/30 cursor-pointer active:scale-[0.98]"
                  >
                    Masuk ke Sistem
                  </Button>
                </form>

                <div className="mt-4 pt-3 border-t border-white/10 text-center">
                  <p className="text-xs text-blue-100/75">
                    Belum memiliki akun?{" "}
                    <button
                      type="button"
                      onClick={() => setMode("register")}
                      className="font-bold text-white underline hover:text-blue-200 cursor-pointer"
                    >
                      Daftar Akun Baru
                    </button>
                  </p>
                </div>
              </>
            )}

            {/* TAB DAFTAR (REGISTRASI) */}
            {mode === "register" && (
              <>
                {regSuccess ? (
                  <div className="py-4 text-center space-y-4">
                    <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-400/30">
                      <CheckCircle2 className="size-8" />
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-white">
                        Pendaftaran Berhasil Dikirim!
                      </h3>
                      <p className="text-xs text-blue-100/90 mt-2 leading-relaxed">
                        Akun Anda dengan email <strong className="text-white">{regEmail}</strong> telah terdaftar dan saat ini <strong>Menunggu Persetujuan (ACC) dari Super Admin</strong>.
                      </p>
                      <div className="mt-3 rounded-xl bg-amber-500/20 border border-amber-400/30 p-3 text-left text-[11px] text-amber-200 leading-normal">
                        <strong>Aturan Keamanan Sistem:</strong> Setiap akun pengadaan baru wajib diverifikasi oleh Administrator sebelum dapat mengakses data dan persetujuan anggaran.
                      </div>
                    </div>
                    <Button
                      type="button"
                      onClick={handleBackToLogin}
                      className="w-full h-10 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl cursor-pointer"
                    >
                      <ArrowLeft className="size-3.5 mr-1.5" /> Kembali ke Halaman Masuk
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="mb-4 text-center">
                      <h2 className="text-xl font-extrabold text-white drop-shadow-sm">
                        Registrasi Pengguna Baru
                      </h2>
                      <p className="text-xs text-blue-100/80 mt-1">
                        Daftarkan akun institusi Anda untuk pengadaan kampus.
                      </p>
                    </div>

                    {regError && (
                      <div className="mb-4 rounded-xl border border-rose-400/40 bg-rose-500/25 backdrop-blur-md p-3 text-xs font-semibold text-rose-100 shadow-sm leading-relaxed">
                        {regError}
                      </div>
                    )}

                    <form onSubmit={handleRegister} className="space-y-3.5">
                      {/* Nama Lengkap */}
                      <div>
                        <label className="block text-xs font-bold text-white mb-1">
                          Nama Lengkap
                        </label>
                        <div className="relative">
                          <User className="absolute left-3.5 top-3.5 size-4 text-blue-200" />
                          <Input
                            type="text"
                            required
                            value={regName}
                            onChange={(e) => setRegName(e.target.value)}
                            placeholder="Contoh: Chef Dimas Prasetyo, A.Md.Par."
                            className="pl-10 h-10 text-xs rounded-xl bg-white/10 border-white/20 text-white placeholder:text-blue-100/40 focus-visible:ring-blue-400 focus-visible:border-white/50"
                          />
                        </div>
                      </div>

                      {/* Email Institusi */}
                      <div>
                        <label className="block text-xs font-bold text-white mb-1">
                          Email Institusi
                        </label>
                        <div className="relative">
                          <Mail className="absolute left-3.5 top-3.5 size-4 text-blue-200" />
                          <Input
                            type="email"
                            required
                            value={regEmail}
                            onChange={(e) => setRegEmail(e.target.value)}
                            placeholder="dimas.perhotelan@asaindo.ac.id"
                            className="pl-10 h-10 text-xs rounded-xl bg-white/10 border-white/20 text-white placeholder:text-blue-100/40 focus-visible:ring-blue-400 focus-visible:border-white/50"
                          />
                        </div>
                      </div>

                      {/* Kata Sandi & Konfirmasi */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-bold text-white mb-1">
                            Kata Sandi
                          </label>
                          <div className="relative">
                            <Lock className="absolute left-3 top-3 size-3.5 text-blue-200" />
                            <Input
                              type={showRegPassword ? "text" : "password"}
                              required
                              value={regPassword}
                              onChange={(e) => setRegPassword(e.target.value)}
                              placeholder="••••••••"
                              className="pl-8 pr-8 h-10 text-xs rounded-xl bg-white/10 border-white/20 text-white placeholder:text-blue-100/40 focus-visible:ring-blue-400"
                            />
                            <button
                              type="button"
                              onClick={() => setShowRegPassword((v) => !v)}
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-blue-200 hover:text-white cursor-pointer"
                            >
                              {showRegPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-white mb-1">
                            Ulangi Sandi
                          </label>
                          <div className="relative">
                            <Lock className="absolute left-3 top-3 size-3.5 text-blue-200" />
                            <Input
                              type={showRegPassword ? "text" : "password"}
                              required
                              value={regConfirmPassword}
                              onChange={(e) => setRegConfirmPassword(e.target.value)}
                              placeholder="••••••••"
                              className="pl-8 h-10 text-xs rounded-xl bg-white/10 border-white/20 text-white placeholder:text-blue-100/40 focus-visible:ring-blue-400"
                            />
                          </div>
                        </div>
                      </div>

                      {/* PILIHAN ALUR PENGADAAN (CEKLIS A ATAU B - SALING EKSKLUSIF) */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-bold text-white">
                            Pilih Alur Pengadaan
                          </label>
                          <span className="text-[10px] text-blue-200">(Pilih salah satu)</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          {/* Option Alur A */}
                          <button
                            type="button"
                            onClick={() => handleSelectAlur("A")}
                            className={`flex items-start gap-2 rounded-xl p-2.5 text-left transition-all border cursor-pointer ${
                              regAlur === "A"
                                ? "bg-blue-600/35 border-blue-400 shadow-sm ring-1 ring-blue-400"
                                : "bg-white/5 border-white/15 hover:bg-white/10 text-white/80"
                            }`}
                          >
                            <div
                              className={`flex size-4 shrink-0 items-center justify-center rounded border mt-0.5 ${
                                regAlur === "A"
                                  ? "bg-blue-500 border-blue-400 text-white"
                                  : "border-white/40"
                              }`}
                            >
                              {regAlur === "A" && <Check className="size-3 stroke-[3]" />}
                            </div>
                            <div>
                              <p className="font-extrabold text-xs text-white">Alur A (Kitchen)</p>
                              <p className="text-[10px] text-blue-100/70 leading-tight mt-0.5">
                                Praktikum Masak Lab
                              </p>
                            </div>
                          </button>

                          {/* Option Alur B */}
                          <button
                            type="button"
                            onClick={() => handleSelectAlur("B")}
                            className={`flex items-start gap-2 rounded-xl p-2.5 text-left transition-all border cursor-pointer ${
                              regAlur === "B"
                                ? "bg-blue-600/35 border-blue-400 shadow-sm ring-1 ring-blue-400"
                                : "bg-white/5 border-white/15 hover:bg-white/10 text-white/80"
                            }`}
                          >
                            <div
                              className={`flex size-4 shrink-0 items-center justify-center rounded border mt-0.5 ${
                                regAlur === "B"
                                  ? "bg-blue-500 border-blue-400 text-white"
                                  : "border-white/40"
                              }`}
                            >
                              {regAlur === "B" && <Check className="size-3 stroke-[3]" />}
                            </div>
                            <div>
                              <p className="font-extrabold text-xs text-white">Alur B (Unit Kerja)</p>
                              <p className="text-[10px] text-blue-100/70 leading-tight mt-0.5">
                                Logistik &amp; ATK Kampus
                              </p>
                            </div>
                          </button>
                        </div>
                      </div>

                      {/* DROPDOWN PERAN (ROLE) SESUAI ALUR */}
                      <div>
                        <label className="block text-xs font-bold text-white mb-1">
                          Peran (Role) {regAlur === "A" ? "Alur A" : "Alur B"}
                        </label>
                        <select
                          value={regRole}
                          onChange={(e) => setRegRole(e.target.value)}
                          className="w-full h-10 rounded-xl bg-slate-900 border border-white/20 px-3 text-xs text-white focus:outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer"
                        >
                          {(regAlur === "A" ? ALUR_A_ROLES : ALUR_B_ROLES).map((r) => (
                            <option key={r.value} value={r.value} className="bg-slate-900 text-white">
                              {r.label} ({r.value})
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* DROPDOWN LEMBAGA / UNIT KERJA (HANYA MUNCUL DI ALUR B) */}
                      {regAlur === "B" && (
                        <div>
                          <label className="block text-xs font-bold text-white mb-1 flex items-center gap-1.5">
                            <Building2 className="size-3.5 text-blue-200" />
                            Lembaga / Unit Kerja
                          </label>
                          <select
                            value={regUnitId}
                            onChange={(e) => setRegUnitId(e.target.value)}
                            className="w-full h-10 rounded-xl bg-slate-900 border border-white/20 px-3 text-xs text-white focus:outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer"
                          >
                            {LEMBAGA_LIST.map((unit) => (
                              <option key={unit.id} value={unit.id} className="bg-slate-900 text-white">
                                {unit.label} - {unit.nama}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {/* NOTE ACC SUPER ADMIN */}
                      <p className="text-[11px] text-blue-100/75 leading-relaxed bg-white/5 p-2 rounded-lg border border-white/10">
                        * Setelah mendaftar, akun Anda akan diverifikasi dan disetujui (ACC) oleh Super Admin terlebih dahulu sebelum dapat digunakan masuk ke sistem.
                      </p>

                      <Button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full h-11 bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-xl transition-all rounded-xl border border-blue-400/30 cursor-pointer active:scale-[0.98] disabled:opacity-50"
                      >
                        {isSubmitting ? "Mengirim Pendaftaran..." : "Daftar Akun Baru"}
                      </Button>
                    </form>

                    <div className="mt-4 pt-3 border-t border-white/10 text-center">
                      <p className="text-xs text-blue-100/75">
                        Sudah memiliki akun?{" "}
                        <button
                          type="button"
                          onClick={() => setMode("login")}
                          className="font-bold text-white underline hover:text-blue-200 cursor-pointer"
                        >
                          Masuk di sini
                        </button>
                      </p>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </main>

      {/* ====== FOOTER OVER HERO ====== */}
      <footer className="relative z-10 border-t border-white/15 bg-black/30 backdrop-blur-md py-3 text-center text-[11px] text-blue-200">
        &copy; 2026 Universitas Asa Indonesia &bull; Sistem Pengadaan Kampus Terpadu (SPAKE)
      </footer>
    </div>
  );
}
