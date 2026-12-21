import { describe, expect, it } from "vitest";
import { isSessionLanguage, languageLabel } from "../languages";

describe("session languages: Gujarati", () => {
  it("accepts gu as a session language and labels it in its own script", () => {
    expect(isSessionLanguage("gu")).toBe(true);
    expect(languageLabel("gu")).toBe("ગુજરાતી");
  });
});
