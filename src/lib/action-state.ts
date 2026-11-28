/** Result of a Server Action used with forms. Safe to import from client components. */
export type ActionState =
  | { status: "idle" }
  | { status: "success"; message?: string; data?: Record<string, unknown> }
  | {
      status: "error";
      message: string;
      code?: string;
      fieldErrors?: Record<string, string>;
      details?: Record<string, unknown>;
    };

export const idleState: ActionState = { status: "idle" };
