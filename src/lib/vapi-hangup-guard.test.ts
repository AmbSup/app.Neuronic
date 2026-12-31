import { describe, it, expect } from "vitest";
import { analyzeConversation, isFarewell, isSubstantiveCustomerSpeech, shouldHangUp } from "./vapi-hangup-guard";

describe("vapi-hangup-guard", () => {
  it("erkennt Verabschiedungen am Satzende", () => {
    expect(isFarewell("Alles klar, danke Ihnen für die offene Rückmeldung. Einen schönen Tag noch!")).toBe(true);
    expect(isFarewell("Auf Wiederhören.")).toBe(true);
    expect(isFarewell("Wiederhören")).toBe(true);
    expect(isFarewell("Okay, vielen Dank für Ihre Zeit und ich wünsche Ihnen noch einen schönen Tag und einen guten Rutsch. Auf Wiederhören!")).toBe(true);
    expect(isFarewell("Darf ich gleich zum Punkt kommen?")).toBe(false);
    expect(isFarewell("Danke, Herr Amon.")).toBe(false);
  });

  it("kurze Bestätigungen zählen nicht als neue Wortmeldung", () => {
    expect(isSubstantiveCustomerSpeech("Ja")).toBe(false);
    expect(isSubstantiveCustomerSpeech("Danke, ebenfalls")).toBe(false);
    expect(isSubstantiveCustomerSpeech("Tschüss")).toBe(false);
    expect(isSubstantiveCustomerSpeech("Was machen sie")).toBe(true);
    expect(isSubstantiveCustomerSpeech("Wo ist die Firma?")).toBe(true);
    expect(isSubstantiveCustomerSpeech("Ich habe noch eine Frage zum Termin")).toBe(true);
  });

  it("Anruf aus dem Test: KI verabschiedet, Kunde sagt Wiederhören → auflegen", () => {
    const s = analyzeConversation([
      { role: "user", message: "Ja, cool. Nein, eigentlich doch nicht", time: 1 },
      { role: "bot", message: "danke Ihnen für die offene Rückmeldung. Einen schönen Tag noch!", time: 2 },
      { role: "user", message: "Wiederhören", time: 3 },
      { role: "bot", message: "Auf Wiederhören.", time: 4 },
    ]);
    expect(shouldHangUp(s)).toBe(true);
  });

  it("Frage nach der Verabschiedung → nicht auflegen", () => {
    const s = analyzeConversation([
      { role: "bot", message: "Der Termin steht. Schönen Tag noch!", time: 1 },
      { role: "user", message: "Was machen Sie eigentlich genau?", time: 2 },
    ]);
    expect(shouldHangUp(s)).toBe(false);
  });

  it("ohne time-Feld und im OpenAI-Format: Reihenfolge zählt", () => {
    const s = analyzeConversation([
      { role: "user", content: "Nein, ich habe kein Interesse." },
      { role: "assistant", content: "Alles klar, danke für Ihre Zeit. Einen schönen Tag noch!" },
    ], 1000);
    expect(shouldHangUp(s)).toBe(true);
    const s2 = analyzeConversation([
      { role: "bot", message: "Schönen Tag noch!" },
      { role: "user", message: "Moment, eine Frage hätte ich noch" },
    ], 1000);
    expect(shouldHangUp(s2)).toBe(false);
  });

  it("ohne Verabschiedung → nicht auflegen", () => {
    const s = analyzeConversation([
      { role: "system", message: "Prompt", time: 0 },
      { role: "bot", message: "Wo kommen bei Ihnen die meisten Informationen herein?", time: 1 },
      { role: "user", message: "Bei uns in Verträgen", time: 2 },
    ]);
    expect(shouldHangUp(s)).toBe(false);
  });
});
