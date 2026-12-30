import { useState, type FormEvent } from "react";
import { useSimple } from "../simple/Mode";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useClinicStore } from "../ClinicStoreProvider";
import { Dialog } from "../pharmacy/Controls";
import { clinicDay, money, paise } from "@/lib/admin-pharmacy";
import { within, type Period } from "@/lib/admin-reports";
import type { Expense, ClinicStoreState } from "@/lib/admin-types";
import {
  validateUploadFile,
  saveDocumentBlob,
  getDocumentBlob,
  deleteDocumentBlob,
} from "@/lib/admin-doc-db";
import { Metrics, download } from "./Shared";
const categories = [
  "Clinic Rent",
  "Utilities",
  "Staff Salary",
  "Supplies",
  "Maintenance",
  "Software",
];
const methods = ["UPI", "Cash", "Card", "Online", "Bank Transfer"];
function Receipt({ file }: { file: NonNullable<Expense["receipt"]> }) {
  const [missing, set] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        const blob = await getDocumentBlob(file.key).catch(() => null);
        if (blob) download(blob, file.name);
        else set(true);
      }}
    >
      {missing ? "Unavailable on device" : file.name}
    </button>
  );
}
function Form({
  entry,
  close,
  saved,
}: {
  entry?: Expense;
  close: () => void;
  saved: (date: string) => void;
}) {
  const { actions } = useClinicStore();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) ?? "").trim();
    let uploaded = "";
    try {
      const amount = paise(field("amount")) / 100;
      const file = data.get("receipt");
      let receipt = entry?.receipt;
      if (file instanceof File && file.name) {
        const check = validateUploadFile(file);
        if (!check.ok) throw Error(check.error);
        if (
          !/\.(pdf|png|jpe?g)$/i.test(file.name) ||
          !["application/pdf", "image/png", "image/jpeg"].includes(file.type)
        )
          throw Error("Choose a PDF, JPG or PNG receipt.");
        const key = "expense-" + crypto.randomUUID();
        const result = await saveDocumentBlob(key, file);
        if (!result.ok) throw Error(result.error || "Could not store receipt.");
        uploaded = key;
        receipt = { key, name: file.name };
      }
      const input = {
        title: field("title"),
        vendor: field("vendor"),
        date: field("date"),
        amount,
        category: field("category") as Expense["category"],
        method: field("method") as Expense["method"],
        status: field("status") as Expense["status"],
        notes: field("notes"),
        receipt,
        modifiedAt: entry?.modifiedAt,
      };
      if (entry) actions.updateExpense(entry.id, input);
      else actions.createExpense(input);
      saved(input.date);
    } catch (e) {
      if (uploaded) await deleteDocumentBlob(uploaded).catch(() => {});
      setError(e instanceof Error ? e.message : "Save failed");
      setBusy(false);
    }
  }
  return (
    <Dialog
      title={entry ? "Edit expense" : "Add expense"}
      close={() => {
        if (!busy) close();
      }}
    >
      <form onSubmit={submit}>
        <div className="ph-fields">
          <label>
            Title
            <input
              name="title"
              required
              maxLength={100}
              defaultValue={entry?.title}
            />
          </label>
          <label>
            Vendor
            <input name="vendor" maxLength={100} defaultValue={entry?.vendor} />
          </label>
          <label>
            Expense date
            <input
              type="date"
              name="date"
              required
              max={clinicDay()}
              defaultValue={entry?.date ?? clinicDay()}
            />
          </label>
          <label>
            Amount (₹)
            <input
              type="number"
              step=".01"
              min=".01"
              required
              name="amount"
              defaultValue={entry?.amount}
            />
          </label>
          {Object.entries({
            category:
              entry?.category === "Medicine Stock"
                ? ["Medicine Stock"]
                : categories,
            method: methods,
            status: ["Paid", "Pending"],
          }).map(([k, opts]) => (
            <label key={k} className="capitalize">
              {k}
              <select
                name={k}
                defaultValue={entry?.[k as "category" | "status" | "method"]}
              >
                {opts.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          ))}
          <label>
            Receipt · PDF, JPG or PNG
            <input type="file" name="receipt" accept=".jpg,.jpeg,.png,.pdf" />
            {entry?.receipt && "Leave empty to keep receipt"}
          </label>
          <label className="col-span-full">
            Notes
            <textarea
              name="notes"
              maxLength={1000}
              defaultValue={entry?.notes}
            />
          </label>
        </div>
        <small>
          Paid cash posts on the expense date. Receipts stay in this browser.
          Use demo files only.
        </small>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button className="primary" disabled={busy}>
            Save expense
          </button>
        </footer>
      </form>
    </Dialog>
  );
}
export function Expenses({
  state,
  range,
  reveal,
}: {
  state: ClinicStoreState;
  range: Period;
  reveal: (date: string) => void;
}) {
  const simple = useSimple();
  const [editing, edit] = useState<Expense | "new">(),
    [history, show] = useState<Expense>();
  const [filters, set] = useState({
    category: "",
    method: "",
    status: "",
    search: "",
  });
  const rows = state.expenses
    .filter(
      (e) =>
        within(e.date, range) &&
        (!filters.category || e.category === filters.category) &&
        (!filters.method || e.method === filters.method) &&
        (!filters.status || e.status === filters.status) &&
        [e.title, e.vendor, e.id]
          .join(" ")
          .toLowerCase()
          .includes(filters.search.toLowerCase()),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const total = rows.reduce((n, e) => n + Math.round(e.amount * 100), 0);
  const paid = rows.reduce(
    (n, e) => n + (e.status === "Paid" ? Math.round(e.amount * 100) : 0),
    0,
  );
  return (
    <>
      <Metrics
        values={{
          Entries: rows.length,
          "Total expenses": money(total),
          Paid: money(paid),
          Pending: money(total - paid),
        }}
      />
      <section>
        <header>
          <h2>Expense register</h2>
          <div className="ph-actions">
            {!simple && <Link href="/admin/purchases">Stock purchases</Link>}
            <button className="primary" onClick={() => edit("new")}>
              <Plus size={16} />
              Add expense
            </button>
          </div>
        </header>
        <div className="ph-actions">
          <input
            aria-label="Search expenses"
            placeholder="Title, vendor or ID"
            value={filters.search}
            onChange={(e) => set({ ...filters, search: e.target.value })}
          />
          {Object.entries({
            category: [...categories, "Medicine Stock"],
            method: methods,
            status: ["Paid", "Pending"],
          }).map(([k, opts]) => (
            <select
              key={k}
              aria-label={"Filter " + k}
              value={filters[k as keyof typeof filters]}
              onChange={(e) => set({ ...filters, [k]: e.target.value })}
            >
              <option value="">Any {k}</option>
              {opts.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          ))}
        </div>
        <div className="ph-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Date",
                  "Expense",
                  "Category",
                  "Method",
                  "Status",
                  "Amount",
                  "Actions",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id}>
                  <td className="whitespace-nowrap">{e.date}</td>
                  <td className="break-all">
                    {e.title}
                    <br />
                    <small>
                      {e.id} · {e.vendor}
                    </small>
                  </td>
                  <td>{e.category}</td>
                  <td>{e.method}</td>
                  <td>
                    <span
                      className="ph-badge"
                      data-status={e.status === "Pending" ? "Low stock" : ""}
                    >
                      {e.status}
                    </span>
                  </td>
                  <td>{money(Math.round(e.amount * 100))}</td>
                  <td>
                    <div className="ph-actions">
                      <button onClick={() => edit(e)}>Edit</button>
                      <button onClick={() => show(e)}>History</button>
                      {e.receipt && <Receipt file={e.receipt} />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && <p>No matching expenses.</p>}
        {!simple && <p>
          Use Stock purchases for new inventory. Supplier payments are shown
          separately in Reports.
        </p>}
      </section>
      {editing && (
        <Form
          entry={editing === "new" ? undefined : editing}
          close={() => edit(undefined)}
          saved={(d) => {
            edit(undefined);
            set({ category: "", method: "", status: "", search: "" });
            if (!within(d, range)) reveal(d);
          }}
        />
      )}
      {history && (
        <Dialog
          title={"Expense history · " + history.id}
          close={() => show(undefined)}
        >
          {[history, ...(history.history ?? [])].map((e, i) => (
            <section key={i}>
              <h3>
                {i ? "Previous" : "Current"} · {e.title} ·{" "}
                {money(Math.round(e.amount * 100))}
              </h3>
              <small>
                {e.modifiedAt
                  ? new Date(e.modifiedAt).toLocaleString("en-IN", {
                      timeZone: "Asia/Kolkata",
                    }) +
                    " IST · " +
                    e.modifiedBy
                  : "Original record"}
              </small>
              <p>
                {e.date} · {e.category} · {e.vendor} · {e.status} · {e.method}
              </p>
              <p>{e.notes}</p>
              {e.receipt && <Receipt file={e.receipt} />}
            </section>
          ))}
        </Dialog>
      )}
    </>
  );
}
