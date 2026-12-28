import { BrandLogo } from "@/components/brand/BrandLogo";
import { clinic } from "@/lib/clinic-data";

/**
 * Custom architectural medical line artwork rendered in fine translucent strokes
 * exclusively for the admin split-screen branding panel.
 */
function MedicalLineArtwork() {
  return (
    <svg
      viewBox="0 0 560 420"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className="pointer-events-none h-auto w-full max-w-[520px] select-none"
    >
      {/* Subtle architectural rings */}
      <circle
        cx="385"
        cy="235"
        r="165"
        stroke="rgb(255 255 255 / 0.08)"
        strokeWidth="1"
      />
      <circle
        cx="385"
        cy="235"
        r="122"
        stroke="rgb(255 255 255 / 0.1)"
        strokeWidth="1"
        strokeDasharray="3 7"
      />
      <circle
        cx="385"
        cy="235"
        r="76"
        stroke="rgb(167 243 208 / 0.18)"
        strokeWidth="1"
      />

      {/* Minimal precision crosshair axes */}
      <line
        x1="385"
        y1="42"
        x2="385"
        y2="405"
        stroke="rgb(255 255 255 / 0.06)"
        strokeWidth="1"
      />
      <line
        x1="185"
        y1="235"
        x2="555"
        y2="235"
        stroke="rgb(255 255 255 / 0.06)"
        strokeWidth="1"
      />

      {/* Minimal geometric medical cross */}
      <path
        d="M373 197H397V223H423V247H397V273H373V247H347V223H373V197Z"
        stroke="rgb(209 250 229 / 0.42)"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />

      {/* Botanical care arc (subtle echo of gentle holistic clinic care) */}
      <path
        d="M120 350C178 290 250 252 330 238"
        stroke="rgb(167 243 208 / 0.2)"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M148 368C194 316 258 282 328 270"
        stroke="rgb(255 255 255 / 0.1)"
        strokeWidth="1"
        strokeLinecap="round"
      />

      {/* Refined minimalist stethoscope / cadence curve */}
      <path
        d="M28 134C96 134 114 218 190 218C234 218 258 178 292 178C326 178 342 150 385 150C436 150 470 112 528 112"
        stroke="rgb(255 255 255 / 0.14)"
        strokeWidth="1.15"
        strokeLinecap="round"
      />

      {/* Fine heartbeat / ECG line drawn across the frame */}
      <path
        className="admin-ecg-trace"
        d="M14 294H142L160 294L174 274L188 308L204 234L222 334L238 282L252 294H310C342 294 358 294 386 294H544"
        stroke="rgb(167 243 208 / 0.72)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Delicate node markers along the rhythm line */}
      <circle cx="204" cy="234" r="3.2" fill="#a7f3d0" />
      <circle cx="385" cy="150" r="2.6" fill="rgb(255 255 255 / 0.65)" />
      <circle cx="142" cy="294" r="2.4" fill="rgb(255 255 255 / 0.45)" />
      <circle cx="468" cy="235" r="2.4" fill="rgb(167 243 208 / 0.48)" />

      {/* Quiet corner registration brackets */}
      <path
        d="M36 52V36H52"
        stroke="rgb(255 255 255 / 0.22)"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M524 384V400H508"
        stroke="rgb(255 255 255 / 0.22)"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Left 48% deep emerald green branding panel for the desktop split-screen layout.
 */
export function MedicalBrandPanel() {
  return (
    <aside className="admin-brand-panel relative hidden flex-col justify-between overflow-hidden px-10 py-10 text-white lg:flex xl:px-14 xl:py-12">
      {/* Subtle geometric overlays */}
      <div aria-hidden="true" className="admin-dot-pattern pointer-events-none absolute inset-0" />
      <div aria-hidden="true" className="admin-grid-lines pointer-events-none absolute inset-0" />

      {/* Official clinic logo on a clean high-contrast plate */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="admin-brand-lockup inline-flex items-center rounded-xl bg-white/[0.97] px-4 py-2.5 shadow-[0_14px_34px_-18px_rgb(0_0_0/0.45)] ring-1 ring-white/25">
          <BrandLogo animated={false} />
        </div>
      </div>

      {/* Main editorial headline + custom medical artwork */}
      <div className="relative z-10 my-auto flex flex-col gap-9 py-10">
        <div className="max-w-[460px]">
          <p className="font-nav text-[13px] font-medium tracking-[0.02em] text-emerald-100/80">
            Administration Portal
          </p>
          <h2
            className="mt-4 text-[clamp(2rem,3vw,2.85rem)] font-semibold leading-[1.1] tracking-[-0.03em] text-white"
            style={{ textWrap: "balance" }}
          >
            Better care starts with better management.
          </h2>
          <p className="mt-5 max-w-[390px] text-[15px] leading-[1.65] text-emerald-50/75">
            A calm, focused workspace designed to keep appointments, patient records, and daily clinic schedules effortless.
          </p>
        </div>

        <div className="relative -mr-6 xl:-mr-10">
          <MedicalLineArtwork />
        </div>
      </div>

      {/* Grounded clinic metadata */}
      <div className="relative z-10 flex items-center justify-between border-t border-white/12 pt-5 text-[12.5px] text-emerald-100/70">
        <span>{clinic.doctor}</span>
        <span aria-hidden="true" className="text-white/25">
          ·
        </span>
        <span>Rajkot, Gujarat</span>
      </div>
    </aside>
  );
}
