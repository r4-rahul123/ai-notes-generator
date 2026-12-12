"use client";

import { useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";

export default function AutoPrinter() {
  const searchParams = useSearchParams();
  const hasPrintedRef = useRef(false);

  useEffect(() => {
    if (searchParams.get("print") !== "true" || hasPrintedRef.current) return;

    let cancelled = false;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;
    let printTimer: ReturnType<typeof setTimeout> | null = null;

    const triggerWhenReady = async () => {
      if (document.fonts?.ready) {
        try {
          await document.fonts.ready;
        } catch {}
      }

      const start = Date.now();
      const waitForMermaid = () => {
        if (cancelled) return;
        const wrappers = Array.from(document.querySelectorAll(".mermaid-wrapper"));
        const allRendered = wrappers.every(
          (w) => Boolean(w.querySelector("svg")) || w.textContent?.includes("Source")
        );

        if (allRendered || Date.now() - start > 2500) {
          printTimer = setTimeout(() => {
            if (!cancelled && !hasPrintedRef.current) {
              hasPrintedRef.current = true;
              window.print();
            }
          }, 300);
        } else {
          pollTimer = setTimeout(waitForMermaid, 200);
        }
      };

      // Give Mermaid dynamic import a moment to mount
      pollTimer = setTimeout(waitForMermaid, 700);
    };

    triggerWhenReady();

    return () => {
      cancelled = true;
      if (pollTimer) clearTimeout(pollTimer);
      if (printTimer) clearTimeout(printTimer);
    };
  }, [searchParams]);

  return null;
}
