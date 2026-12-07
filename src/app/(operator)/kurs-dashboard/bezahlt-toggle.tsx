"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Schalter "bezahlt" pro Anmeldung (Rechnung + Überweisung, manuell gepflegt).
export function BezahltToggle({ id, bezahltAm }: { id: string; bezahltAm: string | null }) {
  const router = useRouter();
  const [paid, setPaid] = useState<string | null>(bezahltAm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/case-study/bezahlt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, bezahlt: !paid }),
      });
      const json = (await res.json().catch(() => ({}))) as { bezahlt_am?: string | null; error?: string };
      if (!res.ok) throw new Error(json.error ?? `Fehler ${res.status}`);
      setPaid(json.bezahlt_am ?? null);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Fehler");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-pressed={Boolean(paid)}
        className={`min-h-9 rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 ${
          paid ? "bg-[#e6f4ea] text-[#1e6b34]" : "bg-surface-container text-on-surface-variant hover:bg-surface-container-high"
        }`}
      >
        {busy ? "…" : paid ? `bezahlt ${new Date(paid).toLocaleDateString("de-AT")}` : "offen"}
      </button>
      {error && <span className="text-xs text-error">{error}</span>}
    </div>
  );
}
