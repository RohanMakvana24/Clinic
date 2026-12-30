"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Download, Printer, Search, X } from "lucide-react";
import { Barcode128 } from "../print/BarcodeSvg";
import { PrintDocumentHeader } from "../print/PrintPrimitives";
import {
  money,
  orderTotal,
  processStock,
  type Fields,
  type Task,
} from "@/lib/admin-pharmacy";
import {
  saveDocumentBlob,
  deleteDocumentBlob,
  validateUploadFile,
  getDocumentBlob,
} from "@/lib/admin-doc-db";
import type { ClinicStoreState } from "@/lib/admin-types";
import { commitPharmacy } from "@/lib/admin-store";

type Option = string | [string, string];
export type Field = [
  key: string,
  label: string,
  type?: string | Option[],
  value?: string | number,
  optional?: boolean,
];
export type FormSpec = {
  task: Task;
  title: string;
  fields: Field[];
  fixed: Fields;
  context?: ReactNode;
  state: ClinicStoreState;
};
export type Open = (
  task: Task,
  title: string,
  fields: Field[],
  fixed?: Fields,
  context?: ReactNode,
) => void;

export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog className="ph ph-modal" ref={dialog} onCancel={close}>
      <header>
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X size={16} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function Editor({
  spec,
  close,
  done,
}: {
  spec: FormSpec;
  close: () => void;
  done: (ref: string) => void;
}) {
  const { task, title, fixed, state, context } = spec;
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [impact, setImpact] = useState<string[]>([]);
  const [review, setReview] = useState<Fields>();
  const [lines, setLines] = useState(Number(fixed.lines || 1));
  const [csv, setCSV] = useState("");
  const fields = [...spec.fields];
  if (task === "Order")
    for (let i = Number(fixed.lines || 1); i < lines; i++)
      for (const [k, l, t] of spec.fields.filter(([k]) => k.endsWith("0")))
        fields.push([k.slice(0, -1) + i, l + " • " + (i + 1), t]);
  return (
    <Dialog title={title} close={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const f = { ...fixed };
          data.forEach((v, k) => {
            if (typeof v === "string") f[k] = v.trim();
          });
          if (task === "Import") f.csv = csv;
          if (!review) {
            try {
              const draft = structuredClone(state);
              processStock(draft, task, f);
              const current = state.pharmacy!,
                predicted = draft.pharmacy!;
              const impact = predicted.moves
                .slice(0, predicted.moves.length - current.moves.length)
                .map(
                  (m) =>
                    m.sku + " · " + m.kind + " · " + m.before + " → " + m.after,
                );
              if (task === "Order")
                impact.push(
                  "Purchase total " +
                    money(
                      orderTotal(
                        predicted.orders.find((o) => o.id === f.id) ||
                          predicted.orders[0],
                      ),
                    ),
                );
              if (predicted.entries.length > current.entries.length)
                impact.push(
                  predicted.entries[0].kind +
                    " · " +
                    money(predicted.entries[0].amount),
                );
              setImpact(impact);
            } catch (err) {
              setError(err instanceof Error ? err.message : "Invalid entry");
              return;
            }
            setReview(f);
            setError("");
            return;
          }
          let blob = "";
          try {
            setBusy(true);
            const file = data.get("file");
            if (file instanceof File && file.size) {
              const valid = validateUploadFile(file);
              if (!valid.ok) throw Error(valid.error);
              blob = "supplier-" + crypto.randomUUID();
              const saved = await saveDocumentBlob(blob, file);
              if (!saved.ok) throw Error(saved.error);
              f.attachment = blob;
            }
            const ref = commitPharmacy(state, task, f);
            done(ref);
          } catch (err) {
            if (blob) await deleteDocumentBlob(blob);
            setError(err instanceof Error ? err.message : "Could not save");
            setReview(undefined);
          } finally {
            setBusy(false);
          }
        }}
      >
        {context}
        <div className="ph-fields" hidden={!!review}>
          {fields.map(([key, label, t = "text", val, optional]) => (
            <label key={key}>
              {label}
              {optional ? "" : " *"}
              {Array.isArray(t) ? (
                <select
                  name={key}
                  required={!optional}
                  defaultValue={val ?? ""}
                >
                  <option value="">Select…</option>
                  {t.map((o) =>
                    Array.isArray(o) ? (
                      <option key={o[0]} value={o[0]}>
                        {o[1]}
                      </option>
                    ) : (
                      <option key={o}>{o}</option>
                    ),
                  )}
                </select>
              ) : t === "textarea" ? (
                <textarea name={key} required={!optional} defaultValue={val} />
              ) : (
                <input
                  type={t}
                  name={key}
                  required={!optional}
                  defaultValue={val}
                  min={t === "number" ? 0 : undefined}
                  step="any"
                />
              )}
            </label>
          ))}
          {task === "Order" && (
            <>
              <label>
                Supplier attachment
                <input
                  type="file"
                  name="file"
                  accept=".pdf,.png,.webp,.jpg,.jpeg"
                />
              </label>
              <button type="button" onClick={() => setLines(lines + 1)}>
                + Add order line
              </button>
              {lines > Number(fixed.lines || 1) && (
                <button type="button" onClick={() => setLines(lines - 1)}>
                  Remove last line
                </button>
              )}
            </>
          )}
          {task === "Import" && (
            <>
              <a
                href="data:text/csv,name,form,potency,unit,cost,price,qty,no,date%0ADemo%20Item,Bottle,30C,Bottle,10,20,2,B123,2030-01-01"
                download="catalog.csv"
              >
                Sample CSV • no embedded commas
              </a>
              <input
                required
                aria-label="CSV"
                type="file"
                accept=".csv"
                onChange={async (e) =>
                  setCSV((await e.currentTarget.files?.[0]?.text()) || "")
                }
              />
            </>
          )}
        </div>
        {review && (
          <section>
            <h3>Review before saving</h3>
            {fields.map(([k, l, t]) => {
              const o =
                Array.isArray(t) &&
                t.find((x) => typeof x !== "string" && x[0] === review[k]);
              return (
                review[k] && (
                  <p key={k}>
                    {l} · <b>{Array.isArray(o) ? o[1] : review[k]}</b>
                  </p>
                )
              );
            })}
            {csv && <pre>{csv}</pre>}
            {impact.map((line, i) => (
              <p key={i}>
                <b>{line}</b>
              </p>
            ))}
          </section>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          {review && (
            <button type="button" onClick={() => setReview(undefined)}>
              Back
            </button>
          )}
          <button disabled={busy} className="primary">
            {busy ? "Saving…" : review ? "Confirm " + task : "Review"}
          </button>
        </footer>
      </form>
    </Dialog>
  );
}
export function Attachment({ id }: { id: string }) {
  return (
    <button
      onClick={async () => {
        const blob = await getDocumentBlob(id);
        if (!blob) return alert("Attachment unavailable");
        const url = URL.createObjectURL(blob);
        window.open(url, "_blank", "noopener");
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      }}
    >
      Attachment
    </button>
  );
}

export type Row = {
  cells: (string | number)[];
  actions?: ReactNode;
  tag?: string;
  keywords?: string;
  date?: string;
};
export function Grid({
  title,
  heads,
  rows,
  initial = "",
}: {
  title: string;
  heads: string[];
  rows: Row[];
  initial?: string;
}) {
  const [search, setSearch] = useState(initial),
    [tag, setTag] = useState(""),
    [page, setPage] = useState(0),
    [sort, setSort] = useState(0),
    [print, setPrint] = useState(false),
    [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  const tags = Array.from(new Set(rows.map((r) => r.tag).filter(Boolean)));
  const filtered = rows.filter(
    (r) =>
      (!tag || tag === r.tag) &&
      (!from || !r.date || r.date >= from) &&
      (!to || !r.date || r.date <= to) &&
      [...r.cells, r.keywords]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  if (sort)
    filtered.sort((a, b) => {
      const i = Math.abs(sort) - 1;
      return (
        Math.sign(sort) *
        String(a.cells[i]).localeCompare(String(b.cells[i]), "en", {
          numeric: true,
        })
      );
    });
  const index = Math.min(
    page,
    Math.max(0, Math.ceil(filtered.length / 12) - 1),
  );
  function exportCSV() {
    const csv = [heads, ...filtered.map((r) => r.cells)]
      .map((r) =>
        r
          .map(
            (x) =>
              '"' +
              String(x)
                .replace(/^[=+@-]/, "'$&")
                .replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\uFEFF", csv], { type: "text/csv" }),
    );
    a.download = title + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const acts = rows.some((r) => r.actions);
  return (
    <section className="ph-grid">
      <header>
        <h2>
          {title} <small>{filtered.length}</small>
        </h2>
        <div className="ph-actions">
          <button onClick={exportCSV}>
            <Download size={14} />
            CSV
          </button>
          <button onClick={() => setPrint(true)}>
            <Printer size={14} />
            Print
          </button>
        </div>
      </header>
      <div className="ph-actions">
        <label className="ph-search">
          <Search size={16} />
          <input
            aria-label={"Search " + title}
            placeholder="Search records…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
        </label>
        {tags.length > 0 && (
          <select
            aria-label="Filter"
            value={tag}
            onChange={(e) => {
              setTag(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All statuses</option>
            {tags.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        )}
        {rows.some((r) => r.date) && (
          <>
            <input
              aria-label="From"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
            <input
              aria-label="To"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </>
        )}
      </div>
      <div className="ph-scroll">
        <table>
          <thead>
            <tr>
              {heads.map((h, i) => (
                <th key={h}>
                  <button
                    onClick={() => setSort(sort === i + 1 ? -i - 1 : i + 1)}
                  >
                    {h} {Math.abs(sort) === i + 1 ? (sort > 0 ? "↑" : "↓") : ""}
                  </button>
                </th>
              ))}
              {acts && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {filtered.slice(index * 12, index * 12 + 12).map((r, i) => (
              <tr key={i}>
                {r.cells.map((x, j) => (
                  <td data-title={heads[j]} key={j}>
                    {x === r.tag ? (
                      <span className="ph-badge" data-status={x}>
                        {x}
                      </span>
                    ) : x || x === 0 ? (
                      x
                    ) : (
                      "—"
                    )}
                  </td>
                ))}
                {acts && (
                  <td>
                    <div className="ph-actions">{r.actions}</div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!filtered.length && <p>No matching records.</p>}
      {filtered.length > 12 && (
        <footer>
          <button disabled={!index} onClick={() => setPage(index - 1)}>
            Previous
          </button>
          {index + 1} / {Math.ceil(filtered.length / 12)}
          <button
            disabled={(index + 1) * 12 >= filtered.length}
            onClick={() => setPage(index + 1)}
          >
            Next
          </button>
        </footer>
      )}
      {print && (
        <Paper close={() => setPrint(false)} title={title}>
          <table>
            <thead>
              <tr>
                {heads.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((r, i) => (
                <tr key={i}>
                  {r.cells.map((x, j) => (
                    <td key={j}>{x}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Paper>
      )}
    </section>
  );
}
export function Paper({
  title,
  letterhead,
  children,
  close,
  barcode,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  barcode?: string;
  letterhead?: ReactNode;
}) {
  const [size, setSize] = useState(
    barcode ? "75mm 50mm" : letterhead ? "A5" : "A4 landscape",
  );
  const sheet = (
    <article className="ph-sheet clinic-document">
      {letterhead ?? (
        <PrintDocumentHeader title={title} />
      )}
      {children}
      {barcode && <Barcode128 value={barcode} />}
    </article>
  );
  return (
    <Dialog title="Print preview" close={close}>
      {sheet}
      <footer>
        <select
          aria-label="Page size"
          value={size}
          onChange={(e) => setSize(e.target.value)}
        >
          {(barcode
            ? ["75mm 50mm", "60mm 40mm", "50mm 25mm", "80mm 120mm", "A5"]
            : ["A4 landscape", "A4", "A5"]
          ).map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <button className="primary" onClick={() => window.print()}>
          Print / Save PDF
        </button>
      </footer>
      {createPortal(
        <div className="ph-print">
          <style>
            {"@media print { @page { size: " +
              size +
              ";margin:" +
              (barcode ? "2mm" : "9mm") +
              " } }"}
          </style>
          {sheet}
        </div>,
        document.body,
      )}
    </Dialog>
  );
}
