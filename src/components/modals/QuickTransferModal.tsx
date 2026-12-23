import React from "react";
import {
  Wallet,
  Check,
  Printer,
  Upload,
  FileUp,
  FileText,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { getPendingCarryOverFromRequests, money } from "@/lib/utils";
import { exportBkkPdf } from "@/lib/export/bkk-pdf-export";
import { SpakeApi } from "@/lib/api-client";
import type { RequestItem, Status } from "@/types/procurement";
import { toast } from "sonner";

interface QuickTransferModalProps {
  quickReviewItem: RequestItem | null;
  onClose: () => void;
  decisionNote: string;
  setDecisionNote: (val: string) => void;
  updateStatus: (
    id: string,
    newStatus: Status,
    note?: string,
    extraFields?: Partial<RequestItem> & { formData?: FormData },
  ) => Promise<void> | void;
  requests?: RequestItem[];
}

export const QuickTransferModal: React.FC<QuickTransferModalProps> = ({
  quickReviewItem,
  onClose,
  decisionNote,
  setDecisionNote,
  updateStatus,
  requests = [],
}) => {
  const [factorF, setFactorF] = React.useState<number>(1);
  const [carryOverAmount, setCarryOverAmount] = React.useState<number>(0);
  const [kodeCarryOvers, setKodeCarryOvers] = React.useState<string>("");
  const [buktiTransferFile, setBuktiTransferFile] = React.useState<File | null>(null);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    setBuktiTransferFile(null);
    setUploadError(null);
    setIsSubmitting(false);

    if (!quickReviewItem) {
      setCarryOverAmount(0);
      setKodeCarryOvers("");
      setFactorF(1);
      return;
    }

    setFactorF(1);

    if (quickReviewItem.alur === "B") {
      setCarryOverAmount(0);
      setKodeCarryOvers("");
      return;
    }

    // 1. Hitung langsung dari data requests di frontend
    const localPending = getPendingCarryOverFromRequests(quickReviewItem, requests);
    setCarryOverAmount(localPending.total);
    setKodeCarryOvers(localPending.kodeCarryOvers);

    // 2. Fetch dari backend untuk memastikan konsistensi
    if (quickReviewItem.applicant) {
      SpakeApi.getPendingCarryOver(quickReviewItem.applicant, quickReviewItem.id)
        .then((res) => {
          if (res?.data) {
            setCarryOverAmount(res.data.total ?? 0);
            if (res.data.kode_carry_overs) {
              setKodeCarryOvers(res.data.kode_carry_overs);
            }
          }
        })
        .catch(() => {
          // Tetap gunakan hasil hitungan lokal
        });
    }
  }, [quickReviewItem, requests]);

  if (!quickReviewItem) return null;

  const baseApproved = quickReviewItem.price;
  const allocatedBase = Math.round(baseApproved * factorF);
  const finalTransferAmount = allocatedBase + carryOverAmount;
  const hasExistingBukti = Boolean(
    quickReviewItem.buktiTransfer || quickReviewItem.bukti_transfer,
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ["image/jpeg", "image/png", "image/jpg", "application/pdf"];
    const validExts = [".jpg", ".jpeg", ".png", ".pdf"];
    const fileExt = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();

    if (!validTypes.includes(file.type) && !validExts.includes(fileExt)) {
      setUploadError("Format berkas tidak valid. Harap pilih gambar JPG, PNG, atau dokumen PDF.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setUploadError("Ukuran berkas melebihi 5 MB. Harap unggah berkas yang lebih kecil.");
      return;
    }

    setBuktiTransferFile(file);
    setUploadError(null);
  };

  const handleClearFile = () => {
    setBuktiTransferFile(null);
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleExecuteDisbursement = async () => {
    // Kasus f = 0 (Tolak pengadaan — permanen, status DITOLAK_KEUANGAN)
    if (factorF === 0) {
      setIsSubmitting(true);
      try {
        await updateStatus(
          quickReviewItem.id,
          "DITOLAK_KEUANGAN",
          decisionNote.trim() || "Pengadaan ditolak oleh Keuangan (f = 0).",
          {
            faktorF: 0,
            catatanKeuangan: decisionNote.trim(),
            nominalTransfer: 0,
            rejectionReason: decisionNote.trim(),
            rejection_reason: decisionNote.trim(),
          },
        );
        toast.success("Pengajuan berhasil ditolak (f = 0).");
        onClose();
      } catch (err: unknown) {
        setUploadError(err instanceof Error ? err.message : "Gagal memproses penolakan.");
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Kasus f < 1: Catatan wajib
    if (factorF < 1 && !decisionNote.trim()) {
      setUploadError("Catatan keuangan wajib dicantumkan jika alokasi f < 100%.");
      toast.error("Catatan keuangan wajib diisi jika faktor f < 100%.");
      return;
    }

    // Validasi bukti transfer saat f > 0
    if (!buktiTransferFile && !hasExistingBukti) {
      setUploadError("Bukti transfer pencairan dana wajib diunggah (JPG/PNG/PDF, maks 5 MB).");
      toast.error("Bukti transfer pencairan dana wajib diunggah (JPG/PNG/PDF, maks 5 MB).");
      return;
    }

    setIsSubmitting(true);
    setUploadError(null);

    try {
      const note =
        decisionNote.trim() || `Dana kasbon ditransfer dengan faktor alokasi f=${factorF}.`;
      const formData = new FormData();
      formData.append("faktor_f", String(factorF));
      formData.append("catatan_keuangan", note);
      formData.append("nominal_transfer", String(allocatedBase));
      formData.append("dana_diterima", String(finalTransferAmount));

      if (buktiTransferFile) {
        formData.append("bukti_transfer", buktiTransferFile);
      } else if (quickReviewItem.buktiTransfer) {
        formData.append("bukti_transfer_path", quickReviewItem.buktiTransfer);
      } else if (quickReviewItem.bukti_transfer) {
        formData.append("bukti_transfer_path", quickReviewItem.bukti_transfer);
      }

      await updateStatus(
        quickReviewItem.id,
        quickReviewItem.alur === "B" ? "SEDANG_DIBELANJAKAN" : "DANA_DICAIRKAN",
        note,
        {
          formData,
          danaDiterima: finalTransferAmount,
          nominalTransfer: allocatedBase,
          faktorF: factorF,
          catatanAlokasi: note,
        },
      );
      toast.success("Pencairan dana kasbon berhasil diproses.");
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal memproses pencairan kasbon.";
      setUploadError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyFinish = async () => {
    setIsSubmitting(true);
    try {
      await updateStatus(
        quickReviewItem.id,
        "SELESAI",
        decisionNote || "Laporan belanja & bon telah diverifikasi.",
      );
      toast.success("Verifikasi laporan belanja selesai.");
      onClose();
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : "Gagal memverifikasi laporan.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const isDisbursementMode =
    quickReviewItem.status === "DISETUJUI_KAPRODI" ||
    quickReviewItem.status === "DIVERIFIKASI_KOORD";
  const isKitchen = quickReviewItem.alur === "A";

  return (
    <Dialog open={Boolean(quickReviewItem)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] w-[95vw] sm:max-w-xl rounded-2xl border-border p-0 shadow-2xl">
        <DialogHeader className="sticky top-0 z-20 border-b border-border bg-emerald-50 dark:bg-emerald-950 px-4 sm:px-6 py-4 pr-14 sm:pr-14 text-left">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <Wallet className="size-4" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-base sm:text-lg font-black leading-snug text-foreground">
                {isDisbursementMode
                  ? isKitchen
                    ? "Pencairan Kasbon Kitchen (Pembelian 100% Penuh)"
                    : "Pencairan Kasbon & Alokasi Parsial"
                  : "Verifikasi Laporan Belanja & Bon"}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-1 leading-relaxed">
                {isDisbursementMode
                  ? isKitchen
                    ? `Pencairan dana kasbon praktikum kitchen lengkap 100% tanpa pengurangan bahan untuk ${quickReviewItem.id}`
                    : `Validasi alokasi f dan bukti transfer/pencairan dana untuk ${quickReviewItem.id}`
                  : `Verifikasi kesesuaian nota belanja dan selisih kas untuk ${quickReviewItem.id}`}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 px-4 sm:px-6 pt-4 sm:pt-5">
          {/* INFO RINGKASAN PENGAJUAN */}
          <div className="rounded-xl border border-border bg-card p-3.5 space-y-2 text-xs shadow-xs">
            <div className="flex justify-between items-start gap-4">
              <span className="text-muted-foreground shrink-0">Judul / Menu:</span>
              <span className="font-bold text-foreground text-right min-w-0 break-words">
                {quickReviewItem.menu || quickReviewItem.item}
              </span>
            </div>
            <div className="flex justify-between items-start gap-4">
              <span className="text-muted-foreground shrink-0">Mata Kuliah / Unit:</span>
              <span className="font-semibold text-foreground text-right min-w-0 break-words">
                {quickReviewItem.course || quickReviewItem.department}
              </span>
            </div>
            <div className="flex justify-between items-start gap-4">
              <span className="text-muted-foreground shrink-0">Penerima Kasbon:</span>
              <span className="font-semibold text-foreground text-right min-w-0 break-words">{quickReviewItem.applicant}</span>
            </div>
            <div className="flex justify-between items-center border-t border-border pt-2 text-sm">
              <span className="font-bold text-foreground">Estimasi Disetujui:</span>
              <span className="font-black text-slate-800 dark:text-slate-100">
                {money(baseApproved)}
              </span>
            </div>
          </div>

          {/* KEUANGAN KITCHEN: 100% PEMBELIAN PENUH TANPA PERHITUNGAN PARSIAL */}
          {isDisbursementMode && isKitchen && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs dark:border-emerald-900/50 dark:bg-emerald-950/20 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-900 dark:text-emerald-300">
                  Alokasi Bahan Kitchen:
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-xs">
                  100% Pembelian Penuh
                </span>
              </div>
              <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 leading-relaxed">
                Seluruh bahan praktikum dibeli lengkap 100% sesuai resep (tidak boleh ada bahan yang kurang).
              </p>

              {/* RINCIAN PERHITUNGAN TRANSFER */}
              <div className="border-t border-emerald-200/60 pt-2 space-y-1.5 text-[11px] text-slate-700 dark:text-slate-300">
                <div className="flex justify-between items-center">
                  <span>Estimasi Bahan Praktik Disetujui:</span>
                  <span className="font-semibold text-foreground">{money(baseApproved)}</span>
                </div>
                {carryOverAmount > 0 && (
                  <div className="flex justify-between items-start gap-3 text-rose-600 dark:text-rose-400 font-semibold">
                    <span>
                      + Tombok Asdos Kasbon Lalu (Carry-Over
                      {kodeCarryOvers ? ` dari ${kodeCarryOvers}` : ""}):
                    </span>
                    <span className="shrink-0 whitespace-nowrap">+{money(carryOverAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center border-t border-emerald-300/40 pt-1.5 font-bold text-xs text-emerald-900 dark:text-emerald-200">
                  <span>Total Dana Kasbon Dicairkan:</span>
                  <span className="text-base font-black text-emerald-600 dark:text-emerald-400">
                    {money(finalTransferAmount)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* ALUR B: PILIHAN FAKTOR ALOKASI PARSIAL f (HANYA LOGISTIK & ATK) */}
          {isDisbursementMode && !isKitchen && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs dark:border-emerald-900/50 dark:bg-emerald-950/20 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-900 dark:text-emerald-300">
                  Faktor Alokasi Kas (f):
                </span>
                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  {factorF * 100}% Alokasi
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {[
                  { label: "100% (f=1)", val: 1 },
                  { label: "50% (f=0.5)", val: 0.5 },
                  { label: "25% (f=0.25)", val: 0.25 },
                  { label: "0% (Tolak)", val: 0 },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => {
                      setFactorF(opt.val);
                      setUploadError(null);
                    }}
                    className={`rounded-lg py-1.5 px-2 text-xs font-bold transition-all cursor-pointer ${
                      factorF === opt.val
                        ? opt.val === 0
                          ? "bg-rose-600 text-white shadow-xs"
                          : "bg-emerald-600 text-white shadow-xs"
                        : "bg-white text-slate-700 hover:bg-emerald-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* RINCIAN PERHITUNGAN TRANSFER */}
              <div className="border-t border-emerald-200/60 pt-2 space-y-1 text-[11px] text-slate-700 dark:text-slate-300">
                <div className="flex justify-between">
                  <span>Alokasi Dana Pengadaan ({factorF * 100}%):</span>
                  <span className="font-semibold">{money(allocatedBase)}</span>
                </div>
                {carryOverAmount > 0 && (
                  <div className="flex justify-between items-start gap-3 text-rose-600 dark:text-rose-400 font-semibold">
                    <span>
                      + Tombok Kasbon Lalu (Carry-Over
                      {kodeCarryOvers ? ` dari ${kodeCarryOvers}` : ""}):
                    </span>
                    <span className="shrink-0 whitespace-nowrap">+{money(carryOverAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-emerald-300/40 pt-1 font-bold text-xs text-emerald-900 dark:text-emerald-200">
                  <span>Total Transfer Kasbon:</span>
                  <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                    {money(finalTransferAmount)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* FITUR UNGGAH BUKTI TRANSFER / PENCAIRAN KASBON (WAJIB SAAT f > 0) */}
          {isDisbursementMode && factorF > 0 && (
            <div className="rounded-xl border border-border bg-card p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Upload className="size-3.5 text-emerald-600" />
                  Unggah Bukti Transfer / Tanda Terima Tunai:
                </label>
                <span className="text-[10px] font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-400 px-1.5 py-0.5 rounded">
                  Wajib Diunggah
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-tight">
                Upload slip transfer bank (m-banking/ATM) atau foto bukti kuitansi tanda terima tunai resmi (JPG, PNG, PDF, maks. 5 MB).
              </p>

              {/* AREA INPUT UPLOAD */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.pdf"
                onChange={handleFileChange}
                className="hidden"
                id="quick-transfer-file-input"
              />

              {!buktiTransferFile && (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="group relative flex flex-col items-center justify-center p-4 border-2 border-dashed border-emerald-300 dark:border-emerald-800 rounded-xl hover:border-emerald-500 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 transition-all cursor-pointer text-center bg-card"
                >
                  <div className="flex size-9 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 mb-1.5 group-hover:scale-105 transition-transform">
                    <FileUp className="size-4" />
                  </div>
                  <p className="text-xs font-bold text-foreground">
                    Klik untuk memilih berkas bukti transfer / tanda terima
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    Format: JPG, JPEG, PNG, atau PDF (maksimal 5 MB)
                  </p>
                </div>
              )}

              {/* TAMPILAN BERKAS YANG TELAH DIPILIH */}
              {buktiTransferFile && (
                <div className="flex items-center justify-between p-2.5 rounded-xl border border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs">
                      <FileText className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-emerald-950 dark:text-emerald-100 truncate">
                        {buktiTransferFile.name}
                      </p>
                      <p className="text-[10px] text-emerald-700 dark:text-emerald-400">
                        {(buktiTransferFile.size / 1024).toFixed(0)} KB &bull; Berkas siap diunggah
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={handleClearFile}
                    className="h-7 text-xs text-rose-600 hover:text-rose-800 hover:bg-rose-100/50 cursor-pointer font-bold px-2"
                  >
                    <X className="size-3.5 mr-1" /> Ganti
                  </Button>
                </div>
              )}

              {/* JIKA SUDAH PERNAH ADA BERKAS TERSIMPAN DI SERVER */}
              {hasExistingBukti && !buktiTransferFile && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 font-medium bg-emerald-50 dark:bg-emerald-950/30 p-2 rounded-lg border border-emerald-200 dark:border-emerald-900/50">
                  <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                  Berkas bukti transfer sudah tersimpan sebelumnya di server. Anda dapat mengunggah berkas baru untuk menggantinya.
                </p>
              )}
            </div>
          )}

          {/* CATATAN KEUANGAN */}
          <label className="block text-xs font-bold text-foreground">
            Catatan Keuangan & Nomor Referensi Bank / Kuitansi:
            {factorF < 1 && factorF > 0 && (
              <span className="text-red-500 font-bold ml-1">
                (Wajib mencantumkan alasan jika alokasi f &lt; 1)
              </span>
            )}
            <textarea
              value={decisionNote}
              onChange={(e) => setDecisionNote(e.target.value)}
              placeholder="Contoh: Transfer kasbon via BCA Ref: TRF-2026-992 / Diserahkan tunai di kasir dengan kuitansi No. BKK-01. Catatan..."
              className="mt-1.5 min-h-20 w-full rounded-md border border-input bg-card p-3 text-xs outline-none focus:ring-2 focus:ring-emerald-500"
              required={factorF < 1}
            />
          </label>

          {/* ALERT ERROR JIKA ADA */}
          {uploadError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
              <AlertCircle className="size-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{uploadError}</span>
            </div>
          )}

        </div>

        {/* TOMBOL AKSI MODAL (menempel di bawah, tidak menimpa isi) */}
        <div className="sticky bottom-0 z-20 mt-4 border-t border-border bg-background/95 backdrop-blur-sm px-4 sm:px-6 py-3">
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={onClose}
              className="w-full sm:w-auto cursor-pointer"
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() =>
                exportBkkPdf({
                  ...quickReviewItem,
                  danaDiterima: finalTransferAmount,
                  nominalTransfer: allocatedBase,
                })
              }
              className="gap-1.5 border-emerald-600 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-300 dark:hover:bg-emerald-950/40 text-xs font-bold w-full sm:w-auto cursor-pointer"
              title="Cetak Bukti Kas Keluar (BKK) / Kuitansi Pencairan Dana Resmi"
            >
              <Printer className="size-3.5" /> Cetak BKK
            </Button>

            {isDisbursementMode ? (
              <Button
                type="button"
                disabled={isSubmitting}
                onClick={handleExecuteDisbursement}
                className={`col-span-2 sm:col-span-1 h-auto min-h-9 whitespace-normal py-2 gap-2 text-white font-extrabold text-xs shadow-md w-full sm:w-auto cursor-pointer ${
                  factorF === 0
                    ? "bg-rose-600 hover:bg-rose-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" /> Memproses...
                  </>
                ) : factorF === 0 ? (
                  <>
                    <AlertCircle className="size-4" /> Tolak Pengadaan (f = 0)
                  </>
                ) : (
                  <>
                    <Wallet className="size-4 shrink-0" /> Cairkan Uang ({money(finalTransferAmount)})
                  </>
                )}
              </Button>
            ) : (
              <Button
                type="button"
                disabled={isSubmitting}
                onClick={handleVerifyFinish}
                className="col-span-2 sm:col-span-1 h-auto min-h-9 whitespace-normal py-2 gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md w-full sm:w-auto cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" /> Memproses...
                  </>
                ) : (
                  <>
                    <Check className="size-4" /> Verifikasi Laporan Belanja & Selesai
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
