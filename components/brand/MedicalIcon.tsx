import Image from "next/image";
import { ICON, u } from "./geometry";

/**
 * The supplied medical icon, served byte-for-byte (unoptimized) so its
 * gradients and proportions are never re-encoded. Only its container animates.
 */
export function MedicalIcon({ animated = true }: { animated?: boolean }) {
  return (
    <div
      data-brand="icon"
      {...(animated ? { "data-intro-hide": "" } : {})}
      className="absolute"
      style={{
        left: u(ICON.left),
        top: u(ICON.top),
        width: u(ICON.width),
        height: u(ICON.height),
      }}
    >
      {/* Heartbeat-synchronised pulse ring (hidden outside the intro) */}
      {animated && (
        <span
          data-brand="icon-pulse"
          aria-hidden="true"
          className="pointer-events-none absolute rounded-full opacity-0"
          style={{
            left: "8%",
            top: "6%",
            width: "86%",
            height: "86%",
            border: "calc(5 * var(--u)) solid rgb(4 108 75 / 0.28)",
          }}
        />
      )}
      <Image
        src="/images/aastha-clinic-icon.png"
        alt=""
        width={ICON.naturalWidth}
        height={ICON.naturalHeight}
        unoptimized
        preload={animated}
        fetchPriority={animated ? "high" : undefined}
        draggable={false}
        className="relative block h-full w-full select-none"
      />
    </div>
  );
}
