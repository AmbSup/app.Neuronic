import { describe, it, expect } from "vitest";
import { anredeName, normalizeSalutation } from "./salutation";

describe("salutation", () => {
  it("normalisiert gängige Schreibweisen", () => {
    expect(normalizeSalutation("Herr")).toBe("Herr");
    expect(normalizeSalutation(" hr. ")).toBe("Herr");
    expect(normalizeSalutation("Mrs")).toBe("Frau");
    expect(normalizeSalutation("w")).toBe("Frau");
    expect(normalizeSalutation("Dr.")).toBeNull();
    expect(normalizeSalutation(null)).toBeNull();
  });

  it("baut den Anredenamen", () => {
    expect(anredeName({ salutation: "Herr", last_name: "Amon", full_name: "Martin Amon" })).toBe("Herr Amon");
    expect(anredeName({ salutation: "Frau", last_name: "Huber" })).toBe("Frau Huber");
    expect(anredeName({ salutation: null, last_name: "Amon", full_name: "Martin Amon" })).toBe("Martin Amon");
    expect(anredeName({ salutation: "Herr", last_name: "", first_name: "Martin" })).toBe("Martin");
    expect(anredeName({})).toBe("");
  });
});
