"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import ShareNoteButton from "@/components/ShareNoteButton";
import PDFExportButton from "@/components/PDFExportButton";
import {
  FileText,
  PlusCircle,
  Coins,
  ArrowRight,
  Search,
  Trophy,
  Target,
  GitBranch,
  BookOpen,
  SlidersHorizontal,
  ListFilter,
  X,
  Trash2,
} from "lucide-react";

interface NoteItem {
  _id: string;
  title: string;
  topic: string;
  classLevel: string;
  summary: string;
  createdAt: string | Date;
  mermaidCharts?: string[];
  mcqs?: unknown[];
  quizAttempts?: Array<{
    score: number;
    total: number;
    submittedAt: string | Date;
  }>;
}

interface DashboardClientProps {
  initialNotes: NoteItem[];
  userCredits: number;
}

export default function DashboardClient({
  initialNotes,
  userCredits,
}: DashboardClientProps) {
  const [notesList, setNotesList] = useState<NoteItem[]>(initialNotes);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "score" | "title">("newest");
  const [isDeleting, setIsDeleting] = useState<string | null>(null);

  const handleDelete = async (noteId: string) => {
    if (!window.confirm("Are you sure you want to delete this note?")) return;
    
    setIsDeleting(noteId);
    try {
      const res = await fetch(`/api/notes/${noteId}`, { method: "DELETE" });
      if (res.ok) {
        setNotesList((prev) => prev.filter((n) => n._id !== noteId));
        toast.success("Note deleted.");
      } else {
        const data = await res.json();
        toast.error(data.error || "Failed to delete note");
      }
    } catch (err) {
      console.error(err);
      toast.error("Something went wrong");
    } finally {
      setIsDeleting(null);
    }
  };

  // ── 1. Calculate Student Study Analytics (Feature 5) ──
  const analytics = useMemo(() => {
    let totalAttempts = 0;
    let totalScoreSum = 0;
    let totalQuestionsAnswered = 0;
    let totalCharts = 0;

    notesList.forEach((note) => {
      totalCharts += note.mermaidCharts?.length || 0;
      if (note.quizAttempts && note.quizAttempts.length > 0) {
        note.quizAttempts.forEach((att) => {
          totalAttempts++;
          totalScoreSum += att.score;
          totalQuestionsAnswered += att.total;
        });
      }
    });

    const averageAccuracy =
      totalQuestionsAnswered > 0
        ? Math.round((totalScoreSum / totalQuestionsAnswered) * 100)
        : 0;

    return {
      totalNotes: notesList.length,
      totalAttempts,
      averageAccuracy,
      totalCharts,
      totalQuestionsAnswered,
    };
  }, [notesList]);

  // Extract unique class levels for filter chips
  const classLevels = useMemo(() => {
    const levels = new Set<string>();
    notesList.forEach((n) => {
      if (n.classLevel) levels.add(n.classLevel.trim());
    });
    return ["all", ...Array.from(levels)];
  }, [notesList]);

  const formatLevel = (lvl: string) => {
    if (lvl === "all") return "All Levels";
    let formatted = lvl.replace(/_/g, " ").replace(/-/g, " ");
    formatted = formatted.split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ");
    if (formatted.toLowerCase() === "phd") return "PhD";
    return formatted;
  };

  // ── 2. Filter & Sort Notes (Feature 3) ──
  const filteredNotes = useMemo(() => {
    return notesList
      .filter((note) => {
        // Level filter
        if (selectedLevel !== "all" && note.classLevel.toLowerCase() !== selectedLevel.toLowerCase()) {
          return false;
        }
        // Search filter
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchTitle = note.title?.toLowerCase().includes(q);
          const matchTopic = note.topic?.toLowerCase().includes(q);
          const matchSummary = note.summary?.toLowerCase().includes(q);
          return matchTitle || matchTopic || matchSummary;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "newest") {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        if (sortBy === "oldest") {
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        }
        if (sortBy === "title") {
          return (a.title || "").localeCompare(b.title || "");
        }
        if (sortBy === "score") {
          const bestA = Math.max(0, ...(a.quizAttempts?.map((att) => att.score / (att.total || 1)) || [0]));
          const bestB = Math.max(0, ...(b.quizAttempts?.map((att) => att.score / (att.total || 1)) || [0]));
          return bestB - bestA;
        }
        return 0;
      });
  }, [notesList, searchQuery, selectedLevel, sortBy]);

  return (
    <div className="min-h-screen relative">
      <div className="container max-w-6xl mx-auto py-10 px-4">
        {/* ── Top Header Bar ── */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 sm:mb-8 gap-4 animate-fade-in-up">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-teal-700 dark:text-teal-400 font-semibold mb-1.5">
              Personal Archive
            </p>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50">
              Study Dashboard
            </h1>
            <p className="text-zinc-600 dark:text-zinc-400 mt-1 text-sm">
              Search, revise, take quizzes, and share your notes
            </p>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 flex-wrap w-full md:w-auto">
            {/* Credits indicator */}
            <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-semibold text-sm">
              <Coins className="h-4 w-4" />
              <span>{userCredits} Credits Available</span>
            </div>
            <Link href="/generate">
              <Button className="h-10 px-4 gap-2 bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 dark:text-zinc-950 text-white shadow-xs font-semibold text-sm">
                <PlusCircle className="h-4 w-4" /> New Note
              </Button>
            </Link>
          </div>
        </div>

        {/* ── Student Study Analytics Stats Widget ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
          {/* Stat 1: Total Notes */}
          <div className="bg-white dark:bg-[#13151C] rounded-2xl p-3.5 sm:p-5 border border-stone-200/90 dark:border-[#252836] shadow-2xs flex items-center gap-3 sm:gap-4">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
              <BookOpen className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xl sm:text-2xl font-extrabold text-zinc-900 dark:text-zinc-50">
                {analytics.totalNotes}
              </p>
              <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 font-medium leading-tight">
                Notes Created
              </p>
            </div>
          </div>

          {/* Stat 2: Quiz Accuracy */}
          <div className="bg-white dark:bg-[#13151C] rounded-2xl p-3.5 sm:p-5 border border-stone-200/90 dark:border-[#252836] shadow-2xs flex items-center gap-3 sm:gap-4">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Target className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xl sm:text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
                {analytics.averageAccuracy}%
              </p>
              <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 font-medium leading-tight">
                Avg Accuracy
              </p>
            </div>
          </div>

          {/* Stat 3: Quizzes Completed */}
          <div className="bg-white dark:bg-[#13151C] rounded-2xl p-3.5 sm:p-5 border border-stone-200/90 dark:border-[#252836] shadow-2xs flex items-center gap-3 sm:gap-4">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Trophy className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xl sm:text-2xl font-extrabold text-zinc-900 dark:text-zinc-50">
                {analytics.totalAttempts}
              </p>
              <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 font-medium leading-tight">
                Quizzes Taken
              </p>
            </div>
          </div>

          {/* Stat 4: Visual Flowcharts */}
          <div className="bg-white dark:bg-[#13151C] rounded-2xl p-3.5 sm:p-5 border border-stone-200/90 dark:border-[#252836] shadow-2xs flex items-center gap-3 sm:gap-4">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-stone-100 dark:bg-[#1A1D27] text-zinc-700 dark:text-zinc-300 flex items-center justify-center shrink-0">
              <GitBranch className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xl sm:text-2xl font-extrabold text-zinc-900 dark:text-zinc-50">
                {analytics.totalCharts}
              </p>
              <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 font-medium leading-tight">
                Flowcharts
              </p>
            </div>
          </div>
        </div>

        {/* ── Search, Filters & Sorting Controls ── */}
        <div className="bg-white dark:bg-[#13151C] rounded-2xl p-4 sm:p-5 border border-stone-200/90 dark:border-[#252836] shadow-2xs mb-8 space-y-4">
          <div className="flex flex-col sm:flex-row items-center gap-3">
            {/* Search Input */}
            <div className="relative w-full sm:flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
              <Input
                type="text"
                placeholder="Search notes by topic, title, or keywords..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-9 h-11 bg-stone-50 dark:bg-[#1A1D27] border-stone-200 dark:border-[#252836] rounded-xl text-sm shadow-none focus-visible:ring-teal-500/40 transition-colors"
              />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
            </div>

            {/* Sort Dropdown */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <SlidersHorizontal className="h-4 w-4 text-zinc-400 shrink-0" />
              <select
                suppressHydrationWarning
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as "newest" | "oldest" | "score" | "title")
                }
                className="w-full sm:w-auto h-11 text-xs font-semibold bg-stone-50 dark:bg-[#1A1D27] border border-stone-200 dark:border-[#252836] text-zinc-700 dark:text-zinc-200 rounded-xl px-3 outline-none cursor-pointer"
              >
                <option value="newest">Sort: Newest First</option>
                <option value="oldest">Sort: Oldest First</option>
                <option value="score">Sort: Highest Quiz Score</option>
                <option value="title">Sort: Title (A-Z)</option>
              </select>
            </div>
          </div>

          {/* Level Filter Chips */}
          <div className="flex items-center gap-2 flex-wrap pt-3 border-t border-stone-100 dark:border-[#252836]">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mr-1 flex items-center gap-1">
              <ListFilter className="h-3.5 w-3.5" /> Filter Level:
            </span>
            {classLevels.map((lvl) => (
              <button
                key={lvl}
                suppressHydrationWarning
                onClick={() => setSelectedLevel(lvl)}
                className={`text-xs font-semibold px-3 py-1.5 rounded-full transition-all ${
                  selectedLevel === lvl
                    ? "bg-teal-700 dark:bg-teal-500 text-white dark:text-zinc-950 shadow-xs"
                    : "bg-stone-100 dark:bg-[#1A1D27] text-zinc-600 dark:text-zinc-300 hover:bg-stone-200 dark:hover:bg-[#232735]"
                }`}
              >
                {formatLevel(lvl)}
              </button>
            ))}

            <div className="w-full sm:w-auto sm:ml-auto flex items-center pt-1 sm:pt-0">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 font-mono">
                Showing {filteredNotes.length} of {notesList.length}
              </span>
            </div>
          </div>
        </div>

        {/* ── Notes Grid ── */}
        {notesList.length === 0 ? (
          /* Empty Notes State */
          <div className="text-center py-20 bg-white dark:bg-[#13151C] rounded-2xl border border-stone-200/90 dark:border-[#252836] shadow-2xs">
            <FileText className="h-12 w-12 text-zinc-300 dark:text-zinc-600 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-zinc-800 dark:text-zinc-200 mb-2">
              No notes created yet
            </h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-6 max-w-sm mx-auto">
              Start your study session by generating notes for any topic or textbook.
            </p>
            <Link href="/generate">
              <Button className="h-10 px-5 gap-2 bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 dark:text-zinc-950 text-white font-semibold">
                Generate Your First Note <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        ) : filteredNotes.length === 0 ? (
          /* Zero Search Results State */
          <div className="text-center py-16 bg-white dark:bg-[#13151C] rounded-2xl border border-stone-200/90 dark:border-[#252836] shadow-2xs space-y-3">
            <Search className="h-10 w-10 text-zinc-300 dark:text-zinc-600 mx-auto" />
            <h3 className="text-lg font-bold text-zinc-800 dark:text-zinc-200">
              No notes matching &quot;{searchQuery}&quot;
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Try adjusting your search query or selecting &quot;All Levels&quot;.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchQuery("");
                setSelectedLevel("all");
              }}
              className="mt-2"
            >
              Clear All Filters
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredNotes.map((note) => {
              const bestScore =
                note.quizAttempts && note.quizAttempts.length > 0
                  ? Math.max(...note.quizAttempts.map((a) => a.score))
                  : null;
              const maxTotal = note.quizAttempts?.[0]?.total || 5;

              return (
                <Card
                  key={note._id}
                  className="group relative border border-stone-200/90 dark:border-[#252836] bg-white dark:bg-[#13151C] rounded-2xl shadow-2xs flex flex-col justify-between overflow-hidden transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 hover:border-teal-600/50 dark:hover:border-teal-500/50"
                >
                  {/* Delete Button (Top Right) */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(note._id)}
                    disabled={isDeleting === note._id}
                    className="absolute top-2.5 right-2.5 h-8 w-8 rounded-full text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors z-10"
                    title="Delete Note"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>

                  <CardHeader className="pb-3 pt-6">
                    <div className="flex items-center gap-2 mb-2 pr-8">
                      <span className="text-xs font-semibold bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 px-2.5 py-0.5 rounded-full border border-teal-200/70 dark:border-teal-800/70 truncate">
                        {note.topic}
                      </span>
                      <span className="text-xs font-semibold bg-stone-100 dark:bg-[#1A1D27] text-zinc-600 dark:text-zinc-300 px-2.5 py-0.5 rounded-full shrink-0">
                        {formatLevel(note.classLevel)}
                      </span>
                    </div>

                    <CardTitle className="line-clamp-2 text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50 leading-snug">
                      {note.title}
                    </CardTitle>
                  </CardHeader>

                  <CardContent className="pb-4">
                    <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 line-clamp-3 leading-relaxed mb-4">
                      {note.summary}
                    </p>

                    {/* Quick Stats Badges */}
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      {bestScore !== null ? (
                        <span className="inline-flex items-center gap-1 font-semibold px-2.5 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                          <Trophy className="h-3 w-3 text-amber-500" />
                          Best: {bestScore}/{maxTotal}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium px-2.5 py-0.5 rounded-lg bg-stone-100 dark:bg-[#1A1D27] text-zinc-500 dark:text-zinc-400">
                          Quiz Unattempted
                        </span>
                      )}

                      {note.mermaidCharts && note.mermaidCharts.length > 0 && (
                        <span className="inline-flex items-center gap-1 font-semibold px-2.5 py-0.5 rounded-lg bg-stone-100 dark:bg-[#1A1D27] text-zinc-700 dark:text-zinc-300 border border-stone-200 dark:border-[#252836]">
                          <GitBranch className="h-3 w-3 text-teal-700 dark:text-teal-400" />
                          {note.mermaidCharts.length} Diagrams
                        </span>
                      )}
                    </div>
                  </CardContent>

                  <CardFooter className="pt-3 border-t border-stone-100 dark:border-[#252836] flex flex-wrap items-center justify-between gap-2">
                    {/* View Button */}
                    <Link href={`/notes/${note._id}`} className="flex-1 min-w-[120px]">
                      <Button
                        size="sm"
                        variant="secondary"
                        className="w-full bg-stone-100 hover:bg-stone-200 dark:bg-[#1A1D27] dark:text-zinc-100 dark:hover:bg-[#232735] font-semibold gap-1 text-xs"
                      >
                        Study Note <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>

                    <div className="flex items-center gap-2 shrink-0">
                      {/* Share Button */}
                      <ShareNoteButton
                        noteId={note._id}
                        noteTitle={note.title}
                        topic={note.topic}
                        size="sm"
                        variant="outline"
                      />

                      {/* PDF Export Button */}
                      <PDFExportButton noteId={note._id} size="sm" label="PDF" />
                    </div>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
