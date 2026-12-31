import { describe, it, expect } from "vitest";
import { buildGptLiveOverrides, isGptLive } from "./gpt-live";

describe("gpt-live", () => {
  it("ist nur bei voice_mode=gpt-live aktiv", () => {
    expect(isGptLive({ voice_mode: "gpt-live" })).toBe(true);
    expect(isGptLive({})).toBe(false);
    expect(isGptLive({ voice_mode: "classic" })).toBe(false);
  });

  it("baut Speaker/Reasoner, OpenAI-Stimme und endCall-Tool", () => {
    const o = buildGptLiveOverrides({
      systemPrompt: "SYSTEM",
      firstMessage: "Hallo",
      tools: [{ type: "function", function: { name: "get_lead_context" } }],
      vars: { today_iso: "2026-12-28", today_weekday_de: "Montag", caller_company: "Neuronic Automation" },
      callStrategy: { voice_mode: "gpt-live" },
    });
    expect(o.model.provider).toBe("openai");
    expect(o.model.model).toBe("gpt-live-1.1");
    expect(o.model.speaker.instructions.startsWith("SYSTEM")).toBe(true);
    expect(o.model.speaker.instructions).toContain("delegierst");
    expect(o.model.reasoner.model).toBe("gpt-5.6-terra");
    expect(o.model.reasoner.instructions).toContain("2026-12-28");
    expect(o.model.tools).toHaveLength(2);
    expect(o.model.tools[1]).toEqual({ type: "endCall" });
    expect(o.voice).toEqual({ provider: "openai", voiceId: "juni" });
    expect(o.firstMessage).toBe("Hallo");
    expect(o.keypadInputPlan).toEqual({ enabled: true });
    expect(o.model.speaker.instructions).not.toContain("Sprachbox abhebt");
    expect(o.model.speaker.instructions).toContain("Delegation policy");
    expect(o.model.speaker.instructions).toContain("Rückrufwunsch");
    expect(o.model.speaker.instructions.trimEnd().endsWith("du nur kurz nachfragen musst.")).toBe(true);
    expect(o.model.speaker.instructions).toContain("Delegiere NICHT, wenn");
    expect(o.model.reasoner.instructions).toContain("rufe SOFORT endCall auf. Immer, ohne Prüfung");
    const endHook = o.hooks.find((h) => h.do.some((d) => d.type === "tool"));
    expect(endHook?.options.timeoutSeconds).toBe(12);
    expect(o.maxDurationSeconds).toBe(600);
    expect(endHook?.do.at(-1)).toEqual({ type: "tool", tool: { type: "endCall" } });
  });

  it("gibt dem Reasoner das Firmenwissen und verbietet Nachschau-Floskeln", () => {
    const o = buildGptLiveOverrides({
      systemPrompt: "SYSTEM",
      firstMessage: "Hallo",
      tools: [],
      vars: { caller_company: "Neuronic Automation", program_knowledge: "Sitz in Wiener Neustadt." },
      callStrategy: { voice_mode: "gpt-live" },
    });
    expect(o.model.reasoner.instructions).toContain("Sitz in Wiener Neustadt.");
    expect(o.model.speaker.instructions).toContain("Fragen zu uns beantwortest du SOFORT selbst");
    expect(o.model.speaker.instructions).toContain("Keine Nachschau-Floskeln");
  });

  it("nimmt die Mailbox-Nachricht in den Speaker-Prompt", () => {
    const o = buildGptLiveOverrides({
      systemPrompt: "S", firstMessage: "F", tools: [], vars: {},
      callStrategy: { voice_mode: "gpt-live" }, voicemailMessage: "Bitte rufen Sie zurück.",
    });
    expect(o.model.speaker.instructions).toContain("Sprachbox abhebt");
    expect(o.model.speaker.instructions).toContain("kein „Sind Sie noch da?“");
    expect(o.model.speaker.instructions).toContain("„Bitte rufen Sie zurück.“");
  });

  it("übernimmt Stimme/Modell aus call_strategy", () => {
    const o = buildGptLiveOverrides({
      systemPrompt: "S", firstMessage: "F", tools: [], vars: {},
      callStrategy: { voice_mode: "gpt-live", gpt_live_voice: "nuri", gpt_live_reasoner: "gpt-5.6-luna" },
    });
    expect(o.voice.voiceId).toBe("nuri");
    expect(o.model.reasoner.model).toBe("gpt-5.6-luna");
  });
});
