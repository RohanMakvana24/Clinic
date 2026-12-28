"use client";

import { AlertCircle, CheckCircle2, Mail, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { DEMO_ADMIN_EMAIL } from "@/lib/admin-auth";

type ForgotPasswordModalProps = {
  initialEmail: string;
  onClose: () => void;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ForgotPasswordModal({
  initialEmail,
  onClose,
}: Omit<ForgotPasswordModalProps, "open">) {
  const [email, setEmail] = useState(initialEmail || DEMO_ADMIN_EMAIL);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 40);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setError("Please enter your clinic email address.");
      return;
    }
    if (!EMAIL_RE.test(trimmed)) {
      setError("Please enter a valid email address.");
      return;
    }
    setError("");
    setSent(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="forgot-password-title"
      className="admin-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#0c1a15]/45 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="admin-modal-card relative w-full max-w-[420px] rounded-2xl border border-[#dfe5e3] bg-white p-6 shadow-[0_24px_60px_-24px_rgb(2_59_41/0.35)] sm:p-7">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 grid size-9 cursor-pointer place-items-center rounded-lg text-[#526063] transition-colors hover:bg-[#f2f5f4] hover:text-[#162123] focus-visible:outline-2 focus-visible:outline-[#046c4b]"
        >
          <X className="size-4" strokeWidth={2} aria-hidden="true" />
        </button>

        {!sent ? (
          <>
            <div className="pr-8">
              <h2
                id="forgot-password-title"
                className="text-[20px] font-semibold tracking-[-0.02em] text-[#162123]"
              >
                Reset password
              </h2>
              <p className="mt-2 text-[14px] leading-[1.55] text-[#526063]">
                Enter the email associated with your clinic account. Because this is a frontend demo, no email will actually be sent.
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="reset-email"
                  className="mb-1.5 block text-[13px] font-medium text-[#162123]"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#6b787a]"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                  <input
                    ref={inputRef}
                    id="reset-email"
                    type="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      if (error) setError("");
                    }}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? "reset-email-error" : undefined}
                    placeholder="admin@aasthaclinic.demo"
                    className="admin-input h-11 w-full rounded-xl border border-[#cfd8d5] bg-white pl-10 pr-3.5 text-[14.5px] text-[#162123] placeholder:text-[#8a9799]"
                  />
                </div>
                {error && (
                  <p
                    id="reset-email-error"
                    role="alert"
                    className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-[#b42318]"
                  >
                    <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 cursor-pointer rounded-xl border border-[#dfe5e3] bg-white px-4 text-[13.5px] font-medium text-[#364446] transition-colors hover:bg-[#f5f8f7] focus-visible:outline-2 focus-visible:outline-[#046c4b]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="admin-btn-primary h-10 cursor-pointer rounded-xl px-4 text-[13.5px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#046c4b]"
                >
                  Send reset link
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="py-2">
            <div className="grid size-11 place-items-center rounded-xl bg-[#eef6f3] text-[#046c4b]">
              <CheckCircle2 className="size-5" strokeWidth={2} aria-hidden="true" />
            </div>
            <h2
              id="forgot-password-title"
              className="mt-4 text-[20px] font-semibold tracking-[-0.02em] text-[#162123]"
            >
              Demo reset simulated
            </h2>
            <p className="mt-2 text-[14px] leading-[1.6] text-[#526063]">
              In a production setup, password reset instructions would be sent to{" "}
              <span className="font-medium text-[#162123]">{email.trim()}</span>. For this preview, use the{" "}
              <span className="font-medium text-[#162123]">Fill demo credentials</span> button on the sign-in screen.
            </p>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="admin-btn-primary h-10 cursor-pointer rounded-xl px-5 text-[13.5px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#046c4b]"
              >
                Back to sign in
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
