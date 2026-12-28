"use client";

import { LogOut, X } from "lucide-react";
import { useEffect } from "react";
import { clinic } from "@/lib/clinic-data";

type LogoutConfirmModalProps = {
  onCancel: () => void;
  onConfirm: () => void;
};

export function LogoutConfirmModal({
  onCancel,
  onConfirm,
}: LogoutConfirmModalProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-confirm-title"
      className="admin-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-[#0c1a15]/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div className="admin-modal-card relative w-full max-w-[400px] rounded-2xl border border-[#dfe5e3] bg-white p-6 shadow-[0_24px_60px_-24px_rgb(2_59_41/0.3)]">
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close confirmation"
          className="absolute right-4 top-4 grid size-8 cursor-pointer place-items-center rounded-lg text-[#526063] transition-colors hover:bg-[#f2f5f4] hover:text-[#162123] focus-visible:outline-2 focus-visible:outline-[#046c4b]"
        >
          <X className="size-4" strokeWidth={2} aria-hidden="true" />
        </button>

        <div className="grid size-10 place-items-center rounded-xl bg-[#fef3f2] text-[#b42318]">
          <LogOut className="size-[18px]" strokeWidth={2} aria-hidden="true" />
        </div>

        <h2
          id="logout-confirm-title"
          className="mt-4 text-[18px] font-semibold tracking-[-0.02em] text-[#162123]"
        >
          Log out of admin portal?
        </h2>
        <p className="mt-1.5 text-[14px] leading-[1.55] text-[#526063]">
          Your active demo session for{" "}
          <span className="font-medium text-[#162123]">{clinic.doctor}</span>{" "}
          will be cleared from this browser.
        </p>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="h-9 cursor-pointer rounded-lg border border-[#d5dcdf] bg-white px-4 text-[13.5px] font-medium text-[#364446] transition-colors hover:bg-[#f6f8fa] focus-visible:outline-2 focus-visible:outline-[#046c4b]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-9 cursor-pointer rounded-lg bg-[#b42318] px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#912018] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b42318]"
          >
            Log out
          </button>
        </div>
      </div>
    </div>
  );
}
