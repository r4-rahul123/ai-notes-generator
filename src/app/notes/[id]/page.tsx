import connectToDatabase from "@/lib/mongoose";
import Note from "@/lib/models/Note";
import { findOrCreateUser } from "@/lib/ensureUser";
import mongoose from "mongoose";
import { auth } from "@clerk/nextjs/server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeRaw from "rehype-raw";
import { rehypeSanitizeRawHtml } from "@/lib/sanitizeHast";
import { prepareMarkdown } from "@/lib/prepareMarkdown";
import MermaidRenderer from "@/components/MermaidRenderer";
import MCQSection from "@/components/MCQSection";
import PDFExportButton from "@/components/PDFExportButton";
import ShareNoteButton from "@/components/ShareNoteButton";
import NoteChat from "@/components/NoteChat";
import CodeBlock from "@/components/CodeBlock";
import ImportantQuestionsSection from "@/components/ImportantQuestionsSection";
import AutoPrinter from "@/components/AutoPrinter";
import DatabaseErrorCard from "@/components/DatabaseErrorCard";
import { Separator } from "@/components/ui/separator";
import Link from "next/link";
import {
  ArrowLeft,
  Database,
  BookOpen,
  ListFilter,
  Lightbulb,
  Bookmark,
  Trophy,
  Award,
  ChevronRight,
  FileText,
  Play,
} from "lucide-react";


// Custom markdown components for rich, visually attractive note formatting with spacious layout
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
  code: ({ className, children, ...props }) => {
    const match = /language-(\w+)/.exec(className || "");
    const isCodeBlock =
      Boolean(match) ||
      (typeof children === "string" && children.includes("\n"));
    const isMermaid = Boolean(match && match[1] === "mermaid");

    if (isMermaid) {
      return <div className="my-6 rounded-xl overflow-hidden shadow-2xs border border-stone-200 dark:border-[#252836] page-break-inside-avoid"><MermaidRenderer chart={String(children).replace(/\n$/, "")} /></div>;
    }
    
    if (isCodeBlock) {
      return <CodeBlock className={className}>{children}</CodeBlock>;
    }
    return (
      <code
        className="px-1.5 py-0.5 rounded-md bg-stone-100 dark:bg-[#1A1D27] text-teal-800 dark:text-teal-300 font-mono text-xs sm:text-sm border border-stone-200 dark:border-[#252836] box-decoration-clone"
        {...props}
      >
        {children}
      </code>
    );
  },
  table: ({ children }) => (
    <div className="my-6 overflow-x-auto rounded-xl border border-stone-200 dark:border-[#252836] shadow-xs">
      <table className="w-full text-left text-sm divide-y divide-stone-200 dark:divide-[#252836]">
        {children}
      </table>
    </div>
  ),
  th: ({ children }) => (
    <th className="bg-stone-100 dark:bg-[#1A1D27] px-4 py-3 font-semibold text-zinc-900 dark:text-zinc-100">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="px-4 py-3.5 text-zinc-700 dark:text-zinc-300 border-t border-stone-100 dark:border-[#252836]">
      {children}
    </td>
  ),
};

