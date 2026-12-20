import { describe, expect, it } from "vitest";
import { aiTags, isAiText, tagLabel } from "@/lib/ai/topics";

describe("isAiText", () => {
  it("strict mode needs an unambiguous AI term", () => {
    expect(isAiText("Government launches IndiaAI compute portal", "strict")).toBe(true);
    expect(isAiText("OpenAI releases a new reasoning model", "strict")).toBe(true);
    // Bare "AI" is Air India's flight code in general news.
    expect(isAiText("AI 171 diverted to Mumbai after bird hit", "strict")).toBe(false);
    expect(isAiText("Parliament passes the farm bill", "strict")).toBe(false);
  });

  it("loose mode (tech feeds) also accepts a bare AI", () => {
    expect(isAiText("Show HN: An AI that reviews pull requests", "loose")).toBe(true);
    expect(isAiText("Show HN: A faster SQLite", "loose")).toBe(false);
    // Case-sensitive: "ai" inside other words or lower-case doesn't count.
    expect(isAiText("Rain in Shanghai", "loose")).toBe(false);
  });
});

describe("aiTags", () => {
  it("tags every AI story GS-3 S&T and picks a topic", () => {
    const tags = aiTags("Nvidia unveils new Blackwell GPU for data centers");
    expect(tags).toContain("ai");
    expect(tags).toContain("ai:chips");
    expect(tags).toContain("upsc:gs3-st");
  });

  it("policy stories also get GS-2 governance; international ones GS-2 IR", () => {
    const tags = aiTags("EU regulators publish AI Act guidelines as US tightens export controls on China");
    expect(tags).toContain("ai:policy");
    expect(tags).toContain("upsc:gs2-gov");
    expect(tags).toContain("upsc:gs2-ir");
  });

  it("India AI is added on top of the main topic", () => {
    const tags = aiTags("Bengaluru AI startup raises $40 million in Series B funding");
    expect(tags).toContain("ai:funding");
    expect(tags).toContain("ai:india");
    expect(aiTags("Anything", { country: "India" })).toContain("ai:india");
  });

  it("a fixed topic wins (arXiv is always research)", () => {
    expect(aiTags("A new agent framework that launches tools", { topic: "research" })).toContain("ai:research");
    expect(aiTags("A new agent framework that launches tools", { topic: "research" })).not.toContain("ai:models");
  });
});

describe("tagLabel", () => {
  it("hides internal tags and labels the rest", () => {
    expect(tagLabel("ai")).toBeNull();
    expect(tagLabel("desk:ai")).toBeNull();
    expect(tagLabel("upsc:gs3-st")).toBe("UPSC GS-3 S&T");
    expect(tagLabel("ai:india")).toBe("AI · India AI");
  });
});
