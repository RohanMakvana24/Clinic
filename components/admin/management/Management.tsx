"use client";
import { useState } from "react";
import Link from "next/link";
import {
  Users,
  Settings,
  History,
  Globe,
  UserRound,
  ArrowUpRight,
} from "lucide-react";
import { PageHeader } from "../PageHeader";
import { useClinicStore } from "../ClinicStoreProvider";
import { RolePicker } from "./Roles";
import { Dialog } from "../pharmacy/Controls";
import { clinicDay } from "@/lib/admin-pharmacy";
import { localDay } from "@/lib/admin-reports";
import { resetDemoData } from "@/lib/admin-store";
import type { StaffMember, Doctor, ClinicStoreState } from "@/lib/admin-types";
import { Website } from "./Website";
const pages = {
  staff: [
    Users,
    "Staff & roles",
    "Manage the team and preview each workspace.",
  ],
  settings: [
    Settings,
    "Clinic settings",
    "Schedule, service charges and document defaults.",
  ],
  profile: [
    UserRound,
    "My profile",
    "Doctor · Administrator · Changes apply to this demo workspace.",
  ],
  "activity-logs": [
    History,
    "Activity logs",
    "Search recorded changes by actor, action or reference. Times in IST.",
  ],
  website: [
    Globe,
    "Website preview",
    "Edit a browser-only draft and review the booking schedule.",
  ],
} as const;
const profileFields = {
  name: "Full name",
  email: "Email",
  phone: "Phone",
  degree: "Degree",
  specialization: "Specialization",
  registrationNo: "Registration number",
  clinicName: "Clinic name",
  city: "City",
};
function Editor({
  person,
  close,
  done,
}: {
  person: StaffMember | Doctor | "new";
  close: () => void;
  done: () => void;
}) {
  const { actions } = useClinicStore();
  const staff = person === "new" || "shift" in person;
  const [error, fail] = useState("");
  return (
    <Dialog title={staff ? "Team member" : "Edit profile"} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fields = Object.fromEntries(
            Array.from(new FormData(e.currentTarget), ([k, v]) => [
              k,
              String(v).trim(),
            ]),
          );
          if (Object.values(fields).some((v) => !v))
            return fail("Complete all fields.");
          if (
            (person === "new" || fields.phone !== person.phone) &&
            !/^\+?\d{7,15}$/.test(fields.phone.replace(/[ ()-]/g, ""))
          )
            return fail("Enter a valid phone number.");
          if (!staff) actions.saveDoctorProfile(fields);
          else if (person === "new")
            actions.createStaff({ ...fields, joinedDate: clinicDay() } as Omit<
              StaffMember,
              "id"
            >);
          else actions.updateStaff(person.id, fields);
          done();
        }}
      >
        <div className="ph-fields">
          {Object.entries(profileFields)
            .filter(([k]) => !staff || ["name", "phone", "email"].includes(k))
            .map(([k, label]) => (
              <label key={k}>
                {label}
                <input
                  name={k}
                  required
                  maxLength={100}
                  type={k === "email" ? "email" : "text"}
                  defaultValue={
                    person === "new" ? "" : person[k as keyof typeof person]
                  }
                />
              </label>
            ))}
          {staff &&
            Object.entries({
              role: [
                "Receptionist",
                "Pharmacist",
                "Doctor",
                "Dispenser",
                "Clinic Assistant",
              ],
              shift: ["Morning", "Evening", "Full Day"],
              status: ["Active", "On Leave"],
            }).map(([k, list]) => (
              <label key={k} className="capitalize">
                {k}
                <select
                  name={k}
                  defaultValue={
                    person === "new"
                      ? undefined
                      : person[k as keyof StaffMember]
                  }
                >
                  {list.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            ))}
        </div>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button className="primary">Save changes</button>
        </footer>
      </form>
    </Dialog>
  );
}
function Team({
  state,
  profile,
}: {
  state: ClinicStoreState;
  profile: boolean;
}) {
  const [person, edit] = useState<StaffMember | Doctor | "new">();
  const [saved, notify] = useState(false);
  return (
    <>
      {saved && <p role="status">Changes saved</p>}
      {profile ? (
        <section>
          <header>
            <h2>{state.doctor.name}</h2>
            <button onClick={() => edit(state.doctor)}>Edit profile</button>
          </header>
          <dl className="grid gap-5 sm:grid-cols-2">
            {Object.entries(profileFields).map(([k, label]) => (
              <div key={k}>
                <dt>
                  <small>{label}</small>
                </dt>
                <dd>{state.doctor[k as keyof Doctor]}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : (
        <>
          <section>
            <header>
              <RolePicker />
              <button className="primary" onClick={() => edit("new")}>
                Add staff
              </button>
            </header>
            <p>
              Demo only · The role switch changes this tab, independent of staff
              records. It does not secure data.
            </p>
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                ["Doctor", "All modules, clinical records and print center"],
                [
                  "Receptionist",
                  "Find appointments, check in, issue tokens and print slips",
                ],
                [
                  "Pharmacist",
                  "Dispensing, inventory, suppliers, purchases and stock prints",
                ],
              ].map(([label, text]) => (
                <div key={label} className="rounded-xl bg-[#eff7f4] p-4">
                  <b>{label}</b>
                  <p>{text}</p>
                </div>
              ))}
            </div>
          </section>
          <section>
            <header>
              <h2>{state.doctor.name} · Doctor</h2>
              <Link href="/admin/profile">Profile</Link>
            </header>
            {state.staff.map((s) => (
              <header key={s.id} className="border-t border-slate-100 pt-4">
                <div>
                  <b>
                    {s.name} · {s.role}
                  </b>
                  <p>
                    {s.phone} · {s.email}
                  </p>
                  <small>
                    {s.shift} · {s.status}
                  </small>
                </div>
                <button onClick={() => edit(s)}>Edit</button>
              </header>
            ))}
          </section>
        </>
      )}
      {person && (
        <Editor
          person={person}
          close={() => edit(undefined)}
          done={() => {
            edit(undefined);
            notify(true);
          }}
        />
      )}
    </>
  );
}
function Logs({ state }: { state: ClinicStoreState }) {
  const [query, set] = useState(""),
    [type, filter] = useState(""),
    [date, choose] = useState("");
  const rows = state.activityLogs.filter(
    (x) =>
      (!type || type === x.entityType) &&
      (!date || localDay(x.createdAt) === date) &&
      [x.actor, x.details, x.entityId, x.action]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  return (
    <section>
      <header>
        <input
          value={query}
          aria-label="Search activity"
          placeholder="Search activity"
          onChange={(e) => set(e.target.value)}
        />
        <select
          value={type}
          aria-label="Entity"
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">All modules</option>
          {[...new Set(state.activityLogs.map((x) => x.entityType))]
            .sort()
            .map((x) => (
              <option key={x}>{x}</option>
            ))}
        </select>
        <input
          aria-label="Activity date"
          type="date"
          value={date}
          onChange={(e) => choose(e.target.value)}
        />
        <button
          onClick={() => {
            set("");
            filter("");
            choose("");
          }}
        >
          Clear filters
        </button>
      </header>
      <p>{rows.length} matching events</p>
      {rows.map((x) => (
        <div className="border-t border-slate-100 py-3" key={x.id}>
          <b>{x.action}</b> · {x.entityType} · {x.entityId}
          <p>{x.details}</p>
          <small>
            {x.actor} ·{" "}
            {new Date(x.createdAt).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
            })}
          </small>
        </div>
      ))}
    </section>
  );
}
function Preferences() {
  const [confirm, ask] = useState(false),
    [message, notify] = useState("");
  return (
    <>
      <div className="grid gap-x-4 sm:grid-cols-2">
        {Object.entries({
          "settings/availability": "Clinic hours & booking slots",
          "billing/services": "Fees & service charges",
          "billing/settings": "Numbering & payment preferences",
          "print-templates": "Print layouts & defaults",
          profile: "Doctor profile",
          staff: "Staff & roles",
          website: "Website preview",
          "activity-logs": "Activity history",
        }).map(([url, label]) => (
          <section key={url}>
            <Link href={"/admin/" + url}>
              {label}
              <ArrowUpRight size={16} />
            </Link>
          </section>
        ))}
      </div>
      <section>
        <h2>Reset demo records</h2>
        <p>
          Replace this browser’s clinic register, staff, profile, billing and
          stock with sample records. Separate schedules, website drafts,
          uploaded files and login stay on this device.
        </p>
        <button onClick={() => ask(true)}>Reset demo records</button>
        {message && <p role="status">{message}</p>}
      </section>
      {confirm && (
        <Dialog
          title="Replace all clinic demo records?"
          close={() => ask(false)}
        >
          <p>
            This clears your changes to the register and removes document links.
            You cannot undo this.
          </p>
          <footer>
            <button onClick={() => ask(false)}>Cancel</button>
            <button
              onClick={() => {
                try {
                  resetDemoData();
                  notify("Sample records restored.");
                } catch {
                  notify("Could not restore records. Check browser storage.");
                }
                ask(false);
              }}
            >
              Confirm reset
            </button>
          </footer>
        </Dialog>
      )}
    </>
  );
}
export function Management({ view }: { view: keyof typeof pages }) {
  const { state } = useClinicStore();
  const [icon, title, description] = pages[view];
  return (
    <div className="ph">
      <PageHeader {...{ icon, title, description }} />
      {!state ? (
        <p>Loading…</p>
      ) : view === "website" ? (
        <Website />
      ) : view === "settings" ? (
        <Preferences />
      ) : view === "activity-logs" ? (
        <Logs state={state} />
      ) : (
        <Team state={state} profile={view === "profile"} />
      )}
    </div>
  );
}
