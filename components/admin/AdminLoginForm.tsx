"use client";

import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import {
  createAdminSession,
  DEMO_ADMIN_CREDENTIAL,
  DEMO_ADMIN_EMAIL,
  getAdminSessionServerSnapshot,
  getAdminSessionSnapshot,
  subscribeAdminSession,
  verifyDemoCredentials,
} from "@/lib/admin-auth";
import { ForgotPasswordModal } from "./ForgotPasswordModal";

type FieldErrors = {
  email?: string;
  password?: string;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [demoFilledNotice, setDemoFilledNotice] = useState(false);
  const sessionState = useSyncExternalStore(
    subscribeAdminSession,
    getAdminSessionSnapshot,
    getAdminSessionServerSnapshot,
  );
  const checkingSession = sessionState === "loading" || sessionState !== null;

  useEffect(() => {
    if (sessionState !== "loading" && sessionState !== null) {
      router.replace("/admin/dashboard");
    }
  }, [router, sessionState]);

  const closeForgot = useCallback(() => setForgotOpen(false), []);

  const handleFillDemo = () => {
    setEmail(DEMO_ADMIN_EMAIL);
    setPassword(DEMO_ADMIN_CREDENTIAL);
    setFieldErrors({});
    setFormError("");
    setDemoFilledNotice(true);
  };

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      next.email = "Email address is required.";
    } else if (!EMAIL_RE.test(trimmedEmail)) {
      next.email = "Enter a valid email address.";
    }

    if (!password) {
      next.password = "Password is required.";
    } else if (password.length < 6) {
      next.password = "Password must be at least 6 characters.";
    }

    return next;
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    setFormError("");
    setDemoFilledNotice(false);
    const errors = validate();
    setFieldErrors(errors);

    if (errors.email || errors.password) {
      return;
    }

    setSubmitting(true);

    // Subtle simulated latency so the loading state feels deliberate and responsive
    window.setTimeout(() => {
      if (!verifyDemoCredentials(email, password)) {
        setSubmitting(false);
        setFormError(
          "Invalid email or password. Use the demo credentials button below to sign in.",
        );
        return;
      }

      createAdminSession(email, remember);
      router.replace("/admin/dashboard");
    }, 620);
  };

  if (checkingSession) {
    return (
      <div className="flex w-full max-w-[400px] items-center justify-center py-20 text-[14px] text-[#526063]">
        <Loader2 className="mr-2.5 size-4 animate-spin text-[#046c4b]" aria-hidden="true" />
        <span>Checking session…</span>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[400px]">
      {/* Mobile / tablet clinic brand header */}
      <div className="mb-9 lg:hidden">
        <div className="admin-brand-lockup inline-block">
          <BrandLogo animated={false} />
        </div>
        <p className="mt-3 text-[13px] font-medium text-[#046c4b]">
          Better care starts with better management.
        </p>
      </div>

      {/* Back to public site */}
      <div className="mb-8">
        <Link
          href="/"
          className="group inline-flex items-center gap-1.5 rounded-md text-[13.5px] font-medium text-[#526063] transition-colors hover:text-[#046c4b] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#046c4b]"
        >
          <ArrowLeft
            className="size-4 transition-transform duration-150 group-hover:-translate-x-0.5"
            strokeWidth={1.9}
            aria-hidden="true"
          />
          <span>Back to website</span>
        </Link>
      </div>

      {/* Heading */}
      <div>
        <h1 className="text-[28px] font-semibold leading-[1.18] tracking-[-0.028em] text-[#162123] sm:text-[30px]">
          Welcome back
        </h1>
        <p className="mt-2 text-[14.5px] leading-[1.55] text-[#526063]">
          Sign in to the Aastha Clinic administration portal to continue.
        </p>
      </div>

      {/* Form-level error */}
      {formError && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#fecdca] bg-[#fef3f2] px-3.5 py-3 text-[13.5px] leading-[1.45] text-[#b42318]"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      {/* Login form */}
      <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
        <div>
          <label
            htmlFor="admin-email"
            className="mb-1.5 block text-[13px] font-medium text-[#162123]"
          >
            Email address
          </label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3.5 top-1/2 size-[17px] -translate-y-1/2 text-[#6b787a]"
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <input
              id="admin-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
                if (formError) setFormError("");
                if (demoFilledNotice) setDemoFilledNotice(false);
              }}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? "admin-email-error" : undefined}
              placeholder="name@aasthaclinic.demo"
              className="admin-input h-11 w-full rounded-xl border border-[#cfd8d5] bg-white pl-10 pr-3.5 text-[14.5px] text-[#162123] placeholder:text-[#8a9799]"
            />
          </div>
          {fieldErrors.email && (
            <p
              id="admin-email-error"
              role="alert"
              className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-[#b42318]"
            >
              <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{fieldErrors.email}</span>
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="admin-password"
            className="mb-1.5 block text-[13px] font-medium text-[#162123]"
          >
            Password
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3.5 top-1/2 size-[17px] -translate-y-1/2 text-[#6b787a]"
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <input
              id="admin-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
                if (formError) setFormError("");
                if (demoFilledNotice) setDemoFilledNotice(false);
              }}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? "admin-password-error" : undefined}
              placeholder="Enter your password"
              className="admin-input h-11 w-full rounded-xl border border-[#cfd8d5] bg-white pl-10 pr-11 text-[14.5px] text-[#162123] placeholder:text-[#8a9799]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-[#526063] transition-colors hover:bg-[#f2f5f4] hover:text-[#162123] focus-visible:outline-2 focus-visible:outline-[#046c4b]"
            >
              {showPassword ? (
                <EyeOff className="size-4" strokeWidth={1.8} aria-hidden="true" />
              ) : (
                <Eye className="size-4" strokeWidth={1.8} aria-hidden="true" />
              )}
            </button>
          </div>
          {fieldErrors.password && (
            <p
              id="admin-password-error"
              role="alert"
              className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-[#b42318]"
            >
              <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{fieldErrors.password}</span>
            </p>
          )}
        </div>

        {/* Remember me + Forgot password */}
        <div className="flex items-center justify-between gap-4 pt-0.5">
          <label
            htmlFor="admin-remember"
            className="inline-flex cursor-pointer select-none items-center gap-2.5 text-[13.5px] text-[#364446]"
          >
            <input
              id="admin-remember"
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
              className="admin-checkbox"
            />
            <span>Remember me</span>
          </label>

          <button
            type="button"
            onClick={() => setForgotOpen(true)}
            className="cursor-pointer rounded-md text-[13.5px] font-medium text-[#046c4b] transition-colors hover:text-[#035a3e] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#046c4b] whitespace-nowrap shrink-0"
          >
            Forgot password?
          </button>
        </div>

        {/* Primary submit CTA */}
        <button
          type="submit"
          disabled={submitting}
          className="admin-btn-primary inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-[14.5px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#046c4b]"
        >
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" strokeWidth={2.2} aria-hidden="true" />
              <span>Signing in…</span>
            </>
          ) : (
            <span>Sign in</span>
          )}
        </button>
      </form>

      {/* Subtle divider + demo credentials helper */}
      <div className="mt-7 border-t border-[#e8edeb] pt-6">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12.5px] font-medium text-[#162123]">Interactive demo access</p>
            <p className="mt-0.5 truncate text-[12px] text-[#526063] tabular-nums">
              {DEMO_ADMIN_EMAIL}
            </p>
          </div>
          <button
            type="button"
            onClick={handleFillDemo}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#d4ddd9] bg-[#f7f9f8] px-3 text-[12.5px] font-medium text-[#162123] transition-colors hover:border-[#046c4b]/40 hover:bg-[#eef6f3] hover:text-[#046c4b] focus-visible:outline-2 focus-visible:outline-[#046c4b] whitespace-nowrap"
          >
            <KeyRound className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
            <span>Fill demo credentials</span>
          </button>
        </div>
        {demoFilledNotice && (
          <p className="mt-2.5 text-[12px] font-medium text-[#046c4b]">
            Demo credentials filled. Click Sign in to continue.
          </p>
        )}
        <p className="mt-3 text-[11.5px] leading-[1.5] text-[#6b787a]">
          Frontend-only preview. Sessions are simulated locally in your browser and passwords are never stored.
        </p>
      </div>

      {forgotOpen && (
        <ForgotPasswordModal initialEmail={email} onClose={closeForgot} />
      )}
    </div>
  );
}
