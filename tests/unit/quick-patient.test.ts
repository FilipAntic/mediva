import { describe, expect, it } from "vitest";
import { draftFromSearch, missingBasics } from "@/lib/quick-patient";

describe("prefilling a quick patient from the search text", () => {
  it("splits a typed name into first name and the rest as last name", () => {
    expect(draftFromSearch("  Marko   Nikolić ")).toEqual({ firstName: "Marko", lastName: "Nikolić", phone: "" });
    expect(draftFromSearch("Ana Marija Petrović")).toEqual({ firstName: "Ana", lastName: "Marija Petrović", phone: "" });
  });
  it("puts a typed number into the phone field", () => {
    expect(draftFromSearch("064 123 456")).toEqual({ firstName: "", lastName: "", phone: "064 123 456" });
    expect(draftFromSearch("+381 64 123")).toEqual({ firstName: "", lastName: "", phone: "+381 64 123" });
  });
  it("leaves everything empty for empty input, and a single word as the first name", () => {
    expect(draftFromSearch("   ")).toEqual({ firstName: "", lastName: "", phone: "" });
    expect(draftFromSearch("Đorđe")).toEqual({ firstName: "Đorđe", lastName: "", phone: "" });
  });
});

describe("incomplete patient record", () => {
  it("lists date of birth and phone when they are missing", () => {
    expect(missingBasics({ dateOfBirth: null, phone: null })).toEqual(["dateOfBirth", "phone"]);
    expect(missingBasics({ dateOfBirth: new Date("1990-01-01"), phone: "  " })).toEqual(["phone"]);
  });
  it("is complete when both are present", () => {
    expect(missingBasics({ dateOfBirth: "1990-01-01", phone: "064123456" })).toEqual([]);
  });
});
