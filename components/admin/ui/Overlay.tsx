"use client";

import { AlertTriangle, X } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { Button } from "./Button";

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: "sm" | "md" | "lg" | "xl";
  children: ReactNode;
  footer?: ReactNode;
};

const MODAL_WIDTHS = {
  sm: "max-w-[420px]",
  md: "max-w-[540px]",
  lg: "max-w-[720px]",
  xl: "max-w-[980px]",
};

export function Modal({
  open,
  onClose,
  title,
  description,
  size = "md",
  children,
  footer,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="admin-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-[#0c1a15]/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`admin-modal-card flex max-h-[88vh] w-full flex-col overflow-hidden rounded-2xl border border-[#dfe5e3] bg-white shadow-[0_24px_60px_-24px_rgb(2_59_41/0.35)] ${MODAL_WIDTHS[size]}`}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#eef1f3] px-6 py-4">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#162123]">
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-[13px] leading-[1.45] text-[#5c696d]">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-[#647175] transition-colors hover:bg-[#f2f5f4] hover:text-[#162123]"
          >
            <X className="size-4" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="admin-sidebar-scroll flex-1 overflow-y-auto px-6 py-5">
          {children}
        </div>

        {footer && (
          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[#eef1f3] bg-[#fafbfb] px-6 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

type SideDrawerProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  widthClass?: string;
  children: ReactNode;
  footer?: ReactNode;
};

export function SideDrawer({
  open,
  onClose,
  title,
  description,
  widthClass = "max-w-[460px]",
  children,
  footer,
}: SideDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="admin-backdrop fixed inset-0 z-[70] flex justify-end bg-[#0c1a15]/38 backdrop-blur-[1px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`admin-drawer-panel flex h-full w-full flex-col border-l border-[#dfe5e3] bg-white shadow-[-16px_0_48px_-24px_rgb(2_59_41/0.28)] ${widthClass}`}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#eef1f3] px-6 py-4">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#162123]">
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-[13px] leading-[1.45] text-[#5c696d]">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-[#647175] transition-colors hover:bg-[#f2f5f4] hover:text-[#162123]"
          >
            <X className="size-4" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="admin-sidebar-scroll flex-1 overflow-y-auto px-6 py-5">
          {children}
        </div>

        {footer && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-[#eef1f3] bg-[#fafbfb] px-6 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

type ConfirmDialogProps = {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
  loading?: boolean;
};

export function ConfirmDialog({
  open,
  onCancel,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "danger",
  loading = false,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === "danger" ? "danger" : "primary"}
            size="sm"
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        {tone === "danger" && (
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-[#fef3f2] text-[#b42318]">
            <AlertTriangle className="size-4" strokeWidth={2} aria-hidden="true" />
          </span>
        )}
        <p className="text-[14px] leading-[1.6] text-[#526063]">{description}</p>
      </div>
    </Modal>
  );
}
