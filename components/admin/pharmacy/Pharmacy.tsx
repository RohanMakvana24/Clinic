"use client";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Boxes, ArrowUpRight } from "lucide-react";
import { useClinicStore } from "../ClinicStoreProvider";
import { PageHeader } from "../PageHeader";
import type { ClinicStoreState } from "@/lib/admin-types";
import {
  alerts,
  available,
  clinicDay,
  money,
  orderTotal,
  payable,
  status,
  supplied,
  value,
  type Pharmacy as Stock,
  type Variant,
} from "@/lib/admin-pharmacy";
import { Editor, Grid, Paper, type FormSpec, type Open } from "./Controls";
import { Inventory } from "./Inventory";
import { Purchases } from "./Purchases";
import { Dispensing } from "./Dispensing";
import "./pharmacy.css";

export type Workspace = {
  c: ClinicStoreState;
  p: Stock;
  open: Open;
  today: string;
  view: string;
  id: string;
  name: (v: Variant) => string;
  skuName: (s: string) => string;
  label: (code: string, title: string, body: ReactNode) => void;
};
const tabs: Record<string, string> = {
  pharmacy: "Overview",
  "pharmacy/medicines": "Medicines",
  inventory: "Inventory",
  "inventory/batches": "Batches",
  "pharmacy/dispensing": "Dispensing",
  "pharmacy/dispensing/history": "Supply history",
  purchases: "Purchases",
  "purchases/returns": "Returns",
  suppliers: "Suppliers",
  "inventory/movements": "Movements",
  "inventory/adjustments": "Adjustments",
  "inventory/counts": "Stock counts",
  "inventory/alerts": "Alerts",
  "pharmacy/reports": "Reports",
  "pharmacy/settings": "Settings",
};
export default function Pharmacy() {
  const path = usePathname()
    .slice(7)
    .replace(/^medicines$/, "pharmacy/medicines");
  const { state } = useClinicStore();
  if (!state?.pharmacy) return <p>Loading inventory…</p>;
  return <Screen key={path} path={path} c={state} p={state.pharmacy} />;
}
function Screen({
  path,
  c,
  p,
}: {
  path: string;
  c: ClinicStoreState;
  p: Stock;
}) {
  const [spec, set] = useState<FormSpec>();
  const [paper, show] = useState<ReactNode>();
  const [notice, say] = useState("");
  const [date] = useState(() => clinicDay());
  const view =
    Object.keys(tabs)
      .reverse()
      .find((k) => path === k || path.startsWith(k + "/")) || "pharmacy";
  const id = decodeURIComponent(path.slice(view.length + 1));
  const open: Open = (task, title, fields, fixed = {}, context) =>
    set({ task, title, fields, fixed, context, state: c });
  const name = (v: Variant) =>
    c.medicineCatalog?.find((m) => m.id === v.medicine)?.name || v.medicine;
  const skuName = (sku: string) => {
    const v = p.variants.find((x) => x.sku === sku);
    return v
      ? [name(v), v.potency, v.form, sku].filter(Boolean).join(" · ")
      : sku;
  };
  const props: Workspace = {
    view,
    id,
    p,
    c,
    today: date,
    open,
    name,
    skuName,
    label: (barcode, title, body) =>
      show(
        <Paper barcode={barcode} title={title} close={() => show(undefined)}>
          {body}
        </Paper>,
      ),
  };
  const title = view === "pharmacy" ? "Pharmacy & inventory" : tabs[view];
  return (
    <div className="ph">
      <PageHeader
        title={title}
        description="Manage supplies, receipts and patient dispensing."
        icon={Boxes}
        actions={
          <div className="ph-actions">
            <Link href="/admin/pharmacy/medicines/new">+ Medicine</Link>
            <Link className="primary" href="/admin/purchases/new">
              + New purchase
            </Link>
          </div>
        }
      />
      <nav>
        {Object.entries(tabs).map(([slug, text]) => (
          <Link
            key={slug}
            aria-current={view === slug ? "page" : undefined}
            href={"/admin/" + slug}
          >
            {text}
          </Link>
        ))}
      </nav>
      {notice && (
        <button role="status" onClick={() => say("")}>
          {notice} ×
        </button>
      )}
      {view === "pharmacy" || view === "pharmacy/reports" ? (
        <Overview {...props} />
      ) : view.startsWith("pharmacy/dispensing") ? (
        <Dispensing {...props} />
      ) : view === "suppliers" || view.startsWith("purchases") ? (
        <Purchases {...props} />
      ) : (
        <Inventory {...props} />
      )}
      {spec && (
        <Editor
          spec={spec}
          close={() => set(undefined)}
          done={(ref) => {
            set(undefined);
            say(spec.task + " saved · " + ref);
          }}
        />
      )}
      {paper}
    </div>
  );
}
function Overview({ c, p, today, view, skuName }: Workspace) {
  const issues = alerts(p, today);
  const buckets = p.lots.map((b) => ({
    b,
    s: status(
      b,
      p.variants.find((v) => v.sku === b.sku)!,
      today,
    ),
  }));
  const cost = (s?: string) =>
    buckets.reduce(
      (n, { b, s: t }) => n + (!s || s === t ? value(b.qty, b.cost) : 0),
      0,
    );
  const metrics = [
    ["Medicines", c.medicineCatalog?.length, "pharmacy/medicines"],
    ["Active variants", p.variants.filter((v) => v.active).length, "inventory"],
    ["Usable value", money(cost("Available")), "inventory/batches"],
    [
      "Supplies today",
      p.supplies.filter((s) => clinicDay(new Date(s.at)) === today).length,
      "pharmacy/dispensing/history",
    ],
    ...["Low stock", "Out of stock", "Expiring soon", "Expired"].map((x) => [
      x,
      issues.filter((a) => a.type === x).length,
      "inventory/alerts",
    ]),
  ];
  const [report, choose] = useState("Stock valuation");
  const links: Record<string, string> = {
    "Stock by variant": "inventory",
    "Batch / expiry": "inventory/batches",
    "Low stock": "inventory/alerts",
    "Purchase register": "purchases",
    Returns: "purchases/returns",
    "Supplier dues": "suppliers",
    Dispensing: "pharmacy/dispensing/history",
    "Stock ledger": "inventory/movements",
    Adjustments: "inventory/adjustments",
    "Physical count": "inventory/counts",
  };
  const data = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(Date.parse(today) - (6 - i) * 86400000)
      .toISOString()
      .slice(0, 10);
    const m = p.moves.filter((x) => clinicDay(new Date(x.at)) === date);
    return {
      date,
      in: m.filter((x) => x.kind === "Receipt").length,
      out: m.filter((x) => x.kind === "Dispensing").length,
    };
  });
  const max = Math.max(1, ...data.flatMap((x) => [x.in, x.out]));
  return (
    <>
      <div className="ph-metrics">
        {metrics.map(([k, n, href]) => (
          <Link key={k} href={"/admin/" + href}>
            <ArrowUpRight size={16} />
            {k}
            <strong>{n}</strong>
          </Link>
        ))}
      </div>
      <div className="ph-split">
        <section>
          <h2>Stock movements · last 7 days</h2>
          <p>Receipt and dispensing entries per day</p>
          <div className="ph-chart">
            {data.map((x) => (
              <div key={x.date}>
                <div>
                  <i style={{ height: (100 * x.in) / max + "%" }} />
                  <i style={{ height: (100 * x.out) / max + "%" }} />
                </div>
                {x.date.slice(-2)}
                <small>
                  {x.in} / {x.out}
                </small>
              </div>
            ))}
          </div>
        </section>
        <section>
          <h2>Stock at cost</h2>
          {["Available", "Expired", "Quarantined", "Review expiry"].map((s) => (
            <header key={s}>
              {s}
              <b>{money(cost(s))}</b>
            </header>
          ))}
          <header>
            Total physical<b>{money(cost())}</b>
          </header>
          <small>
            Excludes {p.lots.filter((b) => b.qty && !b.cost).length} lots with
            unknown or zero acquisition cost.
          </small>
        </section>
      </div>
      {view === "pharmacy/reports" ? (
        <>
          <section>
            <div className="ph-actions">
              {Object.entries(links).map(([n, l]) => (
                <Link key={n} href={"/admin/" + l}>
                  {n}
                </Link>
              ))}
            </div>
          </section>
          <select
            aria-label="Report"
            value={report}
            onChange={(e) => choose(e.target.value)}
          >
            {[
              "Stock valuation",
              "Supplier purchases",
              "Dispensing by SKU",
              "Supplier transactions",
              "Expiry ageing",
              "Supply charges",
              "Reversals",
              "Stock by category",
              "Low stock",
              "Out of stock",
            ].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          {report === "Expiry ageing" ? (
            <Grid
              key={report}
              title={report}
              heads={[
                "Variant",
                "Batch",
                "Expiry",
                "Bucket",
                "Status",
                "Quantity",
                "Value",
              ]}
              rows={buckets
                .filter(({ b }) => b.qty > 0)
                .map(({ b, s }) => {
                  const days =
                    (Date.parse(b.expiry) - Date.parse(today)) / 86400000;
                  const tag =
                    !b.expiry || s === "Review expiry"
                      ? "Unknown"
                      : days < 0
                        ? "Expired"
                        : days <= 7
                          ? "0–7 days"
                          : days <= 30
                            ? "8–30 days"
                            : days <= 60
                              ? "31–60 days"
                              : days <= 90
                                ? "61–90 days"
                                : "Over 90 days";
                  return {
                    cells: [
                      skuName(b.sku),
                      b.no,
                      b.expiry,
                      tag,
                      s,
                      b.qty,
                      money(value(b.qty, b.cost)),
                    ],
                    tag,
                    date: b.expiry,
                  };
                })}
            />
          ) : report === "Supply charges" ? (
            <Grid
              key={report}
              title={report}
              heads={[
                "Date",
                "Supply",
                "Product",
                "Quantity",
                "Unit price",
                "Net supply at list price",
              ]}
              rows={p.supplies.map((s) => ({
                date: clinicDay(new Date(s.at)),
                cells: [
                  clinicDay(new Date(s.at)),
                  s.id,
                  s.description,
                  supplied(s),
                  money(s.price),
                  money(value(supplied(s), s.price)),
                ],
              }))}
            />
          ) : report === "Reversals" ? (
            <Grid
              key={report}
              title={report}
              heads={["Date", "Variant", "Lot", "Type", "Units", "Reason"]}
              rows={p.moves
                .filter((m) => ["Patient return", "Reversal"].includes(m.kind))
                .map((m) => ({
                  date: clinicDay(new Date(m.at)),
                  cells: [
                    clinicDay(new Date(m.at)),
                    skuName(m.sku),
                    m.lot,
                    m.kind,
                    m.delta,
                    m.note,
                  ],
                  tag: m.kind,
                }))}
            />
          ) : ["Low stock", "Out of stock"].includes(report) ? (
            <Grid
              key={report}
              title={report}
              heads={["Variant", "Details"]}
              rows={issues
                .filter((a) => a.type === report)
                .map((a) => ({ cells: [skuName(a.sku), a.detail] }))}
            />
          ) : report === "Supplier transactions" ? (
            <Grid
              key={report}
              title={report}
              heads={["Date", "Order", "Type", "Method", "Total"]}
              rows={p.entries.map((e) => ({
                cells: [
                  clinicDay(new Date(e.at)),
                  e.order,
                  e.kind,
                  e.method,
                  money(e.amount),
                ],
                tag: e.kind,
                date: clinicDay(new Date(e.at)),
              }))}
            />
          ) : report === "Supplier purchases" ? (
            <Grid
              key={report}
              title={report}
              heads={["Supplier", "Orders", "Ordered", "Due"]}
              rows={c.suppliers.map((x) => {
                const orders = p.orders.filter(
                  (o) => o.supplier === x.id && !o.draft,
                );
                return {
                  cells: [
                    x.name,
                    orders.length,
                    money(orders.reduce((a, o) => a + orderTotal(o), 0)),
                    money(orders.reduce((a, o) => a + payable(p, o), 0)),
                  ],
                };
              })}
            />
          ) : (
            <Grid
              key={report}
              title={report}
              heads={[
                "Variant",
                "Maker",
                "Category",
                "Unit",
                "Available",
                "Cost",
                "Potential sales",
                "Dispensing events",
              ]}
              rows={p.variants.map((v) => {
                const qty = available(p, v, today);
                return {
                  cells: [
                    skuName(v.sku),
                    v.maker,
                    c.medicineCatalog?.find((m) => m.id === v.medicine)
                      ?.category || "",
                    v.unit,
                    qty,
                    money(
                      buckets.reduce(
                        (n, x) =>
                          n +
                          (x.b.sku === v.sku && x.s === "Available"
                            ? value(x.b.qty, x.b.cost)
                            : 0),
                        0,
                      ),
                    ),
                    money(value(qty, v.price)),
                    p.supplies.filter((s) => s.sku === v.sku).length,
                  ],
                  tag:
                    report === "Stock by category"
                      ? c.medicineCatalog?.find((m) => m.id === v.medicine)
                          ?.category
                      : v.maker,
                };
              })}
            />
          )}
        </>
      ) : (
        <>
          <Grid
            title="Stock requiring attention"
            heads={["Variant", "Alert", "Details"]}
            rows={issues.map((a) => ({
              cells: [skuName(a.sku), a.type, a.detail],
              tag: a.type,
              actions: <Link href="/admin/inventory/alerts">Review</Link>,
            }))}
          />
          <Grid
            title="Recent activity"
            heads={["Date", "Action", "Medicine", "Change", "Reference"]}
            rows={p.moves.slice(0, 8).map((m) => ({
              cells: [
                clinicDay(new Date(m.at)),
                m.kind,
                skuName(m.sku),
                m.delta,
                m.ref,
              ],
            }))}
          />
        </>
      )}
    </>
  );
}
