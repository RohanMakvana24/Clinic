import { useRole } from "../management/Roles";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Grid, type Field } from "./Controls";
import type { Workspace } from "./Pharmacy";
import { useClinicStore } from "../ClinicStoreProvider";
import {
  batch,
  charges,
  clinicDay,
  eligible,
  matches,
  money,
  round,
  supplied,
  totalSupplied,
  value,
  variant,
  type Supply,
} from "@/lib/admin-pharmacy";

export function Dispensing({
  view,
  id,
  c,
  p,
  skuName,
  today,
  open,
  label,
}: Workspace) {
  const [selected, select] = useState(view.endsWith("history") ? "" : id);
  const [error, setError] = useState("");
  const doctor = useRole() === "Doctor";
  const router = useRouter();
  const { actions } = useClinicStore();
  const queue = (c.digitalPrescriptions || []).filter((r) =>
    ["Finalized", "Revised"].includes(r.status),
  );
  const rx = queue.find((r) => r.id === selected);
  function bill(s: Supply) {
    const r = c.digitalPrescriptions?.find((x) => x.id === s.rx);
    if (!r || charges(c, s.rx, s.item).length) return;
    const v = variant(p, s.sku);
    const rows = p.supplies.filter(
      (x) => x.rx === s.rx && x.item === s.item && supplied(x) > 0,
    );
    const res = actions.saveBillingInvoice({
      lifecycle: "Draft",
      category: "Medicines",
      patientId: r.patientId,
      date: today,
      prescriptionId: r.id,
      visitId: r.visitId,
      caseId: r.caseId,
      items: rows.map((x, i) => ({
        id: "disp-" + x.id,
        sortOrder: i,
        sourceType: "medicine",
        prescriptionId: r.id,
        prescriptionItemId: x.item,
        medicineName: x.description || skuName(x.sku),
        formulation: v.form,
        potencyOrStrength: v.potency,
        name: x.description || skuName(x.sku),
        description: "Dispensed " + x.id,
        category: "Medicine Charges",
        quantity: supplied(x),
        unitPricePaise: x.price,
      })),
    });
    if (res.ok) router.push("/admin/billing/" + res.invoice.id + "/edit");
    else setError(res.error);
  }
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {view.endsWith("history") ? null : (
        <>
          {rx && (
            <section>
              <header>
                <h2>
                  {rx.patientName} · {rx.prescriptionNumber}
                </h2>
                {doctor && <Link href={"/admin/prescriptions/" + rx.id}>Review Rx</Link>}
              </header>
              <p>
                {rx.assignedDoctor} · {rx.date} · {rx.status} v{rx.revision}
              </p>
              <p>
                Allergies ·{" "}
                {c.patients.find((x) => x.id === rx.patientId)?.allergies ||
                  "Not recorded"}
              </p>
              {rx.items.map((i) => {
                const prior = p.supplies.find(
                  (s) => s.rx === rx.id && s.item === i.id,
                );
                const done = totalSupplied(p, rx.id, i.id);
                const limit = Number(i.quantity || prior?.limit);
                const variants = p.variants.filter(
                  (v) =>
                    matches(v, i) &&
                    c.medicineCatalog?.some(
                      (m) =>
                        m.id === v.medicine &&
                        m.name === i.medicineName &&
                        !m.archived,
                    ),
                );
                return (
                  <section key={i.id}>
                    <h3>
                      {i.medicineName} · {i.strengthOrPotency} · {i.formulation}
                    </h3>
                    <p>
                      {i.customInstructions} · {i.frequency} {i.timingRelation}
                    </p>
                    <p>
                      {done} / {limit || "Review quantity"} {i.quantityUnit}{" "}
                      supplied
                    </p>
                    {!variants.length && (
                      <p>
                        No exact catalogue and unit match. Review the
                        prescription.
                      </p>
                    )}
                    {variants.map((v) => {
                      const lots = eligible(p, v, today);
                      return (
                        <button
                          key={v.sku}
                          disabled={
                            p.holds.includes(rx.id) ||
                            !lots.length ||
                            (!!limit && done >= limit)
                          }
                          onClick={() => {
                            const fields: Field[] = lots.map((b) => [
                              b.id,
                              b.no +
                                " • " +
                                (b.expiry || "No expiry") +
                                " • " +
                                b.location +
                                " • " +
                                b.qty +
                                " " +
                                v.unit,
                              "number",
                              0,
                            ]);
                            if (!limit)
                              fields.unshift([
                                "limit",
                                "Reviewed total units to supply",
                                "number",
                              ]);
                            open(
                              "Supply",
                              rx.patientName + " · " + skuName(v.sku),
                              fields,
                              {
                                id: rx.id,
                                sku: v.sku,
                                item: i.id,
                                revision: String(rx.revision),
                              },
                              <p>
                                {done} of {limit || "unconfirmed"} supplied ·{" "}
                                {money(v.price)} per {v.unit}. Select quantities
                                by lot, earliest expiry first. Check the current
                                Rx before confirming.
                              </p>,
                            );
                          }}
                        >
                          {v.sku} ·{" "}
                          {lots.length ? "Supply " + v.unit : "No usable stock"}
                        </button>
                      );
                    })}
                  </section>
                );
              })}
            </section>
          )}
          <Grid
            title="Prescription queue"
            heads={[
              "Patient",
              "Reference",
              "Date",
              "Doctor",
              "Items",
              "Status",
            ]}
            rows={queue.map((r) => {
              const amounts = r.items.map((i) => {
                const done = totalSupplied(p, r.id, i.id),
                  limit = Number(
                    i.quantity ||
                      p.supplies.find((s) => s.rx === r.id && s.item === i.id)
                        ?.limit,
                  );
                return !done ? 0 : done === limit ? 2 : 1;
              });
              const status = p.holds.includes(r.id)
                ? "On hold"
                : amounts.length && amounts.every((n) => n === 2)
                  ? "Completed"
                  : amounts.some(Boolean)
                    ? "Partial"
                    : "Awaiting";
              return {
                date: r.date,
                tag: status,
                keywords: [
                  r.patientId,
                  r.caseId,
                  r.queueTokenId,
                  r.appointmentId,
                ].join(" "),
                cells: [
                  r.patientName,
                  r.prescriptionNumber,
                  r.date,
                  r.assignedDoctor,
                  r.items.length,
                  status,
                ],
                actions: (
                  <>
                    <button
                      onClick={() => {
                        select(r.id);
                        window.scrollTo(0, 0);
                      }}
                    >
                      Review
                    </button>
                    <button
                      onClick={() =>
                        open(
                          "Pause",
                          r.patientName,
                          [],
                          { id: r.id },
                          status === "On hold" ? "Resume?" : "Hold supply?",
                        )
                      }
                    >
                      {status === "On hold" ? "Resume" : "Hold"}
                    </button>
                  </>
                ),
              };
            })}
          />
        </>
      )}
      <Grid
        title="Supply history"
        heads={[
          "Reference",
          "Prescription",
          "Patient",
          "Medicine",
          "Net units",
          "Value",
          "Billing",
        ]}
        rows={p.supplies
          .filter((s) => !view.endsWith("history") || !id || s.patient === id)
          .map((s) => {
            const billed = charges(c, s.rx, s.item),
              v = variant(p, s.sku),
              net = totalSupplied(p, s.rx, s.item);
            const status = !billed.length
              ? "Unbilled"
              : round(billed.reduce((a, b) => a + b.qty, 0)) === net &&
                  billed.every((x) => x.price === s.price)
                ? "Linked"
                : "Reconcile";
            return {
              date: clinicDay(new Date(s.at)),
              tag: status,
              keywords: s.picks.map((a) => batch(p, a.lot).no).join(" "),
              cells: [
                s.id,
                s.rx,
                s.patient,
                skuName(s.sku),
                supplied(s),
                money(value(supplied(s), s.price)),
                status,
              ],
              actions: (
                <>
                  {doctor && (billed.length ? (
                    <Link href={"/admin/billing/" + billed[0].id}>Invoice</Link>
                  ) : (
                    !!net && (
                      <button onClick={() => bill(s)}>Bill supply</button>
                    )
                  ))}
                  <button
                    onClick={() =>
                      label(
                        v.barcode,
                        s.description || skuName(v.sku),
                        <>
                          {s.patient} • {s.rx} • {supplied(s)} {v.unit}
                          <br />
                          {s.picks
                            .map((a) => batch(p, a.lot).no)
                            .join(", ")} · {s.instructions}
                        </>,
                      )
                    }
                  >
                    Label
                  </button>
                  {!!supplied(s) && (
                    <button
                      onClick={() =>
                        open(
                          "Reverse",
                          "Reverse " + s.id,
                          [
                            [
                              "lot",
                              "Lot",
                              s.picks
                                .filter((a) => a.qty > a.returned)
                                .map((a) => [
                                  a.lot,
                                  batch(p, a.lot).no +
                                    " • " +
                                    round(a.qty - a.returned),
                                ]),
                            ],
                            ["qty", "Units", "number"],
                            [
                              "kind",
                              "Reason",
                              ["Before handover", "Patient return"],
                            ],
                            ["note", "Explanation"],
                          ],
                          { id: s.id },
                          "Patient returns are quarantined. Review linked invoice separately.",
                        )
                      }
                    >
                      Reverse
                    </button>
                  )}
                </>
              ),
            };
          })}
      />
    </>
  );
}
