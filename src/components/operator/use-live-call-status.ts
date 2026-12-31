"use client";

import { useEffect, useRef, useState } from "react";
import { isActiveCallStatus, type LivePhase } from "@/lib/vapi-live";

export type LiveInfo = { status: string; phase: LivePhase | null; ended_reason: string | null };

const POLL_MS = 4000;

/**
 * Pollt /api/sales/calls/[id]/live für alle noch laufenden Calls.
 * Sobald ein Call aus Sicht der DB abgeschlossen ist (Analyzer fertig oder
 * Abschluss durch den Live-Endpunkt), wird onSettled() aufgerufen, damit die
 * Seite Transkript/Analyse neu lädt.
 */
export function useLiveCallStatus(
  calls: { id: string; status: string }[],
  onSettled: () => void,
): Record<string, LiveInfo> {
  const [live, setLive] = useState<Record<string, LiveInfo>>({});
  const settledRef = useRef(onSettled);
  useEffect(() => { settledRef.current = onSettled; }, [onSettled]);

  const activeIds = calls.filter((c) => isActiveCallStatus(c.status)).map((c) => c.id).join(",");

  useEffect(() => {
    if (!activeIds) return;
    const ids = activeIds.split(",");
    let stopped = false;

    async function tick() {
      const results = await Promise.all(ids.map(async (id) => {
        try {
          const res = await fetch(`/api/sales/calls/${id}/live`, { cache: "no-store" });
          if (!res.ok) return null;
          return [id, (await res.json()) as LiveInfo] as const;
        } catch {
          return null;
        }
      }));
      if (stopped) return;
      const next: Record<string, LiveInfo> = {};
      let settled = false;
      for (const r of results) {
        if (!r) continue;
        next[r[0]] = r[1];
        if (!isActiveCallStatus(r[1].status)) settled = true;
      }
      setLive((prev) => ({ ...prev, ...next }));
      if (settled) settledRef.current();
    }

    tick();
    const t = setInterval(tick, POLL_MS);
    return () => { stopped = true; clearInterval(t); };
  }, [activeIds]);

  return live;
}
