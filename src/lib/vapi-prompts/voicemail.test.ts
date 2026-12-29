import { describe, it, expect } from "vitest";
import { buildVoicemailMessage } from "./voicemail";

const vars = { anrede_name: "Herr Huber", caller_name: "Andrea", caller_company: "Neuronic Automation" };

describe("voicemail", () => {
  it("nutzt den Programm-Text mit Variablen", () => {
    const m = buildVoicemailMessage({ voicemail_message: "Guten Tag, {{anrede_name}}, hier ist {{caller_name}}." }, vars);
    expect(m).toBe("Guten Tag, Herr Huber, hier ist Andrea.");
  });

  it("fällt auf den neutralen Standard zurück (KI-Hinweis, kein Bewerbungs-Text)", () => {
    const m = buildVoicemailMessage({}, vars);
    expect(m).toContain("KI-Assistentin von Neuronic Automation");
    expect(m).not.toContain("Bewerbung");
  });

  it("räumt leere Anrede auf", () => {
    const m = buildVoicemailMessage({}, { ...vars, anrede_name: "" });
    expect(m.startsWith("Guten Tag, hier ist Andrea")).toBe(true);
  });
});
