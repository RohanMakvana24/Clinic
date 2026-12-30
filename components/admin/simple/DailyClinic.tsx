"use client";
import { WaitingRoom } from "./WaitingRoom";
import { ClinicSettings } from "./ClinicSettings";
import { Medicines } from "./Medicines";
import { CaseEntry, CasePrint, type Intake } from "./CaseEntry";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  Clock,
  Stethoscope,
  Pill,
  CalendarCheck,
  Receipt,
  Wallet,
  ChartColumn,
  Settings,
  LogOut,
  Plus,
  ArrowRight,
  Printer,
} from "lucide-react";
import {
  mobileMatches,
  dailyAccess,
  dailyPages,
  type DailyPage,
} from "@/lib/simple-clinic";
import { useRole } from "../management/Roles";
import { changeWorkspace } from "./Mode";
import { useClinicStore } from "../ClinicStoreProvider";
import { useAdminActions } from "../actions/AdminActionsProvider";
import {
  getKolkataDateISO,
  isTokenOnDate,
  sortQueueTokens,
} from "@/lib/admin-queue";
import {
  getSessionFromTime,
  resolveBookingSource,
} from "@/lib/admin-appointments";
import { OnlineRequestReviewDrawer } from "../appointments/OnlineRequestReviewDrawer";
import type {
  Appointment,
  Patient,
  QueueToken,
  ClinicStoreState as Store,
} from "@/lib/admin-types";
import { money } from "@/lib/admin-pharmacy";
import { summarize } from "@/lib/admin-reports";
import { PatientList, PatientRecord } from "./PatientRecords";
import { Consultation } from "./Consultation";
import { VisitBill, Bills, NewBill } from "./Bills";
import "./daily.css";
const pages = {
  dashboard: ["Dashboard", LayoutDashboard],
  appointments: ["Appointments", CalendarDays],
  patients: ["Patients", Users],
  queue: ["Live queue", Clock],
  "doctor-desk": ["Consultation", Stethoscope],
  medicines: ["Medicines", Pill],
  "follow-ups": ["Follow-ups", CalendarCheck],
  billing: ["Billing", Receipt],
  expenses: ["Expenses", Wallet],
  reports: ["Reports", ChartColumn],
  settings: ["Settings", Settings],
} as const;
export function DailyClinic({
  children,
  logout,
}: {
  children: ReactNode;
  logout: () => void;
}) {
  const role = useRole(),
    path = usePathname()
      .replace(/^\/admin\//, "")
      .replace(/\/$/, "");
  const { state } = useClinicStore();
  const nurse = role === "Receptionist";
  const page =
    path === "calendar" || path === "appointments/calendar"
      ? "appointments"
      : path;
  if (!state) return <p className="p-8">Loading clinic…</p>;
  const allowed = dailyAccess(role, page);
  const daily = dailyPages.find((k) => k === page);
  return (
    <div className="daily-shell">
      <aside className="daily-side admin-print-hidden">
        <div className="daily-brand">
          <Image
            src="/images/aastha-clinic-icon.png"
            width={40}
            height={40}
            alt=""
          />
          <div>
            <b>{state.doctor.clinicName}</b>
            <small>Clinic management</small>
          </div>
        </div>
        <nav aria-label="Daily tasks">
          {dailyPages
            .filter((k) => dailyAccess(role, k))
            .map((k) => {
              const [title, Icon] = pages[k];
              return (
                <Link
                  href={"/admin/" + k}
                  prefetch={false}
                  key={k}
                  aria-current={page === k ? "page" : undefined}
                >
                  <Icon size={17} />
                  {title}
                </Link>
              );
            })}
        </nav>
      </aside>
      <div className="daily-main">
        <div className="daily-top admin-print-hidden">
          <b>{nurse ? "Nurse desk" : state.doctor.name}</b>
          <div className="flex items-center gap-3">
            <label>
              Role{" "}
              <select
                aria-label="Clinic role"
                value={nurse ? "Nurse" : "Doctor"}
                onChange={(e) =>
                  changeWorkspace(false, e.target.value === "Nurse")
                }
              >
                <option>Doctor</option>
                <option>Nurse</option>
              </select>
            </label>
            <button onClick={logout} aria-label="Sign out">
              <LogOut size={17} />
            </button>
          </div>
        </div>
        <main className="mx-auto w-full max-w-[1200px] px-4 py-6 md:p-8">
          {!allowed ? (
            <div className="ph">
              <section>
                <h2>This page is hidden in simple view</h2>
                <p>Return to your daily tasks to continue.</p>
                <Link href="/admin/dashboard">Dashboard</Link>
              </section>
            </div>
          ) : !daily || daily === "expenses" || daily === "reports" ? (
            children
          ) : (
            <Workspace key={daily} state={state} nurse={nurse} page={daily} />
          )}
        </main>
      </div>
    </div>
  );
}
function Workspace({
  state: s,
  nurse,
  page,
}: {
  state: Store;
  nurse: boolean;
  page: DailyPage;
}) {
  const router = useRouter(),
    { actions } = useClinicStore(),
    { openPrintCenter, notify } = useAdminActions();
  const today = getKolkataDateISO();
  const [day, setDay] = useState(today),
    [query, setQuery] = useState(""),
    [review, setReview] = useState(""),
    [bill, setBill] = useState(""),
    [profile, setProfile] = useState("");
  const [requests, showRequests] = useState(false);
  const patient = (id: string) => s.patients.find((p) => p.id === id);
  const active = s.patients.filter((p) => p.status === "Active");
  const tokens = sortQueueTokens(
    s.queueTokens.filter(
      (t) =>
        isTokenOnDate(t, today) &&
        ["Waiting", "Called", "In Consultation"].includes(t.status),
    ),
  );
  const current =
    tokens.find((t) => t.status === "In Consultation") ??
    tokens.find((t) => t.status === "Called");
  const pending = s.appointments.filter((a) => a.status === "Requested");
  const appts = s.appointments
    .filter((a) => a.date === day)
    .sort((a, b) => a.time.localeCompare(b.time));
  const match = (...values: string[]) =>
    values.join(" ").toLowerCase().includes(query.trim().toLowerCase());
  const follow = s.followUps
    .filter((f) => !["Completed", "Cancelled"].includes(f.status))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const selected = s.appointments.find((a) => a.id === review);
  const token = s.queueTokens.find((t) => t.appointmentId === review);
  const person = patient(profile);
  const dashboard = page === "dashboard";
  const desk = page === "doctor-desk";
  const [entry, setEntry] = useState<Intake>();
  const [summary, setSummary] = useState<{ ids: string[]; rx: string }>();
  const [paper, setPaper] = useState("");
  function checkIn(p: Patient, a?: Appointment) {
    const prior = tokens.find((t) => t.patientId === p.id);
    if (prior && !nurse) return start(prior);
    if (prior)
      return notify("Already in queue · Token " + prior.tokenNumber, "info");
    if (!a) {
      a = s.appointments.find(
        (row) =>
          row.patientId === p.id &&
          row.date === today &&
          ["Scheduled", "Confirmed", "Checked In"].includes(row.status),
      );
    }
    setEntry({
      patient: p,
      appointment: a,
      preferredCase: page === "patients" ? query.trim() : "",
    });
    setProfile("");
  }
  function start(t: QueueToken) {
    if (current && current.id !== t.id)
      return notify("Finish the current visit first.", "info");
    const result = actions.startConsultation(t.id);
    if (!result.ok)
      return notify(result.error || "Cannot start visit", "error");
    router.push("/admin/doctor-desk");
  }
  const [selectedSeat, setSelectedSeat] = useState("");
  function selectSeat(id: string) {
    setSelectedSeat(id);
    const row = document.getElementById("queue-" + id);
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: "nearest" });
  }
  function queueRow(t: QueueToken) {
    const visit = s.consultationVisits?.find((v) => v.queueTokenId === t.id);

    return (
      <div
        className={
          "queue-item" + (selectedSeat === t.id ? " selected-queue-row" : "")
        }
        id={"queue-" + t.id}
        tabIndex={-1}
        key={t.id}
      >
        <div className="queue-item-person">
          <span
            className="queue-item-token"
            aria-label={"Token " + t.tokenNumber}
          >
            {String(t.tokenNumber).padStart(3, "0")}
          </span>
          <div>
            <b>{t.patientName}</b>
            {visit && <small>{visit.caseNumber}</small>}
          </div>
        </div>
        <span className="queue-item-status" data-status={t.status}>
          {t.status}
        </span>
        <div className="ph-actions queue-item-actions">
          {visit && (
            <button onClick={() => setPaper(visit.id)}>Case paper</button>
          )}
          <button
            onClick={() =>
              openPrintCenter({ docType: "token-slip", tokenId: t.id })
            }
          >
            <Printer size={14} /> Token
          </button>
          {!nurse && (!current || current.id === t.id) && (
            <button className="primary" onClick={() => start(t)}>
              {t.status === "In Consultation" ? "Resume" : "Start visit"}
            </button>
          )}
        </div>
      </div>
    );
  }
  function booking(a: Appointment) {
    const p = patient(a.patientId);
    return (
      <div key={a.id} className="daily-row">
        <div>
          <b>{a.patientName}</b>
          <small>
            {a.date} · {a.time} · {a.status} · {a.type}
          </small>
        </div>
        <div className="ph-actions">
          {a.status === "Requested" || !p ? (
            <button className="primary" onClick={() => setReview(a.id)}>
              Review request
            </button>
          ) : (
            <>
              {["Scheduled", "Confirmed", "Checked In"].includes(a.status) &&
                a.date === today && (
                  <button className="primary" onClick={() => checkIn(p, a)}>
                    Open case
                  </button>
                )}

              <button
                onClick={() =>
                  openPrintCenter({
                    docType: "appointment-slip",
                    appointmentId: a.id,
                  })
                }
              >
                Print slip
              </button>
            </>
          )}
        </div>
      </div>
    );
  }
  const reg = (
    <button className="primary" onClick={() => setEntry({})}>
      <Plus size={15} />
      New case
    </button>
  );

  const charge = (
    <button onClick={() => setBill("new")}>
      <Receipt size={15} />
      Create bill
    </button>
  );
  const search = (
    <input
      type="search"
      aria-label="Search records"
      placeholder="Name, ID, case no. or mobile"
      value={query}
      onChange={(e) => setQuery(e.target.value)}
    />
  );
  const caseMatches = new Set(
    query.trim()
      ? s.clinicalCases
          ?.filter((c) => match(c.caseNumber))
          .map((c) => c.patientId)
      : [],
  );
  const patients = active.filter(
    (p) =>
      match(p.name, p.phone, p.id) ||
      caseMatches.has(p.id) ||
      mobileMatches(p.phone, query),
  );
  const list = (requests ? pending : appts).filter((a) =>
    match(
      a.patientName,
      a.patientId,
      a.patientPhoneRaw || patient(a.patientId)?.phone || "",
    ),
  );
  const dues = (s.billingInvoices ?? [])
    .filter((i) => !["Cancelled", "Draft"].includes(i.lifecycleStatus))
    .reduce((n, i) => n + i.balanceDuePaise, 0);
  const stats = dashboard ? summarize(s, { from: today, to: today }) : null;
  const activePatient = current && patient(current.patientId);
  const due = follow.filter((f) => f.dueDate <= today);
  const done = (s.digitalPrescriptions ?? []).filter(
    (rx) => rx.date === today && ["Finalized", "Revised"].includes(rx.status),
  );
  return (
    <div className="ph daily">
      {summary && (
        <VisitBill
          state={s}
          ids={summary.ids}
          close={() => {
            setSummary(undefined);
            router.push("/admin/queue");
          }}
          prescription={summary.rx}
        />
      )}
      {entry && (
        <CaseEntry
          direct={!nurse && current?.status !== "In Consultation"}
          entry={entry}
          state={s}
          close={() => setEntry(undefined)}
          saved={(id) => {
            if (!nurse && current?.status !== "In Consultation") {
              setEntry(undefined);
              router.push("/admin/doctor-desk");
              return;
            }
            setEntry(undefined);
            setPaper(id);
            notify("Case saved · Added to queue");
          }}
        />
      )}
      {paper && <CasePrint id={paper} state={s} close={() => setPaper("")} />}
      <header>
        <div>
          <small>
            {new Date(today).toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </small>
          <h1>
            {dashboard
              ? nurse
                ? "Reception today"
                : "Today at the clinic"
              : pages[page][0]}
          </h1>
        </div>
        <div className="ph-actions">
          {(dashboard || desk || page === "patients" || page === "queue") &&
            reg}
          {(dashboard || desk || page === "queue") && (
            <Link href="/admin/patients">Old patient</Link>
          )}

          {((dashboard && nurse) || page === "billing") && charge}
          {dashboard && !nurse && current && (
            <Link className="primary" href="/admin/doctor-desk">
              Resume visit <ArrowRight size={15} />
            </Link>
          )}
        </div>
      </header>
      {stats && (
        <>
          <div className="daily-stats">
            {(
              [
                ["Patients seen", stats.visits, "patients"],
                ["Appointments", appts.length, "appointments"],
                [
                  "Waiting",
                  tokens.filter((t) => t.status === "Waiting").length,
                  "queue",
                ],
                ["Follow-ups due", due.length, "follow-ups"],
                ...(!nurse
                  ? [["Collected today", money(stats.net), "billing"]]
                  : []),
                ["Total dues", money(dues), "billing"],
              ] as const
            ).map(([title, value, href]) => (
              <Link key={title} href={"/admin/" + href}>
                <small>{title}</small>
                <strong>{value}</strong>
              </Link>
            ))}
          </div>
          {pending.length > 0 && (
            <section>
              <header>
                <h2>Online requests · {pending.length}</h2>
                <Link href="/admin/appointments">All appointments</Link>
              </header>
              {pending.slice(0, 3).map(booking)}
            </section>
          )}
        </>
      )}
      {page === "queue" && (
        <WaitingRoom
          tokens={tokens}
          selected={selectedSeat}
          select={selectSeat}
        />
      )}
      {(page === "queue" || dashboard || desk) &&
        !(desk && current?.status === "In Consultation" && activePatient) && (
          <section>
            <header>
              <div className="queue-list-title">
                <h2>Patient queue</h2>
                <span>{tokens.length}</span>
              </div>
              <button type="button" onClick={() => setEntry({})}>
                <Plus size={15} aria-hidden /> Add walk-in
              </button>
            </header>
            {!tokens.length && (
              <p>
                No patients waiting. Open a new case or select an old patient.
              </p>
            )}
            {current && queueRow(current)}
            {tokens.filter((t) => t.id !== current?.id).map(queueRow)}
          </section>
        )}
      {desk && current?.status === "In Consultation" && activePatient && (
        <Consultation
          onBill={(ids, rx) => setSummary({ ids, rx })}
          key={current.id}
          state={s}
          token={current}
          patient={activePatient}
        />
      )}
      {page === "appointments" && (
        <section>
          <header>
            <div className="ph-actions">
              <button
                className={requests ? "" : "primary"}
                onClick={() => showRequests(false)}
              >
                By date
              </button>
              <button
                className={requests ? "primary" : ""}
                onClick={() => showRequests(true)}
              >
                Requests ({pending.length})
              </button>
              {!requests && (
                <input
                  type="date"
                  aria-label="Appointment date"
                  value={day}
                  onChange={(e) => setDay(e.target.value)}
                />
              )}
            </div>
            {search}
          </header>
          {list.map(booking)}
          {!list.length && <p>No matching appointments.</p>}
        </section>
      )}
      {page === "patients" && (
        <PatientList
          patients={patients}
          search={
            <>
              {search}
              {/^\d{10}$/.test(query.trim()) && (
                <small>
                  Mobile numbers are masked. Verify the patient name and ID.
                </small>
              )}
            </>
          }
          hasQuery={!!query.trim()}
          view={setProfile}
          open={(p) => checkIn(p)}
          create={() => setEntry({})}
        />
      )}
      {person && (
        <PatientRecord
          p={person}
          state={s}
          nurse={nurse}
          close={() => setProfile("")}
          open={() => {
            setProfile("");
            checkIn(person);
          }}
          bill={() => {
            setProfile("");
            setBill(person.id);
          }}
          print={(id) => {
            setProfile("");
            setPaper(id);
          }}
        />
      )}
      {page === "follow-ups" && (
        <section>
          <header>
            <h2>Open follow-ups</h2>
            {search}
          </header>
          {follow
            .filter((f) =>
              match(
                f.patientName,
                f.patientId,
                patient(f.patientId)?.phone || "",
              ),
            )
            .map((f) => (
              <div className="daily-row" key={f.id}>
                <div>
                  <b>{f.patientName}</b>
                  <small>
                    {f.dueDate} ·{" "}
                    {f.dueDate < today
                      ? "Overdue"
                      : f.dueDate === today
                        ? "Today"
                        : "Upcoming"}{" "}
                    · {patient(f.patientId)?.phone}
                  </small>
                </div>
                <div className="ph-actions">
                  <button
                    onClick={() =>
                      actions.updateFollowUpWorkflow(f.id, "Completed")
                    }
                  >
                    Mark done
                  </button>
                </div>
              </div>
            ))}
          {!follow.length && <p>No open follow-ups.</p>}
        </section>
      )}
      {(dashboard || page === "billing") && done.length > 0 && (
        <section>
          <details open={dashboard}>
            <summary className="cursor-pointer font-semibold">
              Today’s prescriptions ({done.length})
            </summary>
            {done.map((rx) => (
              <div key={rx.id} className="daily-row">
                <b>{rx.patientName}</b>
                <Link href={"/admin/prescriptions/" + rx.id + "/print"}>
                  Print prescription
                </Link>
              </div>
            ))}
          </details>
        </section>
      )}
      {page === "medicines" && <Medicines state={s} />}
      {page === "billing" && <Bills state={s} />}
      {bill && (
        <NewBill
          patients={active}
          initial={bill === "new" ? "" : bill}
          close={() => setBill("")}
        />
      )}
      {page === "settings" && <ClinicSettings state={s} />}
      {selected && (
        <OnlineRequestReviewDrawer
          appointment={{
            ...selected,
            patient: patient(selected.patientId) ?? null,
            patientPhone:
              selected.patientPhoneRaw ||
              patient(selected.patientId)?.phone ||
              "—",
            sourceResolved: resolveBookingSource(selected),
            sessionResolved: getSessionFromTime(selected.time),
            token: token ?? null,
            tokenNumber: token?.tokenNumber ?? null,
          }}
          onClose={() => setReview("")}
          onNotify={notify}
        />
      )}
    </div>
  );
}
