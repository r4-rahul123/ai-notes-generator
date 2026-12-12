"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Menu, X, Plus, LayoutDashboard, Coins, BookOpen, Compass } from "lucide-react";

interface MobileNavMenuProps {
  isSignedIn: boolean;
}

const emptySubscribe = () => () => {};

export function MobileNavMenu({ isSignedIn }: MobileNavMenuProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  useEffect(() => {
    if (!open) return;

    const rafId = requestAnimationFrame(() => {
      const firstLink = panelRef.current?.querySelector("a");
      if (firstLink instanceof HTMLElement) {
        firstLink.focus();
      }
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const media = window.matchMedia("(min-width: 768px)");
    const onViewportChange = (e: MediaQueryListEvent) => {
      if (e.matches) setOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    media.addEventListener("change", onViewportChange);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      media.removeEventListener("change", onViewportChange);
    };
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={open}
        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-stone-200/90 dark:border-[#252836] bg-white/80 dark:bg-[#13151C] text-zinc-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-[#1A1D27] transition-colors cursor-pointer"
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {open &&
        isClient &&
        createPortal(
          <>
            <div
              onClick={() => setOpen(false)}
              className="md:hidden fixed inset-0 top-16 z-30 bg-black/25 dark:bg-black/50 backdrop-blur-[1px]"
              aria-hidden="true"
            />
            <div
              ref={panelRef}
              className="md:hidden fixed inset-x-0 top-16 z-40 max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-stone-200 dark:border-[#252836] bg-[#FAF9F6] dark:bg-[#0E1016] px-4 py-4 shadow-lg animate-fade-in"
            >
            <div className="max-w-7xl mx-auto flex flex-col gap-1.5">
              {isSignedIn ? (
                <>
                  <Link
                    href="/generate"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-xl bg-teal-700 dark:bg-teal-500 text-white dark:text-zinc-950 font-semibold text-sm shadow-2xs"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Create Study Note</span>
                  </Link>
                  <Link
                    href="/dashboard"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-zinc-800 dark:text-zinc-100 hover:bg-stone-200/60 dark:hover:bg-[#171A23]"
                  >
                    <LayoutDashboard className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                    <span>Study Dashboard</span>
                  </Link>
                  <Link
                    href="/pricing"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-zinc-800 dark:text-zinc-100 hover:bg-stone-200/60 dark:hover:bg-[#171A23]"
                  >
                    <Coins className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    <span>Buy Credits &amp; Pricing</span>
                  </Link>
                </>
              ) : (
                <Link
                  href="/pricing"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-zinc-800 dark:text-zinc-100 hover:bg-stone-200/60 dark:hover:bg-[#171A23]"
                >
                  <Coins className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  <span>Credits &amp; Pricing</span>
                </Link>
              )}

              <div className="my-1 border-t border-stone-200/80 dark:border-[#252836]" />

              <Link
                href="/#features"
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:bg-stone-200/60 dark:hover:bg-[#171A23]"
              >
                <BookOpen className="h-4 w-4 text-zinc-400" />
                <span>Features</span>
              </Link>
              <Link
                href="/#workflow"
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:bg-stone-200/60 dark:hover:bg-[#171A23]"
              >
                <Compass className="h-4 w-4 text-zinc-400" />
                <span>How It Works</span>
              </Link>
            </div>
          </div>
        </>,
          document.body
        )}
    </div>
  );
}
