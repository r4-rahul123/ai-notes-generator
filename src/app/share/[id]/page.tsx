import connectToDatabase from "@/lib/mongoose";
import Note from "@/lib/models/Note";
import mongoose from "mongoose";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { prepareMarkdown } from "@/lib/prepareMarkdown";
import MermaidRenderer from "@/components/MermaidRenderer";
import MCQSection from "@/components/MCQSection";
import PDFExportButton from "@/components/PDFExportButton";
import CodeBlock from "@/components/CodeBlock";
import ImportantQuestionsSection from "@/components/ImportantQuestionsSection";
import ShareNoteButton from "@/components/ShareNoteButton";
import AutoPrinter from "@/components/AutoPrinter";
import DatabaseErrorCard from "@/components/DatabaseErrorCard";
import { BrandMark } from "@/components/BrandLogo";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  PenTool,
  BookOpen,
  ListFilter,
  Lightbulb,
  Bookmark,
  Globe,
  ArrowRight,
} from "lucide-react";


// Markdown components for clean note reading
const customMarkdownComponents: Components = {
  h1: ({ children }) => (
    <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-zinc-50 mt-8 mb-4 pb-2 border-b border-stone-200 dark:border-[#252836]">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-50 mt-8 mb-4 flex items-center gap-2.5">
      <span className="w-1.5 h-6 bg-teal-600 dark:bg-teal-400 rounded-full inline-block" />
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="text-lg sm:text-xl font-semibold text-zinc-800 dark:text-zinc-200 mt-6 mb-3">
      {children}
    </h3>
  ),
  p: ({ children }) => (
    <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed text-base mb-5">
      {children}
    </p>
  ),
  ul: ({ children }) => (
    <ul className="space-y-2.5 my-4 pl-6 list-disc marker:text-teal-600 dark:marker:text-teal-400">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="space-y-2.5 my-4 pl-6 list-decimal marker:text-teal-600 dark:marker:text-teal-400 marker:font-bold">
      {children}
    </ol>
  ),
  li: ({ children }) => (
    <li className="text-zinc-700 dark:text-zinc-200 leading-relaxed text-base pl-1">
      {children}
    </li>
  ),
  strong: ({ children }) => (
    <strong className="font-bold text-zinc-950 dark:text-zinc-50">
      {children}
    </strong>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-6 p-4 sm:p-5 bg-teal-50/70 dark:bg-[#1A1D27] border-l-4 border-teal-600 dark:border-teal-400 rounded-r-xl italic text-zinc-800 dark:text-zinc-200 shadow-2xs">
      {children}
    </blockquote>
  ),
  pre: ({ children }) => <>{children}</>,
  code: ({ children, className, ...props }) => {
    const isCodeBlock =
      Boolean(className) ||
      (typeof children === "string" && children.includes("\n"));

    if (isCodeBlock) {
      return <CodeBlock className={className}>{children}</CodeBlock>;
    }
    return (
      <code
        className="px-1.5 py-0.5 rounded-md bg-stone-100 dark:bg-[#1A1D27] text-teal-800 dark:text-teal-300 font-mono text-xs sm:text-sm border border-stone-200 dark:border-[#252836]"
        {...props}
      >
        {children}
      </code>
    );
  },
  table: ({ children }) => (
    <div className="my-6 overflow-x-auto rounded-2xl border border-stone-200 dark:border-[#252836] shadow-xs">
      <table className="w-full text-left text-sm divide-y divide-stone-200 dark:divide-[#252836]">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-stone-100 dark:bg-[#1A1D27] text-zinc-900 dark:text-zinc-100 font-bold text-xs uppercase tracking-wider">
      {children}
    </thead>
  ),
  tbody: ({ children }) => (
    <tbody className="divide-y divide-stone-100 dark:divide-[#252836] bg-white dark:bg-[#13151C]">
      {children}
    </tbody>
  ),
  th: ({ children }) => (
    <th className="px-4 py-3 font-bold text-zinc-900 dark:text-zinc-100 border-b border-stone-200 dark:border-[#252836]">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300 border-t border-stone-100 dark:border-[#252836]">
      {children}
    </td>
  ),
  tr: ({ children }) => (
    <tr className="hover:bg-stone-50/60 dark:hover:bg-[#1A1D27]/60 transition-colors">
      {children}
    </tr>
  ),
};

export default async function SharedNotePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    notFound();
  }
  let note = null;
  try {
    await connectToDatabase();
    note = await Note.findById(id).lean();
  } catch (err) {
    console.error("SharedNotePage database connection error:", err);
    return <DatabaseErrorCard title="Unable to Load Shared Note" />;
  }
  if (!note) {
    notFound();
  }

  const rawQuestions: Array<string | { question?: string; q?: string; answer?: string; a?: string }> = note.importantQuestions || [];
  const normalizedQuestions = rawQuestions.map((item) => {
    if (typeof item === "object" && item !== null) {
      return {
        question: item.question || item.q || String(item),
        answer: item.answer || item.a || "",
      };
    }
    return {
      question: String(item),
      answer: "",
    };
  });

  return (
    <div className="note-print-root min-h-screen bg-[#FAF9F6] dark:bg-[#0B0C10]">
      <Suspense fallback={null}>
        <AutoPrinter />
      </Suspense>
      {/* Public Shared Banner */}
      <div className="no-print sticky top-16 z-30 bg-teal-700 dark:bg-[#13151C] border-b border-teal-800/30 dark:border-[#252836] text-white py-2.5 px-4 shadow-sm">
        <div className="container max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs sm:text-sm">
          <div className="flex items-center gap-2 font-medium">
            <Globe className="h-4 w-4 shrink-0 text-teal-200 dark:text-teal-400" />
            <span>You are viewing a shared study note on <strong>{note.topic || note.title}</strong></span>
          </div>
          <Link href="/generate">
            <Button
              size="sm"
              variant="secondary"
              className="bg-white text-teal-800 hover:bg-teal-50 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400 font-bold shadow-xs text-xs h-7 px-3 gap-1.5"
            >
              <PenTool className="h-3.5 w-3.5" /> Create Your Own Notes
            </Button>
          </Link>
        </div>
      </div>

      <div className="container max-w-4xl mx-auto py-6 sm:py-12 px-3 sm:px-6">
        {/* Header Title & Actions */}
        <div className="bg-white dark:bg-[#13151C] border border-stone-200/90 dark:border-[#252836] rounded-2xl p-4 sm:p-8 shadow-2xs mb-8">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-5">
            <div className="flex gap-2 flex-wrap items-center">
              <span className="text-xs font-semibold bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 px-3 py-1 rounded-full border border-teal-200/80 dark:border-teal-800/60">
                {note.topic}
              </span>
              <span className="text-xs font-semibold bg-stone-100 dark:bg-[#1A1D27] text-zinc-700 dark:text-zinc-300 px-3 py-1 rounded-full border border-stone-200 dark:border-[#252836]">
                {note.classLevel}
              </span>
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {new Date(note.createdAt).toLocaleDateString()}
              </span>
            </div>

            {/* Actions: Share & PDF */}
            <div className="no-print flex items-center gap-2.5 w-full sm:w-auto">
              <ShareNoteButton
                noteId={note._id.toString()}
                noteTitle={note.title}
                topic={note.topic}
              />
              <PDFExportButton
                noteId={note._id.toString()}
                filename={note.topic}
                noteTitle={note.title}
                topic={note.topic}
                classLevel={note.classLevel}
                createdAt={new Date(note.createdAt).toLocaleDateString()}
              />
            </div>
          </div>

          <div id="note-content" className="space-y-8">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-zinc-900 dark:text-zinc-50 leading-tight">
            {note.title}
          </h1>

          {/* Executive Summary */}
          {note.summary && (
            <div className="print-summary-box mt-6 p-4 sm:p-5 rounded-2xl bg-teal-50/60 dark:bg-[#13151C] border border-teal-200/80 dark:border-[#252836]">
              <h4 className="text-xs font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300 mb-2 flex items-center gap-1.5">
                <Bookmark className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                Executive Summary
              </h4>
              <div className="text-sm sm:text-base text-zinc-700 dark:text-zinc-200 leading-relaxed font-medium space-y-3">
                <ReactMarkdown
                  remarkPlugins={[remarkMath, remarkGfm]}
                  rehypePlugins={[[rehypeKatex, { strict: false, throwOnError: false, output: "html" }]]}
                >
                  {prepareMarkdown(note.summary)}
                </ReactMarkdown>
              </div>
            </div>
          )}
        </div>

        {/* ── 1. Detailed Notes Content ── */}
        <section className="bg-white dark:bg-[#13151C] border border-stone-200/90 dark:border-[#252836] rounded-2xl p-4 sm:p-10 shadow-2xs mb-6 sm:mb-8">
          <div className="flex items-center gap-3 pb-4 mb-6 border-b border-stone-100 dark:border-[#252836]">
            <div className="print-icon-badge w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-500/10 flex items-center justify-center text-teal-700 dark:text-teal-400">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
                Detailed Study Notes
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                In-depth breakdown of concepts, mechanisms, and examples
              </p>
            </div>
          </div>

          <div className="prose prose-zinc dark:prose-invert max-w-none text-zinc-800 dark:text-zinc-200 leading-relaxed text-base">
                <ReactMarkdown
                  remarkPlugins={[remarkMath, remarkGfm]}
                  rehypePlugins={[[rehypeKatex, { strict: false, throwOnError: false, output: "html" }]]}
                  components={customMarkdownComponents}
                >
                  {prepareMarkdown(note.content)}
                </ReactMarkdown>
          </div>
        </section>

        {/* ── 2. Quick Revision Notes ── */}
        {note.shortNotes && (
          <section className="bg-amber-50/70 dark:bg-[#13151C] border border-amber-200/80 dark:border-[#252836] rounded-2xl p-4 sm:p-10 shadow-2xs mb-6 sm:mb-8">
            <div className="flex items-center gap-3 pb-4 mb-6 border-b border-stone-100 dark:border-[#252836]">
              <div className="print-icon-badge w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/10 flex items-center justify-center text-amber-600 dark:text-amber-400">
                <Lightbulb className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
                  Quick Revision Key Points
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  High-yield takeaways for last-minute exam prep
                </p>
              </div>
            </div>

            <div className="prose prose-zinc dark:prose-invert max-w-none text-zinc-800 dark:text-zinc-200 leading-relaxed text-base">
              <ReactMarkdown
                remarkPlugins={[remarkMath, remarkGfm]}
                rehypePlugins={[[rehypeKatex, { strict: false, throwOnError: false, output: "html" }]]}
                components={customMarkdownComponents}
              >
                {prepareMarkdown(note.shortNotes)}
              </ReactMarkdown>
            </div>
          </section>
        )}

        {/* ── 3. Visual Flowcharts ── */}
        {note.mermaidCharts && note.mermaidCharts.length > 0 && (
          <section className="bg-white dark:bg-[#13151C] border border-stone-200/90 dark:border-[#252836] rounded-2xl p-4 sm:p-10 shadow-2xs mb-6 sm:mb-8">
            <div className="flex items-center gap-3 pb-4 mb-6 border-b border-stone-100 dark:border-[#252836]">
              <div className="print-icon-badge w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <ListFilter className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
                  Visual Concepts & Flowcharts
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Concept maps, flowcharts, and architecture diagrams
                </p>
              </div>
            </div>

            <div className="space-y-6">
              {note.mermaidCharts.map((chart: string, idx: number) => (
                <div key={idx} className="w-full">
                  <MermaidRenderer chart={chart} />
                </div>
              ))}
            </div>
          </section>
        )}

        </div>

        {/* ── 4. Important Questions & Answers ── */}
        {normalizedQuestions.length > 0 && (
          <>
            <div className="no-print">
              <ImportantQuestionsSection
                questions={normalizedQuestions}
                topic={note.topic}
                classLevel={note.classLevel}
              />
            </div>

            <div id="pdf-questions" className="hidden print:block mt-8 mb-8 break-before-page">
              <h2 className="text-2xl font-bold text-slate-900 mb-6 border-b border-slate-200 pb-2">
                Important Exam Questions &amp; Answers
              </h2>
              <div className="space-y-6">
                {normalizedQuestions.map((item: { question: string; answer: string }, idx: number) => (
                  <div key={idx} className="page-break-inside-avoid mb-6">
                    <div className="font-bold text-slate-900 mb-2 flex items-start gap-2">
                      <span className="shrink-0">Q{idx + 1}.</span>
                      <div className="prose prose-slate max-w-none text-slate-900 font-bold [&_p]:mb-1 [&_p:last-child]:mb-0">
                        <ReactMarkdown
                          remarkPlugins={[remarkMath, remarkGfm]}
                          rehypePlugins={[[rehypeKatex, { strict: false, throwOnError: false, output: "html" }]]}
                          components={customMarkdownComponents}
                        >
                          {prepareMarkdown(item.question, { inlineOnly: true })}
                        </ReactMarkdown>
                      </div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-800 text-sm ml-8">
                      <div className="font-bold mb-1 text-slate-900 page-break-after-avoid">Ans:</div>
                      <div className="prose prose-slate max-w-none text-slate-800 text-sm [&_p]:mb-2 [&_p:last-child]:mb-0">
                        <ReactMarkdown
                          remarkPlugins={[remarkMath, remarkGfm]}
                          rehypePlugins={[[rehypeKatex, { strict: false, throwOnError: false, output: "html" }]]}
                          components={customMarkdownComponents}
                        >
                          {prepareMarkdown(item.answer || "Answer not available.")}
                        </ReactMarkdown>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* ── 5. Practice MCQs ── */}
        {note.mcqs && note.mcqs.length > 0 && (
          <>
            <div className="no-print">
              <MCQSection
                noteId={note._id.toString()}
                initialMcqs={note.mcqs}
                initialAttempts={[]}
                isPublicShare={true}
              />
            </div>

            <div id="pdf-mcqs" className="hidden print:block mt-8 mb-8 break-before-page">
              <h2 className="text-2xl font-bold text-slate-900 mb-6 border-b border-slate-200 pb-2">
                Practice MCQs &amp; Solutions
              </h2>
              <div className="space-y-6">
                {(note.mcqs as Array<{ question: string; correctAnswer: string }>).map((mcq, idx: number) => (
                  <div key={idx} className="page-break-inside-avoid mb-6">
                    <div className="font-bold text-slate-900 mb-2 flex items-start gap-2">
                      <span>{idx + 1}.</span>
                      <div className="prose prose-slate max-w-none text-slate-900 font-bold [&_p]:mb-1 [&_p:last-child]:mb-0">
                        <ReactMarkdown
                          remarkPlugins={[remarkMath, remarkGfm]}
                          rehypePlugins={[[rehypeKatex, { strict: false, throwOnError: false, output: "html" }]]}
                          components={customMarkdownComponents}
                        >
                          {prepareMarkdown(mcq.question, { inlineOnly: true })}
                        </ReactMarkdown>
                      </div>
                    </div>
                    <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-green-900 text-sm ml-6">
                      <div className="font-bold mb-1 page-break-after-avoid">Answer:</div>
                      <div className="prose prose-slate max-w-none text-green-900 text-sm [&_p]:mb-1 [&_p:last-child]:mb-0">
                        <ReactMarkdown
                          remarkPlugins={[remarkMath, remarkGfm]}
                          rehypePlugins={[[rehypeKatex, { strict: false, throwOnError: false, output: "html" }]]}
                          components={customMarkdownComponents}
                        >
                          {prepareMarkdown(mcq.correctAnswer, { inlineOnly: true })}
                        </ReactMarkdown>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Bottom CTA for Shared viewers */}
        <div className="no-print mt-12 text-center p-8 rounded-2xl border border-stone-200 dark:border-[#252836] bg-zinc-900 dark:bg-[#13151C] text-white shadow-sm space-y-4">
          <div className="inline-flex items-center justify-center mx-auto">
            <BrandMark size={44} />
          </div>
          <h3 className="text-2xl font-bold">Want to generate notes like this for your subjects?</h3>
          <p className="text-sm text-zinc-300 max-w-md mx-auto">
            Create structured study notes, diagrams, and quizzes for any topic or textbook in seconds.
          </p>
          <Link href="/generate">
            <Button size="lg" className="bg-teal-600 hover:bg-teal-500 dark:bg-teal-500 dark:hover:bg-teal-400 dark:text-zinc-950 text-white font-semibold gap-2 mt-2">
              Start Generating Free Notes <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
