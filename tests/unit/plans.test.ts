import { describe, expect, it } from "vitest";
import { LIMIT_KEYS, limitKeysFor } from "@/server/plans";

describe("limits shown to an institution", () => {
  it("a laboratory does not see dentists, AI dictation or website photos", () => {
    expect(limitKeysFor("laboratory")).toEqual(["users", "patients", "locations", "storageMb"]);
  });

  it("a dental clinic sees all of them", () => {
    expect(limitKeysFor("dental")).toEqual(LIMIT_KEYS);
  });
});
