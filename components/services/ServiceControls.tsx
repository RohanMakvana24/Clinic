"use client";

import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";

type Props = {
  onRotate: (delta: number) => void;
  onReset: () => void;
  dragged: boolean;
};

/** Accessible alternatives to dragging, plus the drag instruction. */
export function ServiceControls({ onRotate, onReset, dragged }: Props) {
  return (
    <div className="svc-controls">
      <p className="svc-drag-hint" data-dragged={dragged} aria-hidden>
        <span>←</span> Drag to explore <span>→</span>
      </p>
      <div className="svc-buttons" role="group" aria-label="Model view controls">
        <button type="button" onClick={() => onRotate(-Math.PI / 4)} aria-label="Rotate model left">
          <ChevronLeft aria-hidden />
        </button>
        <button type="button" onClick={onReset} aria-label="Reset view">
          <RotateCcw aria-hidden />
          <span>Reset view</span>
        </button>
        <button type="button" onClick={() => onRotate(Math.PI / 4)} aria-label="Rotate model right">
          <ChevronRight aria-hidden />
        </button>
      </div>
    </div>
  );
}
