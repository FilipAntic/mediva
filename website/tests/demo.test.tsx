import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { renderWithIntl } from "./render";
import { buildDemo, demoDay, PATIENTS, PRICES } from "@/components/demo/data";
import { Odontogram } from "@/components/demo/odontogram";
import { VoiceDemo } from "@/components/demo/voice";
import { Insights } from "@/components/demo/insights";
import { Calendar } from "@/components/demo/calendar";
import { formatMoney } from "@/lib/format";

const TODAY = "2026-12-02"; // a Wednesday
const data = buildDemo(TODAY);

describe("demo dataset", () => {
  it("is deterministic and fully fictional", () => {
    expect(buildDemo(TODAY)).toEqual(data);
    expect(PATIENTS.every((p) => /^06\d 000 \d{4}$/.test(p.phone))).toBe(true); // clearly fake numbers
  });
  it("weekends show the next working day", () => {
    expect(demoDay("2026-11-29")).toBe("2026-11-30"); // Sunday → Monday
    expect(demoDay("2026-11-28")).toBe("2026-11-30"); // Saturday → Monday
    expect(demoDay(TODAY)).toBe(TODAY);
  });
  it("charges equal prices of completed treatments", () => {
    for (const t of data.treatments) expect(t.price).toBe(PRICES[t.procedure]);
  });
});

describe("odontogram", () => {
  it("selecting a tooth shows its state and details (not only colour)", () => {
    renderWithIntl(<Odontogram data={data} patientId="pt1" />);
    fireEvent.click(screen.getByRole("button", { name: "Zub 24: Karijes" }));
    expect(screen.getByRole("button", { name: "Zub 24: Karijes" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Karijes na mezijalnoj površini. Planirana plomba.")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Zub \d\d:/ })).toHaveLength(32);
  });
});

describe("voice dictation simulation", () => {
  it("runs transcript → draft → editable fields → approval without any microphone", () => {
    vi.useFakeTimers();
    const getUserMedia = vi.fn();
    Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia }, configurable: true });
    renderWithIntl(<VoiceDemo />, "en");
    fireEvent.click(screen.getByRole("button", { name: "Start the dictation simulation" }));
    act(() => { vi.advanceTimersByTime(8000); });
    expect(screen.getByText(/Pacijent, zub trideset šest/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Generate draft" }));
    act(() => { vi.advanceTimersByTime(1500); });
    const tooth = screen.getByLabelText("Tooth") as HTMLInputElement;
    expect(tooth.value).toBe("36");
    fireEvent.change(tooth, { target: { value: "37" } });
    expect(tooth.value).toBe("37");
    fireEvent.click(screen.getByRole("button", { name: "Approve and sign" }));
    expect(screen.getByText("The note would now be signed")).toBeInTheDocument();
    expect(getUserMedia).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});

describe("business insights", () => {
  it("answers are computed from the dataset", () => {
    renderWithIntl(<Insights data={data} />, "en");
    const month = TODAY.slice(0, 7);
    const pays = data.payments.filter((p) => p.date.startsWith(month) && p.date <= TODAY);
    const total = pays.reduce((s, p) => s + p.amount, 0);
    expect(screen.getByText(`This month, ${formatMoney("en", total)} was collected across ${pays.length} payments.`.replace(/\s+/g, " "))).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Which follow-ups are pending?" }));
    expect(screen.getByText(`${data.followUps.length} follow-up tasks are pending:`)).toBeInTheDocument();
  });
});

describe("calendar", () => {
  it("opens an appointment detail dialog and switches day/week views", () => {
    const onOpen = vi.fn();
    renderWithIntl(<Calendar data={data} onOpenPatient={onOpen} />);
    const first = data.appointments.filter((a) => a.date === TODAY).sort((a, b) => a.time.localeCompare(b.time))[0];
    const p = PATIENTS.find((x) => x.id === first.patientId)!;
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`${first.time} · ${p.first} ${p.last}`) }));
    const dialog = screen.getByRole("dialog", { name: "Detalji termina" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Otvori karton" }));
    expect(onOpen).toHaveBeenCalledWith(first.patientId);
    fireEvent.click(screen.getByRole("radio", { name: "Nedelja" }));
    expect(screen.getByRole("radio", { name: "Nedelja" })).toHaveAttribute("aria-checked", "true");
  });
});
