import React from "react";
import { cn } from "@/lib/utils";

export const BRAND_NAME = "NoteCraft";

interface BrandLogoProps {
  className?: string;
  iconSize?: number;
  showWordmark?: boolean;
  subtitle?: string;
}

/**
 * Custom geometric "N-Folio" monogram with an amber bookmark ribbon.
 * Used across navigation, auth, workspace previews, chat, and favicon.
 */
export function BrandMark({
  className,
  size = 34,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      {/* Obsidian Charcoal Tile */}
      <rect
        x="1"
        y="1"
        width="34"
        height="34"
        rx="9"
        fill="#13161F"
        stroke="#2B3040"
        strokeWidth="1.25"
      />

      {/* Left Pillar of Personal Monogram "N" */}
      <rect x="8.5" y="9" width="3.8" height="18" rx="1.4" fill="#F4F4F5" />

      {/* Diagonal Folio Ribbon Connecting Pillars */}
      <path
        d="M11.6 9.3L24.4 26.7H20.4L8.6 10.6L11.6 9.3Z"
        fill="#14B8A6"
      />

      {/* Right Pillar of Personal Monogram "N" */}
      <rect x="23.7" y="9" width="3.8" height="18" rx="1.4" fill="#F4F4F5" />

      {/* Signature Amber Bookmark Notch at Top Right */}
      <path
        d="M23.7 7.5H27.5V14.2L25.6 12.6L23.7 14.2V7.5Z"
        fill="#F59E0B"
      />
    </svg>
  );
}

export function BrandLogo({
  className,
  iconSize = 34,
  showWordmark = true,
  subtitle,
}: BrandLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <BrandMark size={iconSize} />
      {showWordmark && (
        <div className="flex flex-col leading-none">
          <span className="font-bold text-lg tracking-tight text-zinc-900 dark:text-zinc-100">
            {BRAND_NAME}
          </span>
          {subtitle && (
            <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 mt-0.5 tracking-tight">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
