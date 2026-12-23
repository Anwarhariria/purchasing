import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Users, UserPlus, Edit, KeyRound, Check, UserX, Clock } from "lucide-react";
import type { UserAccount } from "@/types/procurement";
import { ConfirmModal } from "@/components/modals/ConfirmModal";

interface UserManagementViewProps {
  users: UserAccount[];
  currentUserId?: string;
  onAddUser: () => void;
  onEditUser: (user: UserAccount) => void;
  onToggleStatus?: (user: UserAccount) => void;
  onApproveUser?: (user: UserAccount) => void;
  onRejectUser?: (user: UserAccount) => void;
  notify: (msg: string) => void;
}

export function UserManagementView({
  users,
  currentUserId,
  onAddUser,
  onEditUser,
  onToggleStatus,
  onApproveUser,
  onRejectUser,
  notify,
}: UserManagementViewProps) {
  const [pendingToggleUser, setPendingToggleUser] = useState<UserAccount | null>(null);
  const [pendingApproveUser, setPendingApproveUser] = useState<UserAccount | null>(null);
  const [pendingRejectUser, setPendingRejectUser] = useState<UserAccount | null>(null);
  const [filterTab, setFilterTab] = useState<"ALL" | "PENDING" | "ACTIVE" | "SUSPENDED">("ALL");

  const pendingCount = users.filter((u) => u.status === "Menunggu Persetujuan").length;
  const activeCount = users.filter((u) => u.status === "Aktif").length;
  const suspendedCount = users.filter((u) => u.status === "Nonaktif" || u.status === "Ditangguhkan").length;

  const filteredUsers = users.filter((u) => {
    if (filterTab === "PENDING") return u.status === "Menunggu Persetujuan";
    if (filterTab === "ACTIVE") return u.status === "Aktif";
    if (filterTab === "SUSPENDED") return u.status === "Nonaktif" || u.status === "Ditangguhkan";
    return true;
  });

  const handleConfirmToggle = () => {
    if (pendingToggleUser && onToggleStatus) {
      onToggleStatus(pendingToggleUser);
      setPendingToggleUser(null);
    }
  };

  const handleConfirmApprove = () => {
    if (pendingApproveUser && onApproveUser) {
      onApproveUser(pendingApproveUser);
      setPendingApproveUser(null);
    }
  };

  const handleConfirmReject = () => {
    if (pendingRejectUser && onRejectUser) {
      onRejectUser(pendingRejectUser);
      setPendingRejectUser(null);
    }
  };

  return (
    <div className="animate-slide-up-fade stagger-2 rounded-xl border border-border bg-card p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 className="text-lg font-black text-foreground flex items-center gap-2">
            <Users className="size-5 text-primary" />
            Manajemen Pengguna &amp; Hak Akses SPAKE
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Kelola peran, unit kerja, persetujuan pendaftar baru, dan status akses akun.
          </p>
        </div>
        <Button
          onClick={onAddUser}
          className="h-9 gap-2 bg-primary text-primary-foreground font-bold text-xs shadow-sm hover:opacity-95 cursor-pointer"
        >
          <UserPlus className="size-4" />
          Tambah Pengguna Baru
        </Button>
      </div>

      {/* FILTER TABS */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFilterTab("ALL")}
          className={`h-8 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            filterTab === "ALL"
              ? "bg-primary text-white shadow-xs"
              : "bg-surface text-muted-foreground hover:bg-surface/80 border border-border"
          }`}
        >
          Semua Pengguna ({users.length})
        </button>

        <button
          type="button"
          onClick={() => setFilterTab("PENDING")}
          className={`h-8 px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
            filterTab === "PENDING"
              ? "bg-amber-600 text-white shadow-xs"
              : "bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200"
          }`}
        >
          <Clock className="size-3.5" />
          Menunggu ACC ({pendingCount})
          {pendingCount > 0 && (
            <span className="flex size-2 rounded-full bg-amber-500 animate-ping" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setFilterTab("ACTIVE")}
          className={`h-8 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            filterTab === "ACTIVE"
              ? "bg-emerald-700 text-white shadow-xs"
              : "bg-surface text-muted-foreground hover:bg-surface/80 border border-border"
          }`}
        >
          Aktif ({activeCount})
        </button>

        <button
          type="button"
          onClick={() => setFilterTab("SUSPENDED")}
          className={`h-8 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            filterTab === "SUSPENDED"
              ? "bg-rose-700 text-white shadow-xs"
              : "bg-surface text-muted-foreground hover:bg-surface/80 border border-border"
          }`}
        >
          Ditangguhkan ({suspendedCount})
        </button>
      </div>

      {/* NOTIFIKASI PENDING REGISTRASI JIKA ADA */}
      {pendingCount > 0 && filterTab !== "PENDING" && (
        <div className="mt-3.5 flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50/90 p-3 text-xs text-amber-900 shadow-2xs">
          <div className="flex items-center gap-2">
            <span className="flex size-2.5 rounded-full bg-amber-500 animate-ping" />
            <span className="font-semibold">
              Terdapat <strong>{pendingCount} pendaftar baru</strong> yang memerlukan verifikasi &amp; persetujuan (ACC) Super Admin.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setFilterTab("PENDING")}
            className="font-bold underline text-amber-900 hover:text-amber-950 cursor-pointer text-xs"
          >
            Lihat Pendaftar &rarr;
          </button>
        </div>
      )}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[1180px] table-fixed text-left">
          <thead className="bg-surface text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-5 py-3 w-32">ID Pengguna</th>
              <th className="px-5 py-3">Nama &amp; Email</th>
              <th className="px-5 py-3 w-40">Peran (Role)</th>
              <th className="px-5 py-3 w-48">Unit / Departemen</th>
              <th className="px-5 py-3 w-40">Status Akun</th>
              <th className="px-5 py-3 w-[380px] text-right">Tindakan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-8 text-xs text-muted-foreground font-medium">
                  {filterTab === "PENDING"
                    ? "Tidak ada pendaftaran akun baru yang menunggu persetujuan (ACC)."
                    : "Tidak ada pengguna ditemukan pada filter ini."}
                </td>
              </tr>
            ) : (
              filteredUsers.map((u) => {
                const isPending = u.status === "Menunggu Persetujuan";
                const isActive = u.status === "Aktif";

                return (
                  <tr
                    key={u.id}
                    className={`transition-colors hover:bg-surface/60 ${
                      isPending ? "bg-amber-50/40" : ""
                    }`}
                  >
                    <td className="px-5 py-3.5 text-xs font-extrabold text-foreground font-mono">
                      {u.id}
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <p className="font-bold text-foreground">{u.name}</p>
                      <p className="text-[11px] text-muted-foreground">{u.email}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <span className="inline-block rounded-md bg-slate-100 px-2.5 py-0.5 font-bold text-[#0f172a] border border-slate-200">
                        {u.role}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium text-foreground">{u.department}</td>
                    <td className="px-5 py-3.5 text-xs">
                      {isPending ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 border border-amber-200">
                          <Clock className="size-3" /> Menunggu ACC
                        </span>
                      ) : isActive ? (
                        <span className="inline-block rounded-md bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                          Aktif
                        </span>
                      ) : (
                        <span className="inline-block rounded-md bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 border border-rose-200">
                          Ditangguhkan
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {isPending ? (
                          <>
                            <Button
                              size="sm"
                              onClick={() => setPendingApproveUser(u)}
                              className="h-8 gap-1.5 px-3 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-xs"
                            >
                              <Check className="size-3.5" />
                              Setujui (ACC)
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setPendingRejectUser(u)}
                              className="h-8 gap-1 px-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:border-rose-300 border-rose-200 cursor-pointer"
                            >
                              <UserX className="size-3.5" />
                              Tolak
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => onEditUser(u)}
                              className="h-8 gap-1.5 text-xs font-semibold text-primary hover:bg-primary/10 hover:border-primary cursor-pointer"
                            >
                              <Edit className="size-3.5" />
                              Edit Peran
                            </Button>
                            {onToggleStatus && (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={u.id === currentUserId}
                                onClick={() => setPendingToggleUser(u)}
                                className={`h-8 px-2.5 text-xs font-semibold cursor-pointer ${
                                  isActive
                                    ? "text-rose-600 hover:bg-rose-50 hover:border-rose-300 border-rose-200"
                                    : "text-emerald-700 hover:bg-emerald-50 hover:border-emerald-300 border-emerald-200"
                                }`}
                                title={
                                  u.id === currentUserId
                                    ? "Tidak dapat menangguhkan akun sendiri"
                                    : isActive
                                    ? "Tangguhkan / Suspend akun ini (blokir akses)"
                                    : "Aktifkan kembali akun ini"
                                }
                              >
                                {isActive ? "Tangguhkan" : "Aktifkan"}
                              </Button>
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                notify(`Tautan reset kata sandi untuk ${u.email} telah disimulasikan.`)
                              }
                              className="h-8 gap-1.5 text-xs font-semibold cursor-pointer"
                            >
                              <KeyRound className="size-3.5 text-muted-foreground" />
                              Reset Sandi
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL KONFIRMASI TANGGUHKAN / AKTIFKAN AKUN */}
      <ConfirmModal
        open={Boolean(pendingToggleUser)}
        onOpenChange={(open) => !open && setPendingToggleUser(null)}
        title={
          pendingToggleUser?.status === "Aktif"
            ? `Tangguhkan Akun Pengguna?`
            : `Aktifkan Kembali Akun Pengguna?`
        }
        description={
          pendingToggleUser?.status === "Aktif"
            ? `Akun ${pendingToggleUser?.name} (${pendingToggleUser?.role}) akan dinonaktifkan. Pengguna ini tidak akan bisa login ke sistem SPAKE sampai diaktifkan kembali oleh Super Admin.`
            : `Akun ${pendingToggleUser?.name} (${pendingToggleUser?.role}) akan diaktifkan kembali dan diberikan izin hak akses untuk login ke sistem SPAKE.`
        }
        itemDetails={
          pendingToggleUser && (
            <div className="space-y-1">
              <p className="font-bold text-slate-900">
                [{pendingToggleUser.id}] {pendingToggleUser.name}
              </p>
              <p className="text-[11px] text-slate-500 font-mono">
                {pendingToggleUser.email} &bull; {pendingToggleUser.role} &bull; {pendingToggleUser.department}
              </p>
            </div>
          )
        }
        confirmText={
          pendingToggleUser?.status === "Aktif"
            ? "Ya, Tangguhkan Akun"
            : "Ya, Aktifkan Akun"
        }
        cancelText="Batal"
        variant={pendingToggleUser?.status === "Aktif" ? "danger" : "success"}
        onConfirm={handleConfirmToggle}
      />

      {/* MODAL KONFIRMASI SETUJUI / ACC PENDAFTARAN */}
      <ConfirmModal
        open={Boolean(pendingApproveUser)}
        onOpenChange={(open) => !open && setPendingApproveUser(null)}
        title="Setujui (ACC) Pendaftaran Akun?"
        description={`Apakah Anda yakin ingin menyetujui akun pendaftaran ini? Setelah disetujui, akun akan langsung berstatus Aktif dan pengguna dapat masuk serta mengakses sistem SPAKE.`}
        itemDetails={
          pendingApproveUser && (
            <div className="space-y-1">
              <p className="font-bold text-emerald-800">
                {pendingApproveUser.name}
              </p>
              <p className="text-[11px] text-slate-600 font-mono">
                {pendingApproveUser.email} &bull; Peran: <strong>{pendingApproveUser.role}</strong>
              </p>
              <p className="text-[11px] text-slate-600">
                Unit / Departemen: <strong>{pendingApproveUser.department}</strong>
              </p>
            </div>
          )
        }
        confirmText="Ya, Setujui (ACC) Akun"
        cancelText="Batal"
        variant="success"
        onConfirm={handleConfirmApprove}
      />

      {/* MODAL KONFIRMASI TOLAK PENDAFTARAN */}
      <ConfirmModal
        open={Boolean(pendingRejectUser)}
        onOpenChange={(open) => !open && setPendingRejectUser(null)}
        title="Tolak Pendaftaran Akun?"
        description={`Apakah Anda yakin ingin menolak dan menghapus pendaftaran atas nama "${pendingRejectUser?.name}"? Tindakan ini akan menghapus data pendaftaran secara permanen.`}
        itemDetails={
          pendingRejectUser && (
            <div className="space-y-1">
              <p className="font-bold text-rose-800">
                {pendingRejectUser.name} ({pendingRejectUser.email})
              </p>
              <p className="text-[11px] text-slate-500 font-mono">
                Peran Diajukan: {pendingRejectUser.role} &bull; {pendingRejectUser.department}
              </p>
            </div>
          )
        }
        confirmText="Ya, Tolak Pendaftaran"
        cancelText="Batal"
        variant="danger"
        onConfirm={handleConfirmReject}
      />
    </div>
  );
}
