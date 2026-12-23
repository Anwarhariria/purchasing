import React, { useState, useEffect, useRef } from "react";
import { Edit, UserPlus, Check } from "lucide-react";
import { ConfirmModal } from "@/components/modals/ConfirmModal";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { User, Role } from "@/types/procurement";

type AlurType = "A" | "B" | "ADMIN";

const ALUR_A_ROLES: { value: Role; label: string }[] = [
  { value: "Asdos Kitchen", label: "Asdos" },
  { value: "Koordinator Lab", label: "Koordinator" },
  { value: "Kaprodi", label: "Kaprodi" },
  { value: "Keuangan Kitchen", label: "Keuangan" },
];

const ALUR_B_ROLES: { value: Role; label: string }[] = [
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

interface UserModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingUser: User | null;
  setEditingUser: (u: User | null) => void;
  handleSaveUser: (e: React.FormEvent<HTMLFormElement>) => void;
}

function getAlurFromRole(r?: Role | null): AlurType {
  if (!r) return "A";
  if (r === "Super Admin") return "ADMIN";
  if (
    r === "Asdos Kitchen" ||
    r === "Koordinator Lab" ||
    r === "Kaprodi" ||
    r === "Keuangan Kitchen"
  ) {
    return "A";
  }
  return "B";
}

