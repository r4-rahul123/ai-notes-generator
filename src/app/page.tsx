import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BrandMark, BRAND_NAME } from "@/components/BrandLogo";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Cpu,
  FileDown,
  FileText,
  GitBranch,
  GraduationCap,
  Layers,
  MessageSquareText,
  Sigma,
  UploadCloud,
} from "lucide-react";

export default function Home() {
  const capabilities = [
    {
      index: "01",
      icon: <UploadCloud className="h-5 w-5 text-teal-700 dark:text-teal-400" />,
      title: "Fast Topic & PDF Reading",
      desc: "Paste any syllabus topic or upload a PDF textbook up to 15MB with instant browser-first text extraction.",
    },
    {
      index: "02",
      icon: <GitBranch className="h-5 w-5 text-amber-600 dark:text-amber-400" />,
      title: "Formulas, Code & Flowcharts",
      desc: "Clean Markdown notes with typeset math equations, syntax-highlighted code blocks, and Mermaid concept maps.",
    },
    {
      index: "03",
      icon: <GraduationCap className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />,
      title: "Exam Q&A & Practice Quizzes",
      desc: "Revise with model exam answers and multi-attempt MCQ sets with instant grading and accuracy tracking.",
    },
    {
      index: "04",
      icon: <MessageSquareText className="h-5 w-5 text-zinc-700 dark:text-zinc-300" />,
      title: "Ask Questions on Your Notes",
      desc: "Every generated note is indexed by section so follow-up Q&A answers stay grounded in your actual material.",
    },
  ];

  const steps = [
    {
      step: "Step 01",
      icon: <FileText className="h-5 w-5 text-teal-700 dark:text-teal-400" />,
      title: "Add a Topic or Upload PDF",
      desc: "Choose your subject and target academic level, or drop a textbook chapter with optional focus notes.",
      cta: "Open Studio",
      href: "/generate",
    },
    {
      step: "Step 02",
      icon: <Cpu className="h-5 w-5 text-amber-600 dark:text-amber-400" />,
      title: "Build Complete Study Sheet",
      desc: "Organizes core explanations, key revision summaries, visual flowcharts, and practice quizzes automatically.",
      cta: "Create Study Note",
      href: "/generate",
    },
    {
      step: "Step 03",
      icon: <FileDown className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />,
      title: "Revise, Quiz & Print PDF",
      desc: "Study distraction-free, test yourself with MCQs, share public links, or print crisp light-paper PDFs.",
      cta: "View Dashboard",
      href: "/dashboard",
    },
  ];

  return (
    <div className="relative">
      {/* ─── Hero Section with Architectural Dot Grid & Live Preview ─── */}
      <section className="relative border-b border-stone-200/80 dark:border-[#252836] bg-study-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Copy & Actions */}
            <div className="lg:col-span-6 space-y-6 sm:space-y-7 animate-fade-in-up">
              <div className="flex items-center gap-2.5 text-xs font-mono uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
                <span className="inline-block w-2 h-2 rounded-full bg-amber-500" />
                <span>Personal Study &amp; Revision Studio</span>
              </div>

              <h1 className="text-[2rem] sm:text-5xl lg:text-[3.35rem] font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50 leading-[1.12] sm:leading-[1.08]">
                Turn raw topics &amp; PDFs into{" "}
                <span className="font-serif italic font-normal text-teal-700 dark:text-teal-400">
                  structured
                </span>{" "}
                study guides.
              </h1>

              <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-300 leading-relaxed max-w-xl">
                Upload a textbook or enter any topic. Get crisp Markdown notes, mathematical formulas, Mermaid flowcharts, exam questions, and an interactive quiz workspace.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <Link href="/generate">
                  <Button
                    size="lg"
                    className="w-full sm:w-auto h-11 px-6 bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 dark:text-zinc-950 text-white font-semibold gap-2 shadow-sm"
                  >
                    Create Study Note <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/dashboard">
                  <Button
                    size="lg"
                    variant="outline"
                    className="w-full sm:w-auto h-11 px-5 bg-white dark:bg-[#13151C] border-stone-300 dark:border-[#252836] text-zinc-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-[#1A1D27] font-medium"
                  >
                    Open Dashboard
                  </Button>
                </Link>
              </div>

              {/* Clean Text Feature Strip */}
              <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                <div className="flex items-center gap-1.5">
                  <Sigma className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                  <span>KaTeX Math &amp; Code</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <GitBranch className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Mermaid Flowcharts</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>15 Free Credits on Sign-Up</span>
                </div>
              </div>
            </div>

            {/* Right Column: Tactile Live Workspace Preview */}
            <div id="preview" className="lg:col-span-6 animate-scale-in">
              <div className="rounded-2xl border border-stone-200/90 dark:border-[#252836] bg-white dark:bg-[#13151C] shadow-xl shadow-zinc-900/[0.06] dark:shadow-black/50 overflow-hidden">
                {/* Preview Window Header with Common BrandMark */}
                <div className="px-4 sm:px-5 py-3 border-b border-stone-100 dark:border-[#252836] bg-stone-50/90 dark:bg-[#0E1016] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BrandMark size={22} />
                    <span className="font-mono text-xs font-medium text-zinc-700 dark:text-zinc-300 truncate">
                      Thermodynamics · Undergraduate
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-xs font-mono">
                    <span className="px-2 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800/70">
                      Study Sheet
                    </span>
                  </div>
                </div>

                {/* Preview Body */}
                <div className="p-5 sm:p-6 space-y-5">
                  {/* Note Title & Summary Snippet */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono uppercase tracking-wider text-teal-700 dark:text-teal-400 font-semibold">
                        Executive Summary
                      </span>
                      <span className="text-xs text-zinc-600 dark:text-zinc-400 font-mono">
                        PDF Export Ready
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50 leading-snug">
                      First &amp; Second Laws of Thermodynamics
                    </h2>
                    <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
                      Energy conservation relates net heat added to a closed system and mechanical work done by the system to its change in internal energy.
                    </p>
                  </div>

                  {/* Equation Showcase */}
                  <div className="rounded-xl bg-stone-50 dark:bg-[#0E1016] border border-stone-200/80 dark:border-[#252836] px-4 py-3 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
                    <div className="font-serif italic text-base sm:text-xl text-zinc-900 dark:text-zinc-100 tracking-wide">
                      ΔU = Q − W{" "}
                      <span className="text-zinc-600 dark:text-zinc-400 text-sm not-italic font-mono ml-2">
                        | ΔS ≥ 0
                      </span>
                    </div>
                    <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 shrink-0">
                      Eq. (1.1)
                    </span>
                  </div>

                  {/* Visual Concept Flowchart Schematic */}
                  <div className="rounded-xl border border-stone-200/80 dark:border-[#252836] bg-[#FAF9F6] dark:bg-[#0E1016] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-medium text-zinc-500 dark:text-zinc-400">
                        Concept Flow
                      </span>
                      <Layers className="h-3.5 w-3.5 text-zinc-400" />
                    </div>
                    <div className="flex flex-col min-[380px]:flex-row items-stretch min-[380px]:items-center justify-between gap-2 text-center text-xs font-medium">
                      <div className="flex-1 rounded-lg border border-teal-200 dark:border-teal-800/80 bg-white dark:bg-[#13151C] px-2 py-2 text-zinc-800 dark:text-zinc-200 shadow-2xs">
                        Heat (Q)
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-zinc-400 shrink-0 self-center rotate-90 min-[380px]:rotate-0" />
                      <div className="flex-1 rounded-lg border border-amber-300/90 dark:border-amber-700/70 bg-amber-50/70 dark:bg-amber-950/30 px-2 py-2 text-zinc-900 dark:text-amber-200 font-semibold shadow-2xs">
                        State ΔU
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-zinc-400 shrink-0 self-center rotate-90 min-[380px]:rotate-0" />
                      <div className="flex-1 rounded-lg border border-emerald-200 dark:border-emerald-800/80 bg-white dark:bg-[#13151C] px-2 py-2 text-zinc-800 dark:text-zinc-200 shadow-2xs">
                        Work (W)
                      </div>
                    </div>
                  </div>

                  {/* Bottom Mini Cards: MCQ & Note Q&A */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-stone-200/80 dark:border-[#252836] p-3.5 bg-white dark:bg-[#1A1D27] space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                          Practice MCQ
                        </span>
                        <span className="font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                          Score 5/5
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Isentropic process occurs under:
                      </p>
                      <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1.5 rounded-lg border border-emerald-200/70 dark:border-emerald-800/60">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span>Adiabatic &amp; Reversible</span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-stone-200/80 dark:border-[#252836] p-3.5 bg-white dark:bg-[#1A1D27] space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                          Note Q&amp;A
                        </span>
                        <span className="font-mono text-teal-700 dark:text-teal-400">
                          In-Note Match
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 italic">
                        &ldquo;Compare Carnot vs Otto efficiency&rdquo;
                      </p>
                      <div className="text-xs text-zinc-700 dark:text-zinc-300 bg-stone-50 dark:bg-[#13151C] px-2.5 py-1.5 rounded-lg border border-stone-200/60 dark:border-[#252836]">
                        Matched in Sec 2.3 · Energy Balance
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Capabilities Grid ─── */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div className="space-y-2">
            <p className="text-xs font-mono uppercase tracking-widest text-teal-700 dark:text-teal-400 font-semibold">
              Built for deep comprehension
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50">
              Everything inside a single study package
            </h2>
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-md">
            Each note produces clean explanations, concept diagrams, exam practice quizzes, and searchable section Q&amp;A.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {capabilities.map((item) => (
            <div
              key={item.index}
              className="rounded-2xl border border-stone-200/90 dark:border-[#252836] bg-white dark:bg-[#13151C] p-6 flex flex-col justify-between gap-5 shadow-2xs"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-lg bg-stone-100 dark:bg-[#1A1D27] flex items-center justify-center">
                    {item.icon}
                  </div>
                  <span className="text-xs font-mono text-zinc-600 dark:text-zinc-400 font-semibold">
                    {item.index}
                  </span>
                </div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                  {item.title}
                </h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── How It Works (3 Interactive Workflow Cards) ─── */}
      <section
        id="workflow"
        className="border-t border-stone-200/80 dark:border-[#252836] bg-white/70 dark:bg-[#0E1016]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <div className="max-w-2xl mb-10 space-y-2">
            <p className="text-xs font-mono uppercase tracking-widest text-amber-600 dark:text-amber-400 font-semibold">
              Workflow
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50">
              How {BRAND_NAME} works
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              From syllabus topic or uploaded PDF to printable notes and active recall testing in three steps.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {steps.map((item) => (
              <Link
                key={item.step}
                href={item.href}
                className="group rounded-2xl border border-stone-200/90 dark:border-[#252836] bg-white dark:bg-[#13151C] p-6 pb-7 shadow-2xs hover:shadow-md hover:-translate-y-0.5 hover:border-teal-600/60 dark:hover:border-teal-500/50 transition-all duration-200 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-10 h-10 rounded-lg bg-stone-100 dark:bg-[#1A1D27] flex items-center justify-center group-hover:bg-teal-50 dark:group-hover:bg-teal-950/60 transition-colors">
                      {item.icon}
                    </div>
                    <span className="text-xs font-mono font-semibold text-zinc-500 dark:text-zinc-400 px-2.5 py-1 rounded-full bg-stone-100 dark:bg-[#1A1D27]">
                      {item.step}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-100 mb-2 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {item.desc}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-stone-100 dark:border-[#252836] flex items-center justify-between text-xs font-semibold text-teal-700 dark:text-teal-400">
                  <span>{item.cta}</span>
                  <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Clean Closing Callout ─── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="rounded-2xl border border-stone-200/90 dark:border-[#252836] bg-white dark:bg-[#13151C] p-6 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-xs">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-xl sm:text-2xl font-extrabold text-zinc-950 dark:text-zinc-50">
              Ready to organize your next exam topic?
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Every new account receives 15 starter credits automatically. Credits never expire and include full PDF export and in-note Q&amp;A.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto shrink-0">
            <Link href="/generate" className="w-full sm:w-auto">
              <Button
                size="lg"
                className="w-full sm:w-auto h-11 px-6 bg-zinc-900 hover:bg-zinc-800 dark:bg-teal-500 dark:hover:bg-teal-400 dark:text-zinc-950 text-white font-semibold gap-2"
              >
                Create Study Note <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/pricing" className="w-full sm:w-auto">
              <Button
                size="lg"
                variant="outline"
                className="w-full sm:w-auto h-11 px-5 border-stone-300 dark:border-[#252836] dark:bg-[#1A1D27] text-zinc-700 dark:text-zinc-200 font-medium"
              >
                View Credit Packs
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
