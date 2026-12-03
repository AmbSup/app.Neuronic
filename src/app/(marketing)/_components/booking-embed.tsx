"use client";

import { useEffect } from "react";
import { BOOKING_URL, CAL_LINK } from "../_lib/booking";

// Öffnet den Cal.com-Kalender als Popup auf der eigenen Seite statt auf
// cal.com wegzuleiten. Ein delegierter Klick-Listener fängt alle Links auf
// BOOKING_URL ab (Nav, Footer, CTAs, Pricing …), ohne jede Komponente
// anzufassen.
//
// Datenschutz: embed.js wird erst beim ersten Klick geladen. Vorher geht
// keine Anfrage an Cal.com. Strg/Cmd/Shift-Klick und Mittelklick öffnen wie
// gewohnt einen neuen Tab; schlägt das Laden fehl, greift der normale Link.
//
// Conversion-Tracking: Bei abgeschlossener Buchung feuern GA4
// `demo_booking_completed` und (falls geladen) Meta Pixel `Schedule`.

const NAMESPACE = "erstgespraech";
const EMBED_SRC = "https://app.cal.com/embed/embed.js";

type CalApi = ((...args: unknown[]) => void) & {
  loaded?: boolean;
  ns?: Record<string, (...args: unknown[]) => void>;
  q?: unknown[];
};

declare global {
  interface Window {
    Cal?: CalApi;
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

// Offizieller Cal.com-Loader-Snippet, in TS umgeschrieben: legt eine Queue an,
// die embed.js nach dem Laden abarbeitet.
function ensureCal(): CalApi {
  const w = window;
  if (w.Cal) return w.Cal;
  const push = (api: { q: unknown[] }, args: unknown) => api.q.push(args);
  const cal = function (this: unknown, ...args: unknown[]) {
    const c = w.Cal!;
    if (!c.loaded) {
      c.ns = {};
      c.q = c.q || [];
      const s = document.createElement("script");
      s.src = EMBED_SRC;
      s.async = true;
      document.head.appendChild(s);
      c.loaded = true;
    }
    if (args[0] === "init") {
      const api = function (...a: unknown[]) {
        push(api as unknown as { q: unknown[] }, a);
      } as ((...a: unknown[]) => void) & { q: unknown[] };
      api.q = [];
      const namespace = args[1];
      if (typeof namespace === "string") {
        c.ns![namespace] = c.ns![namespace] || api;
        push(c.ns![namespace] as unknown as { q: unknown[] }, args);
        push(c as unknown as { q: unknown[] }, ["initNamespace", namespace]);
      } else {
        push(c as unknown as { q: unknown[] }, args);
      }
      return;
    }
    push(c as unknown as { q: unknown[] }, args);
  } as CalApi;
  w.Cal = cal;
  return cal;
}

let initialized = false;

function openBooking() {
  const Cal = ensureCal();
  if (!initialized) {
    Cal("init", NAMESPACE, { origin: "https://cal.com" });
    const ns = Cal.ns![NAMESPACE];
    ns("ui", { hideEventTypeDetails: false, layout: "month_view" });
    let tracked = false;
    const onSuccess = () => {
      if (tracked) return;
      tracked = true;
      window.gtag?.("event", "demo_booking_completed", { link_url: BOOKING_URL });
      window.fbq?.("track", "Schedule");
    };
    ns("on", { action: "bookingSuccessfulV2", callback: onSuccess });
    ns("on", { action: "bookingSuccessful", callback: onSuccess });
    initialized = true;
  }
  Cal.ns![NAMESPACE]("modal", { calLink: CAL_LINK, config: { layout: "month_view" } });
}

export function BookingEmbed() {
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = e.target as Element | null;
      const link = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || !link.href.startsWith(BOOKING_URL)) return;
      e.preventDefault();
      try {
        openBooking();
      } catch {
        window.open(link.href, "_blank", "noopener");
      }
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}
