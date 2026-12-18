import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { EditStaffForm, InviteForm } from "@/app/(app)/settings/staff/staff-forms";
import { idleState } from "@/lib/action-state";

// The form module reaches the plan helpers, which guard against client bundles with `server-only`; that guard
// throws outside Next.js, and this test only renders markup.
vi.mock("server-only", () => ({}));

const noopAction = async () => idleState;
const roles = [{ id: "role-1", name: "Doktor", description: null }];

/** The `<input>` tag for a field name, so its attributes can be checked. */
function inputTag(html: string, name: string): string {
  const tag = new RegExp(`<input[^>]*name="${name}"[^>]*>`).exec(html)?.[0];
  if (!tag) throw new Error(`No input named ${name} in the rendered form.`);
  return tag;
}

describe("staff forms and browser autofill", () => {
  it("keeps the browser from filling the signed-in user's own details into an invited employee's fields", () => {
    const html = renderToStaticMarkup(createElement(InviteForm, { action: noopAction, roles }));
    for (const name of ["fullName", "email", "title"]) expect(inputTag(html, name)).toMatch(/autocomplete="off"/i);
  });

  it("keeps the browser from replacing an employee's name with the signed-in user's when editing", () => {
    const initial = { fullName: "Ana Anić", title: null, roleIds: [], isProvider: false, email: "ana@primer.test" };
    const html = renderToStaticMarkup(createElement(EditStaffForm, { action: noopAction, roles, initial }));
    for (const name of ["fullName", "title"]) expect(inputTag(html, name)).toMatch(/autocomplete="off"/i);
  });
});
