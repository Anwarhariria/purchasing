import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface ConfirmModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  itemDetails?: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  variant?: "danger" | "warning" | "primary" | "success";
  loading?: boolean;
  onConfirm: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  onOpenChange,
  title,
  description,
  itemDetails,
  confirmText = "Ya, Lanjutkan",
  cancelText = "Batal",
  variant = "danger",
  loading = false,
  onConfirm,
}) => {
  const getConfirmButtonClasses = () => {
    switch (variant) {
      case "danger":
        return "bg-rose-600 hover:bg-rose-700 text-white font-bold";
      case "warning":
        return "bg-amber-600 hover:bg-amber-700 text-white font-bold";
      case "success":
        return "bg-emerald-600 hover:bg-emerald-700 text-white font-bold";
      case "primary":
      default:
        return "bg-primary text-primary-foreground font-bold hover:opacity-95";
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] sm:max-w-md rounded-xl border-border bg-white p-5 shadow-2xl">
        <DialogHeader className="text-left space-y-1.5">
          <DialogTitle className="text-base font-black text-slate-900">
            {title}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-600 leading-relaxed font-normal">
            {description}
          </DialogDescription>
        </DialogHeader>

        {itemDetails && (
          <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/80 p-3 text-xs text-slate-800">
            {itemDetails}
          </div>
        )}

        <DialogFooter className="mt-5 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 border-t border-slate-100 pt-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => onOpenChange(false)}
            className="h-8.5 text-xs font-semibold cursor-pointer"
          >
            {cancelText}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={loading}
            onClick={() => {
              onConfirm();
            }}
            className={`h-8.5 text-xs cursor-pointer ${getConfirmButtonClasses()}`}
          >
            {loading ? "Memproses…" : confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
