import { NextResponse } from "next/server";
import connectToDatabase from "@/lib/mongoose";
import Note from "@/lib/models/Note";
import mongoose from "mongoose";
import { jsPDF } from "jspdf";
import { convertMathInText, restorePipes } from "@/lib/latexToPlainText";

/**
 * Sanitizes strings for jsPDF standard fonts:
 * - Converts special math symbols and greek letters to clean ASCII equivalents
 * - Normalizes quotes, dashes, bullets, and special punctuation to standard ASCII
 * - PRESERVES backticks so code block splitter works perfectly!
 */
function cleanForPdf(text: string): string {
  if (!text) return "";
  return convertMathInText(text)
    // Replace math symbols and operators
    .replace(/[×✕]/g, "*")
    .replace(/[÷]/g, "/")
    .replace(/[±]/g, "+/-")
    .replace(/[≤]/g, "<=")
    .replace(/[≥]/g, ">=")
    .replace(/[≠]/g, "!=")
    .replace(/[≈]/g, "~=")
    .replace(/[→⇒]/g, "->")
    .replace(/[←⇐]/g, "<-")
    .replace(/[°]/g, " deg")
    .replace(/[²]/g, "^2")
    .replace(/[³]/g, "^3")
    .replace(/[πΠ]/g, "pi")
    .replace(/[μµ]/g, "u")
    .replace(/[Ω]/g, " Ohm")
    .replace(/[α]/g, "alpha")
    .replace(/[β]/g, "beta")
    .replace(/[γ]/g, "gamma")
    .replace(/[Δ]/g, "Delta")
    .replace(/[θ]/g, "theta")
    .replace(/[λ]/g, "lambda")
    .replace(/[∑]/g, "sum")
    .replace(/[√]/g, "sqrt")
    .replace(/[∞]/g, "inf")
    .replace(/[™®©]/g, "")
    // Replace typography punctuation
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2022/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u00A0/g, " ")
    // Strip emoji glyphs
    .replace(
      /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu,
      ""
    )
    .replace(/[^\x00-\xFF]/g, "") // Ensure compatibility for jsPDF standard fonts (WinAnsi 0-255)
    .trim();
}

/**
 * Same as `cleanForPdf`, but also restores literal "|" characters that came
 * from math (bra-kets, absolute value, \vert, \mid). Use this for any text
 * that does NOT get parsed as a markdown table row — `cleanForPdf`'s raw
 * output keeps those pipes as a placeholder so table-row splitting on "|"
 * doesn't get confused by pipes that originated from math, not table syntax.
 */
function cleanForPdfProse(text: string): string {
  return restorePipes(cleanForPdf(text));
}

/**
 * Renders a structured, clean PDF Table with accurate multi-page break management
 */
