import type { Metadata } from "next";
import { cookies } from "next/headers";
import {
  Plus_Jakarta_Sans,
  Instrument_Serif,
  JetBrains_Mono,
} from "next/font/google";
import "./globals.css";
import "katex/dist/katex.min.css";
import { ClerkProvider } from "@clerk/nextjs";
import { Toaster } from "@/components/ui/sonner";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { ThemeProvider } from "@/components/ThemeProvider";

const jakartaSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "NoteCraft — Personal Study & Revision Studio",
  description:
    "Turn topics and dense PDF textbooks into structured study guides, Mermaid diagrams, practice MCQs, and grounded RAG chat.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const themeCookie = cookieStore.get("theme")?.value;
  const resolvedCookie = cookieStore.get("theme_resolved")?.value;
  const initialClass =
    themeCookie === "dark" || (themeCookie !== "light" && resolvedCookie === "dark")
      ? "dark"
      : themeCookie === "light" || resolvedCookie === "light"
      ? "light"
      : "";

  return (
    <html
      lang="en"
      className={`${jakartaSans.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable} h-full antialiased ${initialClass}`.trim()}
      style={
        initialClass === "dark" || initialClass === "light"
          ? { colorScheme: initialClass }
          : undefined
      }
      suppressHydrationWarning
    >
      <body
        className="min-h-full flex flex-col bg-[#FAF9F6] dark:bg-[#0B0C10] text-zinc-900 dark:text-zinc-100 transition-colors selection:bg-teal-500/20"
        suppressHydrationWarning
      >
        <ClerkProvider>
          <ThemeProvider>
            <Navbar />
            <main className="flex-1">{children}</main>
            <Footer />
            <Toaster />
          </ThemeProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
