import React, { useEffect, useState } from "react";

/**
 * Input jumlah (Qty) yang ramah diketik:
 * - Bila dikosongkan, tetap kosong (tidak berubah jadi "0").
 * - Angka 0 di depan dibuang ("090" → "90", "00" → kosong).
 * - Desimal tetap bisa: "0,5" / "0.5" → 0.5.
 */
function sanitize(raw: string): string {
  let v = raw.replace(",", ".").replace(/[^\d.]/g, "");
  const firstDot = v.indexOf(".");
  if (firstDot !== -1) {
    v = v.slice(0, firstDot + 1) + v.slice(firstDot + 1).replace(/\./g, "");
  }
  if (v.startsWith(".")) v = "0" + v;
  v = v.replace(/^0+(?=\d)/, ""); // buang nol di depan, kecuali "0." untuk desimal
  if (v === "0") return "";
  return v;
}

interface QtyInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> {
  value: number;
  onValueChange: (val: number) => void;
}

export function QtyInput({ value, onValueChange, ...rest }: QtyInputProps) {
  const [draft, setDraft] = useState<string>(value ? String(value) : "");

  // Ikuti perubahan nilai dari luar (mis. data dimuat ulang), tanpa mengganggu yang sedang diketik
  useEffect(() => {
    setDraft((prev) => ((Number(prev) || 0) === (value || 0) ? prev : value ? String(value) : ""));
  }, [value]);

  return (
    <input
      {...rest}
      type="text"
      inputMode="decimal"
      value={draft}
      onChange={(e) => {
        const next = sanitize(e.target.value);
        setDraft(next);
        onValueChange(Number(next) || 0);
      }}
    />
  );
}
