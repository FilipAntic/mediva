"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Clock, Loader2, Search, UserPlus, X } from "lucide-react";
import {
  ActionForm, CheckboxField, FieldShell, FormMessage, SelectField, SubmitButton, TextAreaField, inputBase, useFormCtx,
} from "@/components/form";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import type { ActionState } from "@/lib/action-state";
import { cn } from "@/lib/utils";
import { searchPatientsAction } from "../patients/actions";
import { findSlotsAction } from "./actions";
import { QuickAddPatient } from "./quick-add-patient";

type Option = { id: string; name: string; active: boolean };
export type PatientOption = { id: string; label: string; sub?: string };

export interface AppointmentFormProps {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  mode: "create" | "edit";
  appointmentId?: string;
  providers: Option[];
  resources: (Option & { locationId: string })[];
  locations: Option[];
  types: (Option & { defaultDurationMin: number })[];
  allowDoubleBooking: boolean;
  cancelHref: string;
  initial: {
    patient: PatientOption | null;
    providerId: string;
    resourceId: string;
    locationId: string;
    appointmentTypeId: string;
    date: string;
    startTime: string;
    durationMin: number;
    notes: string;
  };
}

/** Patient search with debounce; selected patient is submitted as hidden `patientId`. */
function PatientPicker({ initial, locked }: { initial: PatientOption | null; locked?: boolean }) {
  const id = useId();
  const { state } = useFormCtx();
  const error = state.status === "error" ? state.fieldErrors?.patientId : undefined;
  const [selected, setSelected] = useState<PatientOption | null>(initial);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PatientOption[]>([]);
  const [open, setOpen] = useState(false);
  const [quickAdd, setQuickAdd] = useState(false);
  const [pending, startTransition] = useTransition();
  const reqId = useRef(0);
  const startQuickAdd = () => {
    setQuickAdd(true);
    setOpen(false);
  };

  useEffect(() => {
    if (q.trim().length < 2) return;
    const current = ++reqId.current;
    const timer = setTimeout(() => {
      startTransition(async () => {
        const rows = await searchPatientsAction(q);
        if (current === reqId.current) setResults(rows);
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);

  return (
    <FieldShell id={id} label="Pacijent" required error={error}>
      <input type="hidden" name="patientId" value={selected?.id ?? ""} />
      {selected ? (
        <div className="flex items-center justify-between rounded-lg border border-slate-300 bg-slate-50 px-3 py-2">
          <div className="text-sm">
            <p className="font-medium text-slate-900">{selected.label}</p>
            {selected.sub && <p className="text-xs text-slate-500">{selected.sub}</p>}
          </div>
          {!locked && (
            <button type="button" onClick={() => setSelected(null)} className="rounded p-1 text-slate-500 hover:bg-slate-200" aria-label="Promeni pacijenta">
              <X className="size-4" />
            </button>
          )}
        </div>
      ) : quickAdd ? (
        <QuickAddPatient
          query={q}
          onAdded={(p) => {
            setSelected(p);
            setQuickAdd(false);
            setQ("");
          }}
          onCancel={() => setQuickAdd(false)}
        />
      ) : (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            id={id}
            type="search"
            role="combobox"
            aria-expanded={open && results.length > 0}
            aria-controls={`${id}-list`}
            aria-invalid={!!error}
            autoComplete="off"
            placeholder="Ime, prezime, telefon ili broj kartona…"
            className={cn(inputBase, "pl-9")}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
          />
          {pending && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-slate-400" aria-hidden />}
          {open && q.trim().length >= 2 && (
            <ul id={`${id}-list`} role="listbox" className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
              {results.length === 0 && !pending && <li className="px-3 py-2 text-sm text-slate-500">Nema pacijenta sa tim podacima.</li>}
              {results.map((r) => (
                <li key={r.id} role="option" aria-selected={false}>
                  <button
                    type="button"
                    className="w-full px-3 py-2 text-left hover:bg-teal-50"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setSelected(r);
                      setQ("");
                      setOpen(false);
                    }}
                  >
                    <span className="block text-sm font-medium text-slate-900">{r.label}</span>
                    {r.sub && <span className="block text-xs text-slate-500">{r.sub}</span>}
                  </button>
                </li>
              ))}
              {!pending && (
                <li className="border-t border-slate-100">
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium text-teal-700 hover:bg-teal-50"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={startQuickAdd}
                  >
                    <UserPlus className="size-4" aria-hidden /> Dodaj novog pacijenta
                  </button>
                </li>
              )}
            </ul>
          )}
        </div>
      )}
    </FieldShell>
  );
}

function ConflictNotice({ allowDoubleBooking }: { allowDoubleBooking: boolean }) {
  const { state } = useFormCtx();
  if (state.status !== "error" || state.code !== "CONFLICT") return null;
  const canOverride = allowDoubleBooking && state.details?.canOverride === true;
  return (
    <Alert tone="warning" title={state.message}>
      {canOverride ? (
        <CheckboxField name="allowOverlap" label="Svesno zakaži preklapanje (ordinacija dozvoljava dvostruko zakazivanje)" className="mt-2" />
      ) : (
        <p>Izaberite drugo vreme, doktora ili stolicu. Pomoć: „Prikaži slobodne termine”.</p>
      )}
    </Alert>
  );
}

export function AppointmentForm(props: AppointmentFormProps) {
  const { initial } = props;
  const [providerId, setProviderId] = useState(initial.providerId);
  const [resourceId, setResourceId] = useState(initial.resourceId);
  const [locationId, setLocationId] = useState(initial.locationId);
  const [typeId, setTypeId] = useState(initial.appointmentTypeId);
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.startTime);
  const [duration, setDuration] = useState(String(initial.durationMin));
  const durationTouched = useRef(props.mode === "edit");
  const [slotState, setSlots] = useState<{ key: string; loading: boolean; times: string[] | null; error?: string }>({ key: "", loading: false, times: null });
  // Suggestions are only valid for the inputs they were computed for.
  const slotKey = `${providerId}|${resourceId}|${locationId}|${date}|${duration}`;
  const slots = slotState.key === slotKey ? slotState : { key: slotKey, loading: false, times: null as string[] | null, error: undefined as string | undefined };

  const activeOrSelected = <T extends Option>(list: T[], selectedId: string) => list.filter((o) => o.active || o.id === selectedId);

  async function loadSlots() {
    if (!providerId || !date || !Number(duration)) {
      setSlots({ key: slotKey, loading: false, times: null, error: "Izaberite doktora, datum i trajanje." });
      return;
    }
    setSlots({ key: slotKey, loading: true, times: null });
    const r = await findSlotsAction({
      date, providerId, resourceId: resourceId || null, locationId, durationMin: Number(duration), excludeAppointmentId: props.appointmentId,
    });
    setSlots(r.ok ? { key: slotKey, loading: false, times: r.times } : { key: slotKey, loading: false, times: null, error: r.message });
  }

  return (
    <ActionForm action={props.action} className="space-y-6">
      <Card>
        <CardHeader title="Pacijent i doktor" />
        <CardBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <PatientPicker initial={initial.patient} locked={props.mode === "edit"} />
          </div>
          <SelectField
            name="providerId"
            label="Doktor"
            required
            value={providerId}
            onChange={(e) => setProviderId(e.target.value)}
            placeholder="Izaberite doktora"
            options={activeOrSelected(props.providers, initial.providerId).map((p) => ({ value: p.id, label: p.active ? p.name : `${p.name} (neaktivan)` }))}
          />
          <SelectField
            name="appointmentTypeId"
            label="Vrsta termina"
            value={typeId}
            onChange={(e) => {
              setTypeId(e.target.value);
              const t = props.types.find((x) => x.id === e.target.value);
              if (t && !durationTouched.current) setDuration(String(t.defaultDurationMin));
            }}
            placeholder="—"
            options={activeOrSelected(props.types, initial.appointmentTypeId).map((t) => ({ value: t.id, label: `${t.name} (${t.defaultDurationMin} min)` }))}
          />
          {activeOrSelected(props.locations, initial.locationId).length > 1 ? (
            <SelectField
              name="locationId"
              label="Lokacija"
              required
              value={locationId}
              onChange={(e) => {
                setLocationId(e.target.value);
                // A chair belongs to one location.
                if (props.resources.find((r) => r.id === resourceId)?.locationId !== e.target.value) setResourceId("");
              }}
              options={activeOrSelected(props.locations, initial.locationId).map((l) => ({ value: l.id, label: l.active ? l.name : `${l.name} (neaktivna)` }))}
            />
          ) : (
            <input type="hidden" name="locationId" value={locationId} />
          )}
          {props.resources.some((r) => r.locationId === locationId) && (
            <SelectField
              name="resourceId"
              label="Stolica / prostorija"
              value={resourceId}
              onChange={(e) => setResourceId(e.target.value)}
              placeholder="Bez stolice"
              options={activeOrSelected(props.resources, initial.resourceId).filter((r) => r.locationId === locationId).map((r) => ({ value: r.id, label: r.name }))}
            />
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Vreme" />
        <CardBody className="space-y-4">
          {/* minmax(0, …): date and time inputs have a built-in minimum width and would otherwise overflow the card. */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <TextInput name="date" label="Datum" type="date" required value={date} onChange={setDate} />
            <TextInput name="startTime" label="Početak" type="time" step={300} required value={time} onChange={setTime} />
            <TextInput
              name="durationMin"
              label="Trajanje (min)"
              type="number"
              min={5}
              max={720}
              step={5}
              required
              value={duration}
              onChange={(v) => {
                durationTouched.current = true;
                setDuration(v);
              }}
            />
          </div>
          <div>
            <Button variant="secondary" size="sm" onClick={loadSlots} disabled={slots.loading}>
              {slots.loading ? <Loader2 className="animate-spin" aria-hidden /> : <Clock aria-hidden />}
              Prikaži slobodne termine
            </Button>
            {slots.error && <p className="mt-2 text-sm text-red-600">{slots.error}</p>}
            {slots.times && (
              <div className="mt-3">
                {slots.times.length === 0 ? (
                  <p className="text-sm text-slate-500">Nema slobodnih termina tog dana u radnom vremenu.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Slobodni termini">
                    {slots.times.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setTime(s)}
                        className={cn(
                          "rounded-md border px-2.5 py-1 text-sm tabular-nums",
                          s === time ? "border-teal-700 bg-teal-700 text-white" : "border-slate-200 bg-white hover:border-teal-300 hover:bg-teal-50",
                        )}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          <TextAreaField name="notes" label="Napomena za termin" defaultValue={initial.notes} rows={2} hint="Organizaciona napomena (nije medicinski zapis)." />
        </CardBody>
      </Card>

      <ConflictNotice allowDoubleBooking={props.allowDoubleBooking} />
      <FormMessageExceptConflict />
      <div className="flex justify-end gap-2">
        <LinkButton href={props.cancelHref} variant="secondary">Otkaži</LinkButton>
        <SubmitButton>{props.mode === "create" ? "Zakaži termin" : "Sačuvaj izmene"}</SubmitButton>
      </div>
    </ActionForm>
  );
}

function FormMessageExceptConflict() {
  const { state } = useFormCtx();
  if (state.status === "error" && state.code === "CONFLICT") return null;
  return <FormMessage />;
}

function TextInput({
  name, label, value, onChange, required, ...rest
}: {
  name: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "name">) {
  const id = useId();
  const { state } = useFormCtx();
  const error = state.status === "error" ? state.fieldErrors?.[name] : undefined;
  return (
    <FieldShell id={id} label={label} required={required} error={error}>
      <input
        id={id}
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
        className={inputBase}
        {...rest}
      />
    </FieldShell>
  );
}
