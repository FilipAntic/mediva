import { describe, expect, it } from "vitest";
import { inviteStaffSchema, toFieldErrors, updateStaffSchema } from "@/lib/validation";

describe("inviting staff without a role", () => {
  it("says to choose a role (no form field sends nothing when no box is ticked)", () => {
    const result = inviteStaffSchema.safeParse({ email: "a@b.rs", fullName: "Ana" });

    expect(result.success).toBe(false);
    expect(toFieldErrors(result.error!).roleIds).toBe("Izaberite bar jednu ulogu.");
  });

  it("says the same when editing a member and every role is unticked", () => {
    const result = updateStaffSchema.safeParse({ fullName: "Ana" });

    expect(toFieldErrors(result.error!).roleIds).toBe("Izaberite bar jednu ulogu.");
  });
});

describe("other checkbox groups", () => {
  it("a role with no permission ticked is a role without permissions, not an error", async () => {
    const { roleSchema } = await import("@/lib/validation");

    expect(roleSchema.parse({ name: "Pripravnik" }).permissions).toEqual([]);
  });

  it("a protocol with no analysis ticked asks for an analysis", async () => {
    const { labProtocolCreateSchema } = await import("@/lib/validation");
    const result = labProtocolCreateSchema.safeParse({ patientId: "6f1f5f7e-1b1a-4a59-9a43-2b2f5b6a0c11" });

    expect(toFieldErrors(result.error!).testTypeIds).toBe("Izaberite bar jednu analizu.");
  });
});
