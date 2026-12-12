"use client";

import { Button } from "@/components/ui/button";
import { FileDown } from "lucide-react";
import { toast } from "sonner";

interface PDFExportButtonProps {
  noteId?: string;
  filename?: string;
  noteTitle?: string;
  topic?: string;
  classLevel?: string;
  createdAt?: string;
  label?: string;
  size?: "default" | "sm" | "lg" | "icon";
}

export default function PDFExportButton({
  noteId,
  label = "Download PDF",
  size = "default",
}: PDFExportButtonProps) {
  const handleDirectDownload = async () => {
    if (!noteId) {
      toast.error("Note ID not found for PDF download");
      return;
    }

    // Native browser print gives the best quality for KaTeX math, Mermaid
    // diagrams, and complex UI — vector output, selectable text, and the
    // print stylesheet renders Q&A + MCQ solutions cleanly even in dark mode.
    const isPrintableNoteView =
      typeof window !== "undefined" &&
      (window.location.pathname.includes(`/notes/${noteId}`) ||
        window.location.pathname.includes(`/share/${noteId}`));

    if (isPrintableNoteView) {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      window.print();
    } else {
      window.open(`/notes/${noteId}?print=true`, "_blank");
    }
  };

  return (
    <Button
      onClick={handleDirectDownload}
      variant="outline"
      size={size}
      className="gap-1.5 font-semibold bg-white dark:bg-[#1A1D27] hover:bg-teal-50 dark:hover:bg-[#232735] text-zinc-800 dark:text-zinc-200 border-stone-200 dark:border-[#252836] shadow-2xs transition-all active:scale-95"
    >
      <FileDown className="h-4 w-4 text-teal-700 dark:text-teal-400" />
      <span>{label}</span>
    </Button>
  );
}
