import { Component, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { Box, ChevronLeft, ChevronRight, Hand, Users } from "lucide-react";
import type { QueueToken } from "@/lib/admin-types";

const Scene = dynamic(() => import("./WaitingRoomScene"), {
  ssr: false,
  loading: () => (
    <div className="waiting-fallback">Loading the waiting room…</div>
  ),
});
class SceneBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="waiting-fallback">
        3D unavailable. Select a patient below.
      </div>
    ) : (
      this.props.children
    );
  }
}
export function WaitingRoom({
  tokens,
  selected,
  select,
}: {
  tokens: QueueToken[];
  selected: string;
  select: (id: string) => void;
}) {
  const [page, setPage] = useState(0);
  const [scene, setScene] = useState(true);
  const waiting = tokens.filter(
    (t) => t.status === "Waiting" || t.status === "Called",
  );
  const pages = Math.max(1, Math.ceil(waiting.length / 4));
  const active = Math.min(page, pages - 1);
  const seats = waiting.slice(active * 4, active * 4 + 4);
  const serving = tokens.find((t) => t.status === "In Consultation");
  return (
    <section className="waiting-room">
      <header>
        <div>
          <h2>Waiting room</h2>
          <small>
            <Users size={15} aria-hidden /> {waiting.length} waiting
            {serving &&
              " · " +
                String(serving.tokenNumber).padStart(3, "0") +
                " in consultation"}
            {waiting[0] &&
              " · Next " + String(waiting[0].tokenNumber).padStart(3, "0")}
          </small>
        </div>
        <button
          type="button"
          aria-expanded={scene}
          onClick={() => setScene(!scene)}
        >
          <Box size={15} aria-hidden />
          {scene ? "Hide 3D" : "Show 3D"}
        </button>
      </header>
      {scene && (
        <div className="waiting-scene">
          <SceneBoundary>
            <Scene
              numbers={seats.map((t) => t.tokenNumber)}
              next={waiting[0]?.tokenNumber}
              selected={seats.find((t) => t.id === selected)?.tokenNumber}
              pick={(number) => {
                const t = seats.find((t) => t.tokenNumber === number);
                if (t) select(t.id);
              }}
            />
          </SceneBoundary>
          <div className="waiting-hint">
            <Hand size={14} aria-hidden /> Drag to rotate
          </div>
        </div>
      )}
      {seats.length > 0 ? (
        <div className="waiting-seats" aria-label="Waiting patients">
          {seats.map((t) => (
            <button
              type="button"
              key={t.id}
              aria-pressed={t.id === selected}
              onClick={() => select(t.id)}
            >
              <b>{String(t.tokenNumber).padStart(3, "0")}</b> {t.patientName}
            </button>
          ))}
        </div>
      ) : (
        <p className="waiting-empty">No patients waiting.</p>
      )}
      {pages > 1 && (
        <div className="waiting-pages">
          <button
            type="button"
            aria-label="Previous seats"
            disabled={active === 0}
            onClick={() => setPage(active - 1)}
          >
            <ChevronLeft size={17} />
          </button>
          <small>
            Seats {active * 4 + 1}–{active * 4 + seats.length} of{" "}
            {waiting.length}
          </small>
          <button
            type="button"
            aria-label="Next seats"
            disabled={active === pages - 1}
            onClick={() => setPage(active + 1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      )}
    </section>
  );
}
