"use client";

import { usePathname } from "next/navigation";

// Schwebender WhatsApp-Button auf allen Marketing-Seiten. Auf Mobile höher
// gesetzt, damit er nicht mit der zentrierten StickyCTABar (bottom-4) kollidiert.

const WHATSAPP_NUMBER = "4367763165057"; // +43 677 63165057, Format für wa.me

export function WhatsAppButton() {
  const pathname = usePathname() ?? "";
  const isEn = pathname === "/en" || pathname.startsWith("/en/");
  const label = isEn ? "Message us on WhatsApp" : "Per WhatsApp schreiben";
  const text = isEn
    ? "Hi, I'm interested in Neuronic Automation."
    : "Hallo, ich interessiere mich für Neuronic Automation.";
  const href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className="fixed right-4 bottom-20 sm:right-6 sm:bottom-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_12px_32px_-8px_rgba(15,23,42,0.45)] transition hover:scale-105 hover:bg-[#1ebe5b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366]"
    >
      <svg viewBox="0 0 32 32" aria-hidden="true" className="h-7 w-7 fill-current">
        <path d="M16.004 3C8.82 3 3 8.82 3 16.002c0 2.293.6 4.533 1.74 6.51L3 29l6.66-1.71a12.96 12.96 0 0 0 6.34 1.65h.005C23.184 28.94 29 23.12 29 15.998 29 12.53 27.65 9.27 25.2 6.82A12.92 12.92 0 0 0 16.004 3Zm0 23.74h-.004a10.77 10.77 0 0 1-5.49-1.5l-.394-.234-3.953 1.015 1.055-3.85-.257-.395a10.73 10.73 0 0 1-1.65-5.774c0-5.94 4.835-10.773 10.78-10.773 2.878 0 5.583 1.122 7.617 3.16a10.7 10.7 0 0 1 3.152 7.62c-.002 5.94-4.837 10.73-10.856 10.73Zm5.91-8.063c-.324-.162-1.917-.946-2.214-1.054-.297-.108-.513-.162-.73.162-.216.324-.837 1.054-1.026 1.27-.19.216-.378.243-.702.081-.324-.162-1.368-.504-2.605-1.607-.963-.858-1.613-1.918-1.802-2.242-.189-.324-.02-.5.142-.66.146-.146.324-.379.486-.568.162-.19.216-.325.324-.541.108-.216.054-.405-.027-.567-.081-.162-.73-1.758-1-2.407-.263-.632-.53-.546-.73-.556l-.621-.011a1.19 1.19 0 0 0-.865.405c-.297.324-1.135 1.108-1.135 2.703 0 1.594 1.162 3.135 1.324 3.351.162.216 2.287 3.49 5.54 4.894.774.334 1.378.534 1.849.683.777.247 1.484.212 2.043.129.623-.093 1.917-.784 2.188-1.54.27-.757.27-1.406.189-1.541-.081-.135-.297-.216-.621-.378Z" />
      </svg>
    </a>
  );
}
