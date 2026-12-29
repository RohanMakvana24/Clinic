"use client";

import { AlertCircle, ChevronDown } from "lucide-react";
import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

export type FormFieldProps = {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
};

export function FormField({
  label,
  htmlFor,
  required,
  hint,
  error,
  children,
  className = "",
}: FormFieldProps) {
  return (
    <div className={className}>
      <label
        htmlFor={htmlFor}
        className="mb-1.5 block text-[13px] font-medium text-[#162123]"
      >
        {label}
        {required && <span className="ml-0.5 text-[#b42318]">*</span>}
      </label>
      {children}
      {error ? (
        <p
          role="alert"
          className="mt-1.5 flex items-center gap-1.5 text-[12px] text-[#b42318]"
        >
          <AlertCircle className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-[12px] text-[#6d7a7d]">{hint}</p>
      ) : null}
    </div>
  );
}

const CONTROL_BASE =
  "admin-input w-full rounded-lg border border-[#cfd8d5] bg-white text-[13.5px] text-[#162123] placeholder:text-[#8a9799] disabled:bg-[#f6f8fa] disabled:text-[#6d7a7d]";

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  invalid?: boolean;
};

export function Input({ invalid, className = "", ...props }: InputProps) {
  return (
    <input
      aria-invalid={invalid || props["aria-invalid"] || undefined}
      className={`${CONTROL_BASE} h-10 px-3 ${className}`}
      {...props}
    />
  );
}

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  invalid?: boolean;
};

export function Textarea({
  invalid,
  rows = 3,
  className = "",
  ...props
}: TextareaProps) {
  return (
    <textarea
      rows={rows}
      aria-invalid={invalid || props["aria-invalid"] || undefined}
      className={`${CONTROL_BASE} resize-y px-3 py-2.5 leading-[1.5] ${className}`}
      {...props}
    />
  );
}

export type SelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  invalid?: boolean;
  options?: SelectOption[];
  placeholder?: string;
};

export function Select({
  invalid,
  options,
  placeholder,
  children,
  className = "",
  ...props
}: SelectProps) {
  return (
    <div className="relative">
      <select
        aria-invalid={invalid || props["aria-invalid"] || undefined}
        className={`${CONTROL_BASE} h-10 appearance-none pl-3 pr-9 ${className}`}
        {...props}
      >
        {placeholder && (
          <option value="" disabled={props.required}>
            {placeholder}
          </option>
        )}
        {options
          ? options.map((opt) => (
              <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                {opt.label}
              </option>
            ))
          : children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#6d7a7d]"
        strokeWidth={1.9}
        aria-hidden="true"
      />
    </div>
  );
}