export default async function NotePage({ params }: { params: Promise<{ id: string }> }) {
  const { userId: clerkId } = await auth();
  if (!clerkId) redirect("/sign-in");

  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-2xl font-bold text-zinc-700 dark:text-zinc-300">Note not found.</p>
          <Link href="/dashboard" className="text-teal-700 dark:text-teal-400 mt-2 inline-block hover:underline">← Back to Dashboard</Link>
        </div>
      </div>
    );
  }

  let noteDoc = null;
  let isOwner = false;
  try {
    await connectToDatabase();
    const user = await findOrCreateUser(clerkId);
    noteDoc = await Note.findById(id).lean();
    if (noteDoc) {
      isOwner = noteDoc.userId.toString() === user._id.toString();
    }
  } catch (err) {
    console.error("NotePage database connection error:", err);
    return (
      <DatabaseErrorCard
        title="Unable to Load Note"
        backHref="/dashboard"
        backLabel="Back to Dashboard"
      />
    );
  }

  if (!noteDoc) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-2xl font-bold text-zinc-700 dark:text-zinc-300">Note not found.</p>
          <Link href="/dashboard" className="text-teal-700 dark:text-teal-400 mt-2 inline-block hover:underline">← Back to Dashboard</Link>
        </div>
      </div>
    );
  }

  if (!isOwner) {
    redirect(`/share/${id}`);
  }

  const note = JSON.parse(JSON.stringify(noteDoc));
  const attempts = note.quizAttempts || [];
  const latestAttempt = attempts.length > 0 ? attempts[attempts.length - 1] : null;
  const bestScore = attempts.reduce(
    (max: number, a: { score: number }) => Math.max(max, a.score),
    0
  );
  const totalQuestions = attempts[0]?.total || note.mcqs?.length || 5;

  return (
    <>
      <Suspense fallback={null}>
        <AutoPrinter />
      </Suspense>
      <div className="note-print-root min-h-screen py-6 sm:py-10 px-3 sm:px-6 relative">
        <div className="container max-w-4xl mx-auto">

          {/* Back button */}
          <Link href="/dashboard" className="no-print inline-flex items-center gap-2 text-sm font-medium text-zinc-500 dark:text-zinc-400 hover:text-teal-700 dark:hover:text-teal-400 mb-5 sm:mb-6 transition-colors group">
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" /> Back to Dashboard
          </Link>

          {/* Header Card */}
          <div className="bg-white dark:bg-[#13151C] rounded-2xl p-4 sm:p-8 mb-6 border border-stone-200/90 dark:border-[#252836] shadow-2xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-5 sm:gap-6 animate-fade-in-up">
            <div className="space-y-3">
              <div className="flex gap-2 flex-wrap items-center">
                <span className="text-xs font-semibold bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 px-3 py-1 rounded-full border border-teal-200 dark:border-teal-800 flex items-center gap-1.5 shadow-2xs">
                  <Bookmark className="h-3 w-3" /> {note.topic}
                </span>
                <span className="text-xs font-medium bg-stone-100 dark:bg-[#1A1D27] text-zinc-600 dark:text-zinc-300 px-3 py-1 rounded-full border border-stone-200 dark:border-[#252836]">
                  Level: {note.classLevel}
                </span>
                <span className="text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-3 py-1 rounded-full border border-emerald-200 dark:border-emerald-800 flex items-center gap-1.5 shadow-2xs">
                  <Database className="h-3 w-3 text-emerald-600 dark:text-emerald-400" /> Indexed Study Sheet
                </span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-zinc-950 dark:text-zinc-50 leading-tight">
                {note.title}
              </h1>
            </div>
            <div className="no-print flex-shrink-0 flex items-center gap-2.5 flex-wrap w-full sm:w-auto">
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
                createdAt={note.createdAt ? new Date(note.createdAt).toLocaleDateString() : undefined}
              />
            </div>
          </div>

          {/* Top MCQ Score & Performance Card Box */}
          <div className="no-print bg-stone-50 dark:bg-[#13151C] rounded-2xl p-5 sm:p-6 mb-8 border border-stone-200/90 dark:border-[#252836] shadow-2xs animate-fade-in flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-teal-700 dark:bg-teal-500 text-white dark:text-zinc-950 flex items-center justify-center shadow-xs shrink-0">
                <Trophy className="h-6 w-6 text-amber-300 dark:text-zinc-950" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-bold text-zinc-900 dark:text-zinc-50 text-base sm:text-lg">
                    MCQ Quiz Scorecard
                  </h3>
                  <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                    {attempts.length} / 5 Attempts Used
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 mt-0.5">
                  {latestAttempt
                    ? `Latest: ${latestAttempt.score}/${latestAttempt.total} (${Math.round((latestAttempt.score / latestAttempt.total) * 100)}%) · Best: ${bestScore}/${totalQuestions}`
                    : "No quiz attempts yet. Test your knowledge with 5-6 tailored MCQs!"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <a
                href="#mcq-section"
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 dark:text-zinc-950 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-2xs transition-all hover:gap-2"
              >
                {latestAttempt ? (
                  <>
                    <Award className="h-4 w-4" /> View / Retake Quiz
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" /> Take Quiz Now
                  </>
                )}
                <ChevronRight className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Main Content Document */}
          <div id="note-content" className="space-y-8 sm:space-y-12 bg-white dark:bg-[#13151C] p-4 sm:p-10 rounded-2xl shadow-2xs border border-stone-200/90 dark:border-[#252836] animate-scale-in">

            {/* Summary Section */}
            <section className="print-summary-box bg-teal-50/50 dark:bg-[#0E1016] p-4 sm:p-7 rounded-2xl border border-teal-200/70 dark:border-[#252836]">
              <h2 className="text-xl font-bold mb-3.5 text-teal-950 dark:text-teal-300 flex items-center gap-2.5">
                <div className="print-icon-badge p-1.5 bg-teal-700 dark:bg-teal-500 text-white dark:text-zinc-950 rounded-lg shadow-xs">
                  <FileText className="h-4 w-4" />
                </div>
                Executive Summary
              </h2>
              <div className="text-zinc-700 dark:text-zinc-300 leading-relaxed text-base sm:text-lg space-y-3">
                <ReactMarkdown
                  remarkPlugins={[remarkMath, remarkGfm]}
                  rehypePlugins={[rehypeRaw, rehypeSanitizeRawHtml, [rehypeKatex, { strict: false, throwOnError: false, output: "html" }]]}
                >
                  {prepareMarkdown(note.summary)}
                </ReactMarkdown>
              </div>
            </section>

            <Separator className="bg-stone-200 dark:bg-[#252836]" />

            {/* Detailed Notes Section */}
            <section className="space-y-4">
              <div className="flex items-center gap-2.5 mb-2">
                <div className="print-icon-badge p-1.5 bg-teal-700 dark:bg-teal-500 text-white dark:text-zinc-950 rounded-lg shadow-xs">
                  <BookOpen className="h-4 w-4" />
                </div>
                <h2 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">
                  Detailed Notes & Concepts
                </h2>
              </div>
              
              <div className="prose prose-zinc dark:prose-invert max-w-none">
                <ReactMarkdown
                  remarkPlugins={[remarkMath, remarkGfm]}
                  rehypePlugins={[rehypeRaw, rehypeSanitizeRawHtml, [rehypeKatex, { strict: false, throwOnError: false, output: "html" }]]}
                  components={customMarkdownComponents}
                >
                  {prepareMarkdown(note.content)}
                </ReactMarkdown>
              </div>
            </section>

            {/* Visuals & Charts */}
            {note.mermaidCharts && note.mermaidCharts.length > 0 && (
              <>
                <Separator className="bg-stone-200 dark:bg-[#252836]" />
                <section className="space-y-4">
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className="print-icon-badge p-1.5 bg-emerald-600 dark:bg-emerald-500 text-white dark:text-zinc-950 rounded-lg shadow-xs">
                      <ListFilter className="h-4 w-4" />
                    </div>
                    <h2 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">
                      Visual Concepts & Flowcharts
                    </h2>
                  </div>
                  <div className="space-y-6">
                    {note.mermaidCharts.map((chart: string, idx: number) => (
                      <div key={idx} className="rounded-xl overflow-hidden shadow-2xs">
                        <MermaidRenderer chart={chart} />
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}

            <Separator className="bg-stone-200 dark:bg-[#252836]" />

            {/* Quick Revision Notes */}
            <section className="bg-amber-50/70 dark:bg-amber-950/20 p-6 sm:p-7 rounded-2xl border border-amber-200/80 dark:border-amber-500/20">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="print-icon-badge p-1.5 bg-amber-500 text-zinc-950 rounded-lg shadow-xs">
                  <Lightbulb className="h-4 w-4" />
                </div>
                <h2 className="text-xl font-bold text-amber-950 dark:text-amber-300">
                  Quick Revision & Key Points
                </h2>
              </div>
              <div className="prose prose-zinc dark:prose-invert max-w-none text-zinc-700 dark:text-zinc-300">
                <ReactMarkdown
                  remarkPlugins={[remarkMath, remarkGfm]}
                  rehypePlugins={[rehypeRaw, rehypeSanitizeRawHtml, [rehypeKatex, { strict: false, throwOnError: false, output: "html" }]]}
                  components={customMarkdownComponents}
                >
                  {prepareMarkdown(note.shortNotes)}
                </ReactMarkdown>
              </div>
            </section>

            <Separator className="bg-stone-200 dark:bg-[#252836]" />

            {/* Important Questions & Interactive Answers */}
            <div className="no-print">
              <ImportantQuestionsSection
                questions={note.importantQuestions || []}
                topic={note.topic}
                classLevel={note.classLevel}
              />
            </div>

            {/* Print-Only Important Questions */}
            {(note.importantQuestions && note.importantQuestions.length > 0) && (
              <div id="pdf-questions" className="hidden print:block mt-8 mb-8 break-before-page">
                <h2 className="text-2xl font-bold text-slate-900 mb-6 border-b border-slate-200 pb-2">
                  Important Exam Questions & Answers
                </h2>
                <div className="space-y-6">
                  {(note.importantQuestions as Array<string | { question?: string; answer?: string }>).map((item, idx: number) => {
                    const isObject = typeof item === "object" && item !== null;
                    const qText = isObject ? item.question || "" : String(item);
                    const aText = isObject ? item.answer || "Answer not generated yet." : "Answer not generated yet.";
                    
                    return (
                      <div key={idx} className="page-break-inside-avoid mb-6">
                        <div className="font-bold text-slate-900 mb-2 flex items-start gap-2">
                          <span className="shrink-0">Q{idx + 1}.</span> 
                          <div className="prose prose-slate max-w-none text-slate-900 font-bold [&_p]:mb-1 [&_p:last-child]:mb-0">
                            <ReactMarkdown remarkPlugins={[remarkMath, remarkGfm]} rehypePlugins={[rehypeRaw, rehypeSanitizeRawHtml, [rehypeKatex, { strict: false, throwOnError: false, output: "html" }]]} components={customMarkdownComponents}>{prepareMarkdown(qText, { inlineOnly: true })}</ReactMarkdown>
                          </div>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-800 text-sm ml-8">
                          <div className="font-bold mb-1 text-slate-900 page-break-after-avoid">Ans:</div>
                          <div className="prose prose-slate max-w-none text-slate-800 text-sm [&_p]:mb-2 [&_p:last-child]:mb-0">
                            <ReactMarkdown remarkPlugins={[remarkMath, remarkGfm]} rehypePlugins={[rehypeRaw, rehypeSanitizeRawHtml, [rehypeKatex, { strict: false, throwOnError: false, output: "html" }]]} components={customMarkdownComponents}>{prepareMarkdown(aText || "Answer not available.")}</ReactMarkdown>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Interactive MCQ Practice Section with History & Retry */}
          <div className="no-print mt-8 sm:mt-12 bg-white dark:bg-[#13151C] p-4 sm:p-10 rounded-2xl border border-stone-200/90 dark:border-[#252836] shadow-2xs animate-fade-in-up">
            <MCQSection
              noteId={note._id.toString()}
              initialMcqs={note.mcqs || []}
              initialAttempts={note.quizAttempts || []}
            />
          </div>

          {/* Print-Only MCQs Q&A */}
          {(note.mcqs && note.mcqs.length > 0) && (
            <div id="pdf-mcqs" className="hidden print:block mt-8 mb-8 break-before-page">
              <h2 className="text-2xl font-bold text-slate-900 mb-6 border-b border-slate-200 pb-2">
                Practice MCQs & Solutions
              </h2>
              <div className="space-y-6">
                {(note.mcqs as Array<{ question: string; correctAnswer: string }>).map((mcq, idx: number) => (
                  <div key={idx} className="page-break-inside-avoid mb-6">
                    <div className="font-bold text-slate-900 mb-2 flex items-start gap-2">
                      <span>{idx + 1}.</span> 
                      <div className="prose prose-slate max-w-none text-slate-900 font-bold [&_p]:mb-1 [&_p:last-child]:mb-0">
                        <ReactMarkdown remarkPlugins={[remarkMath, remarkGfm]} rehypePlugins={[rehypeRaw, rehypeSanitizeRawHtml, [rehypeKatex, { strict: false, throwOnError: false, output: "html" }]]} components={customMarkdownComponents}>{prepareMarkdown(mcq.question, { inlineOnly: true })}</ReactMarkdown>
                      </div>
                    </div>
                    <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-green-900 text-sm ml-6">
                      <div className="font-bold mb-1 page-break-after-avoid">Answer:</div>
                      <div className="prose prose-slate max-w-none text-green-900 text-sm [&_p]:mb-1 [&_p:last-child]:mb-0">
                        <ReactMarkdown remarkPlugins={[remarkMath, remarkGfm]} rehypePlugins={[rehypeRaw, rehypeSanitizeRawHtml, [rehypeKatex, { strict: false, throwOnError: false, output: "html" }]]} components={customMarkdownComponents}>{prepareMarkdown(mcq.correctAnswer, { inlineOnly: true })}</ReactMarkdown>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Floating AI Chat */}
      <NoteChat
        noteId={note._id.toString()}
        noteContext={{
          title: note.title,
          topic: note.topic,
          classLevel: note.classLevel,
          summary: note.summary,
          content: note.content,
          shortNotes: note.shortNotes,
          importantQuestions: (
            (note.importantQuestions || []) as Array<string | { question?: string }>
          ).map((q) => (typeof q === "string" ? q : q?.question || "")),
        }}
      />
    </>
  );
}
