import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Layers,
  Receipt,
  Stethoscope,
} from "lucide-react";
import { updateClinicStore } from "@/lib/admin-store";
import type { ClinicStoreState } from "@/lib/admin-types";
import { money } from "@/lib/admin-pharmacy";
import { useAdminActions } from "../actions/AdminActionsProvider";
import { changeWorkspace } from "./Mode";
import styles from "./ClinicSettings.module.css";

export function ClinicSettings({ state }: { state: ClinicStoreState }) {
  const { notify } = useAdminActions();
  const validity = state.caseValidityDays ?? 7;
  const [days, setDays] = useState(String(validity));
  const [saved, setSaved] = useState(false);
  const fee = state.billingServices?.find(
    (service) =>
      service.status === "Active" && service.isDefaultNewConsultation,
  );
  const changed = Number(days) !== validity;
  return (
    <div className={styles.layout}>
      <section className={styles.overview}>
        <div className={styles.icon}>
          <Stethoscope size={24} aria-hidden />
        </div>
        <div>
          <small>Clinic setup</small>
          <h2>{state.doctor.clinicName}</h2>
          <p>
            {[state.doctor.name, state.doctor.degree, state.doctor.city]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <Link href="/admin/profile">
          Edit doctor profile <ArrowRight size={15} aria-hidden />
        </Link>
      </section>

      <div className={styles.cards}>
        <section>
          <div className={styles.icon}>
            <CalendarDays size={20} aria-hidden />
          </div>
          <h2>Case validity</h2>
          <p>
            Returning patients get half the regular fee during this period. The
            opening day counts as day one.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const next = Number(days);
              if (
                !Number.isInteger(next) ||
                next < 1 ||
                next > 3650 ||
                !changed
              )
                return;
              updateClinicStore((current) => ({
                ...current,
                caseValidityDays: next,
              }));
              setSaved(true);
              notify("Case validity saved");
            }}
          >
            <label htmlFor="case-validity">Validity in days</label>
            <div className={styles.controls}>
              <input
                id="case-validity"
                type="number"
                min="1"
                max="3650"
                required
                value={days}
                onChange={(e) => {
                  setDays(e.target.value);
                  setSaved(false);
                }}
              />
              <button type="submit" className="primary" disabled={!changed}>
                Save validity
              </button>
            </div>
            {saved && (
              <small role="status" className={styles.saved}>
                <Check size={14} aria-hidden /> Saved
              </small>
            )}
          </form>
        </section>
        <section>
          <div className={styles.icon}>
            <Receipt size={20} aria-hidden />
          </div>
          <h2>Consultation fees</h2>
          <p>Manage the default fees used when opening a case.</p>
          <div className={styles.rate}>
            <span>New case fee</span>
            <strong>{fee ? money(fee.defaultChargePaise) : "Not set"}</strong>
          </div>
          <Link href="/admin/billing/services">
            Manage fees <ArrowRight size={15} aria-hidden />
          </Link>
        </section>
      </div>

      <section>
        <details>
          <summary className={styles.advanced}>
            <span className={styles.icon}>
              <Layers size={19} aria-hidden />
            </span>
            <span>
              <strong>Advanced workspace</strong>
              <small>Additional clinic tools and reports</small>
            </span>
          </summary>
          <div className={styles.advancedBody}>
            <button type="button" onClick={() => changeWorkspace(true)}>
              Open full workspace <ArrowRight size={15} aria-hidden />
            </button>
          </div>
        </details>
      </section>
    </div>
  );
}
