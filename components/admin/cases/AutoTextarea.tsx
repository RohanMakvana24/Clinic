"use client";

import { useEffect, useRef, type TextareaHTMLAttributes } from "react";

type AutoTextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  minRows?: number;
};

export function AutoTextarea({
  minRows = 2,
  value,
  onChange,
  className = "",
  ...rest
}: AutoTextareaProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={minRows}
      value={value}
      onChange={onChange}
      className={`w-full resize-none overflow-hidden rounded-lg border border-[#d5dcdf] bg-white px-3 py-2 text-[13.5px] leading-relaxed text-[#162123] placeholder:text-[#869296] focus:border-[#046c4b] focus:outline-none ${className}`}
      {...rest}
    />
  );
}
