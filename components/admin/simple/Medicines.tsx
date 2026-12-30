import { useState } from "react";
import type { ClinicStoreState as Store } from "@/lib/admin-types";
import { commitPharmacy } from "@/lib/admin-store";
import {
  available,
  clinicDay,
  money,
  status,
  type Variant,
  type Task,
} from "@/lib/admin-pharmacy";
import { Dialog } from "../pharmacy/Controls";

export function medicineList(s: Store) {
  const pharmacy = s.pharmacy!;
  const today = clinicDay();
  return (s.medicineCatalog ?? [])
    .filter((m) => !m.archived)
    .flatMap((m) => {
      const variants = pharmacy.variants.filter(
        (v) => v.active && v.medicine === m.id,
      );
      const entries: (Variant | undefined)[] = variants.length
        ? variants
        : [undefined];
      return entries.map((v) => ({
        m,
        v,
        qty: v ? available(pharmacy, v, today) : 0,
        search: [
          m.name,
          m.shortName,
          m.genericName,
          m.formulation,
          m.manufacturer,
          ...(v ? [v.potency, v.sku, v.barcode, v.maker] : m.potencies),
        ]
          .join(" ")
          .toLowerCase(),
      }));
    });
}
export function Medicines({ state: s }: { state: Store }) {
  const p = s.pharmacy!;
  const [search, find] = useState(""),
    [low, filter] = useState(false);
  const [form, open] = useState<{
    task: Task;
    v?: Variant;
    medicine?: string;
    batch?: string;
    state: Store;
  }>();
  const [error, fail] = useState("");
  const list = medicineList(s);
  const lowCount = list.filter(({ v, qty }) => v && qty <= v.min).length;
  const rows = list.filter(
    ({ v, qty, search: terms }) =>
      (!low || (v && qty <= v.min)) &&
      terms.includes(search.trim().toLowerCase()),
  );
  function show(task: Task, medicine?: string, v?: Variant, batch?: string) {
    fail("");
    open({ task, medicine, v, batch, state: s });
  }
  const active = form?.v;
  const selected = s.medicineCatalog?.find((m) => m.id === form?.medicine);
  const create = form?.task === "Medicine" || form?.task === "Variant";
  const adding = form?.task === "Stock in";
  return (
    <>
      <section>
        <header>
          <div className="ph-actions">
            <button
              className={!low ? "primary" : ""}
              onClick={() => filter(false)}
            >
              All ({list.length})
            </button>
            <button
              className={low ? "primary" : ""}
              onClick={() => filter(true)}
            >
              Low stock ({lowCount})
            </button>
          </div>
          <input
            type="search"
            aria-label="Find medicine"
            placeholder="Name, strength or barcode"
            value={search}
            onChange={(e) => find(e.target.value)}
          />
          <button className="primary" onClick={() => show("Medicine")}>
            + Add medicine
          </button>
        </header>
        {!rows.length && (
          <p>
            {list.length
              ? "No matching medicines."
              : "Add your first medicine with its opening stock and price."}
          </p>
        )}
        {rows.map(({ m, v, qty }) => (
          <div className="daily-row" key={v?.sku ?? m.id}>
            <div>
              <b>
                {m.name} {v?.potency}
              </b>
              <small>
                {[m.formulation, v?.maker || m.manufacturer]
                  .filter(Boolean)
                  .join(" · ")}
                {v && " · " + v.sku + " · " + money(v.price) + " / " + v.unit}
              </small>
            </div>
            {v && (
              <strong
                className={qty <= v.min ? "text-amber-800" : "text-emerald-800"}
              >
                {qty} {v.unit} {qty <= v.min ? "· Low stock" : ""}
              </strong>
            )}
            <div className="ph-actions">
              {v && (
                <button
                  className="primary"
                  onClick={() => show("Stock in", m.id, v)}
                >
                  + Stock in
                </button>
              )}
              <button onClick={() => show("Variant", m.id)}>+ Strength</button>
              {v && (
                <button onClick={() => show("Variant", m.id, v)}>
                  Edit price
                </button>
              )}
            </div>
            {v && (
              <details className="w-full">
                <summary className="cursor-pointer font-semibold">
                  Batches & stock history
                </summary>
                {p.lots
                  .filter((l) => l.sku === v.sku)
                  .map((l) => (
                    <div className="daily-row" key={l.id}>
                      <span>
                        {l.no} · {l.qty} {v.unit} · {l.expiry || "No expiry"} ·{" "}
                        {status(l, v, clinicDay())}
                      </span>
                      <button onClick={() => show("Adjust", m.id, v, l.id)}>
                        Stock out
                      </button>
                    </div>
                  ))}
                {p.moves
                  .filter((x) => x.sku === v.sku)
                  .map((x) => (
                    <small key={x.id}>
                      {clinicDay(new Date(x.at))} · {x.kind} · {x.before} →{" "}
                      {x.after} · {x.note} · {x.actor}
                    </small>
                  ))}
              </details>
            )}
          </div>
        ))}
      </section>
      {form && (
        <Dialog
          title={
            form.task === "Medicine"
              ? "Add medicine"
              : adding
                ? "Stock in"
                : form.batch
                  ? "Stock out"
                  : active
                    ? "Edit price & stock limit"
                    : "Add strength"
          }
          close={() => open(undefined)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fields = Object.fromEntries(
                Array.from(new FormData(e.currentTarget), ([k, v]) => [
                  k,
                  String(v).trim(),
                ]),
              );
              try {
                if (
                  create &&
                  Number(fields.qty) > 0 &&
                  fields.date &&
                  fields.date < clinicDay()
                )
                  throw Error("Check the expiry date.");
                commitPharmacy(form.state, form.task, {
                  ...fields,
                  id: form.batch || selected?.id || "",
                  form: selected?.formulation || fields.form,
                  unit: active?.unit || fields.unit,
                  potency: active?.potency || fields.potency || "",
                  edit: active?.sku || "",
                  maker: active?.maker || fields.maker || "",
                  sku: active?.sku || "",
                  barcode: active?.barcode || "",
                  pack: String(active?.pack ?? 1),
                  expiry: active
                    ? active.expiry
                      ? "Yes"
                      : "No"
                    : fields.date
                      ? "Yes"
                      : "No",
                  kind: "Decrease",
                  note: fields.note || "",
                });
                open(undefined);
                if (form.task === "Medicine") {
                  find("");
                  filter(false);
                }
              } catch (err) {
                fail((err as Error).message);
              }
            }}
          >
            {selected && (
              <p>
                <b>
                  {selected.name} {active?.potency}
                </b>{" "}
                · {selected.formulation} {active && " · " + active.unit}
              </p>
            )}
            <div className="ph-fields">
              {!selected && (
                <>
                  <label>
                    Medicine name
                    <input required name="name" />
                  </label>
                  <label>
                    Form
                    <input
                      name="form"
                      required
                      list="clinic-forms"
                      placeholder="Tablet, drops…"
                    />
                  </label>
                  <datalist id="clinic-forms">
                    {[
                      "Tablet",
                      "Drops",
                      "Capsule",
                      "Globules",
                      "Syrup",
                      "Ointment",
                      "Powder",
                    ].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </datalist>
                </>
              )}
              {create && !active && (
                <>
                  <label>
                    Strength / potency
                    <input name="potency" />
                  </label>
                  <label>
                    Stock unit
                    <select name="unit">
                      {[
                        "Bottle",
                        "Tablet",
                        "Strip",
                        "Box",
                        "Capsule",
                        "Packet",
                        "Tube",
                        "Piece",
                        "mL",
                        "g",
                        "Vial",
                      ].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Manufacturer
                    <input name="maker" />
                  </label>
                </>
              )}
              {create && (
                <>
                  <label>
                    Cost per unit (₹)
                    <input
                      type="number"
                      step=".01"
                      required
                      min="0"
                      name="cost"
                      defaultValue={(active?.cost ?? 0) / 100}
                    />
                  </label>
                  <label>
                    Sale per unit (₹)
                    <input
                      type="number"
                      step=".01"
                      min="0"
                      required
                      name="price"
                      defaultValue={(active?.price ?? 0) / 100}
                    />
                  </label>
                  <label>
                    Low stock at
                    <input
                      name="min"
                      type="number"
                      min="0"
                      defaultValue={active?.min ?? 5}
                    />
                  </label>
                </>
              )}
              {(!active || !create) && (
                <label>
                  {create ? "Opening stock" : "Quantity"}
                  <input
                    type="number"
                    required
                    name="qty"
                    step=".001"
                    min={create ? 0 : 0.001}
                    defaultValue={create ? 0 : ""}
                  />
                </label>
              )}
              {(adding || !active) && (
                <>
                  <label>
                    Batch number
                    <input name="no" />
                  </label>
                  <label>
                    Expiry date
                    <input
                      type="date"
                      required={active?.expiry}
                      name="date"
                      min={clinicDay()}
                    />
                  </label>
                </>
              )}
              {form.batch && (
                <label>
                  Reason
                  <input name="note" required />
                </label>
              )}
            </div>
            {error && <p role="alert">{error}</p>}
            <footer>
              <button className="primary">Save</button>
            </footer>
          </form>
        </Dialog>
      )}
    </>
  );
}
