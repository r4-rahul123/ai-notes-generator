"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";

export type Theme = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme | ((prev: Theme) => Theme)) => void;
  resolvedTheme: ResolvedTheme;
  systemTheme: ResolvedTheme;
  themes: Theme[];
}

const STORAGE_KEY = "theme";
const RESOLVED_COOKIE_KEY = "theme_resolved";
const THEME_EVENT = "app-theme-change";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

let memoryTheme: Theme | null = null;

const ThemeContext = createContext<ThemeContextValue>({
  theme: "system",
  setTheme: () => {},
  resolvedTheme: "light",
  systemTheme: "light",
  themes: ["light", "dark", "system"],
});

function readStoredTheme(): Theme {
  if (typeof window === "undefined") return "system";
  if (memoryTheme !== null) return memoryTheme;
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === "light" || val === "dark" || val === "system") {
      memoryTheme = val;
      return val;
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return "system";
}

function readSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function subscribeThemeStore(callback: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_KEY) {
      memoryTheme =
        e.newValue === "light" || e.newValue === "dark" || e.newValue === "system"
          ? e.newValue
          : null;
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_EVENT, callback);
  };
}

function subscribeSystemTheme(callback: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function writeThemeCookies(theme: Theme, resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
  document.cookie = `${STORAGE_KEY}=${theme}; path=/; max-age=${COOKIE_MAX_AGE}; SameSite=Lax`;
  document.cookie = `${RESOLVED_COOKIE_KEY}=${resolved}; path=/; max-age=${COOKIE_MAX_AGE}; SameSite=Lax`;
}

function applyDocumentTheme(target: ResolvedTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.remove("light", "dark");
  root.classList.add(target);
  root.style.colorScheme = target;
}

export function ThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const theme = useSyncExternalStore<Theme>(
    subscribeThemeStore,
    readStoredTheme,
    () => "system"
  );

  const systemTheme = useSyncExternalStore<ResolvedTheme>(
    subscribeSystemTheme,
    readSystemTheme,
    () => "light"
  );

  const resolvedTheme: ResolvedTheme =
    theme === "system" ? systemTheme : theme;

  useEffect(() => {
    applyDocumentTheme(resolvedTheme);
    writeThemeCookies(theme, resolvedTheme);
  }, [theme, resolvedTheme]);

  const setTheme = useCallback(
    (value: Theme | ((prev: Theme) => Theme)) => {
      const current = readStoredTheme();
      const next = typeof value === "function" ? value(current) : value;
      memoryTheme = next;
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Best-effort persistence; in-memory snapshot remains authoritative
      }
      const nextResolved = next === "system" ? readSystemTheme() : next;
      applyDocumentTheme(nextResolved);
      writeThemeCookies(next, nextResolved);
      window.dispatchEvent(new Event(THEME_EVENT));
    },
    []
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      setTheme,
      resolvedTheme,
      systemTheme,
      themes: ["light", "dark", "system"],
    }),
    [theme, setTheme, resolvedTheme, systemTheme]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
