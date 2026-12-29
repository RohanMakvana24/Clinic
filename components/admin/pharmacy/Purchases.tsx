import { useState } from "react";
import Link from "next/link";
import type { Workspace } from "./Pharmacy";
import { Grid, Paper, Attachment, type Field } from "./Controls";
import {
  clinicDay,
  money,
  orderTotal,
  payable,
  round,
  type Order,
} from "@/lib/admin-pharmacy";
import type { Supplier } from "@/lib/admin-types";

export function Purchases({ view, id, p, c, open, skuName }: Workspace) {
  const [preview, show] = useState("");
  const [key, sku] = id.split("/");
  const supplier = c.suppliers.find((x) => x.id === key);
  const order = p.orders.find((x) => x.id === key);
  const supplierName = (o: Order) =>
    c.suppliers.find((x) => x.id === o.supplier)?.name || o.supplier;
  const list = p.orders.filter(
    (o) => (!supplier || o.supplier === key) && (!order || o.id === key),
  );
  function edit(s?: Supplier) {
    open(
      "Supplier",
      s?.name || "New supplier",
      [
        ["name", "Business name", "text", s?.name],
        ["person", "Contact person", "text", s?.contactPerson],
        ["phone", "Demo phone", "text", s?.phone],
        ["address", "Address", "textarea", s?.address, true],
        ["gst", "Business reference", "text", s?.gst, true],
        ["note", "Notes", "textarea", s?.notes, true],
        ["city", "City", "text", s?.city || "Rajkot"],
        ["email", "Email", "email", s?.email, true],
        ["terms", "Terms", "text", s?.paymentTerms, true],
        ["status", "Status", ["Active", "Inactive"], s?.status || "Active"],
      ],
      { id: s?.id || "" },
    );
  }
  function create(o?: Order) {
    const v = p.variants.find((x) => x.sku === sku);
    const options: [string, string][] = p.variants
      .filter((x) => x.active)
      .map((x) => [x.sku, skuName(x.sku) + " / " + x.unit]);
    const fields: Field[] = [
      [
        "supplier",
        "Supplier",
        c.suppliers
          .filter((s) => s.status === "Active")
          .map((s) => [s.id, s.name]),
        o?.supplier || supplier?.id,
      ],
      ["invoice", "Supplier reference", "text", o?.invoice, true],
      ["dateOrdered", "Order date", "date", o?.date || clinicDay()],
      ["expected", "Expected delivery", "date", o?.expected, true],
      ["terms", "Terms", "text", o?.terms || supplier?.paymentTerms, true],
      ["discount", "Discount ₹", "number", (o?.discount || 0) / 100],
      ["tax", "Tax as entered ₹", "number", (o?.tax || 0) / 100],
      ["fees", "Shipping and fees ₹", "number", (o?.fees || 0) / 100],
      ["note", "Notes", "textarea", o?.note, true],
      ["mode", "Save as", ["Draft", "Order", "Receive now"], "Order"],
      ["no", "Direct purchase batch", "text", "", true],
      ["date", "Direct purchase expiry", "date", "", true],
    ];
    for (let i = 0; i < (o?.lines.length || 1); i++) {
      const l = o?.lines[i];
      fields.push(
        ["sku" + i, "SKU", options, l?.sku || sku],
        ["qty" + i, "Quantity", "number", l?.qty || v?.target || 1],
        ["packs" + i, "Quantity in", ["Units", "Packs"], "Units"],
        [
          "cost" + i,
          "Cost ₹ per base unit",
          "number",
          l ? l.cost / 100 : v ? v.cost / 100 : undefined,
        ],
      );
    }
    open(
      "Order",
      o ? "Resume purchase" : "New purchase",
      fields,
      {
        id: o?.id || "",
        lines: String(o?.lines.length || 1),
        attachment: o?.attachment || "",
      },
      "Receive now supports one SKU. Use Order for multiple lines and partial receipts. Payables accrue on accepted goods.",
    );
  }
  function settle(o: Order) {
    const amount = payable(p, o);
    open(
      amount > 0 ? "Payment" : "Refund",
      supplierName(o) + " · " + o.id,
      [
        ["amount", "Amount ₹", "number", Math.abs(amount) / 100],
        ["method", "Method", ["Cash", "UPI", "Card", "Bank Transfer"]],
        ["note", "Reference", "text", "", true],
      ],
      { id: o.id },
      amount > 0
        ? "Outstanding " + money(amount)
        : "Receive supplier refund " + money(-amount),
    );
  }
  if (view === "suppliers" && !supplier)
    return (
      <>
        <button className="primary" onClick={() => edit()}>
          + Add supplier
        </button>
        <Grid
          title="Supplier directory"
          heads={["Name", "Contact", "Phone", "City", "Terms", "Due", "Status"]}
          rows={c.suppliers.map((s) => ({
            cells: [
              s.name,
              s.contactPerson,
              s.phone,
              s.city,
              s.paymentTerms,
              money(
                p.orders
                  .filter((o) => o.supplier === s.id)
                  .reduce((n, o) => n + payable(p, o), 0),
              ),
              s.status,
            ],
            tag: s.status,
            actions: (
              <>
                <Link href={"/admin/suppliers/" + s.id}>Ledger</Link>
                <button onClick={() => edit(s)}>Edit</button>
              </>
            ),
          }))}
        />
      </>
    );
  const entries = p.entries.filter(
    (e) =>
      list.some((o) => o.id === e.order) &&
      (view !== "purchases/returns" ||
        ["Return", "Refund", "Credit"].includes(e.kind)),
  );
  const voucher = p.entries.find((e) => e.id === preview);
  const po = p.orders.find((o) => o.id === (voucher?.order || preview));
  return (
    <>
      {po && (
        <Paper
          close={() => show("")}
          title={
            voucher
              ? voucher.kind + " voucher · " + voucher.id
              : "Purchase order · " + po.id
          }
        >
          <p>
            {supplierName(po)} · {po.id} ·{" "}
            {voucher ? clinicDay(new Date(voucher.at)) : po.date}
          </p>
          <p>Supplier reference {po.invoice || "—"}</p>
          {voucher ? (
            <>
              <p>
                {voucher.method} {voucher.ref} · {money(voucher.amount)}
              </p>
              {p.moves
                .filter((m) => m.ref === voucher.id)
                .map((m) => (
                  <p key={m.id}>
                    {skuName(m.sku)} · {m.lot} · {m.delta}
                  </p>
                ))}
            </>
          ) : (
            <>
              <table>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Units</th>
                    <th>Rate</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {po.lines.map((l) => (
                    <tr key={l.sku}>
                      <td>{skuName(l.sku)}</td>
                      <td>{l.qty}</td>
                      <td>{money(l.cost)}</td>
                      <td>{money(Math.round(l.qty * l.cost))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>
                Discount {money(po.discount || 0)} · Tax {money(po.tax || 0)} ·
                Fees {money(po.fees || 0)}
              </p>
              <b>Total {money(orderTotal(po))}</b>
              <p>
                {po.terms} {po.note}
              </p>
            </>
          )}
          <p>Authorized by __________________</p>
        </Paper>
      )}
      {supplier && (
        <section>
          <h2>{supplier.name}</h2>
          <p>
            {supplier.contactPerson} · {supplier.email} · {supplier.phone} ·{" "}
            {supplier.city}
          </p>
          <p>
            {supplier.address} {supplier.gst} {supplier.notes}
          </p>
          <b>
            Net payable {money(list.reduce((a, o) => a + payable(p, o), 0))}
          </b>{" "}
          <button onClick={() => edit(supplier)}>Edit</button>
        </section>
      )}
      {view === "purchases/returns" ? (
        <Link href="/admin/inventory/batches">
          Select received batch to return →
        </Link>
      ) : (
        <>
          {!order && (
            <button className="primary" onClick={() => create()}>
              Create order / direct receipt
            </button>
          )}
          <Grid
            title="Purchase register"
            heads={[
              "Order",
              "Supplier",
              "Invoice",
              "Date",
              "Ordered",
              "Expected",
              "Payable",
              "Status",
            ]}
            rows={list.map((o) => {
              const s = o.closed
                ? "Closed"
                : o.draft
                  ? "Draft"
                  : o.lines.every((l) => l.qty === l.received)
                    ? "Received"
                    : o.lines.some((l) => l.received)
                      ? "Partial"
                      : "Ordered";
              return {
                date: o.date,
                cells: [
                  o.id,
                  supplierName(o),
                  o.invoice,
                  o.date,
                  money(orderTotal(o)),
                  o.expected || "",
                  money(payable(p, o)),
                  s,
                ],
                tag: s,
                actions: (
                  <>
                    <Link href={"/admin/purchases/" + o.id}>Details</Link>
                    <button onClick={() => show(o.id)}>Print order</button>
                    {o.attachment && <Attachment id={o.attachment} />}
                    {o.draft && !o.closed && (
                      <button onClick={() => create(o)}>Resume</button>
                    )}
                    {!!payable(p, o) && (
                      <button onClick={() => settle(o)}>
                        {payable(p, o) > 0 ? "Pay" : "Refund"}
                      </button>
                    )}
                    {!o.closed && s !== "Received" && (
                      <button
                        onClick={() =>
                          open(
                            "Cancel remainder",
                            "Close " + o.id,
                            [],
                            { id: o.id },
                            "Keep existing receipts and cancel outstanding quantities?",
                          )
                        }
                      >
                        Close
                      </button>
                    )}
                  </>
                ),
              };
            })}
          />
          {order && (
            <section>
              <h2>
                {order.id} · {supplierName(order)}
              </h2>
              <p>
                {order.terms} {order.note}
              </p>
              <header>
                Discount {money(order.discount || 0)} · Tax{" "}
                {money(order.tax || 0)} · Shipping and fees{" "}
                {money(order.fees || 0)}
                <b>Total {money(orderTotal(order))}</b>
              </header>
              <small>
                Receipts apply invoice adjustments proportionally. Inventory
                value uses the entered item cost.
              </small>
            </section>
          )}
          {order && (
            <Grid
              title={order.id + " · " + supplierName(order)}
              heads={["Medicine", "Units", "Received", "Pending", "Cost"]}
              rows={order.lines.map((l) => {
                const remaining = round(l.qty - l.received);
                return {
                  cells: [
                    skuName(l.sku),
                    l.qty,
                    l.received,
                    order.closed ? 0 : remaining,
                    money(l.cost),
                  ],
                  actions: !!remaining && !order.closed && !order.draft && (
                    <button
                      className="primary"
                      onClick={() =>
                        open(
                          "Receive",
                          skuName(l.sku),
                          [
                            ["qty", "Accepted base units", "number", remaining],
                            ["no", "Batch number"],
                            ["manufactured", "Manufactured", "date", "", true],
                            ["date", "Expiry", "date", "", true],
                            ["location", "Location", p.locations, p.location],
                            ["hold", "Quarantine", ["No", "Yes"], "No"],
                            [
                              "note",
                              "Delivery notes / rejected units",
                              "text",
                              "",
                              true,
                            ],
                          ],
                          { id: order.id, sku: l.sku },
                        )
                      }
                    >
                      Receive
                    </button>
                  ),
                };
              })}
            />
          )}
        </>
      )}
      <Grid
        title="Supplier ledger"
        heads={[
          "Date",
          "Order",
          "Entry",
          "Type",
          "Method",
          "Amount",
          "Reference",
        ]}
        rows={entries.map((e) => ({
          date: clinicDay(new Date(e.at)),
          tag: e.kind,
          cells: [
            clinicDay(new Date(e.at)),
            e.order,
            e.id,
            e.kind,
            e.method,
            money(e.amount),
            e.ref,
          ],
          actions: (
            <>
              <button onClick={() => show(e.id)}>Voucher</button>
              {e.kind === "Return" &&
                !p.entries.some(
                  (x) => x.kind === "Credit" && x.ref === e.id,
                ) && (
                  <button
                    onClick={() =>
                      open(
                        "Credit",
                        "Supplier credit",
                        [
                          [
                            "credit",
                            "Approved credit ₹",
                            "number",
                            e.amount / 100,
                          ],
                        ],
                        { id: e.order, returnId: e.id },
                        "Returned item cost " + money(e.amount),
                      )
                    }
                  >
                    Apply credit
                  </button>
                )}
            </>
          ),
        }))}
      />
    </>
  );
}
