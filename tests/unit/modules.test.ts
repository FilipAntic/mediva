import { describe, expect, it } from "vitest";
import { activeModules, blockedPermissions, isModuleForVertical, moduleStates } from "@/server/modules";

describe("modules by kind of institution", () => {
  it("a laboratory gets the laboratory module and the shared ones by default", () => {
    const active = activeModules("laboratory", []);

    expect([...active].sort()).toEqual(["business", "documents", "finance", "laboratory"]);
  });

  it("a dental clinic does not get the laboratory module by default", () => {
    const active = activeModules("dental", []);

    expect(active.has("laboratory")).toBe(false);
    expect(active.has("clinical")).toBe(true);
  });

  it("a stored row cannot make a module available outside its kinds of institution", () => {
    const states = moduleStates("dental", [{ module: "laboratory", available: true, enabled: true }]);

    expect(states.find((m) => m.module === "laboratory")).toMatchObject({ available: false, active: false, lockedByPlan: false });
  });

  it("lab permissions are blocked wherever the laboratory module is not active", () => {
    const blocked = blockedPermissions(activeModules("dental", []));

    expect(blocked.has("lab.read")).toBe(true);
    expect(blocked.has("lab.write")).toBe(true);
    expect(blocked.has("lab.catalog")).toBe(true);
  });

  it("knows which modules belong to which kind of institution", () => {
    expect(isModuleForVertical("laboratory", "laboratory")).toBe(true);
    expect(isModuleForVertical("clinical", "laboratory")).toBe(false);
    expect(isModuleForVertical("finance", "laboratory")).toBe(true);
    expect(isModuleForVertical("laboratory", "physiotherapy")).toBe(false);
  });
});
