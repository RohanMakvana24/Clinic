/**
 * Hairline progress indicator. Its fill is driven by real initialisation
 * milestones (mount, fonts, icon decode, window load, brand assembled) in
 * `useBrandAnimation` — never by an invented percentage.
 */
export function LoadingProgress() {
  return (
    <div
      data-loader="progress"
      className="absolute left-1/2 w-24 -translate-x-1/2 opacity-0 sm:w-28"
      style={{ bottom: "max(2.25rem, calc(env(safe-area-inset-bottom) + 1.5rem))" }}
    >
      <div className="h-px w-full overflow-hidden rounded-full bg-emerald/12">
        <div data-loader="progress-bar" className="h-full w-full origin-left rounded-full bg-emerald" />
      </div>
    </div>
  );
}
