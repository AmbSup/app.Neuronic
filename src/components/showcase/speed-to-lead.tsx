"use client";

import { useEffect, useState } from "react";

// Value-Proposition-Block auf /showcase: Speed-to-Lead-Chart + Kernaussage.
// Klick aufs Bild öffnet es groß in einer Lightbox (Esc / Klick schließt).

const IMAGE_SRC = "/marketing/speed-to-lead.png";

export function SpeedToLead() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  return (
    <section className="mb-16 rounded-2xl border border-slate-200 bg-white p-6 md:p-8 shadow-sm">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group relative block w-full overflow-hidden rounded-xl border border-slate-200 cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          aria-label="Grafik Speed-to-Lead vergrößern"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={IMAGE_SRC}
            alt="Speed-to-Lead: Conversion-Plus nach Reaktionszeit – +391 % bei Reaktion unter 1 Minute, Ø B2B-Antwortzeit 42 Stunden"
            className="w-full h-auto transition-transform duration-300 group-hover:scale-[1.02]"
          />
          <span className="absolute bottom-3 right-3 rounded-full bg-slate-900/80 px-3 py-1 text-xs text-white opacity-90 group-hover:opacity-100">
            Klicken zum Vergrößern
          </span>
        </button>

        <div className="font-body text-slate-700 space-y-4">
          <p className="font-label text-xs font-bold uppercase tracking-widest text-slate-500">
            Speed-to-Lead
          </p>
          <p className="text-lg leading-relaxed">
            Rund <strong className="text-slate-900">75 % der Kunden</strong> kaufen schlussendlich bei dem
            Anbieter, der sich als Erstes auf ihre Anfrage zurückmeldet.
          </p>
          <p className="text-lg leading-relaxed">
            Eine Reaktion <strong className="text-slate-900">unter 1 Minute</strong> ist der psychologisch
            perfekte Moment.
          </p>
          <p className="text-lg leading-relaxed">
            Wenn Sie dieses Zeitfenster nutzen, ist die Chance auf ein erfolgreiches Verkaufsgespräch{" "}
            <strong className="text-slate-900">ca. 25- bis 30-mal höher</strong>, als wenn Sie nur 30 Minuten
            mit dem Anruf warten.
          </p>
        </div>
      </div>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Speed-to-Lead-Grafik"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="absolute top-4 right-4 rounded-full bg-white/90 px-3 py-1 text-sm text-slate-900 hover:bg-white"
            aria-label="Schließen"
          >
            ✕
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={IMAGE_SRC}
            alt="Speed-to-Lead-Grafik in voller Größe"
            className="max-h-[92vh] max-w-[96vw] h-auto w-auto rounded-lg shadow-2xl"
          />
        </div>
      )}
    </section>
  );
}
