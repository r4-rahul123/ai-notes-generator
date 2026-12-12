import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import connectToDatabase from "@/lib/mongoose";
import Note from "@/lib/models/Note";
import { findOrCreateUser } from "@/lib/ensureUser";
import mongoose from "mongoose";
import { generateWithFallback } from "@/lib/gemini";
import { parseAiJson } from "@/lib/parseAiJson";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 });
    }
    await connectToDatabase();

    const user = await findOrCreateUser(clerkId);
    const note = await Note.findById(id);
    if (!note) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 });
    }
    if (note.userId.toString() !== user._id.toString()) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const attemptsCount = note.quizAttempts?.length || 0;
    if (attemptsCount >= 5) {
      return NextResponse.json(
        { error: "Maximum limit of 5 quiz attempts reached for this note." },
        { status: 400 }
      );
    }

    // Collect past questions so Gemini avoids repeating identical questions
    interface QuestionItem { question: string }
    interface AttemptRecord { mcqs?: QuestionItem[] }
    const previousQuestions: string[] = [];
    if (note.mcqs && Array.isArray(note.mcqs)) {
      note.mcqs.forEach((m: QuestionItem) => previousQuestions.push(m.question));
    }
    if (note.quizAttempts && Array.isArray(note.quizAttempts)) {
      note.quizAttempts.forEach((att: AttemptRecord) => {
        if (att.mcqs && Array.isArray(att.mcqs)) {
          att.mcqs.forEach((m: QuestionItem) => previousQuestions.push(m.question));
        }
      });
    }

    const prompt = `You are an expert examiner. Generate a BRAND NEW set of 5-6 multiple-choice questions (MCQs) for a student at the "${note.classLevel}" level based on this topic and study material.

Topic: "${note.topic}"
Title: "${note.title}"
Summary: ${note.summary}
Key Content: ${note.content ? note.content.slice(0, 3000) : ""}

PREVIOUS QUESTIONS TO AVOID (Do NOT repeat these questions):
${previousQuestions.slice(0, 25).map((q, i) => `${i + 1}. ${q}`).join("\n")}

REQUIREMENTS:
- Generate 5-6 fresh, diverse, high-quality MCQs (conceptual, scenario-based, analytical).
- Each question must have exactly 4 options.
- The "correctAnswer" string must EXACTLY match one of the options.
- In BOTH questions and EVERY option string, ALWAYS wrap every math symbol or formula in single-dollar $ ... $ delimiters (even if the entire option is one formula, e.g. "$S_{c/o} = \\\\frac{a}{b}$"). Never output bare LaTeX without $, and never use block $$ ... $$ or \\[ ... \\] delimiters inside options.
- Every math span must open and close cleanly with matching $ delimiters.
- Because the response is raw JSON, escape every LaTeX backslash as a double backslash. Example raw JSON string: "$x = \\\\frac{1}{2}$".
- Return ONLY valid RAW JSON matching this structure:
{
  "mcqs": [
    {
      "question": "Question text here",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": "The exact string of the correct option"
    }
  ]
}`;

    const response = await generateWithFallback({
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const rawText = response.text;
    if (!rawText) throw new Error("Empty response from AI");

    const parsed = parseAiJson<{
      mcqs: Array<{ question: string; options: string[]; correctAnswer: string }>;
    }>(rawText);

    if (!parsed.mcqs || !Array.isArray(parsed.mcqs) || parsed.mcqs.length === 0) {
      throw new Error("No MCQs generated in response.");
    }

    return NextResponse.json({
      success: true,
      mcqs: parsed.mcqs,
      attemptNumber: attemptsCount + 1,
      maxAttempts: 5,
    });
  } catch (error: unknown) {
    console.error("Generate new MCQs error:", error);
    return NextResponse.json(
      { error: "Failed to generate new MCQs" },
      { status: 500 }
    );
  }
}
