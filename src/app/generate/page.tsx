"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Loader2,
  GitBranch,
  BookOpen,
  GraduationCap,
  FileText,
  Upload,
  X,
  CheckCircle,
  FileUp,
  Compass,
  Database,
  Award,
  Coins,
  ArrowRight,
} from "lucide-react";
import { BrandMark } from "@/components/BrandLogo";

type Mode = "topic" | "pdf";

const loadingSteps = [
  { threshold: 15, label: "Analyzing topic & semantic structure...", icon: Compass },
  { threshold: 40, label: "Synthesizing comprehensive notes & revision points...", icon: BookOpen },
  { threshold: 65, label: "Generating interactive Mermaid flowcharts & diagrams...", icon: GitBranch },
  { threshold: 85, label: "Formulating examination MCQs with scoring...", icon: Award },
  { threshold: 95, label: "Indexing document chunks into Vector Database (RAG)...", icon: Database },
  { threshold: 100, label: "Notes generated! Finalizing (100%)...", icon: CheckCircle },
];

export default function GeneratePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentStepText, setCurrentStepText] = useState("Initializing AI engine...");
  const [mode, setMode] = useState<Mode>("topic");

  // Topic mode
  const [topic, setTopic] = useState("");
  const [classLevel, setClassLevel] = useState("");
  const [additionalInstructions, setAdditionalInstructions] = useState("");

  // PDF mode
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfParsing, setPdfParsing] = useState(false);
  const [pdfText, setPdfText] = useState<string | null>(null);
  const [pdfPages, setPdfPages] = useState<number>(0);
  const [pdfTopic, setPdfTopic] = useState("");
  const [pdfLevel, setPdfLevel] = useState("");
  const [pdfInstructions, setPdfInstructions] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const activePollTokenRef = useRef(0);

  const suggestions = [
    "Photosynthesis",
    "World War 2",
    "Thermodynamics",
    "Newton's Laws",
    "RSA Cryptography",
    "Machine Learning Basics",
  ];

  useEffect(() => {
    return () => {
      // Invalidate any stale in-flight monitor before unmount
      activePollTokenRef.current += 1;
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
    };
  }, []);

  // Fast Client-Side PDF Text Extractor (Runs directly in the browser with 0ms network latency)
  const extractPdfTextInBrowser = async (file: File): Promise<{ text: string; pages: number }> => {
    const arrayBuffer = await file.arrayBuffer();
    const rawString = new TextDecoder("latin1").decode(new Uint8Array(arrayBuffer));
    
    // Count pages
    const pageMatches = rawString.match(/\/Type\s*\/Page\b/g);
    const pages = pageMatches ? pageMatches.length : 1;
    
    let text = "";
    const btMatches = rawString.match(/BT[\s\S]*?ET/g);
    if (btMatches) {
      for (const bt of btMatches) {
        const textSegments = bt.match(/\(([^()]*)\)/g);
        if (textSegments) {
          const line = textSegments
            .map((s) => s.slice(1, -1))
            .join(" ")
            .trim();
          if (line) text += line + "\n";
        }
        const tjMatches = bt.match(/\[(.*?)\]\s*TJ/g);
        if (tjMatches) {
          for (const tj of tjMatches) {
            const innerTexts = tj.match(/\(([^()]*)\)/g);
            if (innerTexts) {
              const line = innerTexts.map((s) => s.slice(1, -1)).join("");
              if (line) text += line + " ";
            }
          }
          text += "\n";
        }
      }
    }

    if (text.trim().length < 40) {
      const genericMatches = rawString.match(/\(([^()]{4,})\)/g);
      if (genericMatches) {
        text = genericMatches
          .map((s) => s.slice(1, -1))
          .filter((s) => /[a-zA-Z0-9]/.test(s))
          .join(" ");
      }
    }

    return { text: text.trim(), pages: Math.max(1, pages) };
  };

  // Handle PDF file selection & parse
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      toast.error("Only PDF files are supported!");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast.error("File too large! Max 15MB allowed.");
      return;
    }

    setPdfFile(file);
    setPdfText(null);
    setPdfParsing(true);

    try {
      let extractedText = "";
      let pages = 1;

      // 1. Try instant client-side browser extraction first (0ms latency, zero server errors)
      try {
        const clientResult = await extractPdfTextInBrowser(file);
        if (clientResult.text && clientResult.text.length > 50) {
          extractedText = clientResult.text;
          pages = clientResult.pages;
        }
      } catch (cErr) {
        console.warn("Client extraction skipped:", cErr);
      }

      // 2. Fallback to server-side parser if browser stream was compressed
      if (!extractedText || extractedText.length < 50) {
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/parse-pdf", {
          method: "POST",
          body: formData,
        });

        const rawText = await res.text();
        let data: { text?: string; pages?: number; error?: string } | null = null;
        try {
          data = JSON.parse(rawText) as { text?: string; pages?: number; error?: string };
        } catch {
          throw new Error("Could not extract text from this PDF. Please ensure it is a text-based PDF.");
        }

        if (!res.ok) {
          throw new Error(data?.error || "Failed to parse PDF");
        }

        extractedText = data?.text || "";
        pages = data?.pages || 1;
      }

      // Limit to ~14,000 chars for optimal AI note generation
      const truncated =
        extractedText.length > 14000
          ? extractedText.slice(0, 14000) + "\n\n[...Content summarized for optimal note generation]"
          : extractedText;

      setPdfText(truncated);
      setPdfPages(pages);

      if (!pdfTopic) {
        const name = file.name.replace(/\.pdf$/i, "").replace(/_|-/g, " ");
        setPdfTopic(name.slice(0, 60));
      }
      if (!pdfLevel) {
        setPdfLevel(classLevel || "College / Undergraduate");
      }
      toast.success(`PDF parsed! ${pages} pages extracted.`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to read PDF");
      setPdfFile(null);
    } finally {
      setPdfParsing(false);
    }
  };

  const removePdf = () => {
    setPdfFile(null);
    setPdfText(null);
    setPdfPages(0);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalTopic =
      (mode === "pdf" ? pdfTopic : topic) ||
      (pdfFile ? pdfFile.name.replace(".pdf", "").replace(/_|-/g, " ") : "");
    const finalLevel =
      (mode === "pdf" ? pdfLevel : classLevel) || "College / Undergraduate";
    const finalInstructions = mode === "pdf" ? pdfInstructions : additionalInstructions;

    if (!finalTopic) {
      toast.error("Please provide a topic or focus area.");
      return;
    }
    if (mode === "pdf" && !pdfFile) {
      toast.error("Please upload a PDF file.");
      return;
    }

    setLoading(true);
    setProgress(5);
    setCurrentStepText("Queuing generation task...");
    
    try {
      const body: {
        topic: string;
        classLevel: string;
        additionalInstructions: string;
        pdfContent?: string;
        pdfFileName?: string;
      } = {
        topic: finalTopic,
        classLevel: finalLevel,
        additionalInstructions: finalInstructions,
      };
      if (mode === "pdf" && pdfText) {
        body.pdfContent = pdfText;
        body.pdfFileName = pdfFile?.name;
      }

      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      let data: { jobId?: string; noteId?: string; error?: string } | null = null;
      try {
        data = await res.json();
      } catch {
        throw new Error("Server returned an unexpected format. Please try again.");
      }

      if (!res.ok || !data?.jobId) {
        throw new Error(data?.error || "Failed to enqueue note generation");
      }

      const jobId = data.jobId;
      toast.success("Generating your study notes...");

      // Track current monitor token so stale in-flight polls cannot restore/redirect later
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
      const pollToken = activePollTokenRef.current + 1;
      activePollTokenRef.current = pollToken;

      // Poll job status
      let consecutiveErrors = 0;
      const pollInterval = setInterval(async () => {
        if (activePollTokenRef.current !== pollToken) return;
        try {
          const jobRes = await fetch(`/api/jobs/${jobId}`);
          const jobData = await jobRes.json().catch(() => null);
          if (activePollTokenRef.current !== pollToken) return;

          if (!jobRes.ok) {
            consecutiveErrors += 1;
            if (jobRes.status === 404 || consecutiveErrors >= 3) {
              activePollTokenRef.current += 1;
              clearInterval(pollInterval);
              setLoading(false);
              toast.error(jobData?.error || "Generation job was interrupted. Please try again.");
            }
            return;
          }

          consecutiveErrors = 0;
          setProgress(Math.max(5, jobData?.progress || 5));

          // Map progress to text
          const stepText = loadingSteps.find((s) => (jobData?.progress || 5) <= s.threshold)?.label || "Processing...";
          setCurrentStepText(stepText);

          if (jobData?.state === "failed") {
            activePollTokenRef.current += 1;
            clearInterval(pollInterval);
            setLoading(false);
            toast.error(`Generation failed: ${jobData.failedReason || "Unknown error"}`);
            return;
          }

          if (jobData?.state === "completed" && jobData.result?.noteId) {
            activePollTokenRef.current += 1;
            clearInterval(pollInterval);
            setProgress(100);
            setCurrentStepText("Notes generated successfully! Loading notes (100%)...");

            setTimeout(() => {
              router.push(`/notes/${jobData.result.noteId}`);
            }, 600);
          }
        } catch (pollErr) {
          if (activePollTokenRef.current !== pollToken) return;
          console.error("Polling error:", pollErr);
          consecutiveErrors += 1;
          if (consecutiveErrors >= 3) {
            activePollTokenRef.current += 1;
            clearInterval(pollInterval);
            setLoading(false);
            toast.error("Lost connection while checking generation progress.");
          }
        }
      }, 2000);
      
      // Clear interval on unmount
      progressIntervalRef.current = pollInterval;
      
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to generate notes");
      setLoading(false);
      setProgress(0);
    }
  };

  return (
    <div className="min-h-screen py-8 sm:py-12 px-4 relative">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-7 sm:mb-8 animate-fade-in-up">
          <div className="inline-flex items-center justify-center mb-4">
            <BrandMark size={46} />
          </div>
          <p className="text-xs font-mono uppercase tracking-widest text-teal-700 dark:text-teal-400 font-semibold mb-1.5">
            Note Studio
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50">
            Create Study Notes
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400 mt-1.5 text-sm">
            Choose a method to build structured study notes, diagrams, and MCQs
          </p>
        </div>

        {/* Mode Toggle */}
        <div className="flex bg-stone-100 dark:bg-[#13151C] rounded-xl p-1 mb-6 animate-scale-in border border-stone-200/90 dark:border-[#252836]">
          <button
            onClick={() => !loading && setMode("topic")}
            disabled={loading}
            suppressHydrationWarning
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${
              mode === "topic"
                ? "bg-white dark:bg-[#1E222D] text-zinc-900 dark:text-white shadow-xs"
                : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            }`}
          >
            <BookOpen className="h-4 w-4" />
            By Topic
          </button>
          <button
            onClick={() => !loading && setMode("pdf")}
            disabled={loading}
            suppressHydrationWarning
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${
              mode === "pdf"
                ? "bg-white dark:bg-[#1E222D] text-zinc-900 dark:text-white shadow-xs"
                : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            }`}
          >
            <FileUp className="h-4 w-4" />
            From PDF / Book
          </button>
        </div>

        {/* Form / Loading Card */}
        <div className="bg-white dark:bg-[#13151C] rounded-2xl border border-stone-200/90 dark:border-[#252836] shadow-xs p-6 sm:p-8 animate-scale-in">
          {loading ? (
            /* Clean Minimal Progress Bar & Status */
            <div className="py-12 px-4 space-y-4 text-center animate-fade-in max-w-lg mx-auto">
              <div className="w-full bg-stone-100 dark:bg-[#1A1D27] h-2.5 rounded-full overflow-hidden p-0.5 border border-stone-200 dark:border-[#252836]">
                <div
                  className="h-full bg-teal-600 dark:bg-teal-500 rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs font-mono text-zinc-600 dark:text-zinc-300">
                <span>{currentStepText}</span>
                <span className="font-semibold">{progress}%</span>
              </div>
            </div>
          ) : (
            <form onSubmit={handleGenerate} className="space-y-6">
              {/* ── TOPIC MODE ── */}
              {mode === "topic" && (
                <>
                  <div className="space-y-2">
                    <Label
                      htmlFor="topic"
                      className="flex items-center gap-2 text-zinc-700 dark:text-zinc-200 font-medium"
                    >
                      <BookOpen className="h-4 w-4 text-teal-700 dark:text-teal-400" /> Topic *
                    </Label>
                    <Input
                      id="topic"
                      placeholder="e.g. Thermodynamics, RSA Cryptography, Photosynthesis"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      disabled={loading}
                      className="bg-stone-50 dark:bg-[#1A1D27] border-stone-200 dark:border-[#252836] dark:text-white dark:placeholder-zinc-500"
                    />
                    <div className="flex flex-wrap gap-2 pt-1">
                      {suggestions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setTopic(s)}
                          suppressHydrationWarning
                          className="text-xs px-3 py-1 rounded-full bg-stone-100 dark:bg-[#1A1D27] text-zinc-600 dark:text-zinc-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 hover:text-teal-700 dark:hover:text-teal-300 border border-stone-200 dark:border-[#252836] transition-colors"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="classLevel"
                      className="flex items-center gap-2 text-zinc-700 dark:text-zinc-200 font-medium"
                    >
                      <GraduationCap className="h-4 w-4 text-teal-700 dark:text-teal-400" /> Class / Level *
                    </Label>
                    <Input
                      id="classLevel"
                      placeholder="e.g. 10th Grade, College Freshman, Masters"
                      value={classLevel}
                      onChange={(e) => setClassLevel(e.target.value)}
                      disabled={loading}
                      className="bg-stone-50 dark:bg-[#1A1D27] border-stone-200 dark:border-[#252836] dark:text-white dark:placeholder-zinc-500"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="instructions" className="text-zinc-700 dark:text-zinc-200 font-medium">
                      Additional Instructions{" "}
                      <span className="text-zinc-400 font-normal">(Optional)</span>
                    </Label>
                    <Textarea
                      id="instructions"
                      placeholder="Focus on formulas, include Hindi explanations, add examples..."
                      value={additionalInstructions}
                      onChange={(e) => setAdditionalInstructions(e.target.value)}
                      disabled={loading}
                      rows={3}
                      className="bg-stone-50 dark:bg-[#1A1D27] border-stone-200 dark:border-[#252836] dark:text-white dark:placeholder-zinc-500"
                    />
                  </div>
                </>
              )}

              {/* ── PDF MODE ── */}
              {mode === "pdf" && (
                <>
                  {/* Upload Area */}
                  {!pdfFile ? (
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="border-2 border-dashed border-stone-300 dark:border-[#252836] rounded-xl p-6 sm:p-10 text-center cursor-pointer hover:border-teal-500 dark:hover:border-teal-500 hover:bg-teal-50/40 dark:hover:bg-[#171A23] transition-all group"
                    >
                      <Upload className="h-9 w-9 sm:h-10 sm:w-10 text-zinc-400 dark:text-zinc-500 mx-auto mb-3 group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors" />
                      <p className="font-semibold text-zinc-800 dark:text-zinc-200 mb-1 text-sm sm:text-base">
                        Click to upload PDF / Textbook
                      </p>
                      <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                        Max 15MB · Indexed automatically for in-note Q&amp;A
                      </p>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf"
                        className="hidden"
                        onChange={handleFileChange}
                      />
                    </div>
                  ) : (
                    <div
                      className={`rounded-xl border p-3.5 sm:p-4 ${
                        pdfText
                          ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800"
                          : "bg-stone-50 dark:bg-[#1A1D27] border-stone-200 dark:border-[#252836]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {pdfParsing ? (
                            <Loader2 className="h-7 w-7 text-teal-600 dark:text-teal-400 animate-spin shrink-0" />
                          ) : pdfText ? (
                            <CheckCircle className="h-7 w-7 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          ) : (
                            <FileText className="h-7 w-7 text-zinc-400 shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-sm text-zinc-900 dark:text-zinc-100 truncate">
                              {pdfFile.name}
                            </p>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">
                              {pdfParsing
                                ? "Extracting text & preparing sections..."
                                : pdfText
                                ? `${pdfPages} pages extracted cleanly`
                                : "Processing..."}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={removePdf}
                          aria-label="Remove PDF"
                          className="p-2 rounded-lg hover:bg-stone-200 dark:hover:bg-[#252836] transition-colors shrink-0 cursor-pointer"
                        >
                          <X className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label className="flex items-center gap-2 text-zinc-700 dark:text-zinc-200 font-medium">
                      <BookOpen className="h-4 w-4 text-teal-700 dark:text-teal-400" /> Topic / Focus Area *
                    </Label>
                    <Input
                      placeholder="What topic should notes focus on from this PDF?"
                      value={pdfTopic}
                      onChange={(e) => setPdfTopic(e.target.value)}
                      disabled={loading}
                      className="bg-stone-50 dark:bg-[#1A1D27] border-stone-200 dark:border-[#252836] dark:text-white dark:placeholder-zinc-500"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="flex items-center gap-2 text-zinc-700 dark:text-zinc-200 font-medium">
                      <GraduationCap className="h-4 w-4 text-teal-700 dark:text-teal-400" /> Class / Level *
                    </Label>
                    <Input
                      placeholder="e.g. 12th Grade, B.Tech, MBA"
                      value={pdfLevel}
                      onChange={(e) => setPdfLevel(e.target.value)}
                      disabled={loading}
                      className="bg-stone-50 dark:bg-[#1A1D27] border-stone-200 dark:border-[#252836] dark:text-white dark:placeholder-zinc-500"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-zinc-700 dark:text-zinc-200 font-medium">
                      Additional Instructions{" "}
                      <span className="text-zinc-400 font-normal">(Optional)</span>
                    </Label>
                    <Textarea
                      placeholder="Summarize Chapter 3, focus on formulas, ignore examples..."
                      value={pdfInstructions}
                      onChange={(e) => setPdfInstructions(e.target.value)}
                      disabled={loading}
                      rows={2}
                      className="bg-stone-50 dark:bg-[#1A1D27] border-stone-200 dark:border-[#252836] dark:text-white dark:placeholder-zinc-500"
                    />
                  </div>
                </>
              )}

              {/* Credit Notice */}
              <div className="flex items-center gap-2 text-sm text-amber-800 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/30 px-4 py-3 rounded-xl border border-amber-200/90 dark:border-amber-800/70">
                <Coins className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  This will use <strong>1 credit</strong> from your account.
                </span>
              </div>

              <Button
                type="submit"
                className="w-full h-12 text-base font-semibold bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 dark:text-zinc-950 text-white rounded-xl shadow-xs gap-2"
                disabled={loading || (mode === "pdf" && pdfParsing)}
              >
                <span>
                  {mode === "pdf" ? "Create Notes from PDF" : "Create Study Notes"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>
          )}
        </div>

        {/* Info box for PDF mode */}
        {mode === "pdf" && !loading && (
          <div className="mt-4 bg-teal-50/70 dark:bg-[#13151C] border border-teal-200/70 dark:border-[#252836] rounded-xl p-4 text-sm text-teal-800 dark:text-teal-300 animate-fade-in">
            <p className="font-semibold mb-1 flex items-center gap-1.5">
              <Database className="h-4 w-4 text-teal-700 dark:text-teal-400" /> Section Indexing Included:
            </p>
            <ul className="space-y-1 text-teal-700 dark:text-zinc-400 text-xs">
              <li>• Extracts textbook sections cleanly in your browser</li>
              <li>• Indexes chapters so in-note Q&amp;A answers questions from your document sections</li>
              <li>• Works great with textbooks, lecture slides, and research papers</li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
