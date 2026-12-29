import Link from "next/link";
import type { Workspace } from "./Pharmacy";
import { Grid, type Field } from "./Controls";
import {
  alerts,
  available,
  clinicDay,
  money,
  status,
  value,
  variant,
  type Variant,
} from "@/lib/admin-pharmacy";

const note: Field = ["note", "Reason", "textarea"];
const units = [
  "Bottle",
  "Box",
  "Strip",
  "Tablet",
  "Capsule",
  "Piece",
  "Tube",
  "mL",
  "L",
  "g",
  "kg",
  "Vial",
  "Packet",
  "Container",
];
function fields(v?: Variant): Field[] {
  return [
    ...(!v
      ? ([
          ["sku", "SKU (auto if blank)", "text", "", true],
          ["potency", "Potency / strength", "text", "", true],
          ["unit", "Base unit", units, "Bottle"],
        ] as Field[])
      : []),
    ["barcode", "Barcode", "text", v?.barcode, true],
    ["maker", "Manufacturer", "text", v?.maker, true],
    ["pack", "Base units per pack", "number", v?.pack ?? 1],
    ["cost", "Default cost ₹ / unit", "number", (v?.cost || 0) / 100],
    ["price", "Sale ₹ / unit", "number", (v?.price || 0) / 100],
    ["min", "Minimum stock", "number", v?.min ?? 5],
    ["target", "Target stock", "number", v?.target ?? 20],
    ["expiry", "Expiry required", ["Yes", "No"], v && !v.expiry ? "No" : "Yes"],
  ];
}
export function Inventory({
  view,
  id,
  c,
  p,
  name,
  skuName,
  today,
  label,
  open,
}: Workspace) {
  const add = () =>
    open("Medicine", "New medicine", [
      ["name", "Medicine name"],
      ["short", "Short name", "text", "", true],
      [
        "category",
        "Category",
        [
          "Homeopathy",
          "General OPD",
          "Biochemic",
          "Mother Tincture",
          "Topical",
          "Supportive",
          "Consumable",
          "Other",
        ],
      ],
      ["form", "Formulation"],
      ...fields(),
      ["qty", "Opening units", "number", 0],
      ["no", "Batch", "text", "", true],
      ["date", "Expiry", "date", "", true],
      ["note", "Description", "textarea", "", true],
    ]);
  if (view === "pharmacy/settings")
    return (
      <section>
        <h2>Inventory preferences</h2>
        <p>Default location · {p.location}</p>
        <p>Expiry warnings · {p.days} days</p>
        <p>{p.locations.join(" / ")}</p>
        <button
          onClick={() =>
            open("Settings", "Preferences", [
              ["location", "Default location", p.locations, p.location],
              ["newLocation", "Add location", "text", "", true],
              ["days", "Expiry warning (days)", "number", p.days],
            ])
          }
        >
          Edit settings
        </button>
      </section>
    );
  const movements = (sku?: string) => (
    <Grid
      title="Stock ledger"
      heads={[
        "Date",
        "Movement",
        "SKU",
        "Lot",
        "Before",
        "Change",
        "After",
        "Reference",
        "Reason",
        "Actor",
      ]}
      rows={p.moves
        .filter(
          (m) =>
            (!sku || m.sku === sku) &&
            (view !== "inventory/adjustments" ||
              !["Dispensing", "Receipt", "Opening"].includes(m.kind)),
        )
        .map((m) => ({
          date: clinicDay(new Date(m.at)),
          tag: m.kind,
          cells: [
            clinicDay(new Date(m.at)),
            m.kind,
            m.sku,
            m.lot,
            m.before,
            m.delta,
            m.after,
            m.ref,
            m.note,
            m.actor,
          ],
        }))}
    />
  );
  if (view === "inventory/movements" || view === "inventory/adjustments")
    return (
      <>
        <Link href="/admin/inventory/batches">Adjust a batch →</Link>
        {movements()}
      </>
    );
  if (view === "inventory/alerts")
    return (
      <Grid
        title="Review stock"
        heads={["Item", "Alert", "Details", "Review"]}
        rows={alerts(p, today).map((a) => ({
          cells: [
            skuName(a.sku),
            a.type,
            a.detail,
            p.read.includes(a.key) ? "Read" : "New",
          ],
          tag: a.type,
          actions: (
            <>
              <Link href={"/admin/inventory/batches/" + a.sku}>Batches</Link>
              <Link href={"/admin/purchases/new/" + a.sku}>Reorder</Link>
              {!p.read.includes(a.key) && (
                <button
                  onClick={() =>
                    open("Read", "Mark reviewed", [], { id: a.key }, a.detail)
                  }
                >
                  Mark read
                </button>
              )}
            </>
          ),
        }))}
      />
    );
  if (view === "inventory/counts")
    return (
      <>
        <Link href="/admin/inventory/batches">Start count from a batch →</Link>
        <Grid
          title="Count sessions"
          heads={["Lot", "Expected", "Counted", "Reason", "Status"]}
          rows={p.counts.map((x) => ({
            cells: [
              x.lot,
              x.before,
              x.qty,
              x.note,
              x.done ? "Posted" : "Draft",
            ],
            actions: !x.done && (
              <button
                onClick={() =>
                  open(
                    "Reconcile",
                    "Apply count difference",
                    [],
                    { id: x.id },
                    x.lot + " · " + x.before + " → " + x.qty,
                  )
                }
              >
                Apply
              </button>
            ),
          }))}
        />
      </>
    );
  if (view === "inventory/batches") {
    return (
      <>
        <Link href="/admin/purchases">Receive stock from purchases →</Link>
        <Grid
          title="Batch register"
          heads={[
            "Variant",
            "Batch / lot",
            "Expiry",
            "Physical",
            "Location",
            "Value",
            "Status",
          ]}
          rows={p.lots
            .filter((b) => !id || b.sku === id)
            .map((b) => {
              const v = variant(p, b.sku),
                s = status(b, v, today),
                title = skuName(v.sku) + " • " + b.no;
              return {
                tag: s,
                keywords: v.barcode,
                cells: [
                  skuName(b.sku),
                  b.no + " / " + b.id,
                  b.expiry,
                  b.qty + " " + v.unit,
                  b.location,
                  b.cost ? money(value(b.qty, b.cost)) : "—",
                  s,
                ],
                actions: (
                  <>
                    <button
                      onClick={() =>
                        open(
                          "Adjust",
                          title,
                          [
                            [
                              "kind",
                              "Adjustment",
                              [
                                "Increase",
                                "Decrease",
                                "Damage",
                                "Wastage",
                                "Expiry write-off",
                              ],
                            ],
                            ["qty", "Units • current " + b.qty, "number"],
                            note,
                          ],
                          { id: b.id },
                        )
                      }
                    >
                      Adjust
                    </button>
                    <button
                      onClick={() =>
                        open(
                          "Count",
                          title,
                          [
                            [
                              "qty",
                              "Physical count • expected " + b.qty,
                              "number",
                            ],
                            note,
                          ],
                          { id: b.id },
                          "Save a draft, then approve it in Stock counts.",
                        )
                      }
                    >
                      Count
                    </button>
                    <button
                      onClick={() =>
                        open(
                          "Hold",
                          title,
                          [note],
                          { id: b.id },
                          b.held ? "Release quarantine" : "Quarantine this lot",
                        )
                      }
                    >
                      {b.held ? "Release" : "Hold"}
                    </button>
                    <button
                      onClick={() =>
                        open(
                          "Transfer",
                          title,
                          [
                            [
                              "location",
                              "Destination",
                              p.locations.filter((l) => l !== b.location),
                            ],
                            ["qty", "Units", "number"],
                            note,
                          ],
                          { id: b.id },
                        )
                      }
                    >
                      Move
                    </button>
                    {b.order && (
                      <button
                        onClick={() =>
                          open(
                            "Return",
                            title,
                            [["qty", "Return units", "number"], note],
                            { id: b.id },
                          )
                        }
                      >
                        Return
                      </button>
                    )}
                    <button
                      onClick={() =>
                        label(
                          b.id,
                          name(v),
                          v.potency + " · " + b.no + " · " + b.expiry,
                        )
                      }
                    >
                      Label
                    </button>
                  </>
                ),
              };
            })}
        />
      </>
    );
  }
  const catalog = c.medicineCatalog || [];
  const m = catalog.find((x) => x.id === id);
  const directory = view === "pharmacy/medicines";
  if (directory && !m)
    return (
      <>
        <section>
          <div className="ph-actions">
            <button className="primary" onClick={add}>
              Register medicine
            </button>
            <button
              onClick={() =>
                open(
                  "Import",
                  "Import new medicines",
                  [],
                  {},
                  "Duplicate or invalid entries reject the whole file.",
                )
              }
            >
              Import CSV
            </button>
          </div>
        </section>
        <Grid
          title="Medicine master"
          heads={[
            "Name",
            "Code",
            "Category",
            "Form",
            "Maker",
            "Variants",
            "Status",
          ]}
          rows={catalog.map((x) => ({
            cells: [
              (x.isFavourite ? "★ " : "") + x.name,
              x.id,
              x.category,
              x.formulation,
              x.manufacturer || "",
              p.variants.filter((v) => v.medicine === x.id).length,
              x.archived ? "Archived" : "Active",
            ],
            keywords: [
              x.shortName,
              x.genericName,
              ...x.potencies,
              ...p.variants
                .filter((v) => v.medicine === x.id)
                .flatMap((v) => [v.sku, v.barcode]),
            ].join(" "),
            tag: x.category,
            actions: (
              <>
                <Link href={"/admin/pharmacy/medicines/" + x.id}>Details</Link>
                <button
                  onClick={() =>
                    open(
                      "Favourite",
                      x.name,
                      [],
                      { id: x.id },
                      "Toggle favourite?",
                    )
                  }
                >
                  ★
                </button>
                <button
                  onClick={() =>
                    open(
                      "Archive",
                      x.name,
                      [],
                      { id: x.id },
                      x.archived ? "Restore?" : "Archive and disable supply?",
                    )
                  }
                >
                  {x.archived ? "Restore" : "Archive"}
                </button>
              </>
            ),
          }))}
        />
      </>
    );
  const variants = p.variants.filter((v) => !m || v.medicine === m.id);
  return (
    <>
      {m && (
        <section>
          <h2>{m.name}</h2>
          <p>
            {m.formulation} · {m.category} · {m.description}
          </p>
          <div className="ph-actions">
            <button
              onClick={() =>
                open(
                  "Medicine",
                  "Edit medicine",
                  [
                    ["name", "Name", "text", m.name],
                    ["short", "Short name", "text", m.shortName, true],
                    ["note", "Description", "textarea", m.description, true],
                  ],
                  { id: m.id, form: m.formulation },
                )
              }
            >
              Edit details
            </button>
            <button
              onClick={() =>
                open("Variant", "New variant", fields(), { id: m.id })
              }
            >
              + Add variant
            </button>
          </div>
        </section>
      )}
      <Grid
        title="Stock by variant"
        heads={[
          "Medicine",
          "SKU",
          "Potency",
          "Form",
          "Available",
          "Minimum",
          "Sale",
          "Status",
        ]}
        rows={variants.map((v) => {
          const count = available(p, v, today),
            s = !v.active
              ? "Inactive"
              : !count
                ? "Out of stock"
                : count <= v.min
                  ? "Low stock"
                  : "In stock";
          return {
            tag: s,
            keywords: [v.barcode, v.maker, v.unit].join(" "),
            cells: [
              name(v),
              v.sku,
              v.potency,
              v.form,
              count + " " + v.unit,
              v.min,
              money(v.price),
              s,
            ],
            actions: (
              <>
                <Link href={"/admin/inventory/batches/" + v.sku}>Batches</Link>
                <button
                  onClick={() =>
                    open("Variant", skuName(v.sku), fields(v), {
                      edit: v.sku,
                      id: v.medicine,
                      unit: v.unit,
                      form: v.form,
                      potency: v.potency,
                    })
                  }
                >
                  Pricing & limits
                </button>
                <Link href={"/admin/purchases/new/" + v.sku}>Order</Link>
                <button
                  onClick={() =>
                    label(v.barcode, name(v), v.potency + " · " + v.form)
                  }
                >
                  Label
                </button>
              </>
            ),
          };
        })}
      />
      {m && (
        <>
          <Grid
            title="Price history"
            heads={["Date", "SKU", "Cost", "Selling"]}
            rows={p.prices
              .filter((x) => variants.some((v) => v.sku === x.sku))
              .map((x) => ({
                cells: [
                  clinicDay(new Date(x.at)),
                  x.sku,
                  money(x.cost),
                  money(x.price),
                ],
              }))}
          />
          {variants.map((v) => (
            <div key={v.sku}>{movements(v.sku)}</div>
          ))}
        </>
      )}
    </>
  );
}