export const UserModal: React.FC<UserModalProps> = ({
  open,
  onOpenChange,
  editingUser,
  setEditingUser,
  handleSaveUser,
}) => {
  const [alur, setAlur] = useState<AlurType>("A");
  const [role, setRole] = useState<Role>("Asdos Kitchen");
  const [selectedUnitId, setSelectedUnitId] = useState<string>("PMB");
  const [confirmUpdateOpen, setConfirmUpdateOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const isConfirmedRef = useRef(false);

  // Sinkronisasi state ketika modal dibuka atau user yang diedit berganti
  useEffect(() => {
    isConfirmedRef.current = false;
    setConfirmUpdateOpen(false);
    if (editingUser) {
      const derivedAlur = getAlurFromRole(editingUser.role);
      setAlur(derivedAlur);
      setRole(editingUser.role);
      setSelectedUnitId(editingUser.unit_id || "PMB");
    } else {
      setAlur("A");
      setRole("Asdos Kitchen");
      setSelectedUnitId("PMB");
    }
  }, [editingUser, open]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (editingUser && !isConfirmedRef.current) {
      setConfirmUpdateOpen(true);
      return;
    }
    isConfirmedRef.current = false;
    handleSaveUser(e);
  };

  // Handler pemilihan alur (Ceklis A atau B - saling eksklusif / tidak bisa dua-duanya)
  const handleSelectAlur = (newAlur: AlurType) => {
    setAlur(newAlur);
    if (newAlur === "A") {
      setRole("Asdos Kitchen");
    } else if (newAlur === "B") {
      setRole("Staf Unit");
      if (!selectedUnitId) setSelectedUnitId("PMB");
    } else {
      setRole("Super Admin");
    }
  };

  // Menentukan nama departemen otomatis berdasarkan alur dan peran
  let computedDepartment = "Laboratorium Dapur & Restoran Perhotelan";
  if (alur === "A") {
    if (role === "Kaprodi") {
      computedDepartment = "Program Studi Perhotelan";
    } else if (role === "Keuangan Kitchen") {
      computedDepartment = "Keuangan Kitchen (Praktikum & Kasbon)";
    } else {
      computedDepartment = "Laboratorium Dapur & Restoran Perhotelan";
    }
  } else if (alur === "B") {
    if (role === "Keuangan Umum") {
      computedDepartment = "Keuangan Umum & Logistik";
    } else {
      const unitObj = LEMBAGA_LIST.find((u) => u.id === selectedUnitId);
      computedDepartment = unitObj ? unitObj.nama : "Unit Kerja Kampus";
    }
  } else {
    computedDepartment = "Pusat Kendali Sistem & IT";
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        onOpenChange(isOpen);
        if (!isOpen) setEditingUser(null);
      }}
    >
      <DialogContent className="max-h-[90vh] w-[95vw] sm:max-w-md overflow-y-auto rounded-xl border-border bg-white p-0 shadow-2xl">
        <DialogHeader className="border-b border-border bg-surface px-4 sm:px-6 py-4 sm:py-5 text-left">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-white">
              {editingUser ? <Edit className="size-4" /> : <UserPlus className="size-4" />}
            </span>
            <div>
              <DialogTitle className="text-lg font-black text-foreground">
                {editingUser ? `Edit Peran Pengguna (${editingUser.id})` : "Tambah Pengguna Baru"}
              </DialogTitle>
              <DialogDescription className="text-xs">
                {editingUser
                  ? "Ubah alur pengadaan, peran (role), atau lembaga unit kerja pengguna."
                  : "Buat akun akses SPAKE dan tetapkan alur, peran (role), serta lembaga."}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form
          ref={formRef}
          onSubmit={handleSubmit}
          key={editingUser ? editingUser.id : "new"}
          className="space-y-4 px-4 sm:px-6 py-4 sm:py-5"
        >
          {/* 1. NAMA LENGKAP */}
          <label className="block text-xs font-bold text-foreground">
            Nama Lengkap
            <Input
              name="name"
              defaultValue={editingUser ? editingUser.name : ""}
              required
              placeholder="Contoh: Chef Dimas Prasetyo, A.Md.Par."
              className="mt-1.5 h-10 font-normal bg-white"
            />
          </label>

          {/* 2. EMAIL INSTITUSI */}
          <label className="block text-xs font-bold text-foreground">
            Email Institusi
            <Input
              type="email"
              name="email"
              defaultValue={editingUser ? editingUser.email : ""}
              required
              placeholder="Contoh: dimas.perhotelan@asaindo.ac.id"
              className="mt-1.5 h-10 font-normal bg-white"
            />
          </label>

          {/* 3. KATA SANDI AWAL (Hanya untuk pengguna baru) */}
          {!editingUser && (
            <label className="block text-xs font-bold text-foreground">
              Kata Sandi Awal
              <Input
                type="password"
                name="password"
                defaultValue="password123"
                required
                placeholder="Minimal 3 karakter"
                className="mt-1.5 h-10 font-normal bg-white"
              />
            </label>
          )}

          {/* 4. PILIHAN CEKLIS ALUR (A ATAU B - SALING EKSKLUSIF, TIDAK BISA DUA-DUANYA) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-foreground">
                Pilih Alur Pengadaan
              </label>
              <span className="text-[11px] text-muted-foreground">
                (Pilih salah satu alur)
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {/* CEKLIS ALUR A */}
              <div
                onClick={() => handleSelectAlur("A")}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleSelectAlur("A");
                  }
                }}
                className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer select-none transition-all ${
                  alur === "A"
                    ? "border-rose-500 bg-rose-50/70 shadow-xs ring-2 ring-rose-500/20"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
                }`}
              >
                <div
                  className={`size-4.5 rounded flex items-center justify-center border mt-0.5 transition-colors shrink-0 ${
                    alur === "A"
                      ? "bg-rose-600 border-rose-600 text-white"
                      : "border-slate-300 bg-white"
                  }`}
                >
                  {alur === "A" && <Check className="size-3.5 stroke-[3]" />}
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-slate-900 block truncate">
                    Alur A (Kitchen)
                  </span>
                  <span className="text-[10px] text-slate-500 block mt-0.5 leading-tight">
                    Pengadaan Bahan Praktikum Masak
                  </span>
                </div>
              </div>

              {/* CEKLIS ALUR B */}
              <div
                onClick={() => handleSelectAlur("B")}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleSelectAlur("B");
                  }
                }}
                className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer select-none transition-all ${
                  alur === "B"
                    ? "border-blue-500 bg-blue-50/70 shadow-xs ring-2 ring-blue-500/20"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
                }`}
              >
                <div
                  className={`size-4.5 rounded flex items-center justify-center border mt-0.5 transition-colors shrink-0 ${
                    alur === "B"
                      ? "bg-blue-600 border-blue-600 text-white"
                      : "border-slate-300 bg-white"
                  }`}
                >
                  {alur === "B" && <Check className="size-3.5 stroke-[3]" />}
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-slate-900 block truncate">
                    Alur B (Unit Kerja)
                  </span>
                  <span className="text-[10px] text-slate-500 block mt-0.5 leading-tight">
                    Logistik &amp; ATK Multi-Divisi
                  </span>
                </div>
              </div>
            </div>

            {/* OPSI OPSIONAL: SUPER ADMIN */}
            <div className="flex justify-end pt-0.5">
              <button
                type="button"
                onClick={() => handleSelectAlur(alur === "ADMIN" ? "A" : "ADMIN")}
                className={`inline-flex items-center text-[11px] font-medium transition-colors cursor-pointer ${
                  alur === "ADMIN"
                    ? "text-primary font-bold underline"
                    : "text-slate-400 hover:text-slate-600"
                }`}
              >
                {alur === "ADMIN" ? "Mode Super Admin Aktif (Klik untuk Batal)" : "Atau buat Super Admin"}
              </button>
            </div>
          </div>

          {/* 5. DROPDOWN PERAN (ROLE) - SESUAI ALUR YANG DICEKLIS */}
          <label className="block text-xs font-bold text-foreground">
            Peran (Role) {alur === "A" ? "Alur A" : alur === "B" ? "Alur B" : "Super Admin"}
            <select
              name="role"
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              className="mt-1.5 h-10 w-full rounded-md border border-input bg-white px-3 text-xs font-normal focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
            >
              {alur === "A" &&
                ALUR_A_ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}

              {alur === "B" &&
                ALUR_B_ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}

              {alur === "ADMIN" && (
                <option value="Super Admin">
                  Super Admin (Pengelola Sistem &amp; Master Data)
                </option>
              )}
            </select>
          </label>

          {/* 6. DROPDOWN LEMBAGA (HANYA MUNCUL JIKA CEKLIS ALUR B) */}
          {alur === "B" && (
            <label className="block text-xs font-bold text-foreground animate-in fade-in-50 duration-200">
              Lembaga / Unit Kerja
              <select
                name="unit_id"
                value={selectedUnitId}
                onChange={(e) => setSelectedUnitId(e.target.value)}
                required
                className="mt-1.5 h-10 w-full rounded-md border border-input bg-white px-3 text-xs font-normal focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
              >
                {LEMBAGA_LIST.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-muted-foreground font-normal">
                Pilih lembaga unit kerja: LSP, PMB, Perpustakaan, Sekretariat S1, Sekretariat S2, Sekretariat D3, atau Sekretariat D1.
              </p>
            </label>
          )}

          {/* HIDDEN INPUTS UNTUK BACKEND COMPATIBILITY */}
          {alur !== "B" && <input type="hidden" name="unit_id" value="" />}
          <input type="hidden" name="department" value={computedDepartment} />

          {/* STATUS AKUN (KHUSUS MODE EDIT) */}
          {editingUser && (
            <label className="block text-xs font-bold text-foreground">
              Status Akun
              <select
                name="status"
                defaultValue={editingUser.status || "Aktif"}
                className="mt-1.5 h-10 w-full rounded-md border border-input bg-white px-3 text-xs font-normal focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
              >
                <option value="Aktif">Aktif (Diberikan Akses Login)</option>
                <option value="Nonaktif">Ditangguhkan / Suspend (Blokir Akses)</option>
              </select>
            </label>
          )}

          {/* TOMBOL BATAL & SIMPAN */}
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onOpenChange(false);
                setEditingUser(null);
              }}
              className="w-full sm:w-auto"
            >
              Batal
            </Button>
            <Button
              type="submit"
              className="gap-2 bg-primary text-primary-foreground font-bold w-full sm:w-auto cursor-pointer"
            >
              {editingUser ? (
                <>
                  <Check className="size-4" /> Perbarui Data &amp; Peran
                </>
              ) : (
                <>
                  <UserPlus className="size-4" /> Simpan Pengguna Baru
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>

      {/* MODAL KONFIRMASI PEMBARUAN PENGGUNA */}
      {editingUser && (
        <ConfirmModal
          open={confirmUpdateOpen}
          onOpenChange={setConfirmUpdateOpen}
          title="Konfirmasi Perbarui Data Pengguna"
          description={`Apakah Anda yakin ingin memperbarui data dan hak akses untuk pengguna "${editingUser.name}"?`}
          itemDetails={
            <div className="space-y-1">
              <p className="font-bold text-slate-900">
                [{editingUser.id}] {editingUser.name}
              </p>
              <p className="text-[11px] text-slate-600 font-medium">
                Peran Baru: <span className="font-bold text-primary">{role}</span>
              </p>
              <p className="text-[11px] text-slate-500">
                Unit / Departemen: {computedDepartment}
              </p>
            </div>
          }
          confirmText="Ya, Simpan Perubahan"
          cancelText="Periksa Kembali"
          variant="primary"
          onConfirm={() => {
            setConfirmUpdateOpen(false);
            isConfirmedRef.current = true;
            formRef.current?.requestSubmit();
          }}
        />
      )}
    </Dialog>
  );
};