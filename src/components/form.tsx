"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useId, useRef } from "react";
import { Loader2 } from "lucide-react";
import { idleState, type ActionState } from "@/lib/action-state";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Alert } from "./ui/alert";
import { UpgradePrompt, type UpgradeTrigger } from "@/components/plan/upgrade-prompt";

type Ctx = { state: ActionState; pending: boolean };
const FormCtx = createContext<Ctx>({ state: idleState, pending: false });

export function useFormCtx() {
  return useContext(FormCtx);
}

/**
 * Form bound to a Server Action `(prev, formData) => ActionState`.
 * Submits inside a transition (no automatic reset), so values survive validation errors.
 */
export function ActionForm({
  action,
  children,
  className,
  onSuccess,
  resetOnSuccess = false,
  ...rest
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  children: React.ReactNode | ((ctx: Ctx) => React.ReactNode);
  className?: string;
  onSuccess?: (state: Extract<ActionState, { status: "success" }>) => void;
  resetOnSuccess?: boolean;
} & Omit<React.FormHTMLAttributes<HTMLFormElement>, "action" | "children" | "onSubmit">) {
  const [state, dispatch, pending] = useActionState(action, idleState);
  const ref = useRef<HTMLFormElement>(null);
  const onSuccessRef = useRef(onSuccess);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
  });

  useEffect(() => {
    if (state.status === "success") {
      if (resetOnSuccess) ref.current?.reset();
      onSuccessRef.current?.(state);
    }
  }, [state, resetOnSuccess]);

  return (
    <FormCtx.Provider value={{ state, pending }}>
      <form
        ref={ref}
        // POST even if JavaScript fails to load: never put form values (e.g. passwords) in the URL.
        method="post"
        className={className}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
          startTransition(() => dispatch(fd));
        }}
        {...rest}
      >
        {typeof children === "function" ? children({ state, pending }) : children}
      </form>
    </FormCtx.Provider>
  );
}

/** Form-level error / success message. */
export function FormMessage({ successFallback }: { successFallback?: string }) {
  const { state } = useFormCtx();
  if (state.status === "error") {
    if (state.code === "PLAN_LIMIT") {
      const d = state.details as { limit?: UpgradeTrigger; feature?: UpgradeTrigger; plan?: string } | undefined;
      const trigger = d?.limit ?? d?.feature;
      if (trigger) return <UpgradePrompt trigger={trigger} plan={d?.plan} />;
    }
    return <Alert tone="error">{state.fieldErrors?._form ?? state.message}</Alert>;
  }
  if (state.status === "success" && (state.message || successFallback)) {
    return <Alert tone="success">{state.message ?? successFallback}</Alert>;
  }
  return null;
}

export function SubmitButton({
  children,
  pendingText = "Čuvanje…",
  ...props
}: React.ComponentProps<typeof Button> & { pendingText?: string }) {
  const { pending } = useFormCtx();
  return (
    <Button type="submit" disabled={pending || props.disabled} aria-busy={pending} {...props}>
      {pending && <Loader2 className="animate-spin" aria-hidden />}
      {pending ? pendingText : children}
    </Button>
  );
}

// min-w-0: date and time inputs have a built-in minimum width; without it they overflow narrow grid columns.
const inputBase =
  "block w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:bg-slate-50 disabled:text-slate-500 aria-[invalid=true]:border-red-400";

/**
 * A field is three rows: label, control, hint. Inside a form grid it spans three rows of that grid and shares them
 * with the fields beside it (subgrid), so a label that wraps onto two lines, or a hint under only one field, does
 * not move its control out of line with its neighbours. The label sits at the bottom of the label row. Outside a
 * grid the rows simply stack. There is no row gap (an empty hint row would still add one): the label and the hint
 * carry the spacing instead.
 */
const fieldColumn = "row-span-3 grid min-w-0 grid-rows-subgrid content-start gap-y-0";
const fieldLabelArea = "flex items-end pb-1.5";
const fieldHint = "pt-1.5 text-xs";

export function FieldShell({
  id,
  label,
  hint,
  error,
  required,
  children,
  className,
}: {
  id: string;
  label?: React.ReactNode;
  hint?: React.ReactNode;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn(fieldColumn, className)}>
      {label && (
        <div className={fieldLabelArea}>
          <label htmlFor={id} className="block text-sm font-medium text-slate-700">
            {label}
            {required && <span className="ml-0.5 text-red-600" aria-hidden>*</span>}
          </label>
        </div>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} className={`${fieldHint} text-red-600`}>{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className={`${fieldHint} text-slate-500`}>{hint}</p>
      ) : null}
    </div>
  );
}

function useField(name: string) {
  const id = useId();
  const { state } = useFormCtx();
  const error = state.status === "error" ? state.fieldErrors?.[name] : undefined;
  return { id: `${id}-${name}`, error };
}

type BaseFieldProps = { name: string; label?: React.ReactNode; hint?: React.ReactNode; className?: string };

export function TextField({
  name, label, hint, className, required, ...input
}: BaseFieldProps & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name">) {
  const { id, error } = useField(name);
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <input
        id={id}
        name={name}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        aria-required={required}
        className={inputBase}
        {...input}
      />
    </FieldShell>
  );
}

export function TextAreaField({
  name, label, hint, className, required, rows = 3, ...input
}: BaseFieldProps & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "name">) {
  const { id, error } = useField(name);
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <textarea
        id={id}
        name={name}
        rows={rows}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={inputBase}
        {...input}
      />
    </FieldShell>
  );
}

export function SelectField({
  name, label, hint, className, required, options, placeholder, ...input
}: BaseFieldProps & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "name"> & {
  options: Array<{ value: string; label: string; disabled?: boolean }>;
  placeholder?: string;
}) {
  const { id, error } = useField(name);
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <select
        id={id}
        name={name}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={inputBase}
        {...input}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>
        ))}
      </select>
    </FieldShell>
  );
}

export function CheckboxField({
  name, label, hint, className, ...input
}: BaseFieldProps & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name" | "type">) {
  const { id, error } = useField(name);
  return (
    <div className={cn("flex items-start gap-2.5", className)}>
      <input
        id={id}
        type="checkbox"
        name={name}
        className="mt-0.5 size-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
        aria-invalid={!!error}
        {...input}
      />
      <div>
        <label htmlFor={id} className="text-sm text-slate-800">{label}</label>
        {hint && <p className="text-xs text-slate-500">{hint}</p>}
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
    </div>
  );
}

export { inputBase, fieldColumn, fieldLabelArea, fieldHint };