function renderPdfTable(
  doc: jsPDF,
  rows: string[][],
  margin: number,
  currentY: number,
  contentWidth: number,
  pageHeight: number,
  pageWidth: number
): number {
  if (rows.length === 0) return currentY;

  const validRows = rows.filter(
    (r) => !r.every((cell) => /^[:\-\s]+$/.test(cell.trim()))
  );
  if (validRows.length === 0) return currentY;

  const numCols = validRows[0].length;
  if (numCols === 0) return currentY;

  const colWidth = contentWidth / numCols;
  let y = currentY;

  // Header Row Height
  const headers = validRows[0];
  const headerHeights = headers.map((h) => {
    const lines = doc.splitTextToSize(cleanForPdf(h).replace(/`/g, ""), colWidth - 14);
    return lines.length * 12 + 12;
  });
  const maxHeaderHeight = Math.max(22, ...headerHeights);

  // If table cannot fit header + first row, break to new page
  if (y + maxHeaderHeight + 30 > pageHeight - 50) {
    doc.addPage();
    y = 45;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(margin, 32, pageWidth - margin, 32);
  }

  const drawHeader = () => {
    doc.setFillColor(241, 245, 249); // Slate-100
    doc.setDrawColor(203, 213, 225); // Slate-300
    doc.setLineWidth(0.5);
    doc.rect(margin, y, contentWidth, maxHeaderHeight, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);

    headers.forEach((h, cIdx) => {
      const colX = margin + cIdx * colWidth;
      const lines = doc.splitTextToSize(cleanForPdf(h).replace(/`/g, ""), colWidth - 14);
      doc.text(lines, colX + 6, y + 13);
      if (cIdx > 0) {
        doc.line(colX, y, colX, y + maxHeaderHeight);
      }
    });

    y += maxHeaderHeight;
  };

  // Draw initial header
  drawHeader();

  // Data Rows
  const dataRows = validRows.slice(1);
  for (let rIdx = 0; rIdx < dataRows.length; rIdx++) {
    const row = dataRows[rIdx];

    const rowHeights = row.map((cell) => {
      const lines = doc.splitTextToSize(cleanForPdf(cell).replace(/`/g, ""), colWidth - 14);
      return lines.length * 12 + 10;
    });
    const maxRowHeight = Math.max(18, ...rowHeights);

    // If this row would overflow the page, break to new page and repeat header!
    if (y + maxRowHeight > pageHeight - 50) {
      doc.addPage();
      y = 45;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.5);
      doc.line(margin, 32, pageWidth - margin, 32);
      drawHeader();
    }

    // Row Background (Zebra stripes)
    if (rIdx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, maxRowHeight, "F");
    }

    doc.setDrawColor(226, 232, 240);
    doc.rect(margin, y, contentWidth, maxRowHeight, "D");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);

    row.forEach((cell, cIdx) => {
      const colX = margin + cIdx * colWidth;
      const lines = doc.splitTextToSize(cleanForPdf(cell).replace(/`/g, ""), colWidth - 14);
      doc.text(lines, colX + 6, y + 11);
      if (cIdx > 0) {
        doc.line(colX, y, colX, y + maxRowHeight);
      }
    });

    y += maxRowHeight;
  }

  return y + 12;
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 });
    }
    await connectToDatabase();

    const note = await Note.findById(id).lean();
    if (!note) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 });
    }

    const doc = new jsPDF({
      orientation: "portrait",
      unit: "pt",
      format: "a4",
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 40;
    const contentWidth = pageWidth - margin * 2;
    let yPos = 45;

    const checkPageBreak = (neededHeight: number) => {
      if (yPos + neededHeight > pageHeight - 50) {
        doc.addPage();
        yPos = 45;
        // Top header divider on subsequent pages
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.5);
        doc.line(margin, 32, pageWidth - margin, 32);
      }
    };

    // ── Document Header ──
    const cleanTitle = cleanForPdfProse(note.title || note.topic);
    const cleanTopic = cleanForPdfProse(note.topic);
    const cleanLevel = cleanForPdfProse(note.classLevel);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.setTextColor(15, 23, 42); // Slate-900

    const titleLines = doc.splitTextToSize(cleanTitle, contentWidth - 20);
    const titleLineHeight = 22;
    const titleBlockHeight = titleLines.length * titleLineHeight;

    // Left teal accent bar matching dynamic title height
    doc.setFillColor(15, 118, 110); // Teal-700 #0f766e
    doc.roundedRect(margin, yPos - 2, 4, titleBlockHeight + 4, 2, 2, "F");

    // Render Title Lines
    doc.text(titleLines, margin + 14, yPos + 14);
    yPos += titleBlockHeight + 16;

    // Badges / Metadata
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139); // Slate-500
    const dateStr = new Date(note.createdAt || Date.now()).toLocaleDateString();
    doc.text(`Topic: ${cleanTopic}   •   Level: ${cleanLevel}   •   Date: ${dateStr}`, margin + 14, yPos);
    yPos += 18;

    // Divider
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(1);
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += 22;

    // ── 1. Executive Summary ──
    if (note.summary) {
      checkPageBreak(80);
      doc.setFillColor(240, 253, 250); // Teal-50
      doc.roundedRect(margin, yPos, contentWidth, 22, 4, 4, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(17, 94, 89); // Teal-800
      doc.text("EXECUTIVE SUMMARY", margin + 10, yPos + 15);
      yPos += 30;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(51, 65, 85); // Slate-700
      const cleanSummary = cleanForPdfProse(note.summary);
      const summaryLines = doc.splitTextToSize(cleanSummary, contentWidth);
      checkPageBreak(summaryLines.length * 14 + 10);
      doc.text(summaryLines, margin, yPos);
      yPos += summaryLines.length * 14 + 20;
    }

    // ── 2. Detailed Notes Content ──
    if (note.content) {
      checkPageBreak(60);
      doc.setFillColor(244, 244, 245); // Zinc-100
      doc.roundedRect(margin, yPos, contentWidth, 22, 4, 4, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(24, 24, 27); // Zinc-900
      doc.text("DETAILED STUDY NOTES & CONCEPTS", margin + 10, yPos + 15);
      yPos += 30;

      // Split content by ``` BEFORE running cleanForPdf so mermaid/code
      // blocks are identified first, then each prose section is cleaned.
      const sections = note.content.split(/```/);

      for (let sIdx = 0; sIdx < sections.length; sIdx++) {
        const section = sections[sIdx];
        const isCodeBlock = sIdx % 2 === 1;

        if (isCodeBlock) {
          const lines = section.trim().split("\n");
          const firstLine = lines[0].trim().toLowerCase();

          // ── Mermaid charts: show a simple placeholder in PDF ──
          if (firstLine === "mermaid") {
            checkPageBreak(36);
            doc.setFillColor(240, 253, 250);
            doc.setDrawColor(153, 246, 228);
            doc.setLineWidth(0.5);
            doc.roundedRect(margin, yPos, contentWidth, 28, 4, 4, "FD");
            doc.setFont("helvetica", "italic");
            doc.setFontSize(9);
            doc.setTextColor(15, 118, 110);
            doc.text("[ Flowchart / Concept Map — view online for interactive diagram ]", margin + 10, yPos + 18);
            yPos += 40;
          } else {
            // Render Code Block with WinAnsi-safe text
            const hasLang = firstLine.length < 20 && !firstLine.includes(" ") && !firstLine.includes("(");
            const lang = hasLang ? firstLine : "code";
            const rawCode = (hasLang ? lines.slice(1) : lines).join("\n");
            const codeLines = rawCode
              .replace(/[\u2018\u2019]/g, "'")
              .replace(/[\u201C\u201D]/g, '"')
              .replace(/[\u2013\u2014]/g, "-")
              .replace(/[^\x00-\xFF]/g, "");

            const splitCode = doc.splitTextToSize(codeLines, contentWidth - 24);
            const codeBodyHeight = splitCode.length * 12 + 16;
            const totalBoxHeight = codeBodyHeight + 20;

            checkPageBreak(Math.min(totalBoxHeight, 180));

            doc.setFillColor(248, 250, 252);
            doc.setDrawColor(203, 213, 225);
            doc.setLineWidth(0.5);
            doc.roundedRect(margin, yPos, contentWidth, Math.min(totalBoxHeight, pageHeight - yPos - 55), 4, 4, "FD");

            doc.setFillColor(241, 245, 249);
            doc.rect(margin, yPos, contentWidth, 18, "F");

            doc.setFont("helvetica", "bold");
            doc.setFontSize(8);
            doc.setTextColor(15, 118, 110);
            doc.text(lang.toUpperCase(), margin + 12, yPos + 12);

            doc.setFont("courier", "normal");
            doc.setFontSize(8.5);
            doc.setTextColor(15, 23, 42);
            let lineY = yPos + 32;
            for (const cLine of splitCode as string[]) {
              if (lineY > pageHeight - 55) {
                doc.addPage();
                lineY = 45;
              }
              doc.text(cLine, margin + 12, lineY);
              lineY += 12;
            }

            yPos = lineY + 14;
          }
        } else {
          // Render markdown paragraphs, headers, and tables
          // Run full LaTeX→plain-text conversion on each prose section
          const cleanedSection = cleanForPdf(section);
          const paragraphs = cleanedSection.split("\n");
          let pIdx = 0;

          while (pIdx < paragraphs.length) {
            const trimmed = paragraphs[pIdx].trim();
            if (!trimmed) {
              pIdx++;
              continue;
            }

            // Check if this is a Markdown Table row: starts and ends with |
            if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
              const tableRows: string[][] = [];
              while (pIdx < paragraphs.length && paragraphs[pIdx].trim().startsWith("|")) {
                const rowLine = paragraphs[pIdx].trim();
                const cells = rowLine
                  .split("|")
                  .slice(1, -1)
                  .map((c) => restorePipes(c.trim().replace(/\*\*(.*?)\*\*/g, "$1").replace(/`/g, "")));
                if (cells.length > 0) {
                  tableRows.push(cells);
                }
                pIdx++;
              }
              yPos = renderPdfTable(
                doc,
                tableRows,
                margin,
                yPos,
                contentWidth,
                pageHeight,
                pageWidth
              );
              continue;
            }

            // Horizontal Rule (--- or ***)
            if (/^[-*_]{3,}$/.test(trimmed)) {
              checkPageBreak(15);
              doc.setDrawColor(226, 232, 240);
              doc.setLineWidth(0.5);
              doc.line(margin, yPos + 4, pageWidth - margin, yPos + 4);
              yPos += 12;
              pIdx++;
              continue;
            }

            // Section Header
            if (/^#{1,4}\s+/.test(trimmed)) {
              const headerText = restorePipes(trimmed.replace(/^#{1,4}\s+/, "").replace(/\*\*/g, ""));
              checkPageBreak(35);
              yPos += 8;
              doc.setFont("helvetica", "bold");
              doc.setFontSize(12);
              doc.setTextColor(15, 23, 42);
              doc.text(headerText, margin, yPos);
              yPos += 16;
            } else if (trimmed.startsWith("-") || trimmed.startsWith("*") || /^\d+\./.test(trimmed)) {
              // Bullet item
              const bulletText = restorePipes(trimmed.replace(/^[-*]\s*/, "").replace(/\*\*(.*?)\*\*/g, "$1").replace(/`/g, ""));
              doc.setFont("helvetica", "normal");
              doc.setFontSize(9.5);
              doc.setTextColor(51, 65, 85);

              const lines = doc.splitTextToSize(bulletText, contentWidth - 14);
              checkPageBreak(lines.length * 13 + 4);
              doc.setFillColor(15, 118, 110);
              doc.circle(margin + 4, yPos - 3, 2, "F");
              doc.text(lines, margin + 12, yPos);
              yPos += lines.length * 13 + 4;
            } else {
              // Plain paragraph
              const plainText = restorePipes(trimmed.replace(/\*\*(.*?)\*\*/g, "$1").replace(/`/g, ""));
              doc.setFont("helvetica", "normal");
              doc.setFontSize(9.5);
              doc.setTextColor(51, 65, 85);

              const lines = doc.splitTextToSize(plainText, contentWidth);
              checkPageBreak(lines.length * 13 + 6);
              doc.text(lines, margin, yPos);
              yPos += lines.length * 13 + 6;
            }
            pIdx++;
          }
        }
      }
      yPos += 14;
    }

    // ── Mermaid Charts (if any) ──
    if (note.mermaidCharts && Array.isArray(note.mermaidCharts) && note.mermaidCharts.length > 0) {
      checkPageBreak(50);
      doc.setFillColor(240, 253, 250);
      doc.setDrawColor(153, 246, 228);
      doc.setLineWidth(0.5);
      doc.roundedRect(margin, yPos, contentWidth, 32, 4, 4, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(15, 118, 110);
      doc.text(`Attached Diagrams (${note.mermaidCharts.length})`, margin + 10, yPos + 12);
      
      doc.setFont("helvetica", "italic");
      doc.setFontSize(9);
      doc.setTextColor(51, 65, 85);
      doc.text("Interactive flowcharts and concept maps are available in the web version.", margin + 10, yPos + 22);
      yPos += 45;
    }

    // ── 3. Quick Revision Notes ──
    if (note.shortNotes) {
      checkPageBreak(60);
      doc.setFillColor(254, 243, 199); // Amber-100
      doc.roundedRect(margin, yPos, contentWidth, 22, 4, 4, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(146, 64, 14); // Amber-800
      doc.text("QUICK REVISION & KEY POINTS", margin + 10, yPos + 15);
      yPos += 30;

      const cleanShort = cleanForPdfProse(note.shortNotes)
        .replace(/^#+\s+/gm, "")
        .replace(/\*\*(.*?)\*\*/g, "$1")
        .replace(/`/g, "");

      const shortParas = cleanShort.split("\n");
      for (const sp of shortParas) {
        const trimmed = sp.trim();
        if (!trimmed) continue;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        doc.setTextColor(51, 65, 85);

        const lines = doc.splitTextToSize(trimmed.replace(/^[-*]\s*/, ""), contentWidth - 14);
        checkPageBreak(lines.length * 13 + 4);
        doc.setFillColor(245, 158, 11);
        doc.circle(margin + 4, yPos - 3, 2, "F");
        doc.text(lines, margin + 12, yPos);
        yPos += lines.length * 13 + 4;
      }
      yPos += 16;
    }

    // ── 4. Important Questions & Answers ──
    if (note.importantQuestions && note.importantQuestions.length > 0) {
      checkPageBreak(60);
      doc.setFillColor(255, 228, 230); // Rose-100
      doc.roundedRect(margin, yPos, contentWidth, 22, 4, 4, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(159, 18, 57); // Rose-800
      doc.text("IMPORTANT EXAM QUESTIONS & ANSWERS", margin + 10, yPos + 15);
      yPos += 30;

      note.importantQuestions.forEach(
        (item: string | { question?: string; answer?: string }, idx: number) => {
          const isObj = typeof item === "object" && item !== null;
          const qText = cleanForPdfProse(isObj ? item.question || "" : String(item)).replace(/`/g, "");
          const aText = cleanForPdfProse(isObj ? item.answer || "" : "").replace(/`/g, "");

        checkPageBreak(40);

        // Question
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42); // Dark slate
        const qLines = doc.splitTextToSize(`Q${idx + 1}. ${qText}`, contentWidth);
        doc.text(qLines, margin, yPos);
        yPos += qLines.length * 13 + 5;

        // Answer (if provided)
        if (aText) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(9);
          doc.setTextColor(51, 65, 85);
          const aLines = doc.splitTextToSize(`Ans: ${aText}`, contentWidth - 12);
          checkPageBreak(aLines.length * 12 + 6);
          doc.text(aLines, margin + 10, yPos);
          yPos += aLines.length * 12 + 10;
        } else {
          yPos += 6;
        }
      });
      yPos += 14;
    }

    // ── 5. Practice MCQs with Options & Solutions ──
    if (note.mcqs && note.mcqs.length > 0) {
      checkPageBreak(60);
      doc.setFillColor(240, 253, 250); // Teal-50
      doc.roundedRect(margin, yPos, contentWidth, 22, 4, 4, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(17, 94, 89); // Teal-800
      doc.text("PRACTICE MCQS & SOLUTIONS", margin + 10, yPos + 15);
      yPos += 30;

      note.mcqs.forEach(
        (mcq: { question: string; correctAnswer: string }, idx: number) => {
        checkPageBreak(60);
        const cleanQ = cleanForPdfProse(mcq.question).replace(/`/g, "");
        const cleanAns = cleanForPdfProse(mcq.correctAnswer).replace(/`/g, "");

        // MCQ Question
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        const qLines = doc.splitTextToSize(`${idx + 1}. ${cleanQ}`, contentWidth);
        doc.text(qLines, margin, yPos);
        yPos += qLines.length * 13 + 5;

        // Correct Answer Box
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.setTextColor(22, 101, 52); // Green-800
        const ansLines = doc.splitTextToSize(`Ans: ${cleanAns}`, contentWidth - 24);
        const ansHeight = ansLines.length * 12 + 8;

        checkPageBreak(ansHeight + 8);
        doc.setFillColor(240, 253, 244); // Green-50
        doc.setDrawColor(187, 247, 208); // Green-200
        doc.setLineWidth(0.5);
        doc.roundedRect(margin + 6, yPos, contentWidth - 12, ansHeight, 3, 3, "FD");
        doc.text(ansLines, margin + 14, yPos + 10);

        yPos += ansHeight + 14;
      });
    }

    // ── Page Numbers & Footer ──
    const totalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184); // Slate-400
      doc.text(
        `NoteCraft  •  Page ${p} of ${totalPages}`,
        pageWidth / 2,
        pageHeight - 18,
        { align: "center" }
      );
    }

    const pdfBuffer = Buffer.from(doc.output("arraybuffer"));
    const safeFilename = encodeURIComponent(
      cleanTopic.replace(/\s+/g, "_") || "Study_Notes"
    );

    return new Response(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFilename}_Notes.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error: unknown) {
    console.error("PDF generation error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to generate PDF document";
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
