import { editorial } from "@/app/fonts";

/**
 * Editorial header. The ECG line runs out to the right edge of the viewport —
 * the side where the hero's ECG cable leaves the frame — so the trace reads as
 * continuing into this section.
 */
export function ServicesHeader() {
  return (
    <header className="svc-head">
      <div className="svc-eyebrow">
        <p>
          <span className="tabular-nums">02</span> / Treatments &amp; Services
        </p>
        <div className="svc-ecg" aria-hidden>
          <span className="svc-ecg-flat" data-ecg="a" />
          <svg viewBox="0 0 132 36" className="svc-ecg-beat">
            <path
              className="trace"
              pathLength={1}
              d="M0 22H26L33 17L40 22H50L55 26L63 3L71 33L77 22H90L99 15L108 22H132"
            />
            <path
              className="blip"
              pathLength={1}
              d="M0 22H26L33 17L40 22H50L55 26L63 3L71 33L77 22H90L99 15L108 22H132"
            />
          </svg>
          <span className="svc-ecg-flat" data-ecg="b" />
        </div>
      </div>
      <div className="svc-head-row">
        <h2 id="treatments-title" className={editorial.className}>
          <span className="svc-line">
            <span>Care,</span>
          </span>{" "}
          <span className="svc-line">
            <em>Inside Out.</em>
          </span>
        </h2>
        <p className="svc-lede">Explore a more personal approach to your health.</p>
      </div>
    </header>
  );
}
