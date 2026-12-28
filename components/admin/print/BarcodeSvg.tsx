"use client";

import JsBarcode from "jsbarcode";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";

type Barcode128Props = {
  value: string;
  height?: number;
  width?: number;
  showValue?: boolean;
  fontSize?: number;
  className?: string;
};

/**
 * Generates a real, scannable Code 128 barcode locally via JsBarcode.
 * Always encode only non-sensitive identifiers (e.g. Patient ID).
 */
export function Barcode128({
  value,
  height = 36,
  width = 1.4,
  showValue = true,
  fontSize = 10,
  className = "",
}: Barcode128Props) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !value.trim()) return;
    try {
      JsBarcode(svg, value.trim(), {
        format: "CODE128",
        displayValue: showValue,
        font: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
        fontSize,
        textMargin: 2,
        height,
        width,
        margin: 2,
        background: "#ffffff",
        lineColor: "#111111",
      });
    } catch {
      // Leave empty if value is invalid
    }
  }, [value, height, width, showValue, fontSize]);

  return (
    <svg
      ref={svgRef}
      role="img"
      aria-label={`Code 128 barcode for ${value}`}
      className={`block max-w-full bg-white ${className}`}
    />
  );
}

type QrCodeImageProps = {
  value: string;
  sizePx?: number;
  className?: string;
};

/**
 * Generates a real, scannable QR code locally via qrcode data URL (no HTML injection).
 * Always pass only an opaque reference string (never phone numbers or medical data).
 */
export function QrCodeImage({
  value,
  sizePx = 112,
  className = "",
}: QrCodeImageProps) {
  const [dataState, setDataState] = useState<{ value: string; url: string } | null>(
    null,
  );

  useEffect(() => {
    const clean = value.trim();
    if (!clean) return;
    let active = true;
    QRCode.toDataURL(clean, {
      width: Math.max(160, sizePx * 2),
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#111111", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setDataState({ value: clean, url });
      })
      .catch(() => {
        // Ignore generation failure
      });
    return () => {
      active = false;
    };
  }, [value, sizePx]);

  const url = dataState?.value === value.trim() ? dataState.url : null;

  if (!url) {
    return (
      <div
        aria-label={`Generating QR code for ${value}`}
        style={{ width: sizePx, height: sizePx }}
        className={`rounded border border-[#dce3e1] bg-white ${className}`}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={`QR code reference ${value}`}
      width={sizePx}
      height={sizePx}
      style={{ width: sizePx, height: sizePx, imageRendering: "pixelated" }}
      className={`block bg-white ${className}`}
    />
  );
}
