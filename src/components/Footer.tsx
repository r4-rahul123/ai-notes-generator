import Link from "next/link";
import { BrandLogo, BRAND_NAME } from "@/components/BrandLogo";

export default function Footer() {
  return (
    <footer className="no-print border-t border-stone-200/90 dark:border-[#252836] bg-white dark:bg-[#08090D] transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-8">
          {/* Brand & Builder Info */}
          <div className="md:col-span-5 space-y-4">
            <Link href="/" className="inline-block">
              <BrandLogo iconSize={34} subtitle="personal study studio" />
            </Link>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-sm">
              Turn dense textbooks, PDFs, and raw syllabus topics into structured study notes, Mermaid diagrams, practice MCQs, and an in-note Q&amp;A assistant.
            </p>
          </div>

          {/* Workspace Links */}
          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-semibold">
              Workspace
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link
                  href="/generate"
                  className="text-zinc-600 dark:text-zinc-300 hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
                >
                  Create Notes
                </Link>
              </li>
              <li>
                <Link
                  href="/dashboard"
                  className="text-zinc-600 dark:text-zinc-300 hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
                >
                  Study Dashboard
                </Link>
              </li>
              <li>
                <Link
                  href="/pricing"
                  className="text-zinc-600 dark:text-zinc-300 hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
                >
                  Credits &amp; Pricing
                </Link>
              </li>
              <li>
                <Link
                  href="/sign-in"
                  className="text-zinc-600 dark:text-zinc-300 hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
                >
                  Account Sign In
                </Link>
              </li>
            </ul>
          </div>

          {/* Capabilities */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-semibold">
              Capabilities
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link
                  href="/#preview"
                  className="text-zinc-600 dark:text-zinc-300 hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
                >
                  Markdown &amp; KaTeX Notes
                </Link>
              </li>
              <li>
                <Link
                  href="/#features"
                  className="text-zinc-600 dark:text-zinc-300 hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
                >
                  Mermaid Concept Diagrams
                </Link>
              </li>
              <li>
                <Link
                  href="/#workflow"
                  className="text-zinc-600 dark:text-zinc-300 hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
                >
                  Exam MCQs &amp; PDF Export
                </Link>
              </li>
              <li>
                <Link
                  href="/#features"
                  className="text-zinc-600 dark:text-zinc-300 hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
                >
                  In-Note Q&amp;A Assistant
                </Link>
              </li>
            </ul>
          </div>

          {/* Study Formats */}
          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-semibold">
              Study Formats
            </h3>
            <ul className="space-y-2.5 text-sm text-zinc-600 dark:text-zinc-300">
              <li>
                <Link href="/generate" className="hover:text-teal-700 dark:hover:text-teal-400 transition-colors">
                  Topic Study Sheets
                </Link>
              </li>
              <li>
                <Link href="/generate" className="hover:text-teal-700 dark:hover:text-teal-400 transition-colors">
                  Textbook PDF Notes
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-teal-700 dark:hover:text-teal-400 transition-colors">
                  Print-Ready PDFs
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-teal-700 dark:hover:text-teal-400 transition-colors">
                  Timed Self-Quizzes
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="mt-10 pt-6 border-t border-stone-200/80 dark:border-[#252836] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
          <p>
            © {new Date().getFullYear()} {BRAND_NAME} · Built with care by{" "}
            <span className="font-semibold text-zinc-800 dark:text-zinc-200">
              Rahul Kumar
            </span>
          </p>
          <div className="flex items-center gap-5">
            <span>15 Free Credits on Sign-Up</span>
            <span className="text-stone-300 dark:text-zinc-700">|</span>
            <span>Credits Never Expire</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
