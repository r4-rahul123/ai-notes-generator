import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import connectToDatabase from "@/lib/mongoose";
import Note from "@/lib/models/Note";
import { findOrCreateUser } from "@/lib/ensureUser";
import mongoose from "mongoose";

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
    const { answers, mcqs } = await req.json();

    if (!mcqs || !Array.isArray(mcqs) || mcqs.length === 0) {
      return NextResponse.json(
        { error: "Invalid MCQs payload" },
        { status: 400 }
      );
    }

    if (!answers || typeof answers !== "object") {
      return NextResponse.json(
        { error: "Invalid answers payload" },
        { status: 400 }
      );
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

    interface SubmittedMCQ {
      question: string;
      options: string[];
      correctAnswer: string;
    }

    const validMcqs = (mcqs as SubmittedMCQ[]).every(
      (mcq) =>
        mcq &&
        typeof mcq === "object" &&
        typeof mcq.question === "string" &&
        Array.isArray(mcq.options) &&
        mcq.options.every((opt) => typeof opt === "string") &&
        typeof mcq.correctAnswer === "string"
    );
    if (!validMcqs) {
      return NextResponse.json(
        { error: "Malformed MCQ items" },
        { status: 400 }
      );
    }

    let score = 0;
    const processedMCQs = (mcqs as SubmittedMCQ[]).map((mcq, idx: number) => {
      const rawAns = (answers as Record<number, unknown>)[idx];
      const userAnswer = typeof rawAns === "string" ? rawAns : "";
      const isCorrect = userAnswer === mcq.correctAnswer;
      if (isCorrect) score += 1;
      return {
        question: mcq.question,
        options: mcq.options.map(String),
        correctAnswer: mcq.correctAnswer,
        userAnswer,
      };
    });

    const newAttempt = {
      attemptNumber: attemptsCount + 1,
      score,
      total: mcqs.length,
      submittedAt: new Date(),
      mcqs: processedMCQs,
    };

    if (!note.quizAttempts) {
      note.quizAttempts = [];
    }
    note.quizAttempts.push(newAttempt);
    await note.save();

    return NextResponse.json({
      success: true,
      attempt: newAttempt,
      totalAttempts: note.quizAttempts.length,
    });
  } catch (error: unknown) {
    console.error("Submit MCQ error:", error);
    const message = error instanceof Error ? error.message : "Failed to submit quiz attempt";
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
