import { describe, expect, it } from "vitest";
import {
  adminSig,
  adminSigValid,
  codeMatches,
  escapeHtml,
  generateCode,
  hashCode,
  readSession,
  signSession,
} from "@/lib/osint/core";
import { firstImgSrc, safeImageUrl } from "@/lib/sources/text";

const SECRET = "x".repeat(40);

describe("OSINT access codes", () => {
  it("generates readable XXXX-XXXX codes without look-alike characters", () => {
    for (let i = 0; i < 50; i++) expect(generateCode()).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  });

  it("only accepts a code together with the email it was issued for", () => {
    const stored = hashCode(SECRET, "Asha@Example.com", "K7QM-2XRP");
    expect(codeMatches(SECRET, "asha@example.com", "k7qm 2xrp", stored)).toBe(true);
    expect(codeMatches(SECRET, "other@example.com", "K7QM-2XRP", stored)).toBe(false);
    expect(codeMatches(SECRET, "asha@example.com", "K7QM-2XRQ", stored)).toBe(false);
  });
});

describe("OSINT sessions", () => {
  it("round-trips a signed session and rejects tampering", () => {
    const token = signSession(SECRET, 7, "abcdefghijklmnop");
    expect(readSession(SECRET, token)).toMatchObject({ id: 7, v: "abcdefghijkl" });
    const [body, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ id: 8, v: "abcdefghijkl", exp: Date.now() + 1e9 })).toString("base64url");
    expect(readSession(SECRET, `${forged}.${sig}`)).toBeNull();
    expect(readSession("y".repeat(40), token)).toBeNull();
    expect(readSession(SECRET, body)).toBeNull();
    expect(readSession(SECRET, undefined)).toBeNull();
  });

  it("signs review links per request id", () => {
    expect(adminSigValid(SECRET, 3, adminSig(SECRET, 3))).toBe(true);
    expect(adminSigValid(SECRET, 4, adminSig(SECRET, 3))).toBe(false);
  });

  it("escapes HTML in names shown in emails and the review page", () => {
    expect(escapeHtml(`<img src=x onerror="a">&'`)).toBe("&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;");
  });
});

describe("news photo URLs", () => {
  it("keeps https photos and drops unsafe or junk ones", () => {
    expect(safeImageUrl("https://ichef.bbci.co.uk/news/1024/photo.jpg")).toBe("https://ichef.bbci.co.uk/news/1024/photo.jpg");
    expect(safeImageUrl("http://example.com/a.jpg")).toBeNull();
    expect(safeImageUrl("javascript:alert(1)")).toBeNull();
    expect(safeImageUrl("data:image/png;base64,AAAA")).toBeNull();
    expect(safeImageUrl("https://example.com/pixel.gif")).toBeNull();
    expect(safeImageUrl("")).toBeNull();
  });

  it("finds the first <img> in feed HTML", () => {
    expect(firstImgSrc(`<p>x</p><img class="a" src="https://cdn.example.com/p.jpg?w=800&amp;h=600">`)).toBe(
      "https://cdn.example.com/p.jpg?w=800&h=600",
    );
    expect(firstImgSrc("<p>no image</p>")).toBeNull();
  });
});
