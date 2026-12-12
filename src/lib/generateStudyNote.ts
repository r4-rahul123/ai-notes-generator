import mongoose from "mongoose";
import connectToDatabase from "@/lib/mongoose";
import Note from "@/lib/models/Note";
import User from "@/lib/models/User";
import { generateWithFallback } from "@/lib/gemini";
import { parseAiJson } from "@/lib/parseAiJson";
import { indexDocument } from "@/lib/rag/vectorSearch";

export interface GenerateStudyNoteInput {
  userId: string;
  clerkId?: string;
  topic: string;
  classLevel: string;
  additionalInstructions?: string;
  pdfContent?: string;
}

interface ParsedNotePayload {
  title: string | string[];
  summary: string | string[];
  content: string | string[];
  shortNotes: string | string[];
  importantQuestions: unknown[];
  mcqs: unknown[];
  mermaidCharts: string[];
}

interface NormalizedQuestion {
  question: string;
  answer: string;
}

function normalizeTextField(value: string | string[] | undefined, fallback: string, joiner = "\n"): string {
  if (typeof value === "string" && value.trim()) return value;
  if (Array.isArray(value) && value.length > 0) {
    return value.map((item) => (joiner === "\n- " ? `- ${item}` : String(item))).join(joiner);
  }
  return fallback;
}

/**
 * Core study-note generation pipeline shared by both the BullMQ worker and
 * the local in-process runner (no Docker/Redis required for local dev).
 */
