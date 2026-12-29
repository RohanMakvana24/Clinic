"use client";

import { useEffect, useState } from "react";
import { loadClinicLogoBlob } from "@/lib/admin-print-assets";

/**
 * Loads an uploaded clinic logo from IndexedDB and returns a revocable object URL.
 * Gracefully returns null if no custom logo is saved or loading fails.
 */
export function useClinicLogoUrl(blobKey?: string, enabled = true): string | null {
  const [urlState, setUrlState] = useState<{ key: string; url: string } | null>(null);

  useEffect(() => {
    if (!enabled || !blobKey) return;
    let active = true;
    let createdUrl: string | null = null;
    loadClinicLogoBlob(blobKey)
      .then((blob) => {
        if (!active || !blob) return;
        createdUrl = URL.createObjectURL(blob);
        setUrlState({ key: blobKey, url: createdUrl });
      })
      .catch(() => {
        // Gracefully fall back to text/default emblem
      });
    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [blobKey, enabled]);

  if (!enabled || !blobKey) return null;
  return urlState?.key === blobKey ? urlState.url : null;
}
