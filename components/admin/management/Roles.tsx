"use client";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { roles, allowed, type Role } from "@/lib/admin-roles";
import { clinicDay } from "@/lib/admin-pharmacy";
import { getKolkataHHMM } from "@/lib/admin-queue";
import { useClinicStore } from "../ClinicStoreProvider";
import { Paper } from "../pharmacy/Controls";
import "../pharmacy/pharmacy.css";
const key = "aastha_demo_role";
function subscribe(cb: () => void) {
  window.addEventListener(key, cb);
  return () => window.removeEventListener(key, cb);
}
export function useRole() {
  return useSyncExternalStore(
    subscribe,
    () => roles.find((r) => r === sessionStorage.getItem(key)) ?? "Doctor",
    () => "Doctor" as Role,
  );
}
export function RolePicker() {
  const role = useRole(),
    router = useRouter();
  return (
    <label className="inline-flex flex-wrap items-center gap-2 text-sm font-medium text-emerald-900">
      Demo role
      <select
        className="rounded-lg border border-emerald-200 bg-white p-2"
        value={role}
        onChange={(e) => {
          const value = e.target.value;
          sessionStorage.setItem(key, value);
          window.dispatchEvent(new Event(key));
          router.replace(
            value === "Doctor"
              ? "/admin/staff"
              : value === "Receptionist"
                ? "/admin/appointments"
                : "/admin/pharmacy",
          );
        }}
      >
        {roles.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
}
export function StaffShell({
  children,
  logout,
}: {
  children: ReactNode;
  logout: () => void;
}) {
  const role = useRole(),
    path = usePathname();
  const reception = role === "Receptionist";
  return (
    <div className="admin-shell min-h-screen bg-[#f5f8f7]">
      <main className="ph mx-auto w-full max-w-6xl p-4 md:p-8">
        <header>
          <h2>Aastha Clinic · {role}</h2>
          <RolePicker />
          <button onClick={logout}>Sign out</button>
        </header>
        <p>
          Demo only · Simulated permissions in this tab. No access security.
        </p>
        <nav>
          {(reception
            ? ["appointments", "queue"]
            : [
                "pharmacy",
                "pharmacy/dispensing",
                "inventory",
                "suppliers",
                "purchases",
              ]
          ).map((x) => (
            <Link
              key={x}
              className="capitalize"
              href={"/admin/" + x}
              aria-current={path === "/admin/" + x ? "page" : undefined}
            >
              {x.split("/").pop()}
            </Link>
          ))}
        </nav>
        {!allowed(role, path) ? (
          <section>
            <h2>Unavailable in this demo role</h2>
            <p>Choose a workspace above or switch roles.</p>
          </section>
        ) : reception ? (
          <Reception queue={path.endsWith("/queue")} />
        ) : (
          children
        )}
      </main>
    </div>
  );
}
function Reception({ queue }: { queue: boolean }) {
  const { state, actions } = useClinicStore(),
    [query, set] = useState(""),
    [date, choose] = useState(clinicDay),
    [slip, print] = useState("");
  if (!state) return <p>Loading…</p>;
  const matches = (s: string) =>
    s.toLowerCase().includes(query.trim().toLowerCase());
  const tokens = state.queueTokens.filter(
    (t) => (t.dateISO ?? clinicDay()) === date,
  );
  const rows = state.appointments
    .filter((a) => a.date === date && matches(a.patientName + " " + a.id))
    .sort((a, b) => a.time.localeCompare(b.time));
  const selected = rows.find((a) => a.id === slip);
  const list = tokens.filter((t) =>
    matches(t.patientName + " " + t.tokenNumber),
  );
  return (
    <section>
      <header>
        <h2>{queue ? "Queue" : "Appointments"}</h2>
        <input
          aria-label="Date"
          type="date"
          value={date}
          onChange={(e) => choose(e.target.value)}
        />
        <input
          type="search"
          aria-label="Search reception"
          placeholder="Find patient or reference"
          value={query}
          onChange={(e) => set(e.target.value)}
        />
      </header>
      {queue
        ? list.map((t) => (
            <section key={t.id}>
              #{t.tokenNumber} · {t.patientName} · {t.status}
            </section>
          ))
        : rows.map((a) => (
            <section key={a.id}>
              <header>
                <b>
                  {a.time} · {a.patientName}
                </b>
                <small>
                  {a.id} · {a.status}
                </small>
                <div className="ph-actions">
                  {date === clinicDay() && a.status === "Confirmed" && (
                    <button
                      onClick={() =>
                        actions.updateAppointment(a.id, {
                          status: "Checked In",
                        })
                      }
                    >
                      Check in
                    </button>
                  )}
                  {date === clinicDay() &&
                    a.status === "Checked In" &&
                    !tokens.some((t) => t.appointmentId === a.id) && (
                      <button
                        onClick={() => {
                          const time = getKolkataHHMM();
                          actions.createQueueToken({
                            appointmentId: a.id,
                            patientId: a.patientId,
                            patientName: a.patientName,
                            checkedInAt: time,
                            session: time < "15:00" ? "Morning" : "Evening",
                            priority:
                              a.type === "Follow-up" ? "Follow-up" : "Normal",
                            status: "Waiting",
                          });
                        }}
                      >
                        Generate token
                      </button>
                    )}
                  <button onClick={() => print(a.id)}>Print slip</button>
                </div>
              </header>
            </section>
          ))}
      {!(queue ? list : rows).length && (
        <p>No matching records for this date.</p>
      )}
      {selected && (
        <Paper title="Appointment slip" close={() => print("")}>
          <p>
            {selected.id} · {selected.patientName}
          </p>
          <p>
            {selected.date} · {selected.time} · {selected.status}
          </p>
        </Paper>
      )}
    </section>
  );
}