export async function generateStudyNote(
  input: GenerateStudyNoteInput,
  onProgress?: (percent: number) => void | Promise<void>
): Promise<{ noteId: string }> {
  const report = async (percent: number) => {
    if (!onProgress) return;
    try {
      await onProgress(percent);
    } catch (progressErr) {
      console.warn("Progress update warning:", progressErr);
    }
  };

  const { userId, topic, classLevel, additionalInstructions, pdfContent } = input;

  await report(10);
  await connectToDatabase();

  const user = await User.findById(userId);
  if (!user) throw new Error("User not found");
  if (user.credits < 1) throw new Error("Insufficient credits");

  await report(20);

  const instructionsBlock = additionalInstructions?.trim()
    ? `\nADDITIONAL USER INSTRUCTIONS:\n${additionalInstructions.trim()}\n`
    : "";

  const pdfBlock = pdfContent
    ? `\nContext from user's PDF:\n${pdfContent}\n\nIMPORTANT: Ground your notes PRIMARILY on the provided PDF context. Use the PDF as the core source of truth.`
    : "";

  const mathAndMermaidRules = `  CRITICAL MATH & DIAGRAM INSTRUCTIONS:
  - For standard Markdown fields (content, summary, shortNotes, importantQuestions): Use $...$ for inline math (e.g. $A = \\pi r^2$) and $$...$$ ONLY for standalone display equations on a new line. Never omit math delimiters around LaTeX expressions, and never use $$ for inline variables. Use proper LaTeX (e.g. \\\\frac).
  - For MCQ questions and EVERY MCQ option in "mcqs": ALWAYS wrap all math expressions/formulas in single-dollar $...$ delimiters (even if the entire option is a formula, write "$S_{c/o} = \\\\frac{a}{b}$"). Never leave bare LaTeX without $, and never use $$...$$ display blocks inside MCQ options.
  - For Mermaid charts: ALWAYS wrap every node label in double quotes, like A["Label (with details)"]. Wrap every formula in $$...$$ inside the quoted label without extra quotes inside parentheses. NEVER use the | pipe character inside math in labels - write \\\\vert instead.
  - Because you are returning JSON, you MUST escape every LaTeX backslash as a double backslash (e.g. \\\\frac).`;

  const prompt = `You are an expert AI tutor. Generate comprehensive study notes...
Topic: "${topic}"
Target Class/Level: "${classLevel}"${instructionsBlock}${pdfBlock}

Return ONLY a RAW JSON object (no markdown fences, no commentary) containing ALL of these exact keys:
{
  "title": "A concise title",
  "summary": "A 2-3 sentence overview.",
  "content": "Detailed Markdown string using ## for headings, ** for bold, and - for bullet points to structure the core notes. Do NOT use raw HTML tags.",
  "shortNotes": "Brief bullet points for quick revision.",
  "importantQuestions": [
    {
      "question": "Question 1 (Core Concept)",
      "answer": "Detailed, step-by-step clear answer..."
    },
    ... (exactly 5 questions)
  ],
  "mcqs": [
    {
      "question": "Clear MCQ question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": "The exact string of the correct option from the options array"
    },
    ... (exactly 6 MCQs)
  ],
  "mermaidCharts": [
    "graph TD\\n  A[\\"State evolves: $$\\\\vert \\\\psi(t)\\\\rangle = e^{-i\\\\hat{H}t/\\\\hbar} \\\\vert \\\\psi(0)\\\\rangle$$\\"] --> B[\\"Next concept\\"]"
  ]
}

  Provide at least 6 MCQs and at least 2 mermaid charts.
${mathAndMermaidRules}
  Make sure correctAnswer EXACTLY matches one of the options strings.`;

  await report(30);

  const response = await generateWithFallback({
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      maxOutputTokens: 16384,
    },
  });

  const rawText = response.text;
  if (!rawText) throw new Error("Empty response from AI");

  await report(60);

  const noteData = parseAiJson<ParsedNotePayload>(rawText);

  await report(70);

  // Completeness guard: request missing sections if the first pass fell short
  const missingSections: string[] = [];
  if ((noteData.importantQuestions?.length || 0) < 3) missingSections.push("importantQuestions");
  if ((noteData.mcqs?.length || 0) < 4) missingSections.push("mcqs");
  if ((noteData.mermaidCharts?.length || 0) < 1) missingSections.push("mermaidCharts");

  if (missingSections.length > 0) {
    await report(75);
    console.warn("Missing sections, generating supplement:", missingSections);
    try {
      const summarySlice = normalizeTextField(noteData.summary, "").slice(0, 1200) ||
        normalizeTextField(noteData.content, "").slice(0, 1200);

      const supplementPrompt = `You are an expert AI tutor. Based on the study notes below, generate ONLY the missing sections.
Topic: "${topic}" (Level: "${classLevel}")
Notes summary: "${summarySlice}"
Return ONLY a RAW JSON object with:
{
  "importantQuestions": [ ... 5 questions ],
  "mcqs": [ ... 6 MCQs ],
  "mermaidCharts": [ ... 2 charts ]
}
${mathAndMermaidRules}`;

      const suppRes = await generateWithFallback({
        contents: supplementPrompt,
        config: { responseMimeType: "application/json", maxOutputTokens: 8192 },
      });
      const supplement = parseAiJson<Partial<ParsedNotePayload>>(suppRes.text || "");

      if (supplement.importantQuestions?.length) {
        noteData.importantQuestions = [...(noteData.importantQuestions || []), ...supplement.importantQuestions];
      }
      if (supplement.mcqs?.length) {
        noteData.mcqs = [...(noteData.mcqs || []), ...supplement.mcqs];
      }
      if (supplement.mermaidCharts?.length) {
        noteData.mermaidCharts = [...(noteData.mermaidCharts || []), ...supplement.mermaidCharts];
      }
    } catch (suppErr) {
      const msg = suppErr instanceof Error ? suppErr.message : String(suppErr);
      console.warn("Supplemental section generation failed (proceeding):", msg);
    }
  }

  await report(85);

  const normalizedQuestions: NormalizedQuestion[] = (noteData.importantQuestions || []).map((q) => {
    if (typeof q === "object" && q !== null) {
      const obj = q as Record<string, unknown>;
      return {
        question: String(obj.question || obj.q || "Untitled question"),
        answer: String(obj.answer || obj.a || "No answer provided."),
      };
    }
    return { question: String(q), answer: "No answer provided." };
  });

  const titleText = normalizeTextField(noteData.title, "Generated Notes", " ");
  const summaryText = normalizeTextField(noteData.summary, "Summary not provided by AI.");
  const contentText = normalizeTextField(noteData.content, "Content not provided by AI.");
  const shortNotesText = Array.isArray(noteData.shortNotes)
    ? noteData.shortNotes.map((s) => `- ${s}`).join("\n")
    : normalizeTextField(noteData.shortNotes, "No short notes generated.");

  const normalizedMcqs = (noteData.mcqs || []).map((mcq) => {
    const item = (typeof mcq === "object" && mcq !== null ? mcq : {}) as Record<string, unknown>;
    return {
      ...item,
      question: String(item.question || "Untitled question"),
      options: Array.isArray(item.options) ? item.options.map(String) : [],
      correctAnswer: String(item.correctAnswer || "Not provided"),
    };
  });

  // Atomically debit credit and create the note in one MongoDB transaction
  let newNoteId = "";
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const debitedUser = await User.findOneAndUpdate(
        { _id: user._id, credits: { $gte: 1 } },
        { $inc: { credits: -1 } },
        { new: true, session }
      );
      if (!debitedUser) {
        throw new Error("Insufficient credits");
      }

      const [created] = await Note.create(
        [
          {
            userId: user._id,
            topic,
            classLevel,
            title: titleText,
            summary: summaryText,
            content: contentText,
            shortNotes: shortNotesText,
            importantQuestions: normalizedQuestions,
            mcqs: normalizedMcqs,
            mermaidCharts: Array.isArray(noteData.mermaidCharts)
              ? noteData.mermaidCharts
              : [],
          },
        ],
        { session }
      );
      newNoteId = created._id.toString();
    });
  } finally {
    await session.endSession();
  }

  await report(90);

  await report(95);

  try {
    const textToIndex = pdfContent
      ? `${pdfContent}\n\n=== AI GENERATED NOTES ===\n${contentText}`
      : `${titleText}\n\n${summaryText}\n\n${contentText}\n\n${shortNotesText}`;

    await indexDocument(
      newNoteId,
      user._id.toString(),
      textToIndex,
      `${topic}_notes.pdf`
    );
  } catch (ragErr) {
    console.warn("RAG Vector Indexing warning (proceeding):", ragErr);
  }

  await report(100);
  return { noteId: newNoteId };
}
